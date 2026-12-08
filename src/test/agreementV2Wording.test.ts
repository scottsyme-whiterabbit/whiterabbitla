import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAgreement } from "@/components/SignAgreementModal";
import {
  applyAgreementTerms,
  applyV2PaymentWording,
  STANDARD_DEPOSIT_LINE,
  STANDARD_ACKNOWLEDGEMENT_LINE,
  V2_PAYMENT_LINE,
  V2_ACKNOWLEDGEMENT_LINE,
} from "../../supabase/functions/_shared/agreement-terms";

const base = () =>
  buildAgreement({
    clientName: "Avery Sample",
    clientEmail: "avery@example.com",
    tier: { name: "Two Hours", price: "$2,000", items: ["Two hours of close up magic"] } as any,
    proposal: { event_date: "June 5, 2027", event_type: "Wedding" } as any,
    signedDate: "December 8, 2026",
    arrivalTime: "30 minutes before show time",
    performanceTime: "7:30 PM",
    eventLocation: "Los Angeles",
  });

describe("agreement payment wording", () => {
  it("old template agreement keeps its deposit wording exactly", () => {
    const text = base();
    expect(text).toContain(
      "- A 50% deposit is due upon receipt to lock the date. The remaining 50% is due before the performance, unless otherwise agreed upon in writing.",
    );
    expect(text).toContain(
      "By paying the deposit invoice, the client acknowledges and agrees to the terms outlined in this agreement.",
    );
    expect(applyAgreementTerms(text, {})).toBe(text);
    expect(applyAgreementTerms(text, { template_v2: false })).toBe(text);
    expect(applyAgreementTerms(text, { template_v2: null })).toBe(text);
  });

  it("template v2 agreement does not assume a deposit", () => {
    const text = applyAgreementTerms(base(), { template_v2: true });
    expect(text).toContain(
      "Payment is due upon receipt, either the 50% deposit or the full amount, as selected.",
    );
    expect(text).toContain("By paying the invoice, the client acknowledges and agrees");
    expect(text).not.toContain("A 50% deposit is due upon receipt");
    expect(text).not.toContain("By paying the deposit invoice");
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });

  it("changes only the two payment lines", () => {
    const before = base();
    const after = applyAgreementTerms(before, { template_v2: true });
    const expected = before
      .replace(STANDARD_DEPOSIT_LINE, V2_PAYMENT_LINE)
      .replace(STANDARD_ACKNOWLEDGEMENT_LINE, V2_ACKNOWLEDGEMENT_LINE);
    expect(after).toBe(expected);
    expect(after.split("\n").length).toBe(before.split("\n").length);
  });

  it("is safe to apply twice, so the page and the server agree", () => {
    const once = applyV2PaymentWording(base());
    expect(applyV2PaymentWording(once)).toBe(once);
    expect(applyAgreementTerms(once, { template_v2: true })).toBe(once);
  });

  it("works together with special terms and the photography opt out", () => {
    const text = applyAgreementTerms(base(), {
      template_v2: true, omit_photography: true, special_terms: "Load in through the side gate.",
    });
    expect(text).toContain(V2_PAYMENT_LINE);
    expect(text).toContain("Additional Terms Agreed:\nLoad in through the side gate.");
    expect(text).not.toContain("Photography and Video:");
  });

  const api = readFileSync(resolve(__dirname, "../../supabase/functions/proposals-api/index.ts"), "utf8");
  const modal = readFileSync(resolve(__dirname, "../components/SignAgreementModal.tsx"), "utf8");

  it("the server rewrites the stored and emailed agreement for v2 only", () => {
    expect(api).toMatch(/if \(signIsV2 && typeof agreement_text === "string"\) \{\s*agreement_text = applyV2PaymentWording\(agreement_text\);/);
    expect(modal).toContain("template_v2: proposal.template_v2 === true");
  });

  it("client confirmation emails after signing carry no em or en dashes", () => {
    const start = api.indexOf("function agreementInvoiceEmail(");
    const fn = api.slice(start, api.indexOf("\n}\n", start));
    expect(fn).not.toMatch(/[\u2013\u2014]/);
    expect(fn).toContain("This is everything in one place, your reservation, your invoice, and a copy of the agreement for your records.");
    expect(fn).toContain("now, whichever you prefer.");
    expect(fn).toContain("Agreement & Reservation Invoice, ${inv.tier_name");
    const fbStart = api.indexOf("Your White Rabbit LA agreement, ${tier_name}");
    expect(fbStart).toBeGreaterThan(0);
    const fallback = api.slice(fbStart, api.indexOf("gatedResendFetch", fbStart) > 0 ? fbStart + 900 : fbStart + 900);
    expect(fallback).toContain("That is what holds the date.");
  });
});
