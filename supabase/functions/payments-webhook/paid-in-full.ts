import { type Invoice } from "../_shared/invoice-email.ts";
import { type PaidInvoiceOptions, type PaidPayment, buildPaidInvoicePdf, paidInvoiceNumber } from "../_shared/invoice-pdf.ts";
import {
  type PaidInFullAttachment,
  type PaidInFullEmail,
  paidInFullInvoicesEmail,
  paidInFullLabel,
  paidInvoiceFilename,
  sendPaidInFullInvoicesEmail,
} from "../_shared/paid-in-full-email.ts";

// When an invoice becomes paid in full, email the client one PAID invoice per
// payment. Read-only against Stripe and the database (apart from the send
// gate's own email_log row). Anything missing or inconsistent means NO email:
// a wrong invoice is worse than none. Nothing here ever throws.

export type PaidInFullInput = {
  /** The invoice row. total_cents is the show total. */
  inv: Invoice & { created_at?: string | null };
  /** stripe_payment_intent_id on the row BEFORE this payment was recorded. */
  priorPaymentIntentId: string | null;
  /** amount_paid_cents on the row BEFORE this payment was recorded. */
  alreadyPaidCents: number;
  /** The payment that just completed the invoice. */
  finalPaymentIntentId: string | null;
  finalPaidCents: number;
};

export type PaidInFullDeps = {
  /** Read-only Stripe GET of a PaymentIntent with latest_charge expanded. */
  readPaymentIntent: (id: string) => Promise<Record<string, any> | null>;
  /** True when email_log already holds a sent row for this label. */
  alreadySent: (label: string) => Promise<boolean>;
  buildPdf: (inv: Invoice, payment: PaidPayment, index: number, count: number, opts?: PaidInvoiceOptions) => Promise<string | null>;
  send: (to: string, email: PaidInFullEmail, attachments: PaidInFullAttachment[], label: string) => Promise<boolean>;
  logError?: (...args: unknown[]) => void;
};

export type PaidInFullResult = { sent: boolean; reason?: string };

const PI_RE = /^pi_[A-Za-z0-9]+$/;

/** Turn a Stripe PaymentIntent into one payment, or say why it cannot be used. */
export function paymentFromIntent(pi: Record<string, any> | null, id: string, expectedCents: number): PaidPayment | string {
  if (!pi || pi.id !== id) return `payment ${id} could not be read from Stripe`;
  const ch = pi.latest_charge;
  if (!ch || typeof ch !== "object" || typeof ch.id !== "string") return `payment ${id} has no charge`;
  if (ch.paid !== true || ch.status !== "succeeded") return `charge ${ch.id} did not succeed`;
  if (ch.refunded === true || Number(ch.amount_refunded || 0) > 0) return `charge ${ch.id} has a refund`;
  if (Number(ch.amount) !== expectedCents) return `charge ${ch.id} is ${ch.amount} cents, expected ${expectedCents}`;
  if (typeof ch.receipt_url !== "string" || !/^https:\/\/\S+$/.test(ch.receipt_url)) return `charge ${ch.id} has no receipt link`;
  const created = Number(ch.created);
  if (!Number.isFinite(created) || created <= 0) return `charge ${ch.id} has no payment time`;
  const details = ch.payment_method_details;
  if (!details || typeof details.type !== "string" || !details.type) return `charge ${ch.id} has no payment method`;
  return {
    paymentIntentId: id,
    chargeId: ch.id,
    amountCents: expectedCents,
    paidAtIso: new Date(created * 1000).toISOString(),
    receiptUrl: ch.receipt_url,
    methodType: details.type,
    cardBrand: details.card?.brand ?? null,
    cardLast4: details.card?.last4 ?? null,
  };
}

