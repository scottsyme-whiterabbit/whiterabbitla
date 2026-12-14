// Booking gate: the one rule for when a deal may be Booked or Completed.
// Booked needs a signed agreement AND a paid deposit, or Scott's written
// override. Completed may only follow Booked. Pure rules plus two small reads;
// nothing here sends email or changes a deal.

export const OVERRIDE_REASON_MAX = 240;
export const BOOKING_REFUSAL_CODE = "booking_requires_override";
export const NEEDS_CONFIRMATION_NOTE = "Deposit paid but no signed agreement; booking needs Scott's confirmation";
const PAID_DEPOSIT_STATUSES = ["deposit_paid", "paid"];

type InvoiceLike = { status?: string | null; deposit_paid_at?: string | null; amount_paid_cents?: number | null };
type DealLike = { id?: string | null; booking_override_reason?: string | null };

/** A deposit counts only on a deposit_paid or paid invoice that shows money or a paid date. */
export function invoiceHasPaidDeposit(inv: InvoiceLike): boolean {
  return PAID_DEPOSIT_STATUSES.includes(String(inv.status || ""))
    && (inv.deposit_paid_at != null || Number(inv.amount_paid_cents || 0) > 0);
}

/** What is on file for a deal. Throws on a read error so callers fail closed. */
// deno-lint-ignore no-explicit-any
export async function bookingEvidence(supabase: any, dealId: string): Promise<{ signed: boolean; paid: boolean }> {
  const [agreements, invoices] = await Promise.all([
    supabase.from("signed_agreements").select("id").eq("deal_id", dealId).limit(1),
    supabase.from("event_invoices").select("status, deposit_paid_at, amount_paid_cents")
      .eq("deal_id", dealId).in("status", PAID_DEPOSIT_STATUSES),
  ]);
  if (agreements.error || invoices.error) throw agreements.error || invoices.error;
  return {
    signed: (agreements.data || []).length > 0,
    paid: (invoices.data || []).some(invoiceHasPaidDeposit),
  };
}

// deno-lint-ignore no-explicit-any
export async function dealIsSignedAndPaid(supabase: any, dealId: string): Promise<boolean> {
  const { signed, paid } = await bookingEvidence(supabase, dealId);
  return signed && paid;
}

export function dealIsOverridden(deal: DealLike | null | undefined): boolean {
  return typeof deal?.booking_override_reason === "string" && deal.booking_override_reason.trim().length > 0;
}

// deno-lint-ignore no-explicit-any
export async function dealIsBookable(supabase: any, deal: DealLike | null | undefined): Promise<boolean> {
  if (dealIsOverridden(deal)) return true;
  if (!deal?.id) return false;
  return await dealIsSignedAndPaid(supabase, deal.id);
}

/** Trims the reason Scott typed. Blank means none; over the limit is an error. */
export function parseOverrideReason(input: unknown): { reason: string | null; error: string | null } {
  if (typeof input !== "string" || !input.trim()) return { reason: null, error: null };
  const reason = input.trim();
  if (reason.length > OVERRIDE_REASON_MAX) {
    return { reason: null, error: `The override reason must be ${OVERRIDE_REASON_MAX} characters or fewer.` };
  }
  return { reason, error: null };
}

export type StageGate = { allowed: boolean; usesOverride: boolean; error: string | null };

/**
 * Decides a stage write. `from` is the deal's current stage (null for a new
 * deal). `bookable` is signed and paid, or already overridden.
 */
export function stageGate(input: { from: string | null | undefined; to: unknown; bookable: boolean; hasOverrideReason: boolean }): StageGate {
  const { from, to, bookable, hasOverrideReason } = input;
  const ok = (usesOverride = false): StageGate => ({ allowed: true, usesOverride, error: null });
  if (to === "booked") {
    if (from === "booked" || bookable) return ok();
    if (hasOverrideReason) return ok(true);
    return { allowed: false, usesOverride: false, error: "Booked needs a signed agreement and a paid deposit, or your written override reason." };
  }
  if (to === "completed") {
    if (from === "booked" || from === "completed") return ok();
    if (hasOverrideReason) return ok(true);
    return { allowed: false, usesOverride: false, error: "Completed can only follow Booked. Add your written override reason to complete this deal anyway." };
  }
  return ok();
}
