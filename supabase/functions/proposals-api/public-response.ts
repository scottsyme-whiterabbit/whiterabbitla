import { isFullPaymentPercent } from "../_shared/payment-choice.ts";
export const PUBLIC_PROPOSAL_FIELDS = [
  "id", "slug", "first_name", "last_name", "recipient_email", "event_type", "event_date", "venue",
  "letter_intro", "intro_paragraph", "hero_image", "timeline", "tiers", "faqs", "gallery_photos",
  "reviews", "closing_quote", "sent_at", "created_at", "special_terms", "omit_photography",
] as const;

function pick(row: Record<string, unknown>, fields: readonly string[]) {
  return Object.fromEntries(fields.filter(key => key in row).map(key => [key, row[key]]));
}

export type HoldDisplay = "standard" | "competing" | null;

export function publicProposal(row: Record<string, unknown>, holdDisplay: HoldDisplay = null) {
  const result: Record<string, unknown> = pick(row, PUBLIC_PROPOSAL_FIELDS);
  // JSON columns must not carry extra internal fields either.
  for (const [key, fields] of [
    ["tiers", ["name", "tagline", "items", "price", "href", "cta", "recommended"]],
    ["timeline", ["time", "desc"]], ["faqs", ["q", "a"]], ["reviews", ["text", "name", "role"]],
  ] as const) {
    if (Array.isArray(result[key])) {
      result[key] = result[key].map(item => item && typeof item === "object" ? pick(item, fields) : item);
    }
  }
  // Template v2 only. Older proposals get no new keys at all. hold_display is
  // a fixed word, so nothing about another client can travel through it.
  if (row.template_v2 === true) {
    result.template_v2 = true;
    result.castle_invitation = row.castle_invitation === true;
    result.hold_until = typeof row.hold_until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.hold_until)
      ? row.hold_until
      : null;
    result.hold_display = holdDisplay === "standard" || holdDisplay === "competing" ? holdDisplay : null;
    // Your Setup photo switches. Only a real true or false travels; null or a
    // column that does not exist yet adds no key, so those payloads stay identical.
    for (const key of ["show_curtain", "show_table"] as const) {
      if (typeof row[key] === "boolean") result[key] = row[key];
    }
  }
  return result;
}

export function publicSignResponse(row: Record<string, unknown>) {
  // payment_choice and due_cents are only ever passed for template v2 proposals.
  return pick(row, ["pay_token", "total_cents", "deposit_cents", "pay_url", "payment_choice", "due_cents"]);
}
const RESERVATION_START_TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const INACTIVE_STATUSES = ["void", "cancelled", "canceled"];

// Signed state for the public proposal page. Exactly three fields, so no
// email, IP, agreement text, pay token or amount can leak through it.
export function publicReservation(
  agreement: Record<string, unknown> | null | undefined,
  invoices: Array<Record<string, unknown>> | null | undefined,
  opts: { templateV2?: boolean } = {},
) {
  if (!agreement) return null;
  const start = typeof agreement.event_start_time === "string" ? agreement.event_start_time.trim().slice(0, 5) : "";
  const depositPaid = (invoices || []).some((inv) => {
    const status = typeof inv?.status === "string" ? inv.status : "";
    if (INACTIVE_STATUSES.includes(status)) return false;
    return status === "deposit_paid" || status === "paid" || !!inv?.deposit_paid_at;
  });
  const base = {
    tier_name: typeof agreement.tier_name === "string" ? agreement.tier_name : "",
    start_time: RESERVATION_START_TIME.test(start) ? start : null,
    deposit_paid: depositPaid,
  };
  // Template v2 only: which payment option was chosen at signing, and whether
  // it is settled. Two fixed words and a boolean, never an amount.
  if (opts.templateV2 !== true) return base;
  const active = (invoices || []).filter((inv) =>
    !INACTIVE_STATUSES.includes(typeof inv?.status === "string" ? inv.status : ""));
  return {
    ...base,
    payment_choice: active.some((inv) => isFullPaymentPercent(inv?.deposit_percent)) ? "full" as const : "deposit" as const,
    paid_in_full: active.some((inv) => inv?.status === "paid"),
  };
}
