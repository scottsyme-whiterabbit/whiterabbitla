import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  decideEligibility,
  hasPersonalReply,
  isInternalAddress,
} from "../../supabase/functions/unanswered-inquiries/eligibility";

const created = "2026-12-01T00:00:00.000Z";

function deal(over: Partial<Parameters<typeof decideEligibility>[0]> = {}) {
  return {
    id: "deal-1",
    source: "contact_form",
    source_id: null,
    contact_email: "guest@example.com",
    created_at: created,
    ...over,
  };
}

describe("waiting-on-you eligibility", () => {
  it("includes a new contact-form or booking-quiz inquiry", () => {
    expect(decideEligibility(deal({ source: "contact_form" }), null, []).include).toBe(true);
    expect(decideEligibility(deal({ source: "booking_quiz" }), null, []).include).toBe(true);
    for (const source of ["website", "quiz", "email_inquiry", "gigsalad", "referral"]) {
      expect(decideEligibility(deal({ source }), null, []).include).toBe(true);
    }
  });

  it("excludes manual venue pitches, including one with no email", () => {
    expect(decideEligibility(deal({ source: "manual", contact_email: "" }), null, []).include).toBe(false);
    expect(decideEligibility(deal({ source: "manual", contact_email: "venue@example.com" }), null, []).include).toBe(false);
    expect(decideEligibility(deal({ source: "apollo_outreach" }), null, []).include).toBe(false);
  });

  it("includes a manual or Apollo deal only after that deal has a real inbound message", () => {
    const manual = deal({ source: "manual" });
    expect(decideEligibility(manual, null, []).include).toBe(false);
    const decision = decideEligibility(manual, null, [{
      deal_id: "deal-1",
      sent_at: "2026-12-10T00:00:00.000Z",
      from_email: "venue@example.com",
    }]);
    expect(decision.include).toBe(true);
    expect(decision.replyAfter).toBe("2026-12-10T00:00:00.000Z");
  });

  it("does not treat a bounce notice as inbound evidence", () => {
    const decision = decideEligibility(deal({ source: "manual" }), null, [{
      deal_id: "deal-1",
      sent_at: "2026-12-10T00:00:00.000Z",
      from_email: "mailer-daemon@googlemail.com",
    }]);
    expect(decision.include).toBe(false);
  });

  it("includes a manual deal linked to an inbound inquiry", () => {
    const decision = decideEligibility(
      deal({ source: "manual", source_id: "inq-1" }),
      { id: "inq-1", source: "booking_quiz", sequence_stopped_reason: null },
      [],
    );
    expect(decision.include).toBe(true);
  });

  it("excludes internal addresses and scott_own_test inquiries", () => {
    expect(isInternalAddress(" Admin@WhiteRabbitLA.com ")).toBe(true);
    expect(decideEligibility(deal({ contact_email: "admin@whiterabbitla.com", source: "booking_quiz" }), null, []).include).toBe(false);
    expect(decideEligibility(
      deal({ source: "booking_quiz", source_id: "inq-2" }),
      { id: "inq-2", source: "booking_quiz", sequence_stopped_reason: "scott_own_test" },
      [],
    ).include).toBe(false);
  });

  it("still includes a booking-quiz inquiry whose email is invalid, like Jackie", () => {
    expect(decideEligibility(deal({ source: "booking_quiz", contact_email: "cervantes" }), null, []).include).toBe(true);
  });

  it("excludes Find the Queen claims and logs unknown sources without including them", () => {
    expect(decideEligibility(deal({ source: "find-the-queen-popup" }), null, []).include).toBe(false);
    const unknown = decideEligibility(deal({ source: null }), null, []);
    expect(unknown.include).toBe(false);
    expect(unknown.review).toBe(true);
  });

  it("ignores a personal reply sent before the customer's inbound message", () => {
    const auto = new Set<string>();
    const pitch = [{ gmail_message_id: "pitch", sent_at: "2026-12-06T00:00:00.000Z" }];
    expect(hasPersonalReply(pitch, auto, "2026-12-10T00:00:00.000Z")).toBe(false);
    const later = [{ gmail_message_id: "reply", sent_at: "2026-12-11T00:00:00.000Z" }];
    expect(hasPersonalReply(later, auto, "2026-12-10T00:00:00.000Z")).toBe(true);
    expect(hasPersonalReply([{ gmail_message_id: "auto", sent_at: "2026-12-11T00:00:00.000Z" }], new Set(["auto"]), created)).toBe(false);
  });

  it("keeps the Find the Queen filter in the digest function", () => {
    const src = readFileSync("supabase/functions/unanswered-inquiries/index.ts", "utf8");
    expect(src).toContain('.or("source.is.null,source.neq.find-the-queen-popup")');
    expect(src).toContain('decideEligibility');
  });
});
