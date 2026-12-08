import { describe, expect, it } from "vitest";
import { PUBLIC_PROPOSAL_FIELDS, publicProposal } from "../../supabase/functions/proposals-api/public-response";
import {
  buildProposalSendMessage,
  defaultHoldUntilIso,
  defaultHoldUntilIsoV2,
} from "../../supabase/functions/_shared/proposal-send-email";
import { formatHoldMonthDay, v2TierDisplays } from "@/lib/proposalV2";

const NOW = new Date("2026-12-08T20:00:00Z"); // Dec 8 in Los Angeles

const baseRow = {
  id: "p1", slug: "ana-test-abc", first_name: "Ana", last_name: "Test", recipient_email: "ana@example.com",
  event_type: "Wedding", event_date: "Saturday, June 19, 2027", venue: "Venue",
  letter_intro: "Hi", intro_paragraph: "Intro", hero_image: "wedding",
  timeline: [{ time: "6 PM", desc: "Arrive", secret: "x" }],
  tiers: [{ name: "A", tagline: "t", items: ["one"], price: "$2,000", href: "", cta: "Reserve", recommended: false, internal: 1 }],
  faqs: [{ q: "Q", a: "A" }], gallery_photos: [], reviews: null, closing_quote: "Quote",
  sent_at: null, created_at: "2026-12-01T00:00:00Z", special_terms: null, omit_photography: false,
  // Internal columns that must never be public.
  deal_id: "deal-9", followup_step: 2, followup_paused: true, last_followup_at: null,
  hold_until: "2026-12-10", hold_mode: "auto", castle_invitation: true,
  other_party_name: "Someone Else", other_party_email: "else@example.com",
};

// What publicProposal returned for this row before template v2 existed.
const EXPECTED_LEGACY = {
  id: "p1", slug: "ana-test-abc", first_name: "Ana", last_name: "Test", recipient_email: "ana@example.com",
  event_type: "Wedding", event_date: "Saturday, June 19, 2027", venue: "Venue",
  letter_intro: "Hi", intro_paragraph: "Intro", hero_image: "wedding",
  timeline: [{ time: "6 PM", desc: "Arrive" }],
  tiers: [{ name: "A", tagline: "t", items: ["one"], price: "$2,000", href: "", cta: "Reserve", recommended: false }],
  faqs: [{ q: "Q", a: "A" }], gallery_photos: [], reviews: null, closing_quote: "Quote",
  sent_at: null, created_at: "2026-12-01T00:00:00Z", special_terms: null, omit_photography: false,
};

describe("public proposal payload gate", () => {
  it("returns exactly today's output when template_v2 is false", () => {
    expect(publicProposal({ ...baseRow, template_v2: false }, "competing")).toEqual(EXPECTED_LEGACY);
  });

  it("returns exactly today's output when template_v2 is missing", () => {
    const out = publicProposal({ ...baseRow });
    expect(out).toEqual(EXPECTED_LEGACY);
    expect(Object.keys(out).sort()).toEqual([...PUBLIC_PROPOSAL_FIELDS].sort());
  });

  it("adds only the four v2 keys for a v2 row", () => {
    const out = publicProposal({ ...baseRow, template_v2: true }, "competing");
    expect(out).toEqual({
      ...EXPECTED_LEGACY,
      template_v2: true, castle_invitation: true, hold_until: "2026-12-10", hold_display: "competing",
    });
  });

  it("never exposes other-party or internal data on a v2 row", () => {
    const out = publicProposal({ ...baseRow, template_v2: true }, "competing");
    const text = JSON.stringify(out);
    for (const leak of ["Someone Else", "else@example.com", "deal-9", "hold_mode", "followup", "deal_id"]) {
      expect(text).not.toContain(leak);
    }
    // hold_display can only ever be one of two fixed words or null.
    const forced = publicProposal({ ...baseRow, template_v2: true }, "Someone Else holds it" as never);
    expect(forced.hold_display).toBeNull();
    expect(publicProposal({ ...baseRow, template_v2: true, hold_until: "not a date" }).hold_until).toBeNull();
  });
});

describe("v2 hold default and send message", () => {
  it("holds two days for v2 and still seven for everything else", () => {
    expect(defaultHoldUntilIsoV2(NOW)).toBe("2026-12-10");
    expect(defaultHoldUntilIso(NOW)).toBe("2026-12-15");
  });

  it("uses the v2 hold sentence only for v2", () => {
    const v2 = buildProposalSendMessage({ eventType: "Wedding", eventDate: "June 19, 2027", now: NOW, templateV2: true });
    expect(v2).toContain("This date is held for you until December 10.");
    expect(v2).not.toContain("seven days");
    const old = buildProposalSendMessage({ eventType: "Wedding", eventDate: "June 19, 2027", now: NOW });
    expect(old).toContain("Your date is held for seven days, through December 15.");
    expect(old).not.toContain("held for you until");
  });
});

describe("v2 page helpers", () => {
  it("formats the hold date from the string parts", () => {
    expect(formatHoldMonthDay("2027-06-01")).toBe("June 1");
    expect(formatHoldMonthDay("2026-12-10")).toBe("December 10");
    expect(formatHoldMonthDay("June 1")).toBeNull();
    expect(formatHoldMonthDay(null)).toBeNull();
  });

  it("shows the first tier as stored and later tiers as additions only", () => {
    const out = v2TierDisplays([
      { name: "Two Hours", items: ["Magic", "A table"] },
      { name: "Three Hours", items: [" magic ", "A third hour"] },
      { name: "Evening", items: ["a TABLE", "A third hour", "The show"] },
    ]);
    expect(out[0]).toEqual({ lead: null, items: ["Magic", "A table"] });
    expect(out[1]).toEqual({ lead: "Everything in Two Hours, plus:", items: ["A third hour"] });
    expect(out[2]).toEqual({ lead: "Everything in Three Hours, plus:", items: ["The show"] });
  });
});
