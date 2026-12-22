import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  isUnsubscribeLink, newsletterClickDecision, statusAfterNewsletterOpen,
} from "../../supabase/functions/_shared/engagement-rules";

describe("newsletter clicks", () => {
  const UNSUBSCRIBE_LINKS = [
    "https://whiterabbitla.com/unsubscribe",
    "https://whiterabbitla.com/Unsubscribe",
    "https://whiterabbitla.com/UNSUBSCRIBE?email=dana%40example.com",
    "https://whiterabbitla.com/unsubscribe?email=dana%40example.com",
    "https://www.whiterabbitla.com/unsubscribe/?email=dana%40example.com&utm_source=email",
  ];
  for (const link of UNSUBSCRIBE_LINKS) {
    it(`an unsubscribe click is not a hot lead: ${link}`, () => {
      expect(isUnsubscribeLink(link)).toBe(true);
      expect(newsletterClickDecision(link)).toEqual({ unsubscribe: true, log: false, markHot: false, alert: false });
    });
  }
  const REAL_LINKS = [
    "https://whiterabbitla.com/experience",
    "https://whiterabbitla.com/book",
    "https://www.whiterabbitla.com",
    "https://whiterabbitla.com/experience?utm_content=unsubscribe",
  ];
  for (const link of REAL_LINKS) {
    it(`any other click remains eligible for hot status and logging: ${link}`, () => {
      expect(newsletterClickDecision(link)).toEqual({ unsubscribe: false, log: true, markHot: true, alert: true });
    });
  }
  it("a click with no link recorded keeps the existing behavior", () => {
    for (const link of [undefined, null, ""]) {
      expect(newsletterClickDecision(link)).toEqual({ unsubscribe: false, log: true, markHot: true, alert: true });
    }
  });
});

describe("newsletter opens", () => {
  it("one open leaves a new contact new", () => {
    expect(statusAfterNewsletterOpen("new", 1)).toBeNull();
    expect(statusAfterNewsletterOpen("new", 0)).toBeNull();
  });
  it("two or more opens make a new contact warm, never hot", () => {
    for (const opens of [2, 3, 5, 6, 50, 1000]) {
      expect(statusAfterNewsletterOpen("new", opens)).toBe("warm");
    }
  });
  it("never changes warm, hot or any other status", () => {
    for (const status of ["warm", "hot", "bounced", "", null, undefined]) {
      for (const opens of [1, 2, 5, 100]) {
        expect(statusAfterNewsletterOpen(status, opens)).toBeNull();
      }
    }
  });
});

describe("email-webhook uses the rules", () => {
  const src = readFileSync("supabase/functions/email-webhook/index.ts", "utf8");
  it("opens go through the helper and can no longer write hot", () => {
    expect(src).toContain("statusAfterNewsletterOpen(contact.engagement_status, totalOpens)");
    expect(src).not.toContain("totalOpens >= 5");
    expect(src).not.toContain("upgraded to hot");
    // The only place a newsletter contact becomes hot is the click branch.
    expect(src.match(/engagement_status: "hot"/g)).toHaveLength(1);
  });
  it("logs clicks and marks only subscribed, non-bounced contacts hot without a newsletter alert", () => {
    const start = src.indexOf("if (contact && clickRule.log) {");
    const end = src.indexOf("// Cold contact: persist click row");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const gated = src.slice(start, end);
    expect(gated).toContain('from("newsletter_clicks").insert(');
    expect(gated).toContain('action_type: "email_clicked"');
    expect(gated).toContain('engagement_status: "hot"');
    expect(gated).toContain('if (contact.subscribed && contact.engagement_status !== "bounced")');
    expect(gated).not.toContain("api.resend.com");
    expect(gated).not.toContain("Hot Lead");
    expect(src).toContain('.select("id, engagement_status, subscribed")');
    expect(src).toContain("const clickRule = newsletterClickDecision(body.data?.click?.link);");
    expect(src).toContain("🎯 Cold Lead Clicked");
  });
});
