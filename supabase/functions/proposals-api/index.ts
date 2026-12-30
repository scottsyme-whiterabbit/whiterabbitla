import { holdSigningClientEmail } from "../_shared/welcome-confirmation.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { gatedResendFetch } from "../_shared/send-gate.ts";
import { eventDateForAlert, eventDateForClient, eventDateIso, isShortNoticeEvent, parseEventDate } from "../_shared/event-date.ts";
import {
  type DayOfDetails,
  dayOfAgreementColumns,
  dealLogisticsFill,
  hasDayOfDetails,
  ownerDayOfDetailsBlock,
  sanitizeDayOfDetails,
} from "../_shared/day-of-logistics.ts";
import {
  type Invoice,
  depositCents,
  emailShell,
  money,
  parsePriceToCents,
  payUrl,
} from "../_shared/invoice-email.ts";
import { isAdminRequest } from "../_shared/require-admin.ts";
import { buildAgreementPdf } from "../_shared/agreement-pdf.ts";
import { buildInvoicePdf } from "../_shared/invoice-pdf.ts";
import { SIGNING_INVOICE_PDF_ENABLED } from "../_shared/feature-flags.ts";
import { applyAgreementTerms, applyV2PaymentWording } from "../_shared/agreement-terms.ts";
import { resolveSelectedTier } from "./selected-tier.ts";
import {
  type PaymentChoice,
  amountDueCents,
  choiceFromDepositPercent,
  clientPaymentChoiceButton,
  clientPaymentChoiceParagraphHtml,
  depositPercentFor,
  ownerPaymentChoiceLine,
  resolvePaymentChoice,
  shortNoticePaymentChoice,
} from "../_shared/payment-choice.ts";
import { safeErrorPayload } from "../_shared/safe-error.ts";
import {
  defaultHoldUntilIso,
  v2SendHoldUntilIso,
  proposalLinkFromPosted,
  proposalPublicLink,
  renderProposalSendEmailHtml,
  renderProposalSendEmailText,
  resolveProposalSendMessage,
} from "../_shared/proposal-send-email.ts";
import { type HoldDisplay, publicProposal, publicReservation, publicSignResponse } from "./public-response.ts";
import { hasCompetingHold } from "../_shared/date-conflicts.ts";
import { INACTIVE_INVOICE_STATUS_FILTER } from "../_shared/invoice-status.ts";
import { dealIsSignedAndPaid } from "../_shared/booking-gate.ts";
import { proposalValueCents, shouldFillDealValue } from "./deal-value.ts";

