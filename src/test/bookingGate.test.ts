import { describe, it, expect } from "vitest";
import {
  dealIsBookable, dealIsOverridden, dealIsSignedAndPaid, invoiceHasPaidDeposit, parseOverrideReason, stageGate,
} from "../../supabase/functions/_shared/booking-gate";

// Minimal stand-in for the two reads the gate makes.
const db = (agreements: unknown[], invoices: unknown[]) => ({
  from: (table: string) => {
    const result = { data: table === "signed_agreements" ? agreements : invoices, error: null };
    const q: any = { select: () => q, eq: () => q, in: () => q, limit: () => q, then: (ok: any) => Promise.resolve(result).then(ok) };
    return q;
  },
});
const paidDeposit = { status: "deposit_paid", deposit_paid_at: "2026-11-02T00:00:00Z", amount_paid_cents: 100000 };

describe("booking gate", () => {
  it("a deposit counts only on a deposit_paid or paid invoice with a paid date or money received", () => {
    expect(invoiceHasPaidDeposit(paidDeposit)).toBe(true);
    expect(invoiceHasPaidDeposit({ status: "paid", deposit_paid_at: null, amount_paid_cents: 200000 })).toBe(true);
    expect(invoiceHasPaidDeposit({ status: "open", deposit_paid_at: null, amount_paid_cents: 200000 })).toBe(false);
    expect(invoiceHasPaidDeposit({ status: "deposit_paid", deposit_paid_at: null, amount_paid_cents: 0 })).toBe(false);
  });

  it("signed and paid needs BOTH the agreement and the paid deposit", async () => {
    expect(await dealIsSignedAndPaid(db([{ id: "a" }], [paidDeposit]), "d")).toBe(true);
    expect(await dealIsSignedAndPaid(db([{ id: "a" }], []), "d")).toBe(false);
    expect(await dealIsSignedAndPaid(db([], [paidDeposit]), "d")).toBe(false);
  });

  it("a written override reason makes a deal bookable without signature or payment", async () => {
    expect(dealIsOverridden({ booking_override_reason: "Paid by check at the venue" })).toBe(true);
    expect(dealIsOverridden({ booking_override_reason: "   " })).toBe(false);
    expect(dealIsOverridden({ booking_override_reason: null })).toBe(false);
    expect(await dealIsBookable(db([], []), { id: "d", booking_override_reason: "Longtime client" })).toBe(true);
    expect(await dealIsBookable(db([], []), { id: "d", booking_override_reason: null })).toBe(false);
  });

  it("an override reason is at most 240 characters", () => {
    expect(parseOverrideReason("x".repeat(240)).reason).toHaveLength(240);
    expect(parseOverrideReason("x".repeat(241)).error).toMatch(/240/);
    expect(parseOverrideReason("  ")).toEqual({ reason: null, error: null });
  });

  it("moving into booked is refused without signed and paid or an override", () => {
    expect(stageGate({ from: "contacted", to: "booked", bookable: false, hasOverrideReason: false }).allowed).toBe(false);
    expect(stageGate({ from: null, to: "booked", bookable: false, hasOverrideReason: false }).allowed).toBe(false);
    expect(stageGate({ from: "proposal_sent", to: "booked", bookable: true, hasOverrideReason: false })).toMatchObject({ allowed: true, usesOverride: false });
    expect(stageGate({ from: "contacted", to: "booked", bookable: false, hasOverrideReason: true })).toMatchObject({ allowed: true, usesOverride: true });
  });

  it("a deal that is already booked can still be edited", () => {
    expect(stageGate({ from: "booked", to: "booked", bookable: false, hasOverrideReason: false }).allowed).toBe(true);
  });

  it("completed may only follow booked, unless Scott overrides", () => {
    expect(stageGate({ from: "booked", to: "completed", bookable: false, hasOverrideReason: false }).allowed).toBe(true);
    expect(stageGate({ from: "completed", to: "completed", bookable: false, hasOverrideReason: false }).allowed).toBe(true);
    for (const from of ["new", "contacted", "proposal_sent", "negotiating", "on_hold", "lost", null]) {
      expect(stageGate({ from, to: "completed", bookable: true, hasOverrideReason: false }).allowed).toBe(false);
    }
    expect(stageGate({ from: "contacted", to: "completed", bookable: false, hasOverrideReason: true })).toMatchObject({ allowed: true, usesOverride: true });
  });

  it("other stage changes are never gated", () => {
    expect(stageGate({ from: "new", to: "contacted", bookable: false, hasOverrideReason: false }).allowed).toBe(true);
    expect(stageGate({ from: "booked", to: "lost", bookable: false, hasOverrideReason: false }).allowed).toBe(true);
  });
});
