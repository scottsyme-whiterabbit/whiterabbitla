import { describe, expect, it } from "vitest";
import { rankHotLeads, type HotLeadClick, type HotLeadContact, type HotLeadOpen } from "@/lib/hotLeadRanking";

const contact = (id: string, overrides: Partial<HotLeadContact> = {}): HotLeadContact => ({
  id,
  subscribed: true,
  engagement_status: "hot",
  ...overrides,
});

const click = (contact_id: string, second: number, link_slug = "experience"): HotLeadClick => ({
  contact_id,
  clicked_at: new Date(second * 1000).toISOString(),
  link_slug,
});

const open = (contact_id: string, second: number): HotLeadOpen => ({
  contact_id,
  opened_at: new Date(second * 1000).toISOString(),
});

describe("scanner-aware click scoring", () => {
  it("collapses three clicks in a five-second window to one real click and keeps the raw count", () => {
    const [result] = rankHotLeads(
      [contact("scanner")],
      [click("scanner", 0), click("scanner", 1), click("scanner", 5), click("scanner", 20)],
      [],
    );
    expect(result.hotLead).toMatchObject({ rawClicks: 4, realClicks: 2, likelyScanner: true });
    expect(result.hotLead.flags).toContain("Likely scanner");
  });

  it("does not flag two clicks or three clicks spread beyond five seconds", () => {
    const results = rankHotLeads(
      [contact("two"), contact("spread")],
      [
        click("two", 0), click("two", 5),
        click("spread", 0), click("spread", 5.001), click("spread", 10.002),
      ],
      [],
    );
    expect(results.find(c => c.id === "two")?.hotLead).toMatchObject({ realClicks: 2, likelyScanner: false });
    expect(results.find(c => c.id === "spread")?.hotLead).toMatchObject({ realClicks: 3, likelyScanner: false });
  });

  it("counts separate scanner bursts as one real click each", () => {
    const [result] = rankHotLeads(
      [contact("two-bursts")],
      [0, 1, 2, 20, 21, 22].map(second => click("two-bursts", second)),
      [],
    );
    expect(result.hotLead).toMatchObject({ rawClicks: 6, realClicks: 2, likelyScanner: true });
  });

  it("ignores unsubscribe links in real clicks and burst detection but retains them in raw clicks", () => {
    const [result] = rankHotLeads(
      [contact("unsubscribe")],
      [
        click("unsubscribe", 0, "experience"),
        click("unsubscribe", 1, "unsubscribe?email=a%40example.com"),
        click("unsubscribe", 2, "https://whiterabbitla.com/Unsubscribe?email=a%40example.com"),
        click("unsubscribe", 3, "unsubscribe?email=a%40example.com"),
      ],
      [],
    );
    expect(result.hotLead).toMatchObject({ rawClicks: 4, realClicks: 1, likelyScanner: false });
  });
});

describe("hot lead ordering", () => {
  it("sorts human contacts by real clicks, opens, then latest activity", () => {
    const contacts = [contact("older"), contact("clicks"), contact("opens"), contact("recent")];
    const clicks = [
      ...[0, 10, 20].map(second => click("clicks", second)),
      ...[0, 10].map(second => click("older", second)),
      ...[0, 10].map(second => click("opens", second)),
      ...[0, 10].map(second => click("recent", second)),
    ];
    const opens = [open("older", 30), open("opens", 30), open("opens", 40), open("recent", 100)];
    expect(rankHotLeads(contacts, clicks, opens).map(c => c.id)).toEqual(["clicks", "opens", "recent", "older"]);
  });

  it("puts likely scanners below human clickers and bounced or unsubscribed contacts last with flags", () => {
    const contacts = [
      contact("unsubscribed", { subscribed: false }),
      contact("bounced", { engagement_status: "bounced" }),
      contact("scanner"),
      contact("human"),
    ];
    const clicks = [
      click("human", 0),
      ...[0, 1, 2].map(second => click("scanner", second)),
      ...[0, 10, 20, 30].map(second => click("bounced", second)),
      ...[0, 10, 20].map(second => click("unsubscribed", second)),
    ];
    const results = rankHotLeads(contacts, clicks, []);
    expect(results.map(c => c.id)).toEqual(["human", "scanner", "bounced", "unsubscribed"]);
    expect(results.find(c => c.id === "bounced")?.hotLead.flags).toContain("Bounced");
    expect(results.find(c => c.id === "unsubscribed")?.hotLead.flags).toContain("Unsubscribed");
  });

  it("treats a bounce record as ineligible even before the contact status catches up", () => {
    const [result] = rankHotLeads([contact("bounced", { has_bounced: true })], [click("bounced", 0)], []);
    expect(result.hotLead.eligible).toBe(false);
    expect(result.hotLead.flags).toContain("Bounced");
  });
});
