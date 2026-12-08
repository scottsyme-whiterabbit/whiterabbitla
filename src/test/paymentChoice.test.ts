import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PAYMENT_CHOICES,
  amountDueCents,
  balanceAfterFirstPaymentCents,
  choiceFromDepositPercent,
  clientPaymentChoiceButton,
  clientPaymentChoiceParagraphHtml,
  depositPercentFor,
  isFullPaymentPercent,
  ownerPaymentChoiceLine,
  paymentChoiceLabel,
  reservationPaymentDisplay,
  resolvePaymentChoice,
} from "../../supabase/functions/_shared/payment-choice";
import { parsePriceToCents } from "../../supabase/functions/_shared/price-cents";
import { publicReservation, publicSignResponse } from "../../supabase/functions/proposals-api/public-response";

const read = (p: string) => readFileSync(p, "utf8");
const DASHES = /[\u2013\u2014]/;

describe("amounts", () => {
  it("the 50% deposit on $2,000 is $1,000 and on $3,000 is $1,500", () => {
    expect(amountDueCents(200000, "deposit")).toBe(100000);
    expect(amountDueCents(300000, "deposit")).toBe(150000);
    expect(balanceAfterFirstPaymentCents(300000, "deposit")).toBe(150000);
  });

  it("pay in full is the whole stored price with nothing left over", () => {
    expect(amountDueCents(200000, "full")).toBe(200000);
    expect(amountDueCents(300000, "full")).toBe(300000);
    expect(balanceAfterFirstPaymentCents(300000, "full")).toBe(0);
  });

  it("amounts come from the stored tier price text", () => {
    expect(amountDueCents(parsePriceToCents("$2,000")!, "deposit")).toBe(100000);
    expect(amountDueCents(parsePriceToCents("$3,000")!, "full")).toBe(300000);
    expect(parsePriceToCents("Custom")).toBeNull();
  });

  it("stores 50 for the deposit and 100 for pay in full", () => {
    expect(depositPercentFor("deposit")).toBe(50);
    expect(depositPercentFor("full")).toBe(100);
    expect(choiceFromDepositPercent(100)).toBe("full");
    expect(choiceFromDepositPercent(50)).toBe("deposit");
  });

  it("past invoice values 0 and 50 are never read as a pay in full choice", () => {
    expect(isFullPaymentPercent(0)).toBe(false);
    expect(isFullPaymentPercent(50)).toBe(false);
    expect(isFullPaymentPercent(null)).toBe(false);
    expect(isFullPaymentPercent("100")).toBe(false);
    expect(choiceFromDepositPercent(0)).toBe("deposit");
  });
});

describe("allow list", () => {
  it("allows exactly deposit and full", () => {
    expect([...PAYMENT_CHOICES]).toEqual(["deposit", "full"]);
    expect(resolvePaymentChoice("deposit", true)).toEqual({ ok: true, choice: "deposit", explicit: true });
    expect(resolvePaymentChoice("full", true)).toEqual({ ok: true, choice: "full", explicit: true });
  });

  it("refuses anything else on a v2 proposal", () => {
    for (const bad of ["FULL", "full ", "100", "free", "none", 100, 0, true, {}, [], ["full"], { choice: "full" }]) {
      expect(resolvePaymentChoice(bad, true)).toEqual({ ok: false, error: "Please choose a payment option." });
    }
  });
});

describe("default and v2 gating", () => {
  it("a missing or blank field is the 50% deposit, not marked as chosen", () => {
    for (const missing of [undefined, null, ""]) {
      expect(resolvePaymentChoice(missing, true)).toEqual({ ok: true, choice: "deposit", explicit: false });
    }
  });

  it("a proposal that is not v2 always gets the 50% deposit, whatever is posted", () => {
    for (const v2 of [false, null, undefined, "true", 1]) {
      for (const raw of [undefined, "full", "deposit", "garbage", 100]) {
        expect(resolvePaymentChoice(raw, v2)).toEqual({ ok: true, choice: "deposit", explicit: false });
      }
    }
  });

  it("the reserved state keeps exactly three fields unless the proposal is v2", () => {
    const agreement = { tier_name: "Two Hours", event_start_time: "19:00" };
    const full = [{ status: "open", deposit_percent: 100 }];
    expect(publicReservation(agreement, full)).toEqual({ tier_name: "Two Hours", start_time: "19:00", deposit_paid: false });
    expect(publicReservation(agreement, full, { templateV2: false })).toEqual({ tier_name: "Two Hours", start_time: "19:00", deposit_paid: false });
  });

  it("the v2 reserved state names the choice and never an amount or token", () => {
    const agreement = { tier_name: "Two Hours", event_start_time: "19:00", client_email: "x@y.com" };
    const r = publicReservation(agreement, [{ status: "open", deposit_percent: 100, total_cents: 200000, pay_token: "tok" }], { templateV2: true });
    expect(r).toEqual({ tier_name: "Two Hours", start_time: "19:00", deposit_paid: false, payment_choice: "full", paid_in_full: false });
    expect(publicReservation(agreement, [{ status: "open", deposit_percent: 50 }], { templateV2: true }))
      .toMatchObject({ payment_choice: "deposit", paid_in_full: false });
    expect(publicReservation(agreement, [{ status: "paid", deposit_percent: 100 }], { templateV2: true }))
      .toMatchObject({ payment_choice: "full", paid_in_full: true, deposit_paid: true });
    expect(publicReservation(agreement, [{ status: "void", deposit_percent: 100 }], { templateV2: true }))
      .toMatchObject({ payment_choice: "deposit", paid_in_full: false });
  });

  it("the sign response passes the choice through only when it is given", () => {
    const base = { pay_token: "t", total_cents: 200000, deposit_cents: 100000, pay_url: "u" };
    expect(publicSignResponse(base)).toEqual(base);
    expect(publicSignResponse({ ...base, payment_choice: "full", due_cents: 200000, client_email: "x" }))
      .toEqual({ ...base, payment_choice: "full", due_cents: 200000 });
  });
});

