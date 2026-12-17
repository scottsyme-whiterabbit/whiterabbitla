/**
 * LWRC-69: one welcome confirmation instead of a signing email plus a receipt.
 *
 * Pure decisions with injected dependencies (database, PDF builders, send), so
 * the site tests can load this file. Nothing here runs while
 * STATIONERY_EMAILS_ENABLED (feature-flags.ts) is false.
 *
 * Rule: when the FIRST payment lands on an invoice that came from a signed
 * agreement, the client gets ONE welcome email with the signed agreement PDF
 * and the payment receipt PDF attached. Anything missing or unsure means no
 * welcome, and the caller sends the existing receipt instead. Nothing here
 * ever throws.
 */
import { STATIONERY_EMAILS_ENABLED } from "./feature-flags.ts";
import { parseEventDate } from "./event-date.ts";
import { renderWelcomeConfirmation, type WelcomeConfirmationEmail } from "./stationery-email.ts";

export type WelcomeInvoice = {
  id: string;
  client_name: string | null;
  client_email: string | null;
  event_type: string | null;
  event_date: string | null;
  venue: string | null;
  agreement_id?: string | null;
};

export type WelcomeAgreement = { id: string; proposal_id?: string | null; agreement_text?: string | null };
export type WelcomeAttachment = { filename: string; content: string };

export type WelcomeInput<I extends WelcomeInvoice = WelcomeInvoice> = {
  /** The invoice row with this payment already counted. */
  inv: I;
  /** amount_paid_cents on the row BEFORE this payment was recorded. */
  alreadyPaidCents: number;
  /** True when the row already carried a payment mark (paid date or Stripe session) before this payment. */
  hadEarlierPayment: boolean;
  /** This payment. */
  paidCents: number;
  fullyPaid: boolean;
  paymentIntentId: string | null;
};

export type WelcomeDeps<I extends WelcomeInvoice = WelcomeInvoice> = {
  /** The signed agreement behind the invoice, or null when there is none. */
  loadAgreement: (agreementId: string) => Promise<WelcomeAgreement | null>;
  /** True when email_log already holds a sent row for this label. Throws when it cannot tell. */
  alreadySent: (label: string) => Promise<boolean>;
  /** Base64 PDF, or null on any failure. */
  buildAgreementPdf: (inv: I, agreementText: string) => Promise<string | null>;
  /** Base64 PDF, or null on any failure. */
  buildReceiptPdf: (input: WelcomeInput<I>) => Promise<string | null>;
  /** True only when the email really went out. */
  send: (to: string, email: WelcomeConfirmationEmail, attachments: WelcomeAttachment[], label: string) => Promise<boolean>;
  log?: (...args: unknown[]) => void;
};

export type WelcomeResult = { sent: boolean; reason?: string };

/** The email_log label that keeps the welcome to one send per proposal. */
export const welcomeLabel = (agreement: WelcomeAgreement) =>
  agreement.proposal_id
    ? `welcome-confirmation:proposal:${agreement.proposal_id}`
    : `welcome-confirmation:agreement:${agreement.id}`;

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

