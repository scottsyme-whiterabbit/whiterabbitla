// Pure helpers shared by the proposal page (preview) and proposals-api (signing),
// so the client is shown exactly the terms the server records. No runtime imports.

export interface AgreementTermOptions {
  omit_photography?: boolean | null;
  special_terms?: string | null;
  /** Template v2 proposals offer pay in full, so the payment lines must not assume a deposit. */
  template_v2?: boolean | null;
}

// Payment wording. The standard lines stay word for word for every proposal
// that is not template v2; v2 swaps them because the client may pay in full.
export const STANDARD_DEPOSIT_LINE =
  "- A 50% deposit is due upon receipt to lock the date. The remaining 50% is due before the performance, unless otherwise agreed upon in writing.";
export const V2_PAYMENT_LINE =
  "- Payment is due upon receipt, either the 50% deposit or the full amount, as selected. If the 50% deposit is selected, the remaining 50% is due no later than the day before the performance, unless otherwise agreed upon in writing.";
export const STANDARD_ACKNOWLEDGEMENT_LINE =
  "By paying the deposit invoice, the client acknowledges and agrees to the terms outlined in this agreement.";
export const V2_ACKNOWLEDGEMENT_LINE =
  "By paying the invoice, the client acknowledges and agrees to the terms outlined in this agreement.";

/** Swap the two deposit only lines for the v2 wording. Safe to run twice. */
export const applyV2PaymentWording = (text: string): string =>
  text
    .replace(STANDARD_DEPOSIT_LINE, () => V2_PAYMENT_LINE)
    .replace(STANDARD_ACKNOWLEDGEMENT_LINE, () => V2_ACKNOWLEDGEMENT_LINE);

const ADDITIONAL_HEADING = "Additional Terms Agreed:";
const CONTACT_HEADING = "Contact Information:";

export const normalizeSpecialTerms = (s: string | null | undefined): string =>
  String(s ?? "").replace(/\r\n?/g, "\n").trim();

/** The exact block inserted above Contact Information, or "" when there are no terms. */
export const additionalTermsBlock = (special: string | null | undefined): string => {
  const t = normalizeSpecialTerms(special);
  return t ? `${ADDITIONAL_HEADING}\n${t}\n\n\n` : "";
};

/** Remove any Additional Terms block and nothing else. */
const stripAdditional = (text: string): string =>
  text.replace(new RegExp(`${ADDITIONAL_HEADING}\\n[\\s\\S]*\\n\\n\\n(?=${CONTACT_HEADING})`), "");

/** Remove the Photography and Video heading and its single paragraph. */
const stripPhotography = (text: string): string =>
  text.replace(/Photography and Video:\n[^\n]*\n\n\n?/, "");

/**
 * Apply per proposal terms to the standard agreement text. With no options set the
 * text is returned unchanged. Any Additional Terms block already present is replaced,
 * so only the stored proposal values can end up in the result.
 */
export function applyAgreementTerms(text: string, opts: AgreementTermOptions): string {
  let out = stripAdditional(text);
  if (opts.omit_photography) out = stripPhotography(out);
  if (opts.template_v2 === true) out = applyV2PaymentWording(out);
  const block = additionalTermsBlock(opts.special_terms);
  if (block) {
    const idx = out.indexOf(`\n${CONTACT_HEADING}`);
    if (idx >= 0) out = out.slice(0, idx + 1) + block + out.slice(idx + 1);
  }
  return out;
}
