import { isInactiveInvoice, INACTIVE_INVOICE_STATUS_FILTER } from "../_shared/invoice-status.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { type StripeEnv, createStripeClient } from "../_shared/stripe.ts";
import {
  type Invoice, balanceCents, depositCents, invoiceEmail, money, sendEmail,
} from "../_shared/invoice-email.ts";
import { isFullPaymentPercent } from "../_shared/payment-choice.ts";
import { isAdminRequest } from "../_shared/require-admin.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-password",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const ADMIN_PASSWORD = Deno.env.get("ADMIN_PASSWORD") || "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Admin = allowlisted Google user (Bearer token) OR the legacy admin password.
const isAdmin = (req: Request, body?: any) => isAdminRequest(req, body);

const publicView = (inv: Invoice) => ({
  pay_token: inv.pay_token,
  client_name: inv.client_name,
  event_type: inv.event_type,
  event_date: inv.event_date,
  venue: inv.venue,
  tier_name: inv.tier_name,
  total_cents: inv.total_cents,
  deposit_percent: inv.deposit_percent,
  deposit_cents: depositCents(inv),
  balance_cents: balanceCents(inv),
  amount_paid_cents: inv.amount_paid_cents,
  status: inv.status,
  is_processing: !!(inv as any).pending_session_id,
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "";
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

    // PUBLIC: load an invoice by its pay token
    if (action === "get") {
      const token = url.searchParams.get("token") || body?.token;
      if (!token) return json({ error: "Missing token" }, 400);
      const { data } = await supabase.from("event_invoices").select("*").eq("pay_token", token).maybeSingle();
      if (!data) return json({ error: "Invoice not found" }, 404);
      return json({ invoice: publicView(data as Invoice) });
    }

    // PUBLIC: start an embedded checkout session for this invoice
    if (action === "checkout" && req.method === "POST") {
      const { token, option, environment, origin } = body || {};
      if (!token) return json({ error: "Missing token" }, 400);
      if (environment !== "sandbox" && environment !== "live") {
        return json({ error: "Invalid environment" }, 400);
      }
      const env = environment as StripeEnv;
      const baseUrl = typeof origin === "string" && origin.startsWith("http")
        ? origin.replace(/\/$/, "")
        : "https://whiterabbitla.com";


      const { data } = await supabase.from("event_invoices").select("*").eq("pay_token", token).maybeSingle();
      if (!data) return json({ error: "Invoice not found" }, 404);
      const inv = data as Invoice;
      if (inv.status === "paid") return json({ error: "This invoice is already paid in full." }, 400);
      if (isInactiveInvoice(inv.status)) return json({ error: "This invoice is no longer active." }, 400);
      // A payment is already in flight (typically a bank transfer clearing):
      // refuse a second checkout so the client cannot pay twice.
      if ((data as any).pending_session_id) {
        return json({
          error: "A payment is already processing for this invoice. Please wait for it to clear.",
          processing: true,
        }, 409);
      }


      const kind: "deposit" | "full" | "balance" =
        inv.amount_paid_cents > 0
          ? "balance"
          // An invoice the client chose to pay in full has no deposit step.
          : option === "full" || isFullPaymentPercent(inv.deposit_percent) ? "full" : "deposit";
      const amount =
        kind === "balance" ? balanceCents(inv) : kind === "full" ? inv.total_cents : depositCents(inv);
      if (amount < 50) return json({ error: "Nothing left to pay." }, 400);

      const label =
        kind === "balance"
          ? `Remaining balance — ${inv.tier_name || "White Rabbit LA"}`
          : kind === "full"
            ? `${inv.tier_name || "White Rabbit LA"} — paid in full`
            : `${inv.tier_name || "White Rabbit LA"} — ${inv.deposit_percent}% deposit`;

      const stripe = createStripeClient(env);
      const session = await stripe.checkout.sessions.create({
        line_items: [{
          price_data: {
            currency: "usd",
            product_data: {
              name: label,
              description: [inv.event_type, inv.event_date, inv.venue].filter(Boolean).join(" · ") || undefined,
            },
            unit_amount: amount,
          },
          quantity: 1,
        }],
        mode: "payment",
        // ACH bank transfer first, card as the fallback.
        payment_method_types: ["us_bank_account", "card"],
        success_url: `${baseUrl}/pay/${inv.pay_token}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/pay/${inv.pay_token}`,
        ...(inv.client_email ? { customer_email: inv.client_email } : {}),
        payment_intent_data: { description: label },
        metadata: { invoice_id: inv.id, kind, amount_cents: String(amount) },
      });

      return json({ url: session.url });
    }


    // ---- ADMIN ----
    if (!(await isAdmin(req, body))) return json({ error: "Unauthorized" }, 401);

    if (action === "list") {
      const { data, error } = await supabase
        .from("event_invoices").select("*").order("created_at", { ascending: false }).limit(300);
      if (error) return json({ error: error.message }, 500);
      return json({ invoices: data || [] });
    }

    if (action === "create" && req.method === "POST") {
      const {
        agreement_id, deal_id, client_name, client_email, event_type, event_date,
        venue, tier_name, total_cents, deposit_percent, send = true,
      } = body || {};
      if (!total_cents || total_cents < 100) return json({ error: "total_cents required" }, 400);

      const token = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
      const { data, error } = await supabase.from("event_invoices").insert({
        agreement_id: agreement_id || null,
        deal_id: deal_id || null,
        pay_token: token,
        client_name: client_name || null,
        client_email: client_email || null,
        event_type: event_type || null,
        event_date: event_date || null,
        venue: venue || null,
        tier_name: tier_name || null,
        total_cents,
        deposit_percent: deposit_percent ?? 50,
      }).select().single();
      if (error) return json({ error: error.message }, 500);

      const inv = data as Invoice;
      if (send && inv.client_email) {
        const { subject, html } = invoiceEmail(inv);
        await sendEmail(inv.client_email, subject, html);
      }
      return json({ ok: true, invoice: inv });
    }

    if (action === "resend" && req.method === "POST") {
      const { id } = body || {};
      const { data } = await supabase.from("event_invoices").select("*").eq("id", id).maybeSingle();
      if (!data) return json({ error: "Not found" }, 404);
      const inv = data as Invoice;
      if (isInactiveInvoice(inv.status)) return json({ error: "This invoice is no longer active." }, 400);
      if (!inv.client_email) return json({ error: "No client email on this invoice" }, 400);
      const { subject, html } = invoiceEmail(inv);
      await sendEmail(inv.client_email, subject, html);
      return json({ ok: true });
    }

    if (action === "cancel" && req.method === "POST") {
      const { id } = body || {};
      const { error } = await supabase.from("event_invoices").update({ status: "canceled" }).eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // Settle an invoice paid outside Stripe (cash, check, Venmo, Zelle, wire).
    // Supports full or partial amounts and stays backward compatible: with no
    // amount_cents it settles the whole remaining balance.
    if (action === "mark_paid" && req.method === "POST") {
      const { id, amount_cents, method, note } = body || {};
      const { data } = await supabase.from("event_invoices").select("*").eq("id", id).maybeSingle();
      if (!data) return json({ error: "Not found" }, 404);
      const inv = data as Invoice & {
        deposit_paid_at: string | null;
        external_note: string | null;
      };
      if (isInactiveInvoice(inv.status)) return json({ error: "This invoice is no longer active." }, 400);

      // The submitted amount is the total recorded on this invoice, not an
      // addition, so a mistyped payment can be corrected by resubmitting.
      const amount =
        typeof amount_cents === "number" && amount_cents > 0
          ? Math.round(amount_cents)
          : inv.total_cents;
      const newPaid = Math.min(amount, inv.total_cents);
      const fullyPaid = newPaid >= inv.total_cents;
      const now = new Date().toISOString();

      const { error } = await supabase.from("event_invoices").update({
        amount_paid_cents: newPaid,
        status: fullyPaid ? "paid" : "deposit_paid",
        payment_method: method || "manual",
        external_note: note ?? inv.external_note ?? null,
        // A manual settle ends any in-flight Stripe lock.
        pending_session_id: null,
        pending_since: null,
        pending_alert_sent_at: null,
        ...(fullyPaid
          ? { paid_in_full_at: now }
          : { deposit_paid_at: inv.deposit_paid_at || now }),
      }).eq("id", id);
      if (error) return json({ error: error.message }, 500);

      // Best-effort calendar safety net, mirroring payments-webhook: an
      // externally paid booking should still land on Google Calendar.
      try {
        const dealId = (inv as any).deal_id as string | null;
        if (dealId) {
          const { data: deal } = await supabase
            .from("deals")
            .select("event_date, location, event_type, stage")
            .eq("id", dealId)
            .maybeSingle();
          if (deal) {
            const backfill: Record<string, unknown> = {};
            if (!deal.event_date && inv.event_date) backfill.event_date = inv.event_date;
            if (!deal.location && inv.venue) backfill.location = inv.venue;
            if (!deal.event_type && inv.event_type) backfill.event_type = inv.event_type;
            if (Object.keys(backfill).length > 0) {
              await supabase.from("deals").update(backfill).eq("id", dealId);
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
                system_caller: "invoice-api",
              }),
            });
            if (!res.ok) {
              console.error(`manual settle calendar sync failed for deal ${dealId} [${res.status}]`);
            }
          }
        }
      } catch (e) {
        console.error("manual settle calendar sync error (ignored):", e);
      }

      // No client receipt here: Scott handles the offline payment conversation.
      return json({
        ok: true,
        status: fullyPaid ? "paid" : "deposit_paid",
        amount_paid_cents: newPaid,
        fully_paid: fullyPaid,
        note: `Recorded ${money(amount)} via ${method || "manual"}.`,
      });
    }

    // Clear a payment recorded by mistake and put the invoice back to open.
    if (action === "undo_payment" && req.method === "POST") {
      const { id } = body || {};
      if (!id) return json({ error: "Missing id" }, 400);
      // Never touch a canceled invoice: undoing must not resurrect it into the
      // reminder cycle or re-enable its public checkout page.
      const { data, error } = await supabase.from("event_invoices").update({
        amount_paid_cents: 0,
        payment_method: null,
        paid_in_full_at: null,
        deposit_paid_at: null,
        status: "open",
        external_note: null,
        stripe_session_id: null,
        stripe_payment_intent_id: null,
        pending_session_id: null,
        pending_since: null,
        pending_alert_sent_at: null,
      }).eq("id", id).not("status", "in", INACTIVE_INVOICE_STATUS_FILTER).select("id");
      if (error) return json({ error: error.message }, 500);
      if (!data || data.length === 0) return json({ ok: false, error: "Invoice is canceled" }, 400);
      return json({ ok: true });
    }

    if (action === "set_email_pause" && req.method === "POST") {
      const { id, paused } = body || {};
      if (typeof paused !== "boolean") return json({ error: "paused must be a boolean" }, 400);
      const { error } = await supabase
        .from("event_invoices")
        .update({ client_emails_paused: paused })
        .eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, paused });
    }


    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("invoice-api error", e);
    return json({ error: (e as Error).message }, 500);
  }
});
