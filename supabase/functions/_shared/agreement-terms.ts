// Pure helpers shared by the proposal page (preview) and proposals-api (signing),
// so the client is shown exactly the terms the server records. No runtime imports.

export interface AgreementTermOptions {
  omit_photography?: boolean | null;
  special_terms?: string | null;
  /** Template v2 proposals offer pay in full, so the payment lines must not assume a deposit. */
  template_v2?: boolean | null;
  /** Template v2 only: the event is seven days away or less, so payment is due in full. */
  short_notice?: boolean | null;
}

// Payment wording. The standard lines stay word for word for every proposal
// that is not template v2; v2 swaps them because the client may pay in full.
export const STANDARD_DEPOSIT_LINE =
  "- A 50% deposit is due upon receipt to lock the date. The remaining 50% is due before the performance, unless otherwise agreed upon in writing.";

// One source for the template v2 payment timing. The agreement payment line
// and the default FAQ answer new v2 proposals start with are both built from
// these words, so they cannot drift apart. src/test/v2Upgrades.test.ts fails
// if either stops using them.
export const V2_PAYMENT_TIMING = {
  deposit: "50% deposit",
  remainder: "remaining 50%",
  balanceDue: "the day before the",
} as const;

/** "the remaining 50% is due [no later than ]the day before the performance|show" */
export const v2BalanceDueClause = (event: "performance" | "show", qualifier = ""): string =>
  `the ${V2_PAYMENT_TIMING.remainder} is due ${qualifier}${V2_PAYMENT_TIMING.balanceDue} ${event}`;

export const V2_PAYMENT_LINE =
  `- Payment is due upon receipt, either the ${V2_PAYMENT_TIMING.deposit} or the full amount, as selected. If the ${V2_PAYMENT_TIMING.deposit} is selected, ${v2BalanceDueClause("performance", "no later than ")}, unless otherwise agreed upon in writing.`;
/** Template v2, event seven days away or less: pay in full only, so no deposit or balance sentence. */
export const V2_SHORT_NOTICE_PAYMENT_LINE =
  "- Payment is due in full upon receipt, unless otherwise agreed upon in writing.";

/** Pre-signing page wording for short-notice v2 proposals only. */
export const V2_SHORT_NOTICE_PAGE_PAYMENT = {
  confirmation: "Paying in full holds your date and locks the booking.",
  stepTitle: "Payment holds the date",
  step: "Payment is due in full when you reserve the date.",
} as const;

/** The FAQ whose answer carries the payment timing. */
export const RESERVE_FAQ_QUESTION = "What happens after I reserve the date?";
/** The answer every proposal has always started with. Old template: word for word. */
export const STANDARD_RESERVE_FAQ_ANSWER =
  "A 50% deposit holds your date. The remaining 50% is due before the performance. Two weeks before, we hop on a final call to walk through the night together.";
/** The answer NEW template v2 proposals start with. */
export const V2_RESERVE_FAQ_ANSWER =
  `A ${V2_PAYMENT_TIMING.deposit} holds your date and locks the booking, or you can pay in full. With the deposit, ${v2BalanceDueClause("show")}. Two weeks before, we hop on a final call to walk through the night together.`;

/**
 * Default FAQs for a NEW template v2 proposal: the standard defaults with only
 * the untouched reserve answer swapped. Never used on stored proposals.
 */
export const v2DefaultFaqs = <T extends { q: string; a: string }>(faqs: readonly T[]): T[] =>
  faqs.map((f) =>
    f.q === RESERVE_FAQ_QUESTION && f.a === STANDARD_RESERVE_FAQ_ANSWER ? { ...f, a: V2_RESERVE_FAQ_ANSWER } : { ...f });
export const STANDARD_ACKNOWLEDGEMENT_LINE =
  "By paying the deposit invoice, the client acknowledges and agrees to the terms outlined in this agreement.";
export const V2_ACKNOWLEDGEMENT_LINE =
  "By paying the invoice, the client acknowledges and agrees to the terms outlined in this agreement.";

/**
 * Swap the two deposit only lines for the v2 wording. Safe to run twice. With
 * shortNotice the payment line is the pay in full line; without it, a pay in
 * full line sent by a page is put back to the normal v2 line, so the server
 * always decides which one is recorded.
 */
export const applyV2PaymentWording = (text: string, opts: { shortNotice?: boolean | null } = {}): string => {
  const target = opts.shortNotice === true ? V2_SHORT_NOTICE_PAYMENT_LINE : V2_PAYMENT_LINE;
  return text
    .replace(STANDARD_DEPOSIT_LINE, () => target)
    .replace(V2_PAYMENT_LINE, () => target)
    .replace(V2_SHORT_NOTICE_PAYMENT_LINE, () => target)
    .replace(STANDARD_ACKNOWLEDGEMENT_LINE, () => V2_ACKNOWLEDGEMENT_LINE);
};

/** The reverse, for a NEW proposal switched back to the original template in the editor. */
export const standardDefaultFaqs = <T extends { q: string; a: string }>(faqs: readonly T[]): T[] =>
  faqs.map((f) =>
    f.q === RESERVE_FAQ_QUESTION && f.a === V2_RESERVE_FAQ_ANSWER ? { ...f, a: STANDARD_RESERVE_FAQ_ANSWER } : { ...f });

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
  if (opts.template_v2 === true) out = applyV2PaymentWording(out, { shortNotice: opts.short_notice === true });
  const block = additionalTermsBlock(opts.special_terms);
  if (block) {
    const idx = out.indexOf(`\n${CONTACT_HEADING}`);
    if (idx >= 0) out = out.slice(0, idx + 1) + block + out.slice(idx + 1);
  }
  return out;
}
