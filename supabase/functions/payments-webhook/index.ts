import { welcomeForPayment } from "../_shared/welcome-confirmation.ts";
import { welcomeDeps } from "./welcome.ts";
import { isInactiveInvoice, INACTIVE_INVOICE_STATUS_FILTER } from "../_shared/invoice-status.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { type StripeEnv, stripeEnvironment, verifyWebhook } from "../_shared/stripe.ts";
import { HANDLED_EVENTS, handleRefundOrDispute } from "./refund-dispute.ts";
import { invoiceIsTemplateV2 } from "../_shared/invoice-template.ts";
import { type Invoice, payUrl, paymentFailedEmail, receiptEmail, sendEmail } from "../_shared/invoice-email.ts";
import { PAID_IN_FULL_INVOICE_EMAIL_ENABLED } from "../_shared/feature-flags.ts";
import { paidInFullDeps, sendPaidInFullInvoices } from "./paid-in-full.ts";

let _supabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
  }
  return _supabase;
}

/**
 * A payment must always land in the pipeline, even when the invoice was made
 * from a hand-built proposal that was never linked to a deal. Resolution order:
 * invoice.deal_id -> agreement.deal_id -> proposal.deal_id -> existing deal with
 * the same contact email -> create a new deal. The resolved id is written back
 * to the invoice (and agreement) so later events skip this lookup.
 */
async function resolveDealId(inv: any): Promise<string | null> {
  const supabase = getSupabase();
  const invEmail = (inv.client_email || "").trim().toLowerCase();

  // Guard: a hand-built proposal can be attached to the wrong deal. Only trust a
  // pre-linked deal when its contact email matches the invoice's client email.
  if (inv.deal_id) {
    const { data: linked } = await supabase
      .from("deals").select("id, contact_email").eq("id", inv.deal_id).maybeSingle();
    const linkedEmail = ((linked as any)?.contact_email || "").trim().toLowerCase();
    if (linked && (!invEmail || linkedEmail === invEmail)) return inv.deal_id as string;
    console.warn(
      `invoice ${inv.id} is linked to deal ${inv.deal_id} with a different client email; re-resolving`,
    );
  }

  let dealId: string | null = null;


  if (inv.agreement_id) {
    const { data: agr } = await supabase
      .from("signed_agreements").select("deal_id, proposal_id").eq("id", inv.agreement_id).maybeSingle();
    dealId = (agr as any)?.deal_id || null;
    if (!dealId && (agr as any)?.proposal_id) {
      const { data: prop } = await supabase
        .from("proposals").select("deal_id").eq("id", (agr as any).proposal_id).maybeSingle();
      dealId = (prop as any)?.deal_id || null;
    }
    // Same guard: reject an inherited deal that belongs to a different client.
    if (dealId && invEmail) {
      const { data: cand } = await supabase
        .from("deals").select("contact_email").eq("id", dealId).maybeSingle();
      const candEmail = ((cand as any)?.contact_email || "").trim().toLowerCase();
      if (!cand || candEmail !== invEmail) {
        console.warn(`agreement/proposal deal ${dealId} does not match invoice client ${invEmail}; ignoring`);
        dealId = null;
      }
    }
  }

  const email = invEmail;
  if (!dealId && email) {
    const { data: existing } = await supabase
      .from("deals").select("id").ilike("contact_email", email)
      .order("created_at", { ascending: false }).limit(1);
    dealId = (existing as any)?.[0]?.id || null;
  }


  if (!dealId && email) {
    const { data: created, error: createError } = await supabase.from("deals").insert({
      contact_email: email,
      contact_name: inv.client_name || null,
      event_type: inv.event_type || null,
      event_date: inv.event_date || null,
      location: inv.venue || null,
      // Stored in cents: every reader (calendar helper, admin UI) divides by 100.
      deal_value: inv.total_cents || null,
      stage: "new",
      source: "invoice_payment",
      notes: "Auto-created from a paid invoice (no linked deal existed).",
    }).select("id").maybeSingle();
    if (createError) console.error("deal auto-create failed", createError);
    dealId = (created as any)?.id || null;
  }

  if (dealId) {
    await supabase.from("event_invoices").update({ deal_id: dealId }).eq("id", inv.id);
    if (inv.agreement_id) {
      await supabase.from("signed_agreements").update({ deal_id: dealId }).eq("id", inv.agreement_id);
    }
  }
  return dealId;
}

