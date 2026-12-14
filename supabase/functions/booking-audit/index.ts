// Nightly booking audit. Read-only except for action_log rows: it flags deals
// that are booked or completed without a signed agreement and paid deposit and
// without Scott's override. It never sends email and never changes a deal.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { bookingEvidence, dealIsOverridden } from "../_shared/booking-gate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const AUDIT_FROM_DATE = "2026-11-01";
const ACTION_TYPE = "booking_audit_flag";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ADMIN_PASSWORD = Deno.env.get("ADMIN_PASSWORD");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  try {
    // Same gate as calendar-sync: the pg_cron secret (header or body) or the admin password.
    const acceptedCronSecrets = [Deno.env.get("CRON_SECRET"), Deno.env.get("CRON_SECRET_V2")]
      .filter((s): s is string => !!s && s.length > 0);
    let bodyCron = "";
    let bodyAdminPassword = "";
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      bodyCron = b.cron_secret ?? "";
      bodyAdminPassword = b.adminPassword ?? "";
    }
    const adminOk = !!ADMIN_PASSWORD && bodyAdminPassword === ADMIN_PASSWORD;
    const provided = bodyCron || req.headers.get("x-cron-secret") || "";
    const cronOk = acceptedCronSecrets.length > 0 && acceptedCronSecrets.includes(provided);
    if (!adminOk && !cronOk) return json({ error: "Unauthorized" }, 401);

    const { data: deals, error } = await supabase
      .from("deals")
      .select("id, stage, event_date, contact_email, contact_name, booking_override_reason")
      .in("stage", ["booked", "completed"])
      .gte("event_date", AUDIT_FROM_DATE)
      .limit(2000);
    if (error) throw error;

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    let checked = 0;
    let flagged = 0;
    let alreadyFlagged = 0;
    for (const deal of deals || []) {
      checked++;
      if (dealIsOverridden(deal)) continue;
      const { signed, paid } = await bookingEvidence(supabase, deal.id);
      if (signed && paid) continue;

      const { data: recent, error: recentError } = await supabase
        .from("action_log").select("id")
        .eq("action_type", ACTION_TYPE).eq("deal_id", deal.id).gte("occurred_at", since).limit(1);
      if (recentError) throw recentError;
      if (recent && recent.length > 0) { alreadyFlagged++; continue; }

      const missing = [...(signed ? [] : ["signed_agreement"]), ...(paid ? [] : ["paid_deposit"])];
      const { error: logError } = await supabase.from("action_log").insert({
        action_type: ACTION_TYPE,
        actor: "system",
        deal_id: deal.id,
        contact_email: deal.contact_email,
        contact_name: deal.contact_name,
        subject: "Booked or completed without signature and paid deposit",
        summary: `Stage ${deal.stage}, event date ${deal.event_date}. Missing: ${missing.join(", ").replace(/_/g, " ")}.`,
        metadata: { stage: deal.stage, event_date: deal.event_date, missing },
      });
      if (logError) throw logError;
      flagged++;
    }
    return json({ ok: true, checked, flagged, already_flagged: alreadyFlagged });
  } catch (e) {
    console.error("[booking-audit] failed:", e);
    return json({ error: "Booking audit failed" }, 500);
  }
});
