// Pay-in-full or 50% deposit choice made when a client signs a proposal.
// Pure: no network, no database, no Deno APIs, so the site, the server and the
// tests all share one set of rules.
//
// Only proposals with template_v2 = true can make a choice. Every other
// proposal, and every request without the field, resolves to the 50% deposit
// exactly as signing always worked.

export const PAYMENT_CHOICES = ["deposit", "full"] as const;
export type PaymentChoice = typeof PAYMENT_CHOICES[number];

export const DEFAULT_PAYMENT_CHOICE: PaymentChoice = "deposit";
export const DEPOSIT_PERCENT = 50;
/** Stored in event_invoices.deposit_percent when the client chose to pay in full. */
export const FULL_PAYMENT_PERCENT = 100;

export type ResolvedPaymentChoice =
  | { ok: true; choice: PaymentChoice; explicit: boolean }
  | { ok: false; error: string };

/**
 * Check the posted choice against the allow list.
 * - Not a v2 proposal: the field is ignored and the answer is the 50% deposit.
 * - Field missing or blank: the 50% deposit (a page loaded before this existed).
 * - Anything else that is not on the list: refused.
 */
export function resolvePaymentChoice(raw: unknown, templateV2: unknown): ResolvedPaymentChoice {
  if (templateV2 !== true) return { ok: true, choice: DEFAULT_PAYMENT_CHOICE, explicit: false };
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, choice: DEFAULT_PAYMENT_CHOICE, explicit: false };
  }
  if (typeof raw === "string" && (PAYMENT_CHOICES as readonly string[]).includes(raw)) {
    return { ok: true, choice: raw as PaymentChoice, explicit: true };
  }
  return { ok: false, error: "Please choose a payment option." };
}

/**
 * Template v2 short notice (event seven days away or less): pay in full is the
 * only option, so whatever a page posted, even a stale open form that still
 * says "deposit", is read as "full". Callers pass shortNotice = true only for
 * template v2 proposals; false returns the posted value untouched.
 */
export const shortNoticePaymentChoice = (raw: unknown, shortNotice: boolean): unknown =>
  shortNotice === true ? "full" : raw;

/** The options the sign form shows. Short notice hides the 50% deposit. */
export const paymentChoicesOffered = (shortNotice: boolean): readonly PaymentChoice[] =>
  shortNotice === true ? ["full"] : PAYMENT_CHOICES;

export const depositPercentFor = (choice: PaymentChoice): number =>
  choice === "full" ? FULL_PAYMENT_PERCENT : DEPOSIT_PERCENT;

/** An invoice whose first payment is the whole total. */
export const isFullPaymentPercent = (percent: unknown): boolean =>
  typeof percent === "number" && isFinite(percent) && percent >= FULL_PAYMENT_PERCENT;

export const choiceFromDepositPercent = (percent: unknown): PaymentChoice =>
  isFullPaymentPercent(percent) ? "full" : "deposit";

/** What the client pays first, from the stored total only. */
export function amountDueCents(totalCents: number, choice: PaymentChoice): number {
  return Math.round((totalCents * depositPercentFor(choice)) / 100);
}

/** What is left for later once the first payment lands. */
export function balanceAfterFirstPaymentCents(totalCents: number, choice: PaymentChoice): number {
  return Math.max(totalCents - amountDueCents(totalCents, choice), 0);
}

export const formatCents = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** The two options in the sign form. */
export function paymentChoiceLabel(totalCents: number, choice: PaymentChoice): string {
  return choice === "full"
    ? `Pay in full (${formatCents(amountDueCents(totalCents, "full"))}) now.`
    : `Pay the 50% deposit (${formatCents(amountDueCents(totalCents, "deposit"))}) now, balance due the day before the show.`;
}

/** One line for Scott's signing alert. */
export function ownerPaymentChoiceLine(totalCents: number, choice: PaymentChoice, shortNotice = false): string {
  if (shortNotice === true) {
    return `Payment: pay in full, ${formatCents(amountDueCents(totalCents, "full"))} due now (short notice, pay in full was the only option)`;
  }
  return choice === "full"
    ? `Payment choice: pay in full, ${formatCents(amountDueCents(totalCents, "full"))} due now`
    : `Payment choice: 50% deposit, ${formatCents(amountDueCents(totalCents, "deposit"))} due now, balance of ${formatCents(balanceAfterFirstPaymentCents(totalCents, "deposit"))} due the day before the show`;
}

/** The payment paragraph in the client's signing confirmation, for a chosen option. */
export function clientPaymentChoiceParagraphHtml(totalCents: number, choice: PaymentChoice): string {
  return choice === "full"
    ? `<p>You chose to pay in full, <strong>${formatCents(amountDueCents(totalCents, "full"))}</strong>. The moment payment lands, the date is locked and nothing further is due.</p>`
    : `<p>You chose the 50% deposit of <strong>${formatCents(amountDueCents(totalCents, "deposit"))}</strong> to reserve your date. The balance of <strong>${formatCents(balanceAfterFirstPaymentCents(totalCents, "deposit"))}</strong> is due the day before the show. The moment payment lands, the date is locked and I take it from there.</p>`;
}

export const clientPaymentChoiceButton = (choice: PaymentChoice): string =>
  choice === "full" ? "Pay in Full" : "Reserve Your Date";

export interface ReservationPaymentState {
  payment_choice?: PaymentChoice | null;
  deposit_paid: boolean;
  paid_in_full?: boolean | null;
}

/**
 * The Payment line on the reserved page (v2 proposals). totalCents may be null
 * when the package price is not a plain number; the line then leaves amounts out.
 */
export function reservationPaymentDisplay(
  r: ReservationPaymentState,
  totalCents: number | null,
): { label: string; note: string } {
  const choice: PaymentChoice = r.payment_choice === "full" ? "full" : "deposit";
  const has = typeof totalCents === "number" && totalCents > 0;
  if (r.paid_in_full === true) return { label: "Paid in full", note: "Thank you. Nothing further is due." };
  if (choice === "full") {
    return {
      label: "Pay in full",
      note: has
        ? `The full amount of ${formatCents(totalCents as number)} is due. The payment link is in your confirmation email.`
        : "The full amount is due. The payment link is in your confirmation email.",
    };
  }
  const balance = has ? formatCents(balanceAfterFirstPaymentCents(totalCents as number, "deposit")) : null;
  if (r.deposit_paid) {
    return {
      label: "50% deposit",
      note: balance
        ? `Your deposit is received. The balance of ${balance} is due the day before the show.`
        : "Your deposit is received. The balance is due the day before the show.",
    };
  }
  return {
    label: "50% deposit",
    note: has
      ? `Your deposit of ${formatCents(amountDueCents(totalCents as number, "deposit"))} is still due, with the balance of ${balance} due the day before the show. The payment link is in your confirmation email.`
      : "Your deposit is still due, with the balance due the day before the show. The payment link is in your confirmation email.",
  };
}
