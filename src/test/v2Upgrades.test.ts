// Template v2 upgrades: short notice pay in full, day-of details at signing,
// short notice holds on send, and one shared payment wording for the FAQ.
// Every block also checks that the original template is untouched.
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAgreement } from "@/components/SignAgreementModal";
import { DEFAULT_PROPOSAL, V2_DEFAULT_PROPOSAL_FAQS } from "@/pages/ProposalTemplate";
import { PROPOSAL_TEMPLATES } from "@/data/proposalAssets";
import { NEW_PROPOSAL_V2_DEFAULTS } from "@/pages/AdminProposals";
import {
  applyAgreementTerms,
  applyV2PaymentWording,
  RESERVE_FAQ_QUESTION,
  STANDARD_DEPOSIT_LINE,
  STANDARD_RESERVE_FAQ_ANSWER,
  V2_PAYMENT_LINE,
  V2_PAYMENT_TIMING,
  V2_RESERVE_FAQ_ANSWER,
  V2_SHORT_NOTICE_PAYMENT_LINE,
  standardDefaultFaqs,
  v2BalanceDueClause,
  v2DefaultFaqs,
} from "../../supabase/functions/_shared/agreement-terms";
import { daysUntilEventPacific, isShortNoticeEvent } from "../../supabase/functions/_shared/event-date";
import {
  clientPaymentChoiceParagraphHtml,
  depositPercentFor,
  ownerPaymentChoiceLine,
  paymentChoiceLabel,
  paymentChoicesOffered,
  reservationPaymentDisplay,
  resolvePaymentChoice,
  shortNoticePaymentChoice,
} from "../../supabase/functions/_shared/payment-choice";
import {
  DAY_OF_LIMITS,
  DAY_OF_SIGN_NOTE,
  dayOfAgreementColumns,
  dayOfFromAgreement,
  dealLogisticsFill,
  hasDayOfDetails,
  mergeDayOfLogistics,
  ownerDayOfDetailsBlock,
  sanitizeDayOfDetails,
  twoWeeksDayOfParagraphsV2,
  twoWeeksLogisticsText,
} from "../../supabase/functions/_shared/day-of-logistics";
import { invoiceDayOfContext } from "../../supabase/functions/_shared/invoice-template";
import {
  buildProposalSendMessage,
  defaultHoldUntilIso,
  defaultHoldUntilIsoV2,
  v2SendHoldUntilIso,
} from "../../supabase/functions/_shared/proposal-send-email";
import { proposalFollowupDue, type ScheduleProposal } from "../../supabase/functions/_shared/email-schedule";

// Rendering must never load the delivery client or send an email.
vi.mock("../../supabase/functions/_shared/send-gate.ts", () => ({
  gatedSend: () => { throw new Error("Email delivery is forbidden in these tests"); },
}));
const invoiceEmailModulePath = "../../supabase/functions/_shared/invoice-email.ts";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { anticipationEmail }: any = await import(/* @vite-ignore */ invoiceEmailModulePath);

const read = (p: string) => readFileSync(resolve(__dirname, "../..", p), "utf8");
const api = read("supabase/functions/proposals-api/index.ts");
const modal = read("src/components/SignAgreementModal.tsx");

// Tuesday December 8, 2026, mid morning in Los Angeles.
const NOW = new Date("2026-12-08T18:00:00Z");
const DASHES = /[\u2013\u2014]/;

const agreement = () =>
  buildAgreement({
    clientName: "Avery Sample",
    clientEmail: "avery@example.com",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tier: { name: "Two Hours", price: "$2,000", items: ["Two hours of close up magic"] } as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    proposal: { event_date: "December 12, 2026", event_type: "Private Event" } as any,
    signedDate: "December 8, 2026",
    arrivalTime: "30 minutes before show time",
    performanceTime: "7:00 PM",
    eventLocation: "Los Angeles",
  });

