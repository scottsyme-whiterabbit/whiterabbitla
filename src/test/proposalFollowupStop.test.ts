import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  proposalFollowupStop, followupDealFor, isAutomatedInbound,
  type FollowupStopDeal, type FollowupInbound,
} from "../../supabase/functions/_shared/email-schedule";
import { loadFollowupStops } from "../../supabase/functions/_shared/proposal-followup-stop";

const SENT = "2026-12-07T18:00:00Z";
const deal = (o: Partial<FollowupStopDeal> = {}): FollowupStopDeal =>
  ({ id: "d1", contact_email: "client@example.com", stage: "proposal_sent", last_inbound_at: null, created_at: "2026-12-01T00:00:00Z", ...o });
const msg = (o: Partial<FollowupInbound> = {}): FollowupInbound =>
  ({ deal_id: "d1", from_email: "client@example.com", subject: "Re: Your proposal", sent_at: "2026-12-09T18:29:00Z", ...o });
const prop = { deal_id: "d1", recipient_email: "client@example.com", sent_at: SENT };

describe("proposal check-ins stop after a reply or a lost deal", () => {
  it("a client reply after the proposal was sent stops every later check-in", () => {
    expect(proposalFollowupStop(prop, [deal()], [msg()])).toBe("replied");
  });
  it("the reply is measured against sent_at, not the last check-in", () => {
    // Replied Dec 9; a check-in already went out Dec 11. The day 7 one must still stop.
    const p = { ...prop, last_followup_at: "2026-12-11T16:00:00Z", followup_step: 2 };
    expect(proposalFollowupStop(p, [deal()], [msg()])).toBe("replied");
  });
  it("a message from before the proposal was sent does not stop check-ins", () => {
    expect(proposalFollowupStop(prop, [deal({ last_inbound_at: "2026-12-05T00:00:00Z" })], [msg({ sent_at: "2026-12-05T00:00:00Z" })])).toBeNull();
    expect(proposalFollowupStop(prop, [deal()], [])).toBeNull();
  });
  it("the deal's last inbound time is a backstop when no message row exists", () => {
    expect(proposalFollowupStop(prop, [deal({ last_inbound_at: "2026-12-09T18:29:00+00:00" })], [])).toBe("replied");
  });
  it("a lost deal stops check-ins, and other stages do not", () => {
    expect(proposalFollowupStop(prop, [deal({ stage: "lost" })], [])).toBe("lost");
    for (const stage of ["new", "contacted", "proposal_sent", "negotiating", "on_hold"]) {
      expect(proposalFollowupStop(prop, [deal({ stage })], [])).toBeNull();
    }
  });
  it("a proposal without a deal uses the most recent deal with the same email", () => {
    const p = { deal_id: null, recipient_email: "Client@Example.com", sent_at: SENT };
    const older = deal({ id: "old", stage: "lost", created_at: "2025-01-01T00:00:00Z" });
    const newer = deal({ id: "new", contact_email: "CLIENT@example.com", created_at: "2026-11-01T00:00:00Z" });
    expect(followupDealFor(p, [older, newer])?.id).toBe("new");
    expect(proposalFollowupStop(p, [older, newer], [])).toBeNull();
    expect(proposalFollowupStop(p, [older, { ...newer, stage: "lost" }], [])).toBe("lost");
    expect(proposalFollowupStop(p, [newer], [msg({ deal_id: "new" })])).toBe("replied");
  });
  it("a proposal with no deal at all still stops on a reply from its recipient", () => {
    const p = { deal_id: null, recipient_email: "client@example.com", sent_at: SENT };
    expect(proposalFollowupStop(p, [], [msg({ deal_id: "other", from_email: "Client <CLIENT@example.com>" })])).toBe("replied");
    expect(proposalFollowupStop(p, [], [msg({ deal_id: "other", from_email: "someone@else.com" })])).toBeNull();
  });
  it("bounces and out of office notes do not count as a reply", () => {
    expect(isAutomatedInbound({ from_email: "mailer-daemon@googlemail.com" })).toBe(true);
    expect(isAutomatedInbound({ from_email: "postmaster@outlook.com" })).toBe(true);
    expect(isAutomatedInbound({ from_email: "calendar-notification@google.com" })).toBe(true);
    expect(isAutomatedInbound({ from_email: "client@example.com", subject: "Automatic reply: Your proposal" })).toBe(true);
    expect(isAutomatedInbound({ from_email: "client@example.com", subject: "Re: Your proposal" })).toBe(false);
    const bounce = msg({ from_email: "mailer-daemon@googlemail.com", subject: "Delivery Status Notification (Failure)" });
    expect(proposalFollowupStop(prop, [deal({ last_inbound_at: bounce.sent_at })], [bounce])).toBeNull();
    // A real reply beside the bounce still stops them.
    expect(proposalFollowupStop(prop, [deal()], [bounce, msg({ sent_at: "2026-12-10T00:00:00Z" })])).toBe("replied");
  });
});