// Link a hand-built proposal to its existing deal (by email) and fill an empty
// deal value from the recommended tier. Never creates deals, never sends email,
// never overwrites a set value. Failures are logged and never block the save.
async function syncDealValue(supabase: any, p: any) {
  try {
    if (!p?.id) return;
    let dealId: string | null = p.deal_id || null;
    if (!dealId && p.recipient_email) {
      const { data: d } = await supabase.from("deals").select("id")
        .eq("contact_email", String(p.recipient_email).trim().toLowerCase())
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      dealId = d?.id || null;
      if (dealId) await supabase.from("proposals").update({ deal_id: dealId }).eq("id", p.id);
    }
    if (!dealId) return;
    const cents = proposalValueCents(p.tiers);
    const { data: deal } = await supabase.from("deals").select("deal_value").eq("id", dealId).maybeSingle();
    if (deal && shouldFillDealValue(deal.deal_value, cents)) {
      await supabase.from("deals").update({ deal_value: cents }).eq("id", dealId).or("deal_value.is.null,deal_value.eq.0");
    }
  } catch (e) {
    console.warn("[proposals-api] syncDealValue failed", e);
  }
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-password",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMIN_PASSWORD = Deno.env.get("ADMIN_PASSWORD") || "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const slugify = (first: string, last: string) => {
  const base = `${first}-${last}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "proposal";
  const rand = Math.random().toString(36).slice(2, 8);
  return `${base}-${rand}`;
};

/* ---------- hold extension note (same shell as proposal-followup) ---------- */
const HOLD_LOGO_URL = "https://whiterabbitla.com/email-assets/wr-logo-stars.png";
const HOLD_GROUND = "#283932";
const HOLD_GOLD = "#C79A54";
const HOLD_CREAM = "#F8F6F1";
const HOLD_CREAM_SOFT = "#EDE9E1";
const HOLD_SAND = "#DDCEB1";
const HOLD_SAGE = "#7E9188";
const HOLD_BODY_FONT = "'Montserrat', Helvetica, Arial, sans-serif";

const escHtml = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** "Tuesday, September 30" from a YYYY-MM-DD date. */
const holdLongDate = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

/** "September 30" from a YYYY-MM-DD date. */
const holdShortDate = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

async function sendHoldExtensionEmail(opts: {
  to: string;
  firstName: string;
  eventDate: string;
  holdUntil: string;
}): Promise<boolean> {
  if (!RESEND_API_KEY || !opts.to) return false;
  const { to, firstName, holdUntil } = opts;
  const eventDate = eventDateForClient(opts.eventDate) || "your date";
  const through = holdLongDate(holdUntil);
  const subject = `${firstName}, your date is held through ${holdShortDate(holdUntil)}`;

  const p = (text: string) =>
    `<p style="margin:0 0 18px;font-family:${HOLD_BODY_FONT};font-size:15px;line-height:1.75;color:${HOLD_CREAM};">${text}</p>`;

  const inner =
    p(`${escHtml(firstName)},`) +
    p(
      `Just so you have it in writing: I am holding ${escHtml(eventDate)} for you through ${escHtml(through)}.`,
    ) +
    p("Nothing needed before then. If the timing shifts on your end, tell me and I will work around it.") +
    `<div style="margin:30px 0 0;font-family:${HOLD_BODY_FONT};font-size:14px;line-height:1.7;color:${HOLD_CREAM_SOFT};">
      Scott Syme<br/>
      Magician<br/>
      (424) 394-1850<br/>
      <a href="https://whiterabbitla.com" style="color:${HOLD_SAND};text-decoration:none;">whiterabbitla.com</a>
    </div>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:${HOLD_GROUND};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${HOLD_GROUND};">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px;max-width:100%;background:${HOLD_GROUND};">
        <tr><td style="padding:24px 40px 28px;text-align:center;">
          <img src="${HOLD_LOGO_URL}" alt="White Rabbit LA" width="150" style="width:150px;max-width:60%;height:auto;display:block;margin:0 auto;border:0;outline:none;text-decoration:none;" />
        </td></tr>
        <tr><td style="padding:0 40px 36px;">${inner}</td></tr>
        <tr><td style="padding:0 40px 36px;text-align:center;">
          <div style="height:1px;background:${HOLD_GOLD};opacity:.5;margin:0 0 16px;"></div>
          <div style="font-family:${HOLD_BODY_FONT};font-size:11px;color:${HOLD_SAGE};line-height:1.6;">
            White Rabbit LA &middot; Los Angeles, CA<br/>
            7393 W. Manchester Ave #209, Los Angeles, CA 90045
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = `${firstName},

Just so you have it in writing: I am holding ${eventDate} for you through ${through}.

Nothing needed before then. If the timing shifts on your end, tell me and I will work around it.

Scott Syme
Magician
(424) 394-1850
whiterabbitla.com`;

  const res = await gatedResendFetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Scott Syme <scott.syme@whiterabbitla.com>",
      to: [to],
      subject,
      html,
      text,
      reply_to: "scott.syme@whiterabbitla.com",
      headers: {
        "List-Unsubscribe": `<https://whiterabbitla.com/unsubscribe?email=${encodeURIComponent(to)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
  });
  if (!res.ok) console.error("hold extension email failed", res.status, await res.text().catch(() => ""));
  return res.ok;
}

const slugifyVenue = (venue: string) => {
  const base = (venue || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "residency";
  const rand = Math.random().toString(36).slice(2, 8);
  return `${base}-${rand}`;
};

// Admin = allowlisted Google user (Bearer token) OR the legacy admin password.
const isAdmin = (req: Request, body?: any) => isAdminRequest(req, body);

// --- Cheap abuse limit for the PUBLIC sign action -------------------------
// In-memory per-isolate counter: 5 sign attempts per IP per hour. A real
// client signs once, so this never touches a genuine signature.
const SIGN_LIMIT = 5;
const SIGN_WINDOW_MS = 60 * 60 * 1000;
const signAttempts = new Map<string, number[]>();
const signRateLimited = (ip: string) => {
  if (!ip) return false;
  const now = Date.now();
  const hits = (signAttempts.get(ip) || []).filter((t) => now - t < SIGN_WINDOW_MS);
  if (hits.length >= SIGN_LIMIT) {
    signAttempts.set(ip, hits);
    return true;
  }
  hits.push(now);
  signAttempts.set(ip, hits);
  return false;
};

const plausibleEmail = (s: unknown) =>
  typeof s === "string" && /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(s.trim()) && s.trim().length <= 200;

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Same visual language as the shared invoice-email detailsBlock. */
const signDetailsBlock = (inv: Invoice) => {
  const rows: string[] = [];
  if (inv.tier_name) rows.push(`<strong>Experience:</strong> ${esc(inv.tier_name)}`);
  if (inv.event_type) rows.push(`<strong>Occasion:</strong> ${esc(inv.event_type)}`);
  const shownDate = eventDateForClient(inv.event_date);
  if (shownDate) rows.push(`<strong>Date:</strong> ${esc(shownDate)}`);
  if (inv.venue) rows.push(`<strong>Venue:</strong> ${esc(inv.venue)}`);
  rows.push(`<strong>Total:</strong> ${money(inv.total_cents)}`);
  return `<div style="background:#ffffff;border:1px solid #e3ddd3;padding:20px 22px;margin:24px 0;font-family:Montserrat,Arial,sans-serif;font-size:14px;line-height:1.9;">
    ${rows.join("<br/>")}
  </div>`;
};

/** The single combined agreement + invoice email sent to the client on signing. */
// `chosen` is set only when a template v2 client picked a payment option in the
// sign form. Without it the email is word for word what it has always been.
function agreementInvoiceEmail(inv: Invoice, agreementText: string, chosen: PaymentChoice | null = null) {
  const first = (inv.client_name || "").trim().split(/\s+/)[0] || "there";
  const body = `<h1 style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:normal;color:#223D34;text-align:center;margin:0 0 26px;">Agreement &amp; Reservation Invoice</h1>
  <p>${esc(first)}, your agreement is signed and your date is being held. This is everything in one place, your reservation, your invoice, and a copy of the agreement for your records.</p>
  ${chosen
    ? clientPaymentChoiceParagraphHtml(inv.total_cents, chosen)
    : `<p>Reserve your date with the 50% deposit of <strong>${money(depositCents(inv))}</strong>, or settle the full <strong>${money(inv.total_cents)}</strong> now, whichever you prefer. The moment payment lands, the date is locked and I take it from there.</p>`}
  ${signDetailsBlock(inv)}`;
  const agreementHtml = `<p style="font-family:Montserrat,Arial,sans-serif;font-size:13px;color:#6c7a72;margin-top:8px;">Your signed agreement is attached as a PDF, and included below for your records:</p>
  <div style="background:#ffffff;border:1px solid #e3ddd3;padding:22px;font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:1.7;color:#223D34;white-space:pre-wrap;">${esc(agreementText)}</div>`;
  const shell = emailShell(body, payUrl(inv), chosen ? clientPaymentChoiceButton(chosen) : "Reserve Your Date");
  // Insert the agreement block just above the signature footer.
  const html = shell.replace(
    '<div style="border-top:1px solid #e3ddd3;',
    `${agreementHtml}<div style="border-top:1px solid #e3ddd3;`,
  );
  return {
    subject: `Your White Rabbit Agreement & Reservation Invoice, ${inv.tier_name || "your evening"}`,
    html,
  };
}


const BOT_UA = /bot|crawler|spider|preview|monitor|slurp|facebookexternalhit|headless|curl|wget|python-requests|okhttp|whatsapp|linkedinbot|bingpreview|google-|proofpoint|barracuda|mimecast|scan/i;

/**
 * Alert Scott when a client opens their proposal.
 * Fires on the first ever view, and again on a return visit after 12 quiet hours.
 */
async function notifyProposalView(p: any, ua: string, lastViewedAt: string | null) {
  if (!RESEND_API_KEY) return;
  if (!ua || BOT_UA.test(ua)) return;
  if (lastViewedAt) {
    const hours = (Date.now() - new Date(lastViewedAt).getTime()) / 36e5;
    if (hours < 12) return;
  }
  const name = `${p.first_name || ""} ${p.last_name || ""}`.trim() || "A client";
  const first = (p.first_name || "").trim() || name;
  const isFirst = !lastViewedAt;
  const link = `https://whiterabbitla.com/proposal/${p.slug}`;
  const rows = [
    p.event_type ? `<strong>Occasion:</strong> ${esc(p.event_type)}` : "",
    p.event_date ? `<strong>Date:</strong> ${esc(eventDateForAlert(p.event_date))}` : "",
    p.venue ? `<strong>Venue:</strong> ${esc(p.venue)}` : "",
    p.recipient_email ? `<strong>Email:</strong> ${esc(p.recipient_email)}` : "",
  ].filter(Boolean).join("<br/>");
  const html = `<div style="background:#F8F6F1;padding:28px;font-family:Helvetica,Arial,sans-serif;color:#223932;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e3ddd3;padding:26px;">
      <p style="font-family:Georgia,serif;font-size:22px;margin:0 0 6px;">${esc(first)} ${isFirst ? "just opened" : "came back to"} the proposal</p>
      <div style="height:2px;background:#DDA73C;width:48px;margin:14px 0 18px;"></div>
      <p style="font-size:14px;line-height:1.8;margin:0 0 16px;">${rows || "No event details on file."}</p>
      <p style="font-size:13px;color:#5C7069;line-height:1.7;margin:0 0 20px;">
        ${isFirst
          ? "This is the first time it has been opened. A short, warm note within the hour lands well."
          : "They have read it before and are back for another look. Worth a gentle nudge."}
      </p>
      <a href="${link}" style="display:inline-block;background:#223932;color:#F8F6F1;text-decoration:none;padding:12px 22px;font-size:12px;letter-spacing:2px;text-transform:uppercase;">View Proposal</a>
      <p style="font-size:11px;color:#5C7069;margin:22px 0 0;">White Rabbit LA</p>
    </div>
  </div>`;
  try {
    await gatedResendFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "White Rabbit System <alerts@whiterabbitla.com>",
        to: ["scott.syme@whiterabbitla.com"],
        reply_to: "scott.syme@whiterabbitla.com",
        subject: `${name} ${isFirst ? "opened" : "reopened"} their proposal`,
        html,
      }),
    }, "resend", true);
  } catch (e) {
    console.error("proposal view notification failed", e);
  }
}


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const requestId = crypto.randomUUID().slice(0, 8);
  const fail = (error: unknown) => json(safeErrorPayload(error, requestId), 500);
  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "";
    const slug = url.searchParams.get("slug") || "";

    // PUBLIC: get proposal by slug
    if (action === "get" && slug) {
      const { data, error } = await supabase.from("proposals").select("*").eq("slug", slug).maybeSingle();
      if (error) return fail(error);
      if (!data) return json({ error: "Not found" }, 404);

      const admin = await isAdmin(req);
      if (!admin) {
        const ua = req.headers.get("user-agent") || "";
        const ref = req.headers.get("referer") || "";
        // Record the view, then decide whether this is worth an alert.
        (async () => {
          try {
            const { data: prior } = await supabase
              .from("proposal_views")
              .select("viewed_at")
              .eq("proposal_id", data.id)
              .order("viewed_at", { ascending: false })
              .limit(1);
            await supabase.from("proposal_views").insert({
              proposal_id: data.id,
              user_agent: ua.slice(0, 500),
              referrer: ref.slice(0, 500),
            });
            await notifyProposalView(data, ua, prior?.[0]?.viewed_at || null);
          } catch (e) {
            console.error("view logging failed", e);
          }
        })();
      }

      // Signed state for the page. Best effort: a failed lookup shows the
      // proposal as unsigned rather than blocking the page.
      let reservation: ReturnType<typeof publicReservation> = null;
      try {
        const { data: agreements } = await supabase
          .from("signed_agreements")
          .select("id, tier_name, event_start_time")
          .eq("proposal_id", data.id)
          .order("signed_at", { ascending: true })
          .limit(1);
        const first = agreements?.[0];
        if (first) {
          const { data: invoices } = await supabase
            .from("event_invoices")
            .select("status, deposit_paid_at, deposit_percent")
            .eq("agreement_id", first.id)
            .not("status", "in", INACTIVE_INVOICE_STATUS_FILTER)
            .limit(10);
          reservation = publicReservation(first, invoices || [], { templateV2: data.template_v2 === true });
        }
      } catch (e) {
        console.error("reservation lookup failed", e);
      }

      // Template v2 only: which hold line the page shows. Older proposals
      // skip this entirely and return exactly what they always have.
      if (data.template_v2 === true) {
        const mode = data.hold_mode;
        const holdDisplay: HoldDisplay = mode === "off"
          ? null
          : mode === "standard"
          ? "standard"
          : mode === "competing"
          ? "competing"
          : (await hasCompetingHold(supabase, data)) ? "competing" : "standard";
        return admin
          ? json({ proposal: data, reservation, hold_display: holdDisplay })
          : json({ proposal: publicProposal(data, holdDisplay), reservation });
      }

      return json({ proposal: admin ? data : publicProposal(data), reservation });
    }

    // PUBLIC: get venue pitch by slug
    if (action === "get_venue" && slug) {
      const { data, error } = await supabase.from("venue_pitches").select("*").eq("slug", slug).maybeSingle();
      if (error) return fail(error);
      if (!data) return json({ error: "Not found" }, 404);

      if (!(await isAdmin(req))) {
        const ua = req.headers.get("user-agent") || "";
        const ref = req.headers.get("referer") || "";
        supabase.from("proposal_views").insert({
          venue_pitch_id: data.id,
          user_agent: ua.slice(0, 500),
          referrer: ref.slice(0, 500),
        }).then(() => {});
      }
      return json({ pitch: data });
    }

    // PUBLIC: sign a proposal agreement
    if (action === "sign" && req.method === "POST") {
      const body = await req.json();
      const {
        proposal_id, proposal_slug, tier_name, tier_price,
        client_name, client_email, event_type, event_date, venue,
        agreement_text: submittedAgreementText, performance_time, arrival_time,
        event_start_time, payment_choice: postedPaymentChoice, day_of: postedDayOf,
        mailing_street, mailing_apt, mailing_city, mailing_state, mailing_zip,
      } = body || {};
      let agreement_text = submittedAgreementText;
      if (!tier_name || !client_name || !agreement_text) {
        return json({ error: "Missing required fields" }, 400);
      }
      // Basic sanity limits
      const trim = (s: any, n = 2000) => (typeof s === "string" ? s.slice(0, n) : null);
      const ua = req.headers.get("user-agent") || "";
      const fwd = req.headers.get("x-forwarded-for") || "";
      const ip = fwd.split(",")[0].trim();

      // Abuse limit: 5 sign attempts per IP per hour (in-memory).
      if (signRateLimited(ip)) {
        return json({ error: "Too many attempts. Please try again later." }, 429);
      }

      // An email address is optional, but if one is given it must be plausible
      // before anything is sent to it.
      if (client_email && !plausibleEmail(client_email)) {
        return json({ error: "Please enter a valid email address." }, 400);
      }

      // Optional start time (HH:MM, 24 hour). Older pages do not send it and
      // are accepted exactly as before.
      const hasStartTime = event_start_time !== undefined && event_start_time !== null && event_start_time !== "";
      if (hasStartTime && (typeof event_start_time !== "string" || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(event_start_time))) {
        return json({ error: "Please choose a valid start time." }, 400);
      }
      const startTime: string | null = hasStartTime ? (event_start_time as string) : null;

      // Look up the STORED proposal (via proposal_id or proposal_slug). Nothing is
      // written, invoiced or emailed unless a real stored proposal is found, and
      // the invoice amount is always derived from its stored tiers.
      let linkedDealId: string | null = null;
      let storedTiers: any[] = [];
      let storedProposalId: string | null = null;
      let storedEventDate: unknown = null;
      if (proposal_id || proposal_slug) {
        const q = supabase.from("proposals").select("id, deal_id, tiers, special_terms, omit_photography, event_date");
        const { data: prop } = proposal_id
          ? await q.eq("id", proposal_id).maybeSingle()
          : await q.eq("slug", proposal_slug).maybeSingle();
        if (prop) {
          linkedDealId = prop.deal_id || null;
          storedProposalId = prop.id as string;
          storedEventDate = (prop as any).event_date ?? null;
          storedTiers = Array.isArray(prop.tiers) ? (prop.tiers as any[]) : [];
          // Agreement terms come ONLY from the stored proposal row, never the browser.
          if (typeof agreement_text === "string") {
            agreement_text = applyAgreementTerms(agreement_text, {
              omit_photography: (prop as any).omit_photography === true,
              special_terms: (prop as any).special_terms ?? null,
            });
          }
        }
      }
      if (!storedProposalId) {
        // Template preview or an unknown proposal: acknowledge with a success
        // state, but store nothing, invoice nothing, send nothing.
        return json(publicSignResponse({}));
      }

      const selectedTier = resolveSelectedTier(storedTiers, tier_name);
      if (selectedTier.status === 400) return json({ error: selectedTier.error }, 400);

      // Pay in full or 50% deposit. Only template v2 proposals can choose; a
      // failed or missing template_v2 read counts as "not v2", so signing can
      // never break on it. No field, or any other proposal: 50%, as always.
      let signIsV2 = false;
      try {
        const { data: v2row, error: v2err } = await supabase
          .from("proposals").select("template_v2").eq("id", storedProposalId).maybeSingle();
        signIsV2 = !v2err && (v2row as any)?.template_v2 === true;
      } catch { signIsV2 = false; }
      // Template v2 agreements never assume a deposit, whatever page sent the
      // text. Every other proposal keeps its agreement wording untouched.
      // Template v2 short notice: the event is seven days away or less (Los
      // Angeles days, from the STORED event date), so pay in full is the only
      // option. An unreadable date is not short notice.
      const signShortNotice = signIsV2 && isShortNoticeEvent(storedEventDate);
      if (signIsV2 && typeof agreement_text === "string") {
        agreement_text = applyV2PaymentWording(agreement_text, { shortNotice: signShortNotice });
      }
      // A stale open form may still post "deposit": short notice reads it as "full".
      const payment_choice = shortNoticePaymentChoice(postedPaymentChoice, signShortNotice);
      const pay = resolvePaymentChoice(payment_choice, signIsV2);
      if (!pay.ok) return json({ error: pay.error }, 400);
      // Only an option the client actually picked changes any wording.
      const chosenPayment: PaymentChoice | null = pay.explicit ? pay.choice : null;
      // Template v2 only: optional day-of answers, cleaned to plain text. Every
      // other proposal ignores the field entirely.
      const dayOf: DayOfDetails | null = signIsV2 ? sanitizeDayOfDetails(postedDayOf) : null;
      const v2PayFields = (inv: Invoice) => {
        if (!signIsV2) return {};
        const choice = choiceFromDepositPercent(inv.deposit_percent);
        return { payment_choice: choice, due_cents: amountDueCents(inv.total_cents, choice) };
      };

      // Idempotent signing: an existing agreement for this proposal returns the
      // same payment details instead of creating a second agreement/invoice.
      {
        const { data: existing } = await supabase
          .from("signed_agreements")
          .select("id")
          .eq("proposal_id", storedProposalId)
          .order("signed_at", { ascending: true })
          .limit(1);
        const prior = existing?.[0];
        if (prior) {
          const { data: priorInv } = await supabase
            .from("event_invoices")
            .select("*")
            .eq("agreement_id", prior.id)
            .order("created_at", { ascending: true })
            .limit(1);
          const inv = priorInv?.[0] as Invoice | undefined;
          if (inv) {
            return json(publicSignResponse({
              pay_token: inv.pay_token,
              total_cents: inv.total_cents,
              deposit_cents: Math.round(inv.total_cents * 0.5),
              pay_url: payUrl(inv),
              ...v2PayFields(inv),
            }));
          }
          return json(publicSignResponse({}));
        }
      }


      const { data, error } = await supabase.from("signed_agreements").insert({
        proposal_id: storedProposalId,
        proposal_slug: trim(proposal_slug, 200),
        deal_id: linkedDealId,
        tier_name: selectedTier.tier.name,
        tier_price: selectedTier.tier.price,
        client_name: trim(client_name, 200),
        client_email: trim(client_email, 200),
        event_type: trim(event_type, 200),
        event_date: trim(event_date, 200),
        venue: trim(venue, 300),
        agreement_text: trim(agreement_text, 20000),
        performance_time: trim(performance_time, 120),
        arrival_time: trim(arrival_time, 120),
        event_start_time: startTime,
        user_agent: ua.slice(0, 500),
        signer_ip: ip.slice(0, 64),
      }).select().single();
      if (error) return fail(error);

      // Host mailing address, so White Rabbit can send a letter. Saved apart
      // from the insert, best effort, so signing (and older pages that send no
      // address) can never fail on it, even before the columns exist.
      {
        const mailingText = (v: unknown, n: number) => {
          if (typeof v !== "string") return null;
          const t = v.trim().slice(0, n);
          return t === "" ? null : t;
        };
        const mailing = {
          mailing_street: mailingText(mailing_street, 200),
          mailing_apt: mailingText(mailing_apt, 100),
          mailing_city: mailingText(mailing_city, 100),
          mailing_state: mailingText(mailing_state, 100),
          mailing_zip: mailingText(mailing_zip, 20),
        };
        if (Object.values(mailing).some((v) => v !== null)) {
          try {
            const { error: mailingErr } = await supabase
              .from("signed_agreements").update(mailing).eq("id", data.id);
            if (mailingErr) console.error("mailing address save failed", mailingErr);
          } catch (e) { console.error("mailing address save failed", e); }
        }
      }

      // Template v2 day-of answers. Best effort and separate from the insert
      // above, so signing can never fail on them. The client's own words stay
      // on the agreement; the deal only has its EMPTY logistics fields filled.
      if (dayOf && hasDayOfDetails(dayOf)) {
        try {
          const { error: dayOfErr } = await supabase
            .from("signed_agreements").update(dayOfAgreementColumns(dayOf)).eq("id", data.id);
          if (dayOfErr) console.error("day-of details save failed", dayOfErr);
        } catch (e) { console.error("day-of details save failed", e); }
        if (linkedDealId) {
          try {
            const { data: dealLog } = await supabase
              .from("deals")
              .select("arrival_time, on_site_contact_name, on_site_contact_phone, parking_access")
              .eq("id", linkedDealId)
              .maybeSingle();
            const fill = dealLog ? dealLogisticsFill(dealLog, dayOf) : {};
            if (Object.keys(fill).length) {
              const { error: fillErr } = await supabase.from("deals").update(fill).eq("id", linkedDealId);
              if (fillErr) console.error("deal day-of fill failed", fillErr);
            }
          } catch (e) { console.error("deal day-of fill failed", e); }
        }
      }


      // Auto-create the payment invoice (50% deposit or pay-in-full) and email it
      // to the client alongside the agreement. Daily reminders are handled by
      // the invoice-reminders function.
      //
      // SECURITY: the amount is resolved from the STORED proposal's tiers only.
      // The client-supplied tier_price is never used for money.
      let invoiceLink = "";
      let createdInvoice: Invoice | null = null;
      const norm = (s: any) => (typeof s === "string" ? s.trim().toLowerCase() : "");
      const matchedTier = storedTiers.length
        ? storedTiers.find((t) => norm(t?.name) === norm(tier_name))
        : null;
      // The amount comes ONLY from the stored proposal's tiers. There is no
      // client-supplied price fallback.
      const authoritativeCents = matchedTier ? parsePriceToCents(matchedTier.price) : null;
      try {
        const cents = authoritativeCents;
        if (cents) {
          const payToken = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
          const isoDate = (() => {
            if (!event_date) return null;
            const d = parseEventDate(event_date);
            return d ? eventDateIso(d) : null;
          })();
          const { data: inv } = await supabase.from("event_invoices").insert({
            agreement_id: data.id,
            deal_id: linkedDealId,
            pay_token: payToken,
            client_name: trim(client_name, 200),
            client_email: trim(client_email, 200),
            event_type: trim(event_type, 200),
            event_date: isoDate,
            venue: trim(venue, 300),
            tier_name: trim(tier_name, 200),
            total_cents: cents,
            deposit_percent: depositPercentFor(pay.choice),
          }).select().single();
          if (inv) {
            createdInvoice = inv as Invoice;
            invoiceLink = payUrl(inv as Invoice);
            // The client email is sent below as ONE combined
            // agreement + invoice message (with PDF attachment).
          }
        }
      } catch (e) { console.error("invoice creation failed", e); }

      // Runs only AFTER the real invoice exists, so newsletter-admin never
      // creates a placeholder "external paid" invoice for this deal.
      // Give the deal the client's start time so the calendar sync below can
      // build a timed event. Only fills an empty time, never overwrites one
      // Scott set, and never blocks signing.
      if (linkedDealId && startTime) {
        try {
          const { error: timeErr } = await supabase
            .from("deals")
            .update({ event_time: startTime })
            .eq("id", linkedDealId)
            .is("event_time", null);
          if (timeErr) console.error("deal start time update failed", timeErr);
        } catch (e) { console.error("deal start time update failed", e); }
      }

      // Booking gate: signing alone no longer books a deal. Booked needs the
      // signed agreement AND a paid deposit, which payments-webhook supplies
      // when the deposit lands. Until then the stage is left alone and only
      // the calendar hold is refreshed.
      if (linkedDealId) {
        try {
          const alreadyPaid = await dealIsSignedAndPaid(supabase, linkedDealId);
          await fetch(`${SUPABASE_URL}/functions/v1/newsletter-admin`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${SERVICE_KEY}`,
            },
            body: JSON.stringify(alreadyPaid
              ? { action: "update_deal_stage", adminPassword: ADMIN_PASSWORD, dealId: linkedDealId, stage: "booked", system_caller: "proposals-api" }
              : { action: "sync_deal_calendar", adminPassword: ADMIN_PASSWORD, dealId: linkedDealId }),
          }).catch(() => {});
        } catch (e) { console.error("auto-book failed", e); }
      }


      // Notify Scott + client (best-effort)
      if (RESEND_API_KEY) {
        const subject = `Signed: ${tier_name} — ${client_name}`;
        const plain = `${client_name} just signed for the ${tier_name} option${tier_price ? ` (${tier_price})` : ""}.

Event: ${event_type || "—"} on ${eventDateForAlert(event_date)}${venue ? ` at ${venue}` : ""}
Client email: ${client_email || "—"}
${chosenPayment && createdInvoice ? `${ownerPaymentChoiceLine(createdInvoice.total_cents, chosenPayment, signShortNotice)}\n` : ""}Signed at: ${new Date().toISOString()}
${ownerDayOfDetailsBlock(dayOf) ? `\n${ownerDayOfDetailsBlock(dayOf)}` : ""}
--- AGREEMENT ---
${agreement_text}
--- END AGREEMENT ---

${invoiceLink ? `Invoice sent automatically: ${invoiceLink}\nDaily reminders will run until the ${chosenPayment === "full" ? "full amount" : "deposit or full amount"} is paid.` : "Invoice NOT auto-created — tier price could not be resolved from the stored proposal; create manually from the Payments tab."}`;
        const htmlBody = `<pre style="font-family:Georgia,serif;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#223D34;background:#F8F5F0;padding:24px;border-radius:4px;">${plain.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}</pre>`;
        try {
          await gatedResendFetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              from: "Scott Syme <scott.syme@whiterabbitla.com>",
              to: ["scott.syme@whiterabbitla.com"],
              subject,
              html: htmlBody,
              text: plain,
              reply_to: client_email || "scott.syme@whiterabbitla.com",
            }),
          }, "resend", true);
        } catch {}
        if (holdSigningClientEmail({ clientEmail: client_email, hasInvoice: !!createdInvoice })) {
          // LWRC-69, only while STATIONERY_EMAILS_ENABLED is true: nothing goes
          // to the client at signing. The welcome confirmation carries the
          // signed agreement once the first payment lands (payments-webhook).
          console.log("stationery: signing email held, welcome confirmation follows the first payment");
        } else if (client_email && createdInvoice) {
          // ONE combined "White Rabbit Agreement & Reservation Invoice" email,
          // with the signed agreement attached as a PDF (best-effort).
          try {
            const { subject: cSubject, html: cHtml } = agreementInvoiceEmail(createdInvoice, agreement_text, chosenPayment);
            const pdfB64 = await buildAgreementPdf(createdInvoice, agreement_text);
            const lastName = (client_name || "client").trim().split(/\s+/).pop() || "client";
            const fileSafe = lastName.replace(/[^A-Za-z0-9-]/g, "") || "client";
            const payload: Record<string, unknown> = {
              from: "Scott Syme <scott.syme@whiterabbitla.com>",
              to: [client_email],
              subject: cSubject,
              html: cHtml,
              reply_to: "scott.syme@whiterabbitla.com",
            };
            if (pdfB64) {
              payload.attachments = [{
                filename: `White-Rabbit-Agreement-${fileSafe}.pdf`,
                content: pdfB64,
              }];
            }
            if (SIGNING_INVOICE_PDF_ENABLED) {
              try {
                const invB64 = await buildInvoicePdf(createdInvoice);
                if (invB64) {
                  const list = Array.isArray(payload.attachments) ? payload.attachments as unknown[] : [];
                  list.push({ filename: `White-Rabbit-Invoice-${fileSafe}.pdf`, content: invB64 });
                  payload.attachments = list;
                }
              } catch (e) { console.error("invoice PDF attach failed", e); }
            }
            await gatedResendFetch("https://api.resend.com/emails", {
              method: "POST",
              headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
          } catch (e) { console.error("combined client email failed", e); }
        } else if (client_email) {
          // No invoice could be created — send the agreement copy on its own.
          try {
            await gatedResendFetch("https://api.resend.com/emails", {
              method: "POST",
              headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
              body: JSON.stringify({
                from: "Scott Syme <scott.syme@whiterabbitla.com>",
                to: [client_email],
                subject: `Your White Rabbit LA agreement, ${tier_name}`,
                text: `${client_name},

Thank you for choosing the ${tier_name} option. A copy of the agreement you just signed is below for your records.

Next, keep an eye out for a second email from me with your invoice and payment link. That is what holds the date. It should land within the hour.

--- AGREEMENT ---
${agreement_text}
--- END AGREEMENT ---

Any questions, just reply to this email or call (424) 394-1850.

Best,
-Scott
White Rabbit LA`,
                reply_to: "scott.syme@whiterabbitla.com",
              }),
            });
          } catch {}
        }
      }

      if (createdInvoice) {
        return json(publicSignResponse({
          pay_token: createdInvoice.pay_token,
          total_cents: createdInvoice.total_cents,
          deposit_cents: Math.round(createdInvoice.total_cents * 0.5),
          pay_url: payUrl(createdInvoice),
          ...v2PayFields(createdInvoice),
        }));
      }
      return json(publicSignResponse({ pay_token: null }));
    }

    // ADMIN actions below
    if (!(await isAdmin(req))) return json({ error: "Unauthorized" }, 401);

    if (action === "list_signed") {
      const { data, error } = await supabase
        .from("signed_agreements")
        .select("*")
        .order("signed_at", { ascending: false })
        .limit(500);
      if (error) return fail(error);
      return json({ agreements: data || [] });
    }

    if (action === "mark_invoiced" && req.method === "POST") {
      const { id } = await req.json();
      if (!id) return json({ error: "Missing id" }, 400);
      const { error } = await supabase
        .from("signed_agreements")
        .update({ invoice_sent_at: new Date().toISOString() })
        .eq("id", id);
      if (error) return fail(error);
      return json({ ok: true });
    }


    // Search across deals, newsletter_contacts, contact_inquiries for prefill
    if (action === "search_contacts") {
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      if (!q || q.length < 2) return json({ results: [] });
      const like = `%${q}%`;
      const [dealsRes, contactsRes, inquiriesRes] = await Promise.all([
        supabase.from("deals").select("id, contact_email, contact_name, company, phone, event_type, event_date, location, guest_count, notes")
          .or(`contact_email.ilike.${like},contact_name.ilike.${like},company.ilike.${like}`).limit(8),
        supabase.from("newsletter_contacts").select("email, name, company, phone")
          .or(`email.ilike.${like},name.ilike.${like},company.ilike.${like}`).limit(8),
        supabase.from("contact_inquiries").select("email, name, phone, event_type, date, location, guest_count, message")
          .or(`email.ilike.${like},name.ilike.${like}`).limit(8),
      ]);
      const results: any[] = [];
      for (const d of dealsRes.data || []) {
        results.push({
          source: "deal", deal_id: d.id, email: d.contact_email, name: d.contact_name, company: d.company,
          phone: d.phone, event_type: d.event_type, event_date: d.event_date, venue: d.location,
          guest_count: d.guest_count, notes: d.notes,
        });
      }
      for (const c of contactsRes.data || []) {
        if (results.find(r => r.email?.toLowerCase() === c.email?.toLowerCase())) continue;
        results.push({ source: "contact", email: c.email, name: c.name, company: c.company, phone: c.phone });
      }
      for (const i of inquiriesRes.data || []) {
        if (results.find(r => r.email?.toLowerCase() === i.email?.toLowerCase())) continue;
        results.push({
          source: "inquiry", email: i.email, name: i.name, phone: i.phone,
          event_type: i.event_type, event_date: i.date, venue: i.location,
          guest_count: i.guest_count, notes: i.message,
        });
      }
      return json({ results: results.slice(0, 12) });
    }

    if (action === "list") {
      const LIST_COLS = "id, slug, first_name, last_name, recipient_email, event_type, event_date, venue, sent_at, created_at, deal_id, followup_step, followup_paused, last_followup_at, hold_until";
      const loadList = (cols: string) => supabase.from("proposals").select(cols).order("created_at", { ascending: false });
      let { data, error }: { data: any[] | null; error: any } = await loadList(`${LIST_COLS}, template_v2`);
      // A database without the template_v2 column yet: list without it, so
      // every row reads as the original template.
      if (error && /template_v2/.test(error.message || "")) ({ data, error } = await loadList(LIST_COLS));
      if (error) return fail(error);

      // Attach view stats
      const ids = (data || []).map((p: any) => p.id);
      let stats: Record<string, { count: number; last: string | null }> = {};
      if (ids.length) {
        const { data: views } = await supabase
          .from("proposal_views")
          .select("proposal_id, viewed_at")
          .in("proposal_id", ids)
          .order("viewed_at", { ascending: false });
        for (const v of views || []) {
          const s = stats[v.proposal_id] ||= { count: 0, last: null };
          s.count++;
          if (!s.last) s.last = v.viewed_at;
        }
      }
      // Status enrichment for list badges (batched, no per-row queries).
      const rows = data || [];
      const slugs = rows.map((p: any) => p.slug).filter(Boolean);
      const dealIds = [...new Set(rows.map((p: any) => p.deal_id).filter(Boolean))];
      const signedById: Record<string, string> = {};
      const signedBySlug: Record<string, string> = {};
      const invoiceByDeal: Record<string, "paid" | "deposit_paid"> = {};
      const stageByDeal: Record<string, string | null> = {};
      const keepLatest = (map: Record<string, string>, key: string | null, at: string | null) => {
        if (!key || !at) return;
        if (!map[key] || at > map[key]) map[key] = at;
      };
      const [agById, agBySlug, invoices, deals] = await Promise.all([
        ids.length ? supabase.from("signed_agreements").select("proposal_id, signed_at").in("proposal_id", ids) : Promise.resolve({ data: [] }),
        slugs.length ? supabase.from("signed_agreements").select("proposal_slug, signed_at").in("proposal_slug", slugs) : Promise.resolve({ data: [] }),
        dealIds.length ? supabase.from("event_invoices").select("deal_id, status").in("deal_id", dealIds).in("status", ["paid", "deposit_paid"]) : Promise.resolve({ data: [] }),
        dealIds.length ? supabase.from("deals").select("id, stage").in("id", dealIds) : Promise.resolve({ data: [] }),
      ]);
      for (const a of (agById as any).data || []) keepLatest(signedById, a.proposal_id, a.signed_at);
      for (const a of (agBySlug as any).data || []) keepLatest(signedBySlug, a.proposal_slug, a.signed_at);
      for (const inv of (invoices as any).data || []) {
        if (inv.status === "paid" || !invoiceByDeal[inv.deal_id]) invoiceByDeal[inv.deal_id] = inv.status;
      }
      for (const d of (deals as any).data || []) stageByDeal[d.id] = d.stage ?? null;

      const enriched = rows.map((p: any) => ({
        ...p,
        view_count: stats[p.id]?.count || 0,
        last_viewed_at: stats[p.id]?.last || null,
        signed_at: signedById[p.id] || signedBySlug[p.slug] || null,
        invoice_status: (p.deal_id && invoiceByDeal[p.deal_id]) || null,
        deal_stage: (p.deal_id && stageByDeal[p.deal_id]) || null,
      }));
      return json({ proposals: enriched });
    }

    if (action === "views" && req.method === "GET") {
      const id = url.searchParams.get("id");
      if (!id) return json({ error: "Missing id" }, 400);
      const { data, error } = await supabase
        .from("proposal_views")
        .select("viewed_at, user_agent, referrer")
        .eq("proposal_id", id)
        .order("viewed_at", { ascending: false })
        .limit(100);
      if (error) return fail(error);
      return json({ views: data });
    }

    if (action === "create" && req.method === "POST") {
      const body = await req.json();
      const newSlug = slugify(body.first_name || "", body.last_name || "");
      const { data, error } = await supabase
        .from("proposals")
        .insert({ ...body, slug: newSlug })
        .select()
        .single();
      if (error) return fail(error);
      await syncDealValue(supabase, data);
      return json({ proposal: data });
    }

    if (action === "update" && req.method === "POST") {
      const body = await req.json();
      const { id, ...updates } = body;
      delete updates.created_at;
      delete updates.updated_at;
      const { data, error } = await supabase
        .from("proposals")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) return fail(error);
      await syncDealValue(supabase, data);

      // If the date, venue or occasion moved, keep the calendar hold in step.
      try {
        if (data?.deal_id && (updates.event_date || updates.venue || updates.event_type)) {
          const dealPatch: Record<string, unknown> = {};
          if (updates.event_date) {
            const d = parseEventDate(updates.event_date);
            if (d) dealPatch.event_date = eventDateIso(d);
          }
          if (updates.venue) dealPatch.location = updates.venue;
          if (updates.event_type) dealPatch.event_type = updates.event_type;
          if (Object.keys(dealPatch).length) {
            await supabase.from("deals").update(dealPatch).eq("id", data.deal_id);
          }
          await fetch(`${SUPABASE_URL}/functions/v1/newsletter-admin`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_KEY}` },
            body: JSON.stringify({
              action: "sync_deal_calendar",
              adminPassword: ADMIN_PASSWORD,
              dealId: data.deal_id,
            }),
          }).catch(() => {});
        }
      } catch (e) {
        console.error("calendar hold refresh failed:", (e as Error).message);
      }
      return json({ proposal: data });
    }

    if (action === "set_followup_pause" && req.method === "POST") {
      const { id, paused } = await req.json();
      if (!id) return json({ error: "Missing id" }, 400);
      const { error } = await supabase
        .from("proposals")
        .update({ followup_paused: paused === true })
        .eq("id", id);
      if (error) return fail(error);
      return json({ ok: true, paused: paused === true });
    }

    if (action === "set_hold" && req.method === "POST") {
      const { id, hold_until } = await req.json();
      if (!id || typeof hold_until !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(hold_until)) {
        return json({ error: "Missing or malformed hold_until (expected YYYY-MM-DD)" }, 400);
      }
      const target = new Date(`${hold_until}T12:00:00Z`);
      if (!isFinite(target.getTime())) return json({ error: "Invalid date" }, 400);
      const todayStr = new Date().toISOString().slice(0, 10);
      if (hold_until <= todayStr) return json({ error: "Hold date must be in the future" }, 400);
      const maxStr = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
      if (hold_until > maxStr) return json({ error: "Hold date cannot be more than 365 days out" }, 400);

      const { data: prop } = await supabase
        .from("proposals")
        .select("id, first_name, recipient_email, event_date, hold_until")
        .eq("id", id)
        .maybeSingle();
      if (!prop) return json({ error: "Proposal not found" }, 404);

      const previous: string | null = prop.hold_until || null;
      const { error } = await supabase
        .from("proposals")
        .update({ hold_until })
        .eq("id", id);
      if (error) return fail(error);

      // Only a genuine extension earns a note to the client.
      let notified = false;
      const isLater = !previous || hold_until > previous;
      if (isLater && prop.recipient_email) {
        notified = await sendHoldExtensionEmail({
          to: prop.recipient_email,
          firstName: (prop.first_name || "there").trim().split(/\s+/)[0] || "there",
          eventDate: (prop.event_date || "").trim(),
          holdUntil: hold_until,
        });
      }
      return json({ ok: true, hold_until, previous, notified });
    }

    if (action === "delete" && req.method === "POST") {
      const { id } = await req.json();
      const { error } = await supabase.from("proposals").delete().eq("id", id);
      if (error) return fail(error);
      return json({ ok: true });
    }

    /* ========== VENUE PITCH ADMIN ACTIONS ========== */

    if (action === "list_venue") {
      const { data, error } = await supabase
        .from("venue_pitches")
        .select("id, slug, venue_name, gm_name, gm_email, submarket, fee_dollars, sent_at, created_at")
        .order("created_at", { ascending: false });
      if (error) return fail(error);

      const ids = (data || []).map((p: any) => p.id);
      let stats: Record<string, { count: number; last: string | null }> = {};
      if (ids.length) {
        const { data: views } = await supabase
          .from("proposal_views")
          .select("venue_pitch_id, viewed_at")
          .in("venue_pitch_id", ids)
          .order("viewed_at", { ascending: false });
        for (const v of views || []) {
          const s = stats[v.venue_pitch_id] ||= { count: 0, last: null };
          s.count++;
          if (!s.last) s.last = v.viewed_at;
        }
      }
      const enriched = (data || []).map((p: any) => ({
        ...p,
        view_count: stats[p.id]?.count || 0,
        last_viewed_at: stats[p.id]?.last || null,
      }));
      return json({ pitches: enriched });
    }

    if (action === "create_venue" && req.method === "POST") {
      const body = await req.json();
      const newSlug = body.slug || slugifyVenue(body.venue_name || "");
      const { data, error } = await supabase
        .from("venue_pitches")
        .insert({ ...body, slug: newSlug })
        .select()
        .single();
      if (error) return fail(error);
      return json({ pitch: data });
    }

    if (action === "update_venue" && req.method === "POST") {
      const body = await req.json();
      const { id, ...updates } = body;
      delete updates.created_at;
      delete updates.updated_at;
      const { data, error } = await supabase
        .from("venue_pitches")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) return fail(error);
      return json({ pitch: data });
    }

    if (action === "delete_venue" && req.method === "POST") {
      const { id } = await req.json();
      const { error } = await supabase.from("venue_pitches").delete().eq("id", id);
      if (error) return fail(error);
      return json({ ok: true });
    }

    if (action === "send_venue" && req.method === "POST") {
      const { id, to, subject, message, link, gmName, venueName } = await req.json();
      if (!to || !link) return json({ error: "Missing fields" }, 400);

      const LOGO_URL = "https://pgjyzayvkyrftcksvncj.supabase.co/storage/v1/object/public/email-assets/wr-email-logo.png";
      const greeting = (gmName || "").toString().trim();
      const safeGreeting = greeting.replace(/</g, "&lt;");
      const finalSubject = subject || `A residency proposal for ${venueName || "your room"}`;
      const messageText = (message || "").trim() ||
        `I put together a short proposal for a four-week residency at ${venueName || "your venue"}. Twenty minutes in the room is all I'm asking for to start.\n\nBest,\n-Scott`;
      const safeMessageHtml = messageText
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>");

      const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0; padding:0; background-color:#335747;">
<center style="width:100%; background-color:#335747;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color:#335747;">
<tr><td style="padding: 30px 0;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="560" align="center" style="max-width:560px; margin:auto; background-color:#223D34; border-radius:4px;">
<tr><td style="padding: 40px 40px 24px; text-align:center;"><img src="${LOGO_URL}" alt="White Rabbit" width="90" style="width:90px; height:auto; display:block; margin:0 auto;" /></td></tr>
<tr><td style="padding: 0 40px 20px; font-family:Georgia,serif; font-size:15px; line-height:1.8; color:rgba(245,240,232,0.75);"><p style="margin:0;">${safeGreeting ? safeGreeting + "," : "Hello,"}</p></td></tr>
<tr><td style="padding: 0 40px 28px; font-family:Georgia,serif; font-size:15px; line-height:1.8; color:rgba(245,240,232,0.75);"><p style="margin:0;">${safeMessageHtml}</p></td></tr>
<tr><td style="padding: 0 40px 32px; text-align:center;"><a href="${link}" target="_blank" style="display:inline-block; padding:14px 36px; font-family:Georgia,serif; font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#C9A3A8; text-decoration:none; font-weight:bold; border:1px solid #C9A3A8; border-radius:2px;">View the Proposal</a></td></tr>
<tr><td style="padding: 0 40px 28px; text-align:center;"><p style="margin:0; font-family:Georgia,serif; font-size:12px; color:rgba(245,240,232,0.4);">Or open in your browser:<br/><a href="${link}" style="color:rgba(201,163,168,0.7); word-break:break-all; text-decoration:none;">${link}</a></p></td></tr>
<tr><td style="padding: 0 40px;"><hr style="border:none; border-top:1px solid rgba(201,163,168,0.15); margin:0 0 24px;" /></td></tr>
<tr><td style="padding: 0 40px 28px; font-family:Georgia,serif; font-size:13px; line-height:1.7; color:rgba(245,240,232,0.55);">
<p style="margin:0;"><span style="color:rgba(245,240,232,0.85);">Scott Syme</span><br/>Private Magician · White Rabbit LA<br/>Office <a href="tel:+14243941850" style="color:rgba(201,163,168,0.85); text-decoration:none;">(424) 394-1850</a><br/><a href="https://whiterabbitla.com" style="color:rgba(201,163,168,0.85); text-decoration:none;">whiterabbitla.com</a></p>
</td></tr>
<tr><td style="padding: 0 40px 32px; text-align:center;"><p style="margin:0; font-family:Georgia,serif; font-size:12px; color:rgba(245,240,232,0.4);">White Rabbit · Los Angeles<br/>7393 W. Manchester Ave #209, Los Angeles, CA 90045</p></td></tr>
</table></td></tr></table></center></body></html>`;

      const text = `${greeting ? greeting + "," : "Hello,"}

${messageText}

View the proposal: ${link}

Scott Syme
Private Magician · White Rabbit LA
(424) 394-1850 · whiterabbitla.com`;

      const r = await gatedResendFetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Scott Syme <scott.syme@whiterabbitla.com>",
          to: [to],
          subject: finalSubject,
          html,
          text,
          reply_to: "scott.syme@whiterabbitla.com",
          headers: {
            "List-Unsubscribe": "<mailto:scott.syme@whiterabbitla.com?subject=unsubscribe>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      });
      if (!r.ok) {
        const t = await r.text();
        return fail(new Error(`Email send failed: ${t}`));
      }
      if (id) {
        await supabase.from("venue_pitches").update({ sent_at: new Date().toISOString() }).eq("id", id);
      }
      return json({ ok: true });
    }


    if (action === "send" && req.method === "POST") {
      const { id, to, subject, message, link, firstName } = await req.json();
      if (!to || (!id && !link)) return json({ error: "Missing fields" }, 400);

      // Event, date, hold and slug come from the stored proposal; older editors
      // post none of them and build the link from their own browser origin.
      const loadStored = (cols: string) => supabase.from("proposals").select(cols).eq("id", id).maybeSingle();
      let storedRes: { data: any; error: any } = { data: null, error: null };
      if (id) {
        storedRes = await loadStored("slug, first_name, event_type, event_date, hold_until, template_v2");
        // A database without the template_v2 column yet: read without it.
        if (storedRes.error && /template_v2/.test(storedRes.error.message || "")) {
          storedRes = await loadStored("slug, first_name, event_type, event_date, hold_until");
        }
      }
      const stored = storedRes.data;
      const proposalLink = stored?.slug ? proposalPublicLink(stored.slug) : proposalLinkFromPosted(link);
      if (!proposalLink) return json({ error: "Invalid proposal link" }, 400);

      const sendNow = new Date();
      // Template v2 proposals hold for two days; every other proposal keeps seven.
      const isV2 = stored?.template_v2 === true;
      // v2: capped so it never runs past the day before the event.
      const newHoldUntil = isV2 ? v2SendHoldUntilIso(stored?.event_date, sendNow) : defaultHoldUntilIso(sendNow);
      // v2 short notice (event seven days away or less): no follow-up nudges.
      const pauseFollowups = isV2 && isShortNoticeEvent(stored?.event_date, sendNow);
      const greetingName = (firstName || "").toString().trim() || (stored?.first_name || "").toString().trim();
      const finalSubject = subject || "Your White Rabbit LA Proposal";
      const messageText = resolveProposalSendMessage(message, {
        eventType: stored?.event_type,
        eventDate: stored?.event_date,
        holdUntil: stored?.hold_until || newHoldUntil,
        now: sendNow,
        templateV2: isV2,
      });
      const emailInput = { firstName: greetingName, message: messageText, link: proposalLink };
      const html = renderProposalSendEmailHtml(emailInput);
      const text = renderProposalSendEmailText(emailInput);

      const r = await gatedResendFetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Scott Syme <scott.syme@whiterabbitla.com>",
          to: [to],
          subject: finalSubject,
          html,
          text,
          reply_to: "scott.syme@whiterabbitla.com",
          headers: {
            "List-Unsubscribe": "<mailto:scott.syme@whiterabbitla.com?subject=unsubscribe>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      });
      if (!r.ok) {
        const t = await r.text();
        return fail(new Error(`Email send failed: ${t}`));
      }
      if (id) {
        await supabase.from("proposals").update({ sent_at: new Date().toISOString() }).eq("id", id);
        // Start the seven day hold at send time, but never overwrite one Scott
        // has already set or extended by hand.
        {
          await supabase
            .from("proposals")
            .update({ hold_until: newHoldUntil })
            .eq("id", id)
            .is("hold_until", null);
        }
        if (pauseFollowups) {
          await supabase.from("proposals").update({ followup_paused: true }).eq("id", id);
        }

        // Auto-create / update CRM deal in "proposal_sent" stage
        try {
          const { data: prop } = await supabase
            .from("proposals")
            .select("id, first_name, last_name, recipient_email, event_type, event_date, venue")
            .eq("id", id)
            .maybeSingle();
          if (prop?.recipient_email) {
            const contactName = `${prop.first_name || ""} ${prop.last_name || ""}`.trim() || null;
            // Parse event_date (free-text) to a real date if possible
            let eventDate: string | null = null;
            if (prop.event_date) {
              const d = parseEventDate(prop.event_date);
              if (d) eventDate = eventDateIso(d);
            }
            const { data: existing } = await supabase
              .from("deals")
              .select("id, stage")
              .eq("contact_email", prop.recipient_email.toLowerCase())
              .maybeSingle();
            let dealId: string | null = existing?.id || null;
            if (existing) {
              const updates: any = { source_id: prop.id, source: "proposal" };
              // Never demote a deal that is already booked or completed.
              if (!["booked", "completed"].includes(existing.stage)) updates.stage = "proposal_sent";
              if (eventDate) updates.event_date = eventDate;
              if (prop.venue) updates.location = prop.venue;
              if (prop.event_type) updates.event_type = prop.event_type;
              if (contactName) updates.contact_name = contactName;
              await supabase.from("deals").update(updates).eq("id", existing.id);
            } else {
              const { data: createdDeal } = await supabase.from("deals").insert({
                contact_email: prop.recipient_email.toLowerCase(),
                contact_name: contactName,
                event_type: prop.event_type || null,
                event_date: eventDate,
                location: prop.venue || null,
                stage: "proposal_sent",
                source: "proposal",
                source_id: prop.id,
                notes: `Auto-created when proposal sent on ${new Date().toLocaleDateString()}`,
              }).select("id").maybeSingle();
              dealId = createdDeal?.id || null;
            }

            // Link the proposal to the deal, then place a tentative 🎩 HOLD on the
            // calendar for the event date. It is upgraded in place to 🎩 BOOKED
            // when the client signs.
            if (dealId) {
              await supabase.from("proposals").update({ deal_id: dealId }).eq("id", prop.id);
              {
                const { data: withTiers } = await supabase.from("proposals").select("tiers").eq("id", prop.id).maybeSingle();
                await syncDealValue(supabase, { ...prop, deal_id: dealId, tiers: withTiers?.tiers });
              }
              if (eventDate) {
                await fetch(`${SUPABASE_URL}/functions/v1/newsletter-admin`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${SERVICE_KEY}`,
                  },
                  body: JSON.stringify({
                    action: "sync_deal_calendar",
                    adminPassword: ADMIN_PASSWORD,
                    dealId,
                  }),
                }).catch(() => {});
              }
            }
          }
        } catch (e) {
          console.error("Deal auto-create failed:", (e as Error).message);
        }
      }
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return fail(e);
  }
});