/* ------------------------------------------------------------------ */
describe("item 1: pay in full only for last-minute shows", () => {
  it("counts whole Los Angeles calendar days to the event", () => {
    expect(daysUntilEventPacific("2026-12-15", NOW)).toBe(7);
    expect(daysUntilEventPacific("2026-12-08", NOW)).toBe(0);
    expect(daysUntilEventPacific("2026-12-01", NOW)).toBe(-7);
    expect(daysUntilEventPacific("sometime in spring", NOW)).toBeNull();
  });

  it("is short notice at 7 days, today and in the past, and not at 8 days", () => {
    expect(isShortNoticeEvent("2026-12-15", NOW)).toBe(true);
    expect(isShortNoticeEvent("December 15, 2026", NOW)).toBe(true);
    expect(isShortNoticeEvent("2026-12-16", NOW)).toBe(false);
    expect(isShortNoticeEvent("2026-12-08", NOW)).toBe(true);
    expect(isShortNoticeEvent("2026-11-30", NOW)).toBe(true);
    expect(isShortNoticeEvent("2027-06-19", NOW)).toBe(false);
  });

  it("measures the day in Los Angeles, not UTC", () => {
    // 9 PM Pacific on December 8 is already December 9 in UTC.
    expect(isShortNoticeEvent("2026-12-16", new Date("2026-12-09T05:00:00Z"))).toBe(false);
    // Just after midnight Pacific on December 9.
    expect(isShortNoticeEvent("2026-12-16", new Date("2026-12-09T08:30:00Z"))).toBe(true);
  });

  it("falls back to the normal two options when the date cannot be read", () => {
    for (const bad of ["", null, undefined, "june", "TBD", "Sept 19 or 26", 20261212]) {
      expect(isShortNoticeEvent(bad, NOW)).toBe(false);
    }
    expect(paymentChoicesOffered(false)).toEqual(["deposit", "full"]);
  });

  it("offers only pay in full on short notice", () => {
    expect(paymentChoicesOffered(true)).toEqual(["full"]);
    expect(paymentChoiceLabel(200000, "full")).toBe("Pay in full ($2,000) now.");
    expect(modal).toContain("const shortNotice = isV2 && isShortNoticeEvent(proposal.event_date);");
    expect(modal).toContain('const paymentChoice: PaymentChoice = shortNotice ? "full" : chosenPayment;');
    expect(modal).toContain("{paymentChoicesOffered(shortNotice).map((choice) => {");
  });

  it("the server reads a posted deposit as full on short notice", () => {
    const coerced = shortNoticePaymentChoice("deposit", true);
    expect(coerced).toBe("full");
    const pay = resolvePaymentChoice(coerced, true);
    expect(pay).toEqual({ ok: true, choice: "full", explicit: true });
    if (pay.ok) expect(depositPercentFor(pay.choice)).toBe(100);
    // A page that posted nothing at all still gets a pay in full invoice.
    expect(resolvePaymentChoice(shortNoticePaymentChoice(undefined, true), true))
      .toEqual({ ok: true, choice: "full", explicit: true });
  });

  it("normal notice and the original template keep the posted choice and the 50% default", () => {
    expect(shortNoticePaymentChoice("deposit", false)).toBe("deposit");
    expect(shortNoticePaymentChoice(undefined, false)).toBeUndefined();
    expect(resolvePaymentChoice(shortNoticePaymentChoice("deposit", false), true))
      .toEqual({ ok: true, choice: "deposit", explicit: true });
    // Not v2: the field is ignored and the answer is the 50% deposit, as always.
    expect(resolvePaymentChoice(shortNoticePaymentChoice("full", false), false))
      .toEqual({ ok: true, choice: "deposit", explicit: false });
  });

  it("the sign action decides short notice itself, from the stored date, for v2 only", () => {
    expect(api).toContain("const signShortNotice = signIsV2 && isShortNoticeEvent(storedEventDate);");
    expect(api).toContain("storedEventDate = (prop as any).event_date ?? null;");
    expect(api).toContain("const payment_choice = shortNoticePaymentChoice(postedPaymentChoice, signShortNotice);");
    expect(api.indexOf("shortNoticePaymentChoice(postedPaymentChoice, signShortNotice)"))
      .toBeLessThan(api.indexOf("const pay = resolvePaymentChoice(payment_choice, signIsV2);"));
    expect(api).toContain("deposit_percent: depositPercentFor(pay.choice),");
  });

  it("the short notice agreement says payment is due in full, with no deposit or balance sentence", () => {
    expect(V2_SHORT_NOTICE_PAYMENT_LINE).toBe("- Payment is due in full upon receipt, unless otherwise agreed upon in writing.");
    const text = applyAgreementTerms(agreement(), { template_v2: true, short_notice: true });
    expect(text).toContain(V2_SHORT_NOTICE_PAYMENT_LINE);
    expect(text).not.toContain(V2_PAYMENT_LINE);
    expect(text).not.toContain(STANDARD_DEPOSIT_LINE);
    expect(text).not.toContain("remaining 50%");
    expect(V2_SHORT_NOTICE_PAYMENT_LINE).not.toMatch(/deposit|balance/i);
  });

  it("the server settles which payment line is recorded, whatever the page sent", () => {
    const normal = applyAgreementTerms(agreement(), { template_v2: true });
    const short = applyAgreementTerms(agreement(), { template_v2: true, short_notice: true });
    // A stale open form sends the normal v2 text on a short notice signing.
    expect(applyV2PaymentWording(normal, { shortNotice: true })).toBe(short);
    // A page that slipped past midnight the other way is put back.
    expect(applyV2PaymentWording(short, { shortNotice: false })).toBe(normal);
    expect(applyV2PaymentWording(short, { shortNotice: true })).toBe(short);
    expect(api).toContain("agreement_text = applyV2PaymentWording(agreement_text, { shortNotice: signShortNotice });");
  });

  it("normal notice v2 and the original template agreements are unchanged", () => {
    expect(V2_PAYMENT_LINE).toBe(
      "- Payment is due upon receipt, either the 50% deposit or the full amount, as selected. If the 50% deposit is selected, the remaining 50% is due no later than the day before the performance, unless otherwise agreed upon in writing.",
    );
    expect(applyAgreementTerms(agreement(), { template_v2: true })).toContain(V2_PAYMENT_LINE);
    // short_notice means nothing without template_v2.
    for (const opts of [{}, { short_notice: true }, { template_v2: false, short_notice: true }, { template_v2: null }]) {
      expect(applyAgreementTerms(agreement(), opts)).toBe(agreement());
    }
    expect(agreement()).toContain(STANDARD_DEPOSIT_LINE);
  });

  it("every short notice message uses the pay in full wording and never mentions a deposit or balance", () => {
    const client = clientPaymentChoiceParagraphHtml(200000, "full");
    const owner = ownerPaymentChoiceLine(200000, "full", true);
    const reserved = reservationPaymentDisplay({ payment_choice: "full", deposit_paid: false, paid_in_full: false }, 200000);
    const paid = reservationPaymentDisplay({ payment_choice: "full", deposit_paid: true, paid_in_full: true }, 200000);
    expect(owner).toBe("Payment: pay in full, $2,000 due now (short notice, pay in full was the only option)");
    for (const text of [client, owner, reserved.label, reserved.note, paid.label, paid.note]) {
      expect(text).not.toMatch(/deposit|balance/i);
      expect(text).not.toMatch(DASHES);
    }
    // The owner line for a normal signing is exactly what it was.
    expect(ownerPaymentChoiceLine(200000, "full")).toBe("Payment choice: pay in full, $2,000 due now");
    expect(ownerPaymentChoiceLine(200000, "deposit"))
      .toBe("Payment choice: 50% deposit, $1,000 due now, balance of $1,000 due the day before the show");
  });
});