export async function sendPaidInFullInvoices(input: PaidInFullInput, deps: PaidInFullDeps): Promise<PaidInFullResult> {
  const logError = deps.logError || console.error;
  const skip = (reason: string): PaidInFullResult => {
    logError(`paid in full invoices email skipped for invoice ${input?.inv?.id}: ${reason}`);
    return { sent: false, reason };
  };
  try {
    const { inv, priorPaymentIntentId, alreadyPaidCents, finalPaymentIntentId, finalPaidCents } = input;
    if (!inv?.id) return skip("no invoice");
    if (!inv.client_email) return skip("no client email");
    if (!(inv.total_cents > 0)) return skip("no show total");

    // Which payments make up the total: this one, plus one earlier payment at most.
    const wanted: { id: string; cents: number }[] = [];
    if (alreadyPaidCents > 0) {
      if (!priorPaymentIntentId || !PI_RE.test(priorPaymentIntentId)) return skip("earlier payment has no Stripe payment reference");
      wanted.push({ id: priorPaymentIntentId, cents: alreadyPaidCents });
    }
    if (!finalPaymentIntentId || !PI_RE.test(finalPaymentIntentId)) return skip("final payment has no Stripe payment reference");
    if (!(finalPaidCents > 0)) return skip("final payment has no amount");
    wanted.push({ id: finalPaymentIntentId, cents: finalPaidCents });
    if (wanted.length === 2 && wanted[0].id === wanted[1].id) return skip("both payments share one Stripe payment reference");
    if (wanted.reduce((sum, w) => sum + w.cents, 0) !== inv.total_cents) return skip("payments do not add up to the show total");

    const label = paidInFullLabel(inv.id);
    if (await deps.alreadySent(label)) return skip("already sent");

    const payments: PaidPayment[] = [];
    for (const w of wanted) {
      const payment = paymentFromIntent(await deps.readPaymentIntent(w.id), w.id, w.cents);
      if (typeof payment === "string") return skip(payment);
      payments.push(payment);
    }

    // Both invoice numbers share one base, even when the show date cannot be read.
    const numberFallbackIso = inv.created_at || payments[0].paidAtIso;
    const count = payments.length;
    const lines = payments.map((payment, i) => ({ number: paidInvoiceNumber(inv, i + 1, numberFallbackIso), payment }));
    const attachments: PaidInFullAttachment[] = [];
    for (let i = 0; i < count; i++) {
      const content = await deps.buildPdf(inv, payments[i], i + 1, count, { numberFallbackIso });
      if (!content) return skip(`invoice PDF ${i + 1} of ${count} could not be built`);
      attachments.push({ filename: paidInvoiceFilename(lines[i].number), content });
    }

    const email = paidInFullInvoicesEmail(inv, lines);
    const sent = await deps.send(inv.client_email, email, attachments, label);
    if (!sent) return skip("email was not sent");
    return { sent: true };
  } catch (e) {
    try { logError(`paid in full invoices email failed for invoice ${input?.inv?.id} (ignored):`, e); } catch { /* never throw */ }
    return { sent: false, reason: "error" };
  }
}

/** Read-only Stripe GET, using the same key choice as readCharge and _shared/stripe.ts. */
export function stripePaymentIntentReader(fetchImpl: typeof fetch = fetch) {
  return async (id: string): Promise<Record<string, any> | null> => {
    if (!PI_RE.test(id)) return null;
    const key = Deno.env.get("STRIPE_SECRET_KEY_LIVE") || Deno.env.get("STRIPE_SECRET_KEY") || "";
    if (!key) return null;
    const res = await fetchImpl(`https://api.stripe.com/v1/payment_intents/${id}?expand[]=latest_charge`, {
      method: "GET", headers: { Authorization: `Bearer ${key}` },
    });
    if (!res.ok) { await res.text(); throw new Error(`payment intent read failed: ${res.status}`); }
    return await res.json();
  };
}

/** The real dependencies: Stripe, email_log, the PDF builder and the gated Resend send. */
export function paidInFullDeps(supabase: any, fetchImpl: typeof fetch = fetch): PaidInFullDeps {
  return {
    readPaymentIntent: stripePaymentIntentReader(fetchImpl),
    alreadySent: async (label) => {
      const { data, error } = await supabase
        .from("email_log").select("id").eq("label", label).eq("status", "sent").limit(1);
      // Without an answer we cannot prove it was not sent: stop.
      if (error) throw new Error(`email_log lookup failed: ${error.message}`);
      return Array.isArray(data) && data.length > 0;
    },
    buildPdf: buildPaidInvoicePdf,
    send: sendPaidInFullInvoicesEmail,
  };
}