describe("wording", () => {
  it("sign form labels", () => {
    expect(paymentChoiceLabel(200000, "deposit")).toBe("Pay the 50% deposit ($1,000) now, balance due the day before the show.");
    expect(paymentChoiceLabel(200000, "full")).toBe("Pay in full ($2,000) now.");
    expect(paymentChoiceLabel(300000, "deposit")).toContain("($1,500)");
  });

  it("owner alert line names the option and the amount", () => {
    expect(ownerPaymentChoiceLine(300000, "full")).toBe("Payment choice: pay in full, $3,000 due now");
    expect(ownerPaymentChoiceLine(200000, "deposit"))
      .toBe("Payment choice: 50% deposit, $1,000 due now, balance of $1,000 due the day before the show");
  });

  it("client confirmation paragraph and button follow the choice", () => {
    expect(clientPaymentChoiceParagraphHtml(300000, "full")).toContain("pay in full, <strong>$3,000</strong>");
    expect(clientPaymentChoiceParagraphHtml(300000, "full")).not.toContain("deposit");
    expect(clientPaymentChoiceParagraphHtml(200000, "deposit")).toContain("50% deposit of <strong>$1,000</strong>");
    expect(clientPaymentChoiceParagraphHtml(200000, "deposit")).toContain("balance of <strong>$1,000</strong>");
    expect(clientPaymentChoiceButton("full")).toBe("Pay in Full");
    expect(clientPaymentChoiceButton("deposit")).toBe("Reserve Your Date");
  });

  it("reserved page line for each state", () => {
    expect(reservationPaymentDisplay({ payment_choice: "full", deposit_paid: false, paid_in_full: false }, 300000))
      .toEqual({ label: "Pay in full", note: "The full amount of $3,000 is due. The payment link is in your confirmation email." });
    expect(reservationPaymentDisplay({ payment_choice: "full", deposit_paid: true, paid_in_full: true }, 300000).label).toBe("Paid in full");
    expect(reservationPaymentDisplay({ payment_choice: "deposit", deposit_paid: false, paid_in_full: false }, 200000))
      .toEqual({ label: "50% deposit", note: "Your deposit of $1,000 is still due, with the balance of $1,000 due the day before the show. The payment link is in your confirmation email." });
    expect(reservationPaymentDisplay({ payment_choice: "deposit", deposit_paid: true, paid_in_full: false }, 200000).note)
      .toBe("Your deposit is received. The balance of $1,000 is due the day before the show.");
    expect(reservationPaymentDisplay({ deposit_paid: false }, null).note).not.toContain("$");
  });

  it("no em or en dashes in any new customer wording", () => {
    const all = [
      paymentChoiceLabel(200000, "deposit"), paymentChoiceLabel(200000, "full"),
      clientPaymentChoiceParagraphHtml(200000, "deposit"), clientPaymentChoiceParagraphHtml(200000, "full"),
      clientPaymentChoiceButton("full"),
      ...[true, false].flatMap((paid) => (["deposit", "full"] as const).flatMap((c) => {
        const d = reservationPaymentDisplay({ payment_choice: c, deposit_paid: paid, paid_in_full: paid && c === "full" }, 200000);
        return [d.label, d.note];
      })),
    ];
    for (const s of all) expect(s).not.toMatch(DASHES);
    expect(read("supabase/functions/_shared/payment-choice.ts")).not.toMatch(DASHES);
  });
});

describe("the sign action and the sign form", () => {
  const api = read("supabase/functions/proposals-api/index.ts");
  const modal = read("src/components/SignAgreementModal.tsx");

  it("the invoice percent comes from the validated choice, never a posted amount", () => {
    expect(api).toContain("const pay = resolvePaymentChoice(payment_choice, signIsV2);");
    expect(api).toContain("if (!pay.ok) return json({ error: pay.error }, 400);");
    expect(api).toContain("deposit_percent: depositPercentFor(pay.choice),");
    expect(api).toContain("const authoritativeCents = matchedTier ? parsePriceToCents(matchedTier.price) : null;");
    expect(api).not.toMatch(/body\??\.(amount|due_cents|total_cents|deposit_percent)/);
  });

  it("the choice is validated before the agreement is written", () => {
    expect(api.indexOf("resolvePaymentChoice(payment_choice, signIsV2)"))
      .toBeLessThan(api.indexOf('from("signed_agreements").insert('));
  });

  it("old wording is still in place for signings without a chosen option", () => {
    expect(api).toContain("Reserve your date with the 50% deposit of <strong>${money(depositCents(inv))}</strong>, or settle the full <strong>${money(inv.total_cents)}</strong> now, whichever you prefer.");
    expect(api).toContain('chosen ? clientPaymentChoiceButton(chosen) : "Reserve Your Date"');
    expect(api).toContain("const chosenPayment: PaymentChoice | null = pay.explicit ? pay.choice : null;");
  });

  it("the form shows and posts the choice only for a v2 proposal", () => {
    expect(modal).toContain("const offersPaymentChoice = proposal.template_v2 === true && !!tierCents;");
    expect(modal).toContain("...(offersPaymentChoice ? { payment_choice: paymentChoice } : {}),");
    expect(modal).toContain("useState<PaymentChoice>(DEFAULT_PAYMENT_CHOICE)");
    expect(modal).toContain("Reserve with 50% deposit, {money(payInfo.deposit_cents ?? 0)}");
  });
});
