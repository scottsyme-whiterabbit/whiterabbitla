import { gatedResendFetch } from "./send-gate.ts";
import { parseEventDate } from "./event-date.ts";
import { type Invoice, emailShell } from "./invoice-email.ts";
import { type PaidPayment, invoiceMoney } from "./invoice-pdf.ts";

// The one follow-up email a client gets when their invoice becomes paid in
// full, carrying a PAID invoice PDF per payment. Wording approved by Scott.
// Sent only while PAID_IN_FULL_INVOICE_EMAIL_ENABLED (feature-flags.ts) is true.

export const PAID_IN_FULL_FROM = "Scott Syme <scott.syme@whiterabbitla.com>";
export const PAID_IN_FULL_REPLY_TO = "scott.syme@whiterabbitla.com";

/** The email_log label, one per invoice, that keeps this to a single send. */
export const paidInFullLabel = (invoiceId: string) => `paid-in-full-invoices:${invoiceId}`;

export type PaidInvoiceLine = { number: string; payment: PaidPayment };
export type PaidInFullEmail = { subject: string; text: string; html: string };

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Footer for this email, placed inside the shared email shell's footer div:
 * the full business block, one line each.
 */
export const paidInFullFooterHtml = [
  "White Rabbit Entertainment Productions LLC",
  "DBA White Rabbit LA",
  "7393 W. Manchester Ave #209",
  "Los Angeles, CA 90045",
  `<a href="tel:+14243941850" style="color:#6c7a72;">(424) 394-1850</a>`,
  `<a href="mailto:${PAID_IN_FULL_REPLY_TO}" style="color:#6c7a72;">${PAID_IN_FULL_REPLY_TO}</a>`,
  `<a href="https://whiterabbitla.com" style="color:#6c7a72;">whiterabbitla.com</a>`,
].join("<br/>\n      ");

/** Subject, plain text and HTML in the shared branded shell, with no pay button. Pure: no network, no database. */
export function paidInFullInvoicesEmail(inv: Invoice, invoices: PaidInvoiceLine[]): PaidInFullEmail {
  const d = parseEventDate(inv.event_date);
  const monthDay = d ? `${MONTH_NAMES[d.month - 1]} ${d.day}` : "";
  const monthDayYear = d ? `${monthDay}, ${d.year}` : "";
  const venue = (inv.venue || "").trim();
  const two = invoices.length > 1;

  // One subject for every case, one payment or two. Approved by Scott.
  const subject = "Your confirmed reservation receipts from White Rabbit";

  const firstName = (inv.client_name || "").trim().split(/\s+/)[0] || "there";
  const tier = (inv.tier_name || "").trim();
  // "The Cocktail Hour" already carries its own "the".
  const what = !tier ? "your White Rabbit LA evening" : /^the\s/i.test(tier) ? `t${tier.slice(1)}` : `the ${tier}`;
  const where = `${venue ? ` at ${venue}` : ""}${monthDayYear ? ` on ${monthDayYear}` : ""}`;
  const allCard = invoices.every((i) => i.payment.methodType === "card");
  const how = allCard ? "by card" : "through Stripe";
  const total = invoiceMoney(inv.total_cents);

  const paragraphs = two
    ? [
      `Hi ${firstName},`,
      `Attached are the invoices for ${what}${where}, for your records.`,
      `Invoice ${invoices[0].number} covers the ${invoiceMoney(invoices[0].payment.amountCents)} deposit, and Invoice ${invoices[1].number} covers the ${invoiceMoney(invoices[1].payment.amountCents)} balance, for a total of ${total}. Both payments were received ${how}, and both invoices are marked paid. The QR code on each invoice links to the Stripe receipt for that payment.`,
    ]
    : [
      `Hi ${firstName},`,
      `Attached is the invoice for ${what}${where}, for your records.`,
      `Invoice ${invoices[0].number} covers the ${total} payment in full. The payment was received ${how}, and the invoice is marked paid. The QR code on the invoice links to the Stripe receipt for that payment.`,
    ];
  paragraphs.push(
    "Thank you again for having me.",
    "Please let me know if there is anything I can do for you.",
    "Best,\n- Scott",
  );

  const text = paragraphs.join("\n\n");
  const paragraphsHtml = paragraphs.map((p) => `<p style="margin:0 0 18px;">${esc(p).replace(/\n/g, "<br/>")}</p>`).join("\n");
  // Same branded shell as the signing email, with no pay button and its own footer.
  const html = emailShell(paragraphsHtml, null, null, paidInFullFooterHtml);
  return { subject, text, html };
}

export type PaidInFullAttachment = { filename: string; content: string };

/** Attachment name for one invoice number. */
export const paidInvoiceFilename = (number: string) =>
  `White-Rabbit-Invoice-${number.replace(/[^A-Za-z0-9-]/g, "")}.pdf`;

/**
 * Send the email through the existing gated Resend path, so the send is
 * checked against the suppression lists and recorded in email_log under the
 * label. Returns true only when the email really went out. Never throws.
 */
export async function sendPaidInFullInvoicesEmail(
  to: string, email: PaidInFullEmail, attachments: PaidInFullAttachment[], label: string,
): Promise<boolean> {
  try {
    const key = Deno.env.get("RESEND_API_KEY");
    if (!key || !to) return false;
    const res = await gatedResendFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: PAID_IN_FULL_FROM,
        to: [to],
        subject: email.subject,
        text: email.text,
        html: email.html,
        reply_to: PAID_IN_FULL_REPLY_TO,
        attachments,
      }),
    }, label);
    const ok = res.ok;
    await res.text();
    return ok;
  } catch (e) {
    console.error("paid in full invoices email send failed", e);
    return false;
  }
}
