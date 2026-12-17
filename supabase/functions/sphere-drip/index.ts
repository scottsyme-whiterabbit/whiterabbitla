// Sphere of Influence drip ("sphere-v1"): four emails over 60 days to Scott's
// own list (Wave 1 of newsletter_contacts). Who qualifies, when a step is due
// and the approved copy live in _shared/sphere-drip-core.ts.
//
// SPHERE_DRIP_ENABLED (feature-flags.ts) is the kill switch. While it is false
// a live run answers 200 { sent: 0, disabled } before touching any contact.
// Two requests work regardless and never email a contact:
//   POST { dryRun: true }               counts only, no sends, no writes
//   POST { testEmail: "<Scott's own>" }  admin only, four test emails to Scott
// No cron job calls this function. Uses existing newsletter_contacts columns only.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@^3.25.76";
import { SPHERE_DRIP_ENABLED, emailDisabledBody } from "../_shared/feature-flags.ts";
import { GUARD_ERROR_LIMIT, shouldStopEmailing } from "../_shared/stop-guard.ts";
import { isAdminRequest } from "../_shared/require-admin.ts";
import { gatedSend, readProviderResponse } from "../_shared/send-gate.ts";
import {
  SPHERE_CAMPAIGN_ID, SPHERE_DAILY_CAP, SPHERE_FROM, SPHERE_REPLY_TO, SPHERE_TEST_EMAIL, SPHERE_WAVE1_SOURCES,
  isSphereHeldEmail, isWave1SphereCandidate, pacificDayStartIso, renderSphereEmail, sphereSendWindow, sphereStepDue,
  type SphereStep,
} from "../_shared/sphere-drip-core.ts";

const BodySchema = z.object({
  dryRun: z.boolean().optional(),
  testEmail: z.string().max(254).optional(),
}).passthrough();

