import { type DayOfDetails, dayOfFromAgreement } from "./day-of-logistics.ts";
// Read only lookup: did this invoice come from a template v2 proposal?
// Any miss or error answers false, so the standard wording is always the fallback.
// deno-lint-ignore no-explicit-any
export async function invoiceIsTemplateV2(supabase: any, agreementId: string | null | undefined): Promise<boolean> {
  if (!agreementId) return false;
  try {
    const { data: ag } = await supabase
      .from("signed_agreements").select("proposal_id").eq("id", agreementId).maybeSingle();
    if (!ag?.proposal_id) return false;
    const { data: p } = await supabase
      .from("proposals").select("template_v2").eq("id", ag.proposal_id).maybeSingle();
    return p?.template_v2 === true;
  } catch {
    return false;
  }
}

/**
 * Read only, for the "Two weeks to go" email: is this invoice from a template
 * v2 proposal, and what day-of answers did the client give at signing? Any
 * miss or error answers "not v2", so the standard wording is the fallback.
 */
// deno-lint-ignore no-explicit-any
export async function invoiceDayOfContext(supabase: any, agreementId: string | null | undefined): Promise<{ templateV2: boolean; dayOf: DayOfDetails | null }> {
  const miss = { templateV2: false, dayOf: null };
  if (!agreementId) return miss;
  try {
    const { data: ag, error } = await supabase
      .from("signed_agreements")
      .select("proposal_id, day_of_arrival_time, day_of_contact_name, day_of_contact_phone, day_of_parking_notes")
      .eq("id", agreementId).maybeSingle();
    if (error || !ag?.proposal_id) return miss;
    const { data: p } = await supabase
      .from("proposals").select("template_v2").eq("id", ag.proposal_id).maybeSingle();
    if (p?.template_v2 !== true) return miss;
    return { templateV2: true, dayOf: dayOfFromAgreement(ag) };
  } catch {
    return miss;
  }
}

/** Wording switches for invoices that came from a template v2 proposal. Default is the standard wording. */
export type InvoiceWording = { templateV2?: boolean | null };

/** "is due ..." in the 7 and 2 day balance reminders. */
export const balanceReminderDuePhrase = (w: InvoiceWording = {}): string =>
  w.templateV2 === true ? "the day before the performance" : "before the performance";

/** "leaving a balance of $X ..." in the deposit receipt. */
export const receiptBalanceDuePhrase = (w: InvoiceWording = {}): string =>
  w.templateV2 === true ? "due the day before the show" : "due before the event";