/** "Saturday, January 23, 2027", or "" when the date cannot be read. */
export function welcomeDateLabel(raw: unknown): string {
  const d = parseEventDate(typeof raw === "string" ? raw : "");
  if (!d) return "";
  // Noon UTC on that date is the same calendar day in Los Angeles.
  return new Date(Date.UTC(d.year, d.month - 1, d.day, 12)).toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles", weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

/** "Corporate Reception, Los Angeles": the occasion and the venue from the invoice. */
export function welcomeEventLabel(inv: Pick<WelcomeInvoice, "event_type" | "venue">): string {
  return [inv.event_type, inv.venue].map((v) => (v || "").trim()).filter(Boolean).join(", ");
}

/** Same last-name rule the signing email uses for its agreement attachment. */
export function welcomeFileSafeName(clientName: string | null | undefined): string {
  const lastName = (clientName || "client").trim().split(/\s+/).pop() || "client";
  return lastName.replace(/[^A-Za-z0-9-]/g, "") || "client";
}

export async function sendWelcomeConfirmation<I extends WelcomeInvoice>(
  input: WelcomeInput<I>,
  deps: WelcomeDeps<I>,
  enabled: boolean = STATIONERY_EMAILS_ENABLED,
): Promise<WelcomeResult> {
  // Off: decided before anything is read, built or sent.
  if (!enabled) return { sent: false, reason: "flag_off" };
  const log = deps?.log || console.error;
  const skip = (reason: string): WelcomeResult => {
    try { log(`welcome confirmation not sent for invoice ${input?.inv?.id}: ${reason}`); } catch { /* never throw */ }
    return { sent: false, reason };
  };
  try {
    const inv = input?.inv;
    if (!inv?.id) return skip("no_invoice");
    const to = (inv.client_email || "").trim();
    if (!EMAIL_RE.test(to)) return skip("no_client_email");
    if (input.alreadyPaidCents > 0 || input.hadEarlierPayment) return skip("not_first_payment");
    if (!(input.paidCents > 0)) return skip("no_payment_amount");
    if (!inv.agreement_id) return skip("not_signed");

    const agreement = await deps.loadAgreement(inv.agreement_id);
    const agreementText = (agreement?.agreement_text || "").trim();
    if (!agreement?.id || !agreementText) return skip("not_signed");

    const label = welcomeLabel(agreement);
    if (await deps.alreadySent(label)) return skip("already_sent");

    const agreementPdf = await deps.buildAgreementPdf(inv, agreementText);
    if (!agreementPdf) return skip("agreement_pdf_failed");
    const receiptPdf = await deps.buildReceiptPdf(input);
    if (!receiptPdf) return skip("receipt_pdf_failed");

    const fileSafe = welcomeFileSafeName(inv.client_name);
    const attachments: WelcomeAttachment[] = [
      { filename: `White-Rabbit-Agreement-${fileSafe}.pdf`, content: agreementPdf },
      { filename: `White-Rabbit-Receipt-${fileSafe}.pdf`, content: receiptPdf },
    ];
    const email = renderWelcomeConfirmation({
      firstName: (inv.client_name || "").trim().split(/\s+/)[0] || "",
      eventDateLabel: welcomeDateLabel(inv.event_date),
      eventLabel: welcomeEventLabel(inv),
      paidInFull: input.fullyPaid === true,
      agreementFilename: attachments[0].filename,
      receiptFilename: attachments[1].filename,
    });
    const sent = await deps.send(to, email, attachments, label);
    if (!sent) return skip("send_failed");
    return { sent: true };
  } catch (e) {
    try { log(`welcome confirmation failed for invoice ${input?.inv?.id} (existing receipt is used):`, e); } catch { /* never throw */ }
    return { sent: false, reason: "error" };
  }
}

/**
 * The payment handler's one call. Switch off: answers at once, and the real
 * dependencies are never even created. Switch on: sends the welcome when it
 * applies. Whenever `sent` is false the caller sends the receipt the client
 * gets today, so exactly one of the two goes out. Never throws.
 */
export async function welcomeForPayment<I extends WelcomeInvoice>(
  input: WelcomeInput<I>,
  deps: () => WelcomeDeps<I>,
  enabled: boolean = STATIONERY_EMAILS_ENABLED,
): Promise<WelcomeResult> {
  if (!enabled) return { sent: false, reason: "flag_off" };
  try {
    return await sendWelcomeConfirmation(input, deps(), enabled);
  } catch {
    return { sent: false, reason: "error" };
  }
}

/**
 * Signing. True when the combined agreement and invoice email is held back
 * because the welcome will carry the agreement once the first payment lands.
 * Only when the switch is on, the client has an email and an invoice exists
 * (so the pay page and the invoice reminders are there to follow up).
 */
export function holdSigningClientEmail(
  facts: { clientEmail: string | null | undefined; hasInvoice: boolean },
  enabled: boolean = STATIONERY_EMAILS_ENABLED,
): boolean {
  return enabled === true && facts.hasInvoice === true && !!(facts.clientEmail || "").trim();
}