type Contact = {
  id: string; email: string; name: string | null; source: string | null; subscribed: boolean;
  drip_campaign: string; drip_step: number; drip_started_at: string | null; last_emailed_at: string | null;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const PAGE = 1000;
/** Stop starting new sends after this long, well inside the function's time limit. */
const RUN_BUDGET_MS = 110_000;

/** Every subscribed contact from a Wave 1 source, read page by page. */
async function loadWave1Rows(supabase: any): Promise<Contact[]> {
  const rows: Contact[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("newsletter_contacts")
      .select("id, email, name, source, subscribed, drip_campaign, drip_step, drip_started_at, last_emailed_at")
      .eq("subscribed", true)
      .in("source", [...SPHERE_WAVE1_SOURCES])
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`newsletter_contacts read failed: ${error.message}`);
    rows.push(...((data || []) as Contact[]));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

/** Later steps first, so follow-ups are never starved by new first emails. */
function dueList(candidates: Contact[], nowMs: number): { contact: Contact; step: SphereStep }[] {
  return candidates
    .map((contact) => ({ contact, step: sphereStepDue(contact, nowMs) }))
    .filter((d): d is { contact: Contact; step: SphereStep } => d.step !== null)
    .sort((a, b) => b.step - a.step || a.contact.id.localeCompare(b.contact.id));
}

async function sentTodayCount(supabase: any, nowMs: number): Promise<number> {
  const { count, error } = await supabase
    .from("newsletter_contacts")
    .select("id", { count: "exact", head: true })
    .eq("drip_campaign", SPHERE_CAMPAIGN_ID)
    .gte("last_emailed_at", pacificDayStartIso(nowMs));
  if (error) throw new Error(`daily cap count failed: ${error.message}`);
  return count ?? 0;
}

function resendPayload(to: string, subject: string, mail: { html: string; text: string }) {
  const oneClickUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/unsubscribe-oneclick?email=${encodeURIComponent(to)}`;
  return {
    from: SPHERE_FROM,
    reply_to: SPHERE_REPLY_TO,
    to,
    subject,
    html: mail.html,
    text: mail.text,
    headers: {
      "List-Unsubscribe": `<mailto:unsubscribe@whiterabbitla.com?subject=unsubscribe>, <${oneClickUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    let raw: unknown = {};
    if (req.method === "POST") raw = await req.json().catch(() => ({}));
    const parsed = BodySchema.safeParse(raw ?? {});
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data as Record<string, unknown> & { dryRun?: boolean; testEmail?: string };

    // Auth gate, same as nurture-drip: the cron secret header or an admin.
    const cronSecret = Deno.env.get("CRON_SECRET") ?? "";
    const cronSecretV2 = Deno.env.get("CRON_SECRET_V2") ?? "";
    const headerCron = req.headers.get("x-cron-secret") ?? "";
    const cronOk = (cronSecret.length > 0 && headerCron === cronSecret) ||
      (cronSecretV2.length > 0 && headerCron === cronSecretV2);
    const adminOk = await isAdminRequest(req, body);
    if (!cronOk && !adminOk) return json({ error: "Unauthorized" }, 401);

    const RESEND_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
    const nowMs = Date.now();
    const now = new Date(nowMs);

    // ---- Admin test send: Scott's own inbox only. No database reads or writes. ----
    if (body.testEmail !== undefined) {
      if (!adminOk) return json({ error: "Test sends need an admin sign-in." }, 401);
      const to = String(body.testEmail).trim().toLowerCase();
      if (to !== SPHERE_TEST_EMAIL) return json({ error: `testEmail must be ${SPHERE_TEST_EMAIL}` }, 400);
      if (!RESEND_KEY) return json({ error: "RESEND_API_KEY is not configured" }, 500);
      const ids: string[] = [];
      for (const step of [0, 1, 2, 3] as SphereStep[]) {
        const mail = renderSphereEmail(step, { firstName: "Scott", email: to, now, testPrefix: true });
        const result = await readProviderResponse(await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_KEY}` },
          body: JSON.stringify(resendPayload(to, mail.subject, mail)),
        }));
        if (!result.sent) {
          console.error(`sphere-drip test: step ${step} failed [${result.status}]: ${result.detail}`);
          return json({ ok: false, sent: ids.length, ids, error: "Provider request failed", status: result.status, details: result.detail }, 502);
        }
        ids.push(String(result.data?.id ?? ""));
      }
      return json({ ok: true, sent: ids.length, ids });
    }

    const dryRun = body.dryRun === true;

    // Kill switch for live sends. Nothing is read, written or sent while off.
    if (!dryRun && !SPHERE_DRIP_ENABLED) return json(emailDisabledBody("SPHERE_DRIP_ENABLED"));

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const sendWindow = sphereSendWindow(nowMs);

    if (!dryRun && !sendWindow.open) {
      return json({ sent: 0, skipped: 0, completed: 0, message: `Skipped: ${sendWindow.reason}` });
    }

    const rows = await loadWave1Rows(supabase);
    const heldEmails = rows.filter((r) => isSphereHeldEmail(r.email)).map((r) => String(r.email).trim().toLowerCase());
    const candidates = rows.filter(isWave1SphereCandidate);
    const due = dueList(candidates, nowMs);
    const sentToday = await sentTodayCount(supabase, nowMs);
    const guardSkips: Record<string, number> = {};
    let guardErrors = 0;

    // ---- Dry run: read-only counts. Zero sends, zero writes. ----
    if (dryRun) {
      const dueByStep = [0, 0, 0, 0];
      for (const d of due) dueByStep[d.step]++;
      let clear = 0;
      let unchecked = 0;
      const queue = [...due];
      const worker = async () => {
        for (let d = queue.shift(); d; d = queue.shift()) {
          if (guardErrors >= GUARD_ERROR_LIMIT) { unchecked++; continue; }
          const guard = await shouldStopEmailing(supabase, d.contact.email, { context: "nurture" });
          if (!guard.stop) { clear++; continue; }
          guardSkips[guard.reason] = (guardSkips[guard.reason] || 0) + 1;
          if (guard.reason.startsWith("guard_error")) guardErrors++;
        }
      };
      await Promise.all(Array.from({ length: 8 }, worker));
      const capRemaining = Math.max(0, SPHERE_DAILY_CAP - sentToday);
      return json({
        dryRun: true,
        enabled: SPHERE_DRIP_ENABLED,
        totalCandidates: candidates.length,
        completed: candidates.filter((c) => c.drip_campaign === SPHERE_CAMPAIGN_ID && c.drip_step >= 4).length,
        dueNow: due.length,
        dueByStep,
        clearToSend: clear,
        stopGuardSkips: guardSkips,
        stopGuardSkipTotal: Object.values(guardSkips).reduce((a, b) => a + b, 0),
        stopGuardUnchecked: unchecked,
        heldEmails,
        heldCount: heldEmails.length,
        dailyCap: SPHERE_DAILY_CAP,
        sentToday,
        sendWindowOpen: sendWindow.open,
        sendWindowReason: sendWindow.reason,
        wouldSendThisRun: sendWindow.open ? Math.min(capRemaining, clear) : 0,
        sent: 0,
        updated: 0,
      });
    }

    // ---- Live send ----
    if (!RESEND_KEY) return json({ error: "RESEND_API_KEY is not configured" }, 500);
    const nowIso = now.toISOString();
    let sent = 0, skipped = 0, completed = 0, backlogged = 0;
    let dailyCapReached = false;

    for (const { contact, step } of due) {
      if (sentToday + sent >= SPHERE_DAILY_CAP) { dailyCapReached = true; backlogged++; continue; }
      if (Date.now() - nowMs > RUN_BUDGET_MS) { backlogged++; continue; }

      // Shared stop guard, checked right before the send.
      if (guardErrors >= GUARD_ERROR_LIMIT) { skipped++; continue; }
      const guard = await shouldStopEmailing(supabase, contact.email, { context: "nurture" });
      if (guard.stop) {
        skipped++;
        guardSkips[guard.reason] = (guardSkips[guard.reason] || 0) + 1;
        if (guard.reason.startsWith("guard_error")) guardErrors++;
        continue;
      }

      // Claim the row before sending: only one run can move it off its current state.
      const claim: Record<string, unknown> = {
        drip_campaign: SPHERE_CAMPAIGN_ID, drip_step: step + 1, last_emailed_at: nowIso,
      };
      if (step === 0) claim.drip_started_at = nowIso;
      const { data: claimed, error: claimErr } = await supabase
        .from("newsletter_contacts").update(claim)
        .eq("id", contact.id).eq("subscribed", true)
        .eq("drip_campaign", contact.drip_campaign).eq("drip_step", contact.drip_step)
        .select("id");
      if (claimErr || !claimed?.length) {
        if (claimErr) console.error(`sphere-drip: claim failed for ${contact.id}: ${claimErr.message}`);
        skipped++;
        continue;
      }

      const mail = renderSphereEmail(step, { firstName: contact.name, email: contact.email, now });
      const result = await gatedSend(
        { to: contact.email, subject: mail.subject, label: "sphere-drip", supabase },
        (to, subject) => fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${RESEND_KEY}`,
            "Idempotency-Key": `sphere-${contact.id}-step-${step}`,
          },
          body: JSON.stringify(resendPayload(to, subject, mail)),
        }),
      );

      if (result.sent) {
        sent++;
        if (step === 3) completed++;
        console.log(`sphere-drip: sent step ${step} to contact ${contact.id}`);
      } else {
        // Give the claim back so the next run can try again.
        const { error: undoErr } = await supabase.from("newsletter_contacts").update({
          drip_campaign: contact.drip_campaign, drip_step: contact.drip_step,
          drip_started_at: contact.drip_started_at, last_emailed_at: contact.last_emailed_at,
        }).eq("id", contact.id).eq("drip_campaign", SPHERE_CAMPAIGN_ID).eq("drip_step", step + 1);
        if (undoErr) console.error(`sphere-drip: could not give back claim for ${contact.id}: ${undoErr.message}`);
        console.error(`sphere-drip: send failed for contact ${contact.id} (${result.reason})`);
        skipped++;
      }
    }

    return json({ sent, skipped, completed, backlogged, dailyCapReached, sentToday, guardSkips });
  } catch (error) {
    console.error("sphere-drip error:", error);
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