/** Minimal read-only stand-in for the database client. */
function fakeDb(tables: Record<string, any[]>, failTable?: string) {
  const writes: string[] = [];
  const from = (table: string) => {
    let rows = [...(tables[table] || [])];
    const q: any = {
      select: () => q,
      eq: (c: string, v: any) => { rows = rows.filter((r) => r[c] === v); return q; },
      in: (c: string, v: any[]) => { rows = rows.filter((r) => v.includes(r[c])); return q; },
      gt: (c: string, v: string) => { rows = rows.filter((r) => Date.parse(r[c]) > Date.parse(v)); return q; },
      order: () => q,
      range: (a: number, b: number) => Promise.resolve(table === failTable ? { data: null, error: { message: "boom" } } : { data: rows.slice(a, b + 1), error: null }),
      update: () => { writes.push(table); return q; },
      insert: () => { writes.push(table); return q; },
    };
    return q;
  };
  return { from, writes };
}

describe("loadFollowupStops", () => {
  const proposals = [
    { id: "p-replied", deal_id: "d1", recipient_email: "a@example.com", sent_at: SENT },
    { id: "p-lost-by-email", deal_id: null, recipient_email: "b@example.com", sent_at: SENT },
    { id: "p-open", deal_id: "d3", recipient_email: "c@example.com", sent_at: SENT },
  ];
  const tables = {
    deals: [
      deal({ id: "d1", contact_email: "a@example.com" }),
      deal({ id: "d2", contact_email: "b@example.com", stage: "lost" }),
      deal({ id: "d3", contact_email: "c@example.com" }),
    ],
    deal_email_messages: [
      { id: "m1", direction: "inbound", deal_id: "d1", from_email: "a@example.com", subject: "Re:", sent_at: "2026-12-09T18:29:00Z" },
      { id: "m2", direction: "outbound", deal_id: "d3", from_email: "scott@example.com", subject: "Hi", sent_at: "2026-12-09T18:29:00Z" },
    ],
  };
  it("marks replied and lost proposals, leaves the rest, and writes nothing", async () => {
    const db = fakeDb(tables);
    const stops = await loadFollowupStops(db, proposals);
    expect([...stops.entries()].sort()).toEqual([["p-lost-by-email", "lost"], ["p-replied", "replied"]]);
    expect(db.writes).toEqual([]);
  });
  it("throws when a lookup fails, so the sender can refuse to send", async () => {
    await expect(loadFollowupStops(fakeDb(tables, "deal_email_messages"), proposals)).rejects.toThrow("boom");
  });
  it("the check-in run and the schedule preview both use it, and skipping never moves followup_step", () => {
    const fn = readFileSync("supabase/functions/proposal-followup/index.ts", "utf8");
    expect(fn).toContain("if (stops.has(prop.id)) { results.skipped++; continue; }");
    expect(fn.indexOf("stops.has(prop.id)")).toBeLessThan(fn.indexOf(".update({ followup_step: next"));
    expect(readFileSync("supabase/functions/newsletter-admin/email-timeline.ts", "utf8")).toContain("followupStops.has(p.id)");
    expect(readFileSync("supabase/functions/_shared/proposal-followup-stop.ts", "utf8")).not.toMatch(/\.insert\(|\.update\(|\.delete\(|\.upsert\(/);
  });
});
