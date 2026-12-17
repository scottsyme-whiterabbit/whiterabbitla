import { gatedResendFetch } from "../_shared/send-gate.ts";
import { FROM, REPLY_TO, type Invoice } from "../_shared/invoice-email.ts";
import { buildAgreementPdf } from "../_shared/agreement-pdf.ts";
import { buildPaidInvoicePdf } from "../_shared/invoice-pdf.ts";
import { type WelcomeDeps, type WelcomeInput } from "../_shared/welcome-confirmation.ts";
import { paymentFromIntent, stripePaymentIntentReader } from "./paid-in-full.ts";

// LWRC-69: the real dependencies behind the welcome confirmation. Read-only
// against Stripe and the database (apart from the send gate's own email_log
// row). Used only while STATIONERY_EMAILS_ENABLED is true.

type WelcomeInv = Invoice & { created_at?: string | null };

/** The payment receipt: the existing PAID invoice PDF for this one payment. Null on anything missing. */
async function buildReceiptPdf(input: WelcomeInput<WelcomeInv>, fetchImpl: typeof fetch): Promise<string | null> {
  const id = input.paymentIntentId;
  if (!id) return null;
  const payment = paymentFromIntent(await stripePaymentIntentReader(fetchImpl)(id), id, input.paidCents);
  if (typeof payment === "string") {
    console.error(`welcome receipt not built for invoice ${input.inv.id}: ${payment}`);
    return null;
  }
  // A deposit is payment 1 of 2, so the receipt shows the balance still to come.
  return await buildPaidInvoicePdf(input.inv, payment, 1, input.fullyPaid ? 1 : 2, {
    numberFallbackIso: input.inv.created_at || payment.paidAtIso,
  });
}

export function welcomeDeps(supabase: any, fetchImpl: typeof fetch = fetch): WelcomeDeps<WelcomeInv> {
  return {
    loadAgreement: async (agreementId) => {
      const { data, error } = await supabase
        .from("signed_agreements").select("id, proposal_id, agreement_text").eq("id", agreementId).maybeSingle();
      if (error) throw new Error(`signed agreement lookup failed: ${error.message}`);
      return data || null;
    },
    alreadySent: async (label) => {
      const { data, error } = await supabase
        .from("email_log").select("id").eq("label", label).eq("status", "sent").limit(1);
      // Without an answer we cannot prove it was not sent: stop.
      if (error) throw new Error(`email_log lookup failed: ${error.message}`);
      return Array.isArray(data) && data.length > 0;
    },
    buildAgreementPdf,
    buildReceiptPdf: (input) => buildReceiptPdf(input, fetchImpl),
    send: async (to, email, attachments, label) => {
      try {
        const key = Deno.env.get("RESEND_API_KEY");
        if (!key || !to) return false;
        const res = await gatedResendFetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": label },
          body: JSON.stringify({
            from: FROM, to: [to], subject: email.subject, html: email.html, text: email.text, reply_to: REPLY_TO, attachments,
          }),
        }, label);
        const ok = res.ok;
        await res.text();
        return ok;
      } catch (e) {
        console.error("welcome confirmation send failed", e);
        return false;
      }
    },
  };
}