/* ------------------------------------------------------------------ */
describe("item 2: optional day-of details at signing", () => {
  it("signing works with everything blank", () => {
    for (const blank of [undefined, null, "", 7, [], {}, { arrival_time: "", contact_name: "  ", contact_phone: "", parking_notes: "\n" }]) {
      const d = sanitizeDayOfDetails(blank);
      expect(d).toEqual({ arrival_time: null, contact_name: null, contact_phone: null, parking_notes: null });
      expect(hasDayOfDetails(d)).toBe(false);
      expect(ownerDayOfDetailsBlock(d)).toBe("");
      expect(dealLogisticsFill({}, d)).toEqual({});
    }
    // Nothing in the form marks the fields required, and the server saves them best effort.
    const block = modal.slice(modal.indexOf("Day-of details (optional)"), modal.indexOf("{DAY_OF_SIGN_NOTE}"));
    expect(block.length).toBeGreaterThan(0);
    expect(block).not.toContain("required");
    expect(api).toContain("if (dayOf && hasDayOfDetails(dayOf)) {");
  });

  it("shows the approved note under the fields", () => {
    expect(DAY_OF_SIGN_NOTE).toBe("If you don't know yet, no problem. We'll confirm these two weeks before the show.");
    expect(modal).toContain("{DAY_OF_SIGN_NOTE}");
  });

  it("stores cleaned values", () => {
    const d = sanitizeDayOfDetails({
      arrival_time: "17:30", contact_name: "  Jamie   Lee ", contact_phone: "(310) 555-0100", parking_notes: "Valet at the front.\nLoad in by the side gate.",
    });
    expect(d).toEqual({
      arrival_time: "17:30", contact_name: "Jamie Lee", contact_phone: "(310) 555-0100",
      parking_notes: "Valet at the front. Load in by the side gate.",
    });
    expect(dayOfAgreementColumns(d)).toEqual({
      day_of_arrival_time: "17:30", day_of_contact_name: "Jamie Lee", day_of_contact_phone: "(310) 555-0100",
      day_of_parking_notes: "Valet at the front. Load in by the side gate.",
    });
    expect(dayOfFromAgreement(dayOfAgreementColumns(d))).toEqual(d);
    expect(sanitizeDayOfDetails({ arrival_time: "5:45 pm" }).arrival_time).toBe("17:45");
    expect(sanitizeDayOfDetails({ arrival_time: "whenever" }).arrival_time).toBeNull();
    expect(sanitizeDayOfDetails({ arrival_time: "25:00" }).arrival_time).toBeNull();
  });

  it("strips HTML and caps lengths", () => {
    const d = sanitizeDayOfDetails({
      contact_name: '<script>alert("x")</script>Jamie <b>Lee</b>',
      contact_phone: "<img src=x onerror=alert(1)>310 555 0100",
      parking_notes: "x".repeat(2000),
    });
    expect(d.contact_name).toBe('alert("x") Jamie Lee');
    expect(d.contact_phone).toBe("310 555 0100");
    expect(d.parking_notes).toHaveLength(DAY_OF_LIMITS.parking_notes);
    expect(sanitizeDayOfDetails({ contact_name: "y".repeat(999) }).contact_name).toHaveLength(DAY_OF_LIMITS.contact_name);
    expect(sanitizeDayOfDetails({ contact_phone: "1".repeat(999) }).contact_phone).toHaveLength(DAY_OF_LIMITS.contact_phone);
    for (const v of Object.values(sanitizeDayOfDetails({ contact_name: "a < b > c", parking_notes: "<<gate>>" }))) {
      if (v) expect(v).not.toMatch(/[<>]/);
    }
  });

  it("fills only empty deal fields and never overwrites or clears one", () => {
    const given = sanitizeDayOfDetails({ arrival_time: "17:30", contact_name: "Jamie Lee", contact_phone: "310 555 0100", parking_notes: "Valet" });
    expect(dealLogisticsFill({}, given)).toEqual({
      arrival_time: "17:30", on_site_contact_name: "Jamie Lee", on_site_contact_phone: "310 555 0100", parking_access: "Valet",
    });
    // The deal already has different values: nothing is replaced.
    const existing = { arrival_time: "16:00:00", on_site_contact_name: "Morgan", on_site_contact_phone: "424 555 0199", parking_access: "Street" };
    expect(dealLogisticsFill(existing, given)).toEqual({});
    // Mixed: only the gaps are filled.
    expect(dealLogisticsFill({ on_site_contact_name: "Morgan", parking_access: "  " }, given)).toEqual({
      arrival_time: "17:30", on_site_contact_phone: "310 555 0100", parking_access: "Valet",
    });
    // A blank answer never clears a deal value.
    expect(dealLogisticsFill(existing, sanitizeDayOfDetails({}))).toEqual({});
    // The client's own answer stays on the agreement either way.
    expect(api).toContain('.from("signed_agreements").update(dayOfAgreementColumns(dayOf)).eq("id", data.id);');
    expect(api).toContain("const fill = dealLog ? dealLogisticsFill(dealLog, dayOf) : {};");
  });

  it("only template v2 signings read the fields", () => {
    expect(api).toContain("const dayOf: DayOfDetails | null = signIsV2 ? sanitizeDayOfDetails(postedDayOf) : null;");
    expect(modal).toContain("...(isV2 ? {\n            day_of: {");
    expect(modal).toContain("{isV2 && (\n              <fieldset className=\"mb-4\">\n                <legend className=\"text-xs uppercase tracking-wider text-forest-dark/60 mb-2\">\n                  Day-of details (optional)");
  });

  it("Scott's signing alert gets a labeled block, omitted when blank", () => {
    const d = sanitizeDayOfDetails({ arrival_time: "17:30", contact_name: "Jamie Lee", contact_phone: "310 555 0100", parking_notes: "Valet" });
    expect(ownerDayOfDetailsBlock(d)).toBe(
      "--- DAY-OF DETAILS FROM THE CLIENT ---\nArrival or load-in time: 5:30 PM\nOn-site contact: Jamie Lee, 310 555 0100\nParking or load-in notes: Valet\n--- END DAY-OF DETAILS ---\n",
    );
    expect(ownerDayOfDetailsBlock(sanitizeDayOfDetails({ parking_notes: "Valet" })))
      .toBe("--- DAY-OF DETAILS FROM THE CLIENT ---\nParking or load-in notes: Valet\n--- END DAY-OF DETAILS ---\n");
    expect(ownerDayOfDetailsBlock(null)).toBe("");
    // The alert body is escaped as a whole before it is sent as HTML.
    expect(api).toContain('${plain.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}');
  });

  const inv = {
    client_name: "Avery Sample", client_email: "avery@example.com", event_date: "2026-12-22", venue: "The Ebell of Los Angeles",
    tier_name: "Two Hours", total_cents: 200000, deposit_percent: 50, pay_token: "tok",
  };
  const full = { arrival_time: "17:30:00", on_site_contact_name: "Jamie Lee", on_site_contact_phone: "310 555 0100", parking_access: "Valet at the front", venue_address: "743 S Lucerne Blvd, Los Angeles" };

  it("two weeks email, v2, with details: shows them back and asks to confirm or correct", () => {
    expect(twoWeeksDayOfParagraphsV2(full)).toEqual([
      [
        "Here are the day-of details I have for your event:",
        "Arrival or load-in time: 5:30 PM",
        "On-site contact: Jamie Lee, 310 555 0100",
        "Parking or load-in notes: Valet at the front",
        "Venue: 743 S Lucerne Blvd, Los Angeles",
      ],
      ["Could you reply to confirm these are right, or send me any corrections?"],
    ]);
    // Partly known: confirm what is there and ask for the rest.
    expect(twoWeeksDayOfParagraphsV2({ on_site_contact_name: "Jamie Lee", venue_address: full.venue_address })).toEqual([
      ["Here are the day-of details I have for your event:", "On-site contact: Jamie Lee", "Venue: 743 S Lucerne Blvd, Los Angeles"],
      ["Could you reply to confirm these are right, or send me any corrections? Could you also send me your arrival or load-in time, a phone number for my on-site contact, and any parking or load-in notes?"],
    ]);
    const html = anticipationEmail(inv, 14, full, { templateV2: true }).html as string;
    expect(html).toContain("Here are the day-of details I have for your event:<br/>Arrival or load-in time: 5:30 PM<br/>On-site contact: Jamie Lee, 310 555 0100");
    expect(html).toContain("Could you reply to confirm these are right, or send me any corrections?");
  });

  it("two weeks email, v2, without details: asks for them", () => {
    expect(twoWeeksDayOfParagraphsV2({ venue_address: full.venue_address })).toEqual([[
      "To make the evening seamless, could you reply with a few day-of details: your arrival or load-in time, the name and phone number of my on-site contact, and any parking or load-in notes?",
    ]]);
    expect(twoWeeksDayOfParagraphsV2(null)).toEqual([[
      "To make the evening seamless, could you reply with a few day-of details: your arrival or load-in time, the name and phone number of my on-site contact, any parking or load-in notes, and the full venue address?",
    ]]);
    const html = anticipationEmail({ ...inv, venue: "Los Angeles" }, 14, null, { templateV2: true }).html as string;
    expect(html).toContain("could you reply with a few day-of details");
  });

  it("answers given at signing fill gaps in the deal for the two weeks email, deal values win", () => {
    const signed = sanitizeDayOfDetails({ arrival_time: "17:30", contact_name: "Jamie Lee", parking_notes: "Valet" });
    expect(mergeDayOfLogistics({ arrival_time: "16:00:00", venue_address: "1 Main St" }, signed)).toEqual({
      arrival_time: "16:00:00", venue_address: "1 Main St", on_site_contact_name: "Jamie Lee", parking_access: "Valet",
    });
    expect(mergeDayOfLogistics(null, signed)).toEqual({ arrival_time: "17:30", on_site_contact_name: "Jamie Lee", parking_access: "Valet" });
    expect(mergeDayOfLogistics({ parking_access: "Street" }, null)).toEqual({ parking_access: "Street" });
  });

  it("client text is HTML escaped in the two weeks email", () => {
    const html = anticipationEmail(inv, 14, { ...full, on_site_contact_name: "<b>Jamie</b> & Co", parking_access: '<script>alert("x")</script>' }, { templateV2: true }).html as string;
    expect(html).toContain("&lt;b&gt;Jamie&lt;/b&gt; &amp; Co");
    expect(html).not.toContain("<b>Jamie</b>");
    expect(html).not.toContain("<script>");
  });

  it("the v2 two weeks wording follows the house style", () => {
    const all = [twoWeeksDayOfParagraphsV2(full), twoWeeksDayOfParagraphsV2(null), twoWeeksDayOfParagraphsV2({ parking_access: "Valet" })]
      .flat(2).join(" ");
    expect(all).not.toMatch(DASHES);
    expect(all).not.toContain("!");
    expect(all).not.toMatch(/\$\d/);
  });

  it("the original template two weeks email is byte for byte what it was", () => {
    for (const l of [null, full, { arrival_time: "17:30:00" }, { on_site_contact_name: "Jamie Lee", on_site_contact_phone: "310 555 0100" }]) {
      const before = anticipationEmail(inv, 14, l).html;
      expect(anticipationEmail(inv, 14, l, {}).html).toBe(before);
      expect(anticipationEmail(inv, 14, l, { templateV2: false }).html).toBe(before);
      expect(anticipationEmail(inv, 14, l, { templateV2: null }).html).toBe(before);
      expect(before).not.toContain("Here are the day-of details");
    }
    // Scott's earlier approved wording, word for word.
    expect(twoWeeksLogisticsText(null)).toBe(
      "To make the evening seamless, could you send me a few details: what time I should arrive, who my contact on site will be (name and phone), the full venue address, and any notes on parking or load-in?",
    );
    expect(twoWeeksLogisticsText(full)).toBe(
      "I'll plan to arrive at 5:30 PM. Jamie Lee will be my contact on site, and I have 310 555 0100 if I need to reach them. I'll head to 743 S Lucerne Blvd, Los Angeles. For parking and load-in, I'll use Valet at the front. Please reply only if anything has changed.",
    );
    expect(anticipationEmail(inv, 14, full).html).toContain("Please reply only if anything has changed.</p>");
    // The day before email never changes with the template.
    expect(anticipationEmail(inv, 1, full, { templateV2: true }).html).toBe(anticipationEmail(inv, 1, full).html);
  });

  it("late booking catch-up uses the new subject and removes only the two weeks opening", () => {
    const standard = anticipationEmail(inv, 7, full, { lateBooking: true });
    expect(standard.subject).toBe("Your evening is almost here");
    expect(standard.html).not.toMatch(/two weeks/i);
    expect(standard.html).toContain(`<p>Hi Avery,</p>\n    <p>I'm looking forward to being there with you and your guests. When I'm in the room, my whole focus is on making people feel looked after, surprised, and completely present.</p>`);
    expect(standard.html).toContain("December 22");
    expect(standard.html).toContain("Tuesday, December 22 &nbsp;·&nbsp; 743 S Lucerne Blvd, Los Angeles");
    expect(standard.html).toContain("I'll plan to arrive at 5:30 PM.");
    expect(standard.html).toContain("Please let me know if there is anything I can do for you.");

    const v2 = anticipationEmail(inv, 7, full, { templateV2: true, lateBooking: true });
    expect(v2.subject).toBe("Your evening is almost here");
    expect(v2.html).not.toMatch(/two weeks/i);
    expect(v2.html).toContain("Here are the day-of details I have for your event:");
    expect(v2.html).toContain("Could you reply to confirm these are right, or send me any corrections?");
  });

  it("the normal 14 day and day before emails keep their original subjects and openings", () => {
    const normal = anticipationEmail(inv, 14, full);
    expect(normal.subject).toBe("Two weeks to go");
    expect(normal.html).toContain("<p>Your event is a little under two weeks away now, and I couldn't be more excited for it!</p>");
    expect(anticipationEmail(inv, 14, full, { lateBooking: false }).html).toBe(normal.html);

    const tomorrow = anticipationEmail(inv, 1, full);
    expect(tomorrow.subject).toBe("See you tomorrow");
    expect(tomorrow.html).toContain("<p>Tomorrow's the day, and I'm looking forward to it.</p>");
  });

  it("any miss while checking the template keeps the original wording", async () => {
    const db = (agreementRow: unknown, proposalRow: unknown, agreementError: unknown = null) => ({
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => table === "signed_agreements"
              ? { data: agreementRow, error: agreementError }
              : { data: proposalRow, error: null },
          }),
        }),
      }),
    });
    const miss = { templateV2: false, dayOf: null };
    expect(await invoiceDayOfContext(db(null, null), null)).toEqual(miss);
    expect(await invoiceDayOfContext(db(null, null), "a1")).toEqual(miss);
    expect(await invoiceDayOfContext(db({ proposal_id: "p1" }, { template_v2: false }), "a1")).toEqual(miss);
    expect(await invoiceDayOfContext(db({ proposal_id: "p1" }, { template_v2: null }), "a1")).toEqual(miss);
    expect(await invoiceDayOfContext(db({ proposal_id: "p1" }, null), "a1")).toEqual(miss);
    // A database without the new columns answers with an error.
    expect(await invoiceDayOfContext(db(null, { template_v2: true }, { message: "column does not exist" }), "a1")).toEqual(miss);
    expect(await invoiceDayOfContext({ from: () => { throw new Error("down"); } }, "a1")).toEqual(miss);
    expect(await invoiceDayOfContext(db({ proposal_id: "p1", day_of_arrival_time: "17:30", day_of_contact_name: "Jamie Lee" }, { template_v2: true }), "a1"))
      .toEqual({ templateV2: true, dayOf: { arrival_time: "17:30", contact_name: "Jamie Lee", contact_phone: null, parking_notes: null } });
  });
});

