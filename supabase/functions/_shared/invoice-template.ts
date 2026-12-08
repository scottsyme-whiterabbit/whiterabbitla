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

/** Wording switches for invoices that came from a template v2 proposal. Default is the standard wording. */
export type InvoiceWording = { templateV2?: boolean | null };

/** "is due ..." in the 7 and 2 day balance reminders. */
export const balanceReminderDuePhrase = (w: InvoiceWording = {}): string =>
  w.templateV2 === true ? "the day before the performance" : "before the performance";

/** "leaving a balance of $X ..." in the deposit receipt. */
export const receiptBalanceDuePhrase = (w: InvoiceWording = {}): string =>
  w.templateV2 === true ? "due the day before the show" : "due before the event";