async function handleCheckoutCompleted(session: any, env: StripeEnv) {

  const invoiceId = session.metadata?.invoice_id;
  if (!invoiceId) {
    console.warn("checkout session without metadata.invoice_id", session.id);
    return;
  }

  const supabase = getSupabase();
  const { data, error: readError } = await supabase
    .from("event_invoices").select("*").eq("id", invoiceId).maybeSingle();
  if (readError) {
    console.error("event_invoices read failed", invoiceId, readError);
    throw new Error(`Invoice read failed: ${readError.message}`);
  }
  if (!data) {
    console.warn("no event_invoices row for", invoiceId);
    return;
  }
  const inv = data as unknown as Invoice & { deposit_paid_at?: string | null };
  // A void or cancelled invoice is never marked paid and never emails anyone.
  // A real payment on one needs Scott's manual review in Stripe.
  if (isInactiveInvoice((data as any).status)) {
    console.error("payment received on inactive invoice; left unchanged", invoiceId, (data as any).status, session.id);
    return;
  }

  const paid = Number(session.amount_total ?? session.metadata?.amount_cents ?? 0);
  const alreadyPaid = inv.amount_paid_cents || 0;
  // Idempotency: the same session must never be counted twice.
  if ((data as any).stripe_session_id === session.id) return;

  const newPaid = Math.min(alreadyPaid + paid, inv.total_cents);
  const fullyPaid = newPaid >= inv.total_cents;
  const now = new Date().toISOString();

  const { error: updateError } = await supabase.from("event_invoices").update({
    amount_paid_cents: newPaid,
    status: fullyPaid ? "paid" : "deposit_paid",
    environment: env,
    stripe_session_id: session.id,
    stripe_payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : null,
    // A settled payment always leaves a clean state: drop any in-flight lock.
    pending_session_id: null,
    pending_since: null,
    pending_alert_sent_at: null,
    ...(fullyPaid ? { paid_in_full_at: now } : { deposit_paid_at: inv.deposit_paid_at || now }),
  }).eq("id", inv.id);

  if (updateError) {
    // Surface the failure so Stripe retries instead of us silently 200-ing.
    console.error("event_invoices update failed", inv.id, updateError);
    throw new Error(`Invoice update failed: ${updateError.message}`);
  }

  const updated: Invoice = { ...inv, amount_paid_cents: newPaid };
  const templateV2 = fullyPaid ? false : await invoiceIsTemplateV2(supabase, inv.agreement_id);
  // LWRC-69: while STATIONERY_EMAILS_ENABLED is true, the first payment on a
  // signed proposal sends ONE welcome confirmation instead of this receipt.
  // Switch off, or anything missing or unsure: the receipt below goes out
  // exactly as it always has.
  const welcome = await welcomeForPayment({
    inv: updated,
    alreadyPaidCents: alreadyPaid,
    hadEarlierPayment: !!(inv.deposit_paid_at || (data as any).paid_in_full_at || (data as any).stripe_session_id),
    paidCents: paid,
    fullyPaid,
    paymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
  }, () => welcomeDeps(supabase));
  if (welcome.sent) {
    console.log(`welcome confirmation sent for invoice ${inv.id}; separate receipt not sent`);
  } else if (inv.client_email) {
    const { subject, html } = receiptEmail(updated, paid, fullyPaid, { templateV2 });
    await sendEmail(inv.client_email, subject, html);
  }
  const { subject, html } = receiptEmail(updated, paid, fullyPaid, { templateV2 });
  await sendEmail("scott.syme@whiterabbitla.com", `[Payment] ${inv.client_name || "Client"}: ${subject}`, html);

  // Best-effort calendar safety net: a paid invoice (deposit or full) guarantees
  // the linked deal is booked and synced to Google Calendar. Never throws.
  try {
    const dealId = await resolveDealId(inv);
    if (dealId) {

      const { data: deal } = await supabase
        .from("deals")
        .select("event_date, location, event_type, stage")
        .eq("id", dealId)
        .maybeSingle();

      if (deal) {
        const backfill: Record<string, unknown> = {};
        if (!deal.event_date && (inv as any).event_date) backfill.event_date = (inv as any).event_date;
        if (!deal.location && (inv as any).venue) backfill.location = (inv as any).venue;
        if (!deal.event_type && (inv as any).event_type) backfill.event_type = (inv as any).event_type;
        if (Object.keys(backfill).length > 0) {
          const { error: backfillError } = await supabase.from("deals").update(backfill).eq("id", dealId);
          if (backfillError) console.error("deal backfill failed", dealId, backfillError);
        }

        const targetStage = deal.stage === "completed" ? "completed" : "booked";
        const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/newsletter-admin`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action: "update_deal_stage",
            adminPassword: Deno.env.get("ADMIN_PASSWORD"),
            dealId,
            stage: targetStage,
            // Booking gate: if this deal is not signed and paid, newsletter-admin
            // leaves the stage alone and flags it for Scott instead of failing.
            system_caller: "payments-webhook",
          }),
        });
        if (!res.ok) {
          console.error(`calendar safety net failed for deal ${dealId} [${res.status}]: ${(await res.text()).slice(0, 300)}`);
        } else {
          console.log(`calendar safety net: deal ${dealId} set to ${targetStage} and synced after payment`);
        }
      }
    }
  } catch (e) {
    console.error("calendar safety net error (ignored):", e);
  }

  // Paid in full: one follow-up email with a PAID invoice per payment. Runs
  // last, behind its switch, and can never fail or change the payment above.
  // LWRC-69: not sent when the welcome confirmation already carried this
  // payment's receipt. Nothing else follows in this handler.
  if (welcome.sent) return;
  if (fullyPaid && PAID_IN_FULL_INVOICE_EMAIL_ENABLED) {
    try {
      await sendPaidInFullInvoices({
        inv: updated,
        priorPaymentIntentId: (data as any).stripe_payment_intent_id ?? null,
        alreadyPaidCents: alreadyPaid,
        finalPaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
        finalPaidCents: paid,
      }, paidInFullDeps(supabase));
    } catch (e) {
      console.error("paid in full invoices email error (ignored):", e);
    }
  }
}

/**
 * A bank/ACH payment is in flight: lock the invoice so the client cannot start
 * a second checkout while the transfer clears. Best-effort, never throws.
 */
async function setPendingLock(session: any) {
  try {
    const invoiceId = session.metadata?.invoice_id;
    if (!invoiceId) return;
    const supabase = getSupabase();
    const { data } = await supabase
      .from("event_invoices").select("id, pending_session_id").eq("id", invoiceId).maybeSingle();
    if (!data) return;
    if ((data as any).pending_session_id === session.id) return; // already locked to this session
    const { error } = await supabase.from("event_invoices").update({
      pending_session_id: session.id,
      pending_since: new Date().toISOString(),
      pending_alert_sent_at: null,
    }).eq("id", invoiceId);
    if (error) console.error("pending lock failed", invoiceId, error);
    else console.log(`pending lock set on invoice ${invoiceId} for session ${session.id}`);
  } catch (e) {
    console.error("pending lock error (ignored):", e);
  }
}

/**
 * A bank payment failed or the session expired: unlock the invoice, record the
 * failure, and let the client and Scott know. Best-effort, never throws.
 */
async function handlePaymentFailed(session: any, reason: string) {
  try {
    const invoiceId = session.metadata?.invoice_id;
    if (!invoiceId) return;
    const supabase = getSupabase();
    const { data } = await supabase
      .from("event_invoices").select("*").eq("id", invoiceId).maybeSingle();
    if (!data) return;
    const inv = data as unknown as Invoice;
    if (inv.status === "paid") return; // nothing to unlock on a settled invoice
    if (isInactiveInvoice(inv.status)) return; // void/cancelled: no failure emails

    const { error } = await supabase.from("event_invoices").update({
      pending_session_id: null,
      pending_since: null,
      pending_alert_sent_at: null,
      last_payment_failed_at: new Date().toISOString(),
    }).eq("id", invoiceId);
    if (error) console.error("payment failure unlock failed", invoiceId, error);

    const link = payUrl(inv);
    if (inv.client_email) {
      const { subject, html } = paymentFailedEmail(inv);
      await sendEmail(inv.client_email, subject, html);
    }
    await sendEmail(
      "scott.syme@whiterabbitla.com",
      `[Payment failed] ${inv.client_name || "Client"} - ${inv.tier_name || "invoice"}, invoice still open`,
      `<p>A payment did not go through (${reason}).</p><p>Client: ${inv.client_name || "unknown"}<br/>Experience: ${inv.tier_name || "n/a"}<br/>Invoice is still open.</p><p><a href="${link}">${link}</a></p>`,
    );
    console.log(`payment failure handled for invoice ${invoiceId} (${reason})`);
  } catch (e) {
    console.error("payment failure handler error (ignored):", e);
  }
}

// Read-only Stripe GET used when a refund/dispute event carries no Charge.
async function readCharge(chargeId: string): Promise<Record<string, any> | null> {
  if (!/^(ch|py)_[A-Za-z0-9]+$/.test(chargeId)) return null;
  const key = Deno.env.get("STRIPE_SECRET_KEY_LIVE") || Deno.env.get("STRIPE_SECRET_KEY") || "";
  if (!key) return null;
  const res = await fetch(`https://api.stripe.com/v1/charges/${chargeId}?expand[]=refunds`, { method: "GET", headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) { await res.text(); throw new Error(`charge read failed: ${res.status}`); }
  return await res.json();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  // In BYOK mode there is a single account key, so the environment is derived
  // from the secret key prefix. The `?env=` query param still overrides it
  // (the Stripe dashboard webhook URL can omit it entirely).
  const rawEnv = new URL(req.url).searchParams.get("env");
  const env: StripeEnv = rawEnv === "live" ? "live" : rawEnv === "sandbox" ? "sandbox" : stripeEnvironment();

  let event: any;
  try {
    event = await verifyWebhook(req, env);
  } catch (e) {
    // Signature/parse failure: never retryable.
    console.error("Webhook signature verification failed:", e);
    return new Response("Webhook error", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        // ACH/bank transfers complete checkout while still "unpaid": lock the
        // invoice now and record the money only once it settles.
        if (session.payment_status === "unpaid") await setPendingLock(session);
        else await handleCheckoutCompleted(session, env);
        break;
      }
      case "checkout.session.processing":
        await setPendingLock(event.data.object);
        break;
      case "checkout.session.async_payment_succeeded":
        await handleCheckoutCompleted(event.data.object, env);
        break;
      case "checkout.session.async_payment_failed":
        await handlePaymentFailed(event.data.object, "async_payment_failed");
        break;
      case "checkout.session.expired":
        await handlePaymentFailed(event.data.object, "session_expired");
        break;
      default:
        if (HANDLED_EVENTS.includes(event.type)) {
          await handleRefundOrDispute(getSupabase(), event, readCharge);
          break;
        }
        console.log("Unhandled event:", event.type);
    }
    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    // Processing failure: return 500 so Stripe retries the delivery.
    console.error("Webhook processing error:", event?.id, e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