/* ------------------------------------------------------------------ */
describe("item 3: short notice holds on send", () => {
  it("event far away: the normal two day hold is unchanged", () => {
    expect(defaultHoldUntilIsoV2(NOW)).toBe("2026-12-10");
    expect(v2SendHoldUntilIso("June 19, 2027", NOW)).toBe("2026-12-10");
    expect(v2SendHoldUntilIso("2026-12-20", NOW)).toBe("2026-12-10");
  });

  it("never runs past the day before the event", () => {
    // Event 3 days out (December 11): held through December 10, the day before.
    expect(v2SendHoldUntilIso("2026-12-11", NOW)).toBe("2026-12-10");
    // Event 2 days out (December 10): the two day hold is cut to December 9.
    expect(v2SendHoldUntilIso("2026-12-10", NOW)).toBe("2026-12-09");
  });

  it("under 48 hours away: the hold ends on the event date itself", () => {
    expect(v2SendHoldUntilIso("2026-12-09", NOW)).toBe("2026-12-09");
    expect(v2SendHoldUntilIso("2026-12-08", NOW)).toBe("2026-12-08");
  });

  it("an unreadable or past date keeps the normal hold", () => {
    for (const bad of ["", null, undefined, "june", "2026-11-01"]) {
      expect(v2SendHoldUntilIso(bad as string | null, NOW)).toBe("2026-12-10");
    }
  });

  it("the email names the capped date, and the preview uses the same rule", () => {
    const msg = buildProposalSendMessage({ eventType: "Private Event", eventDate: "2026-12-10", now: NOW, templateV2: true });
    expect(msg).toContain("This date is held for you until December 9.");
    // A hold Scott already set is still what the email names.
    expect(buildProposalSendMessage({ eventType: "Private Event", eventDate: "2026-12-10", holdUntil: "2026-12-12", now: NOW, templateV2: true }))
      .toContain("This date is held for you until December 12.");
    expect(api).toContain("const newHoldUntil = isV2 ? v2SendHoldUntilIso(stored?.event_date, sendNow) : defaultHoldUntilIso(sendNow);");
    expect(api).toContain("holdUntil: stored?.hold_until || newHoldUntil");
  });

  it("the original template send is untouched: seven days, whatever the event date", () => {
    expect(defaultHoldUntilIso(NOW)).toBe("2026-12-15");
    for (const eventDate of ["2026-12-09", "2026-12-10", "June 19, 2027"]) {
      expect(buildProposalSendMessage({ eventType: "Wedding", eventDate, now: NOW }))
        .toContain("Your date is held for seven days, through December 15.");
      expect(buildProposalSendMessage({ eventType: "Wedding", eventDate, now: NOW, templateV2: false }))
        .toContain("Your date is held for seven days, through December 15.");
    }
  });

  it("pauses follow-ups at send when a v2 event is 7 days away or less, and only then", () => {
    expect(api).toContain("const pauseFollowups = isV2 && isShortNoticeEvent(stored?.event_date, sendNow);");
    expect(api).toContain('if (pauseFollowups) {\n          await supabase.from("proposals").update({ followup_paused: true }).eq("id", id);');
    expect(isShortNoticeEvent("2026-12-15", NOW)).toBe(true);
    expect(isShortNoticeEvent("2026-12-16", NOW)).toBe(false);
    // Nothing in the send action ever switches the pause off.
    const send = api.slice(api.indexOf('if (action === "send" && req.method === "POST")'));
    expect(send).not.toContain("followup_paused: false");
  });

  const eventEnd = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d + 1, 8);
  const sent = (daysAgo: number, now: number): ScheduleProposal => ({
    recipient_email: "avery@example.com",
    sent_at: new Date(now - daysAgo * 864e5).toISOString(),
    followup_step: 0,
    last_followup_at: null,
    followup_paused: false,
    hold_until: null,
    event_end_ms: null,
  });

  it("safeguard: a v2 nudge never goes out on or after the event date", () => {
    const run = (iso: string) => new Date(iso).getTime(); // the daily run, 16:00 UTC
    const dec10 = eventEnd(2026, 12, 10);
    // The day before the event: still allowed.
    expect(proposalFollowupDue({ ...sent(3, run("2026-12-09T16:00:00Z")), template_v2: true, event_end_ms: dec10 }, run("2026-12-09T16:00:00Z"))).toBe(1);
    // On the event date: skipped.
    expect(proposalFollowupDue({ ...sent(3, run("2026-12-10T16:00:00Z")), template_v2: true, event_end_ms: dec10 }, run("2026-12-10T16:00:00Z"))).toBeNull();
    // After it: skipped.
    expect(proposalFollowupDue({ ...sent(3, run("2026-12-11T16:00:00Z")), template_v2: true, event_end_ms: dec10 }, run("2026-12-11T16:00:00Z"))).toBeNull();
    // No readable event date: the normal rhythm.
    expect(proposalFollowupDue({ ...sent(3, run("2026-12-10T16:00:00Z")), template_v2: true }, run("2026-12-10T16:00:00Z"))).toBe(1);
    // Paused proposals never send.
    expect(proposalFollowupDue({ ...sent(3, run("2026-12-09T16:00:00Z")), template_v2: true, followup_paused: true, event_end_ms: dec10 }, run("2026-12-09T16:00:00Z"))).toBeNull();
  });

  it("the original template nudges behave exactly as before, event day included", () => {
    const now = new Date("2026-12-10T16:00:00Z").getTime();
    const dec10 = eventEnd(2026, 12, 10);
    for (const template_v2 of [false, null, undefined]) {
      expect(proposalFollowupDue({ ...sent(3, now), template_v2, event_end_ms: dec10 }, now)).toBe(1);
    }
    // Once the event day is over, nobody is nudged, as always.
    const after = new Date("2026-12-11T16:00:00Z").getTime();
    expect(proposalFollowupDue({ ...sent(3, after), event_end_ms: dec10 }, after)).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
describe("item 4: one source for the payment timing", () => {
  it("the v2 FAQ default reads as approved", () => {
    expect(V2_RESERVE_FAQ_ANSWER).toBe(
      "A 50% deposit holds your date and locks the booking, or you can pay in full. With the deposit, the remaining 50% is due the day before the show. Two weeks before, we hop on a final call to walk through the night together.",
    );
    expect(V2_RESERVE_FAQ_ANSWER).not.toMatch(DASHES);
  });

  it("the agreement line and the FAQ answer are built from the same words", () => {
    expect(V2_PAYMENT_TIMING).toEqual({ deposit: "50% deposit", remainder: "remaining 50%", balanceDue: "the day before the" });
    expect(V2_PAYMENT_LINE).toContain(v2BalanceDueClause("performance", "no later than "));
    expect(V2_RESERVE_FAQ_ANSWER).toContain(v2BalanceDueClause("show"));
    for (const word of Object.values(V2_PAYMENT_TIMING)) {
      expect(V2_PAYMENT_LINE).toContain(word);
      expect(V2_RESERVE_FAQ_ANSWER).toContain(word);
    }
    // Both are template strings over the shared source, never retyped.
    const terms = read("supabase/functions/_shared/agreement-terms.ts");
    const line = (name: string) => terms.slice(terms.indexOf(`export const ${name} =`), terms.indexOf(";", terms.indexOf(`export const ${name} =`)));
    for (const name of ["V2_PAYMENT_LINE", "V2_RESERVE_FAQ_ANSWER"]) {
      expect(line(name)).toContain("${V2_PAYMENT_TIMING.deposit}");
      expect(line(name)).toContain("${v2BalanceDueClause(");
      expect(line(name)).not.toMatch(/remaining 50%|day before/);
    }
    // The v2 answer is typed nowhere else in the site or the editor.
    for (const file of ["src/data/proposalAssets.ts", "src/pages/ProposalTemplate.tsx", "src/pages/AdminProposals.tsx"]) {
      expect(read(file)).not.toContain("or you can pay in full");
    }
  });

  it("new v2 proposals start with the shared answer", () => {
    const answer = (faqs: { q: string; a: string }[]) => faqs.find((f) => f.q === RESERVE_FAQ_QUESTION)?.a;
    expect(answer(V2_DEFAULT_PROPOSAL_FAQS)).toBe(V2_RESERVE_FAQ_ANSWER);
    expect(answer(NEW_PROPOSAL_V2_DEFAULTS.faqs)).toBe(V2_RESERVE_FAQ_ANSWER);
    expect(NEW_PROPOSAL_V2_DEFAULTS.template_v2).toBe(true);
    for (const tpl of Object.values(PROPOSAL_TEMPLATES)) {
      expect(answer(v2DefaultFaqs(tpl.faqs))).toBe(V2_RESERVE_FAQ_ANSWER);
    }
    // Only that one answer differs from the standard defaults.
    V2_DEFAULT_PROPOSAL_FAQS.forEach((f, i) => {
      expect(f.q).toBe(DEFAULT_PROPOSAL.faqs[i].q);
      if (f.q !== RESERVE_FAQ_QUESTION) expect(f.a).toBe(DEFAULT_PROPOSAL.faqs[i].a);
    });
  });

  it("the original template FAQ default is byte for byte as it was", () => {
    const old = "A 50% deposit holds your date. The remaining 50% is due before the performance. Two weeks before, we hop on a final call to walk through the night together.";
    expect(STANDARD_RESERVE_FAQ_ANSWER).toBe(old);
    expect(DEFAULT_PROPOSAL.faqs.find((f) => f.q === RESERVE_FAQ_QUESTION)?.a).toBe(old);
    for (const tpl of Object.values(PROPOSAL_TEMPLATES)) {
      expect(tpl.faqs.find((f) => f.q === RESERVE_FAQ_QUESTION)?.a).toBe(old);
    }
    expect(read("src/data/proposalAssets.ts")).toContain(`{ q: "What happens after I reserve the date?", a: "${old}" },`);
    expect(read("src/pages/ProposalTemplate.tsx")).toContain(`{ q: "What happens after I reserve the date?", a: "${old}" },`);
    // Building the v2 defaults never changes the standard ones.
    v2DefaultFaqs(DEFAULT_PROPOSAL.faqs);
    expect(DEFAULT_PROPOSAL.faqs.find((f) => f.q === RESERVE_FAQ_QUESTION)?.a).toBe(old);
  });

  it("an answer Scott has edited is never swapped", () => {
    const edited = [{ q: RESERVE_FAQ_QUESTION, a: "We will talk it through on a call." }];
    expect(v2DefaultFaqs(edited)).toEqual(edited);
    expect(standardDefaultFaqs(edited)).toEqual(edited);
    expect(standardDefaultFaqs(v2DefaultFaqs(DEFAULT_PROPOSAL.faqs))).toEqual(DEFAULT_PROPOSAL.faqs);
  });

  it("stored FAQs are never rewritten when a proposal is shown", () => {
    const page = read("src/pages/ProposalTemplate.tsx");
    const view = page.slice(page.indexOf("export const ProposalView ="));
    expect(view).not.toContain("v2DefaultFaqs");
    expect(view).not.toContain("V2_RESERVE_FAQ_ANSWER");
    expect(api).not.toContain("v2DefaultFaqs");
  });
});
