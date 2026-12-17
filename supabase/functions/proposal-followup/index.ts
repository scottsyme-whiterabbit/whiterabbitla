// Proposal follow-up ladder.
// Three emails on a sent-but-unsigned proposal: day 2, day 5, day 7 (the day
// the seven-day hold lapses). Modelled on invoice-reminders.
// Proposals with template_v2 = true hold for two days: their emails name the
// hold only while it is still running, and every other proposal keeps the
// original wording exactly.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { parseEventDate as sharedParseEventDate } from "../_shared/event-date.ts";
import { gatedSend } from "../_shared/send-gate.ts";
import { proposalFollowupDue } from "../_shared/email-schedule.ts";
// The three emails (copy and layout) live in templates.ts, a pure file.
import { buildEmail, type Proposal } from "./templates.ts";
import { loadFollowupStops } from "../_shared/proposal-followup-stop.ts";
import { shouldStopEmailing } from "../_shared/stop-guard.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const SITE_URL = "https://whiterabbitla.com";
const FROM = "Scott Syme <scott.syme@whiterabbitla.com>";
const REPLY_TO = "scott.syme@whiterabbitla.com";

const FOLLOWUP_OFFSETS = [2, 5, 7];
const MIN_HOURS_BETWEEN = 20;

const hoursSince = (ts: string | null) =>
  ts ? (Date.now() - new Date(ts).getTime()) / 36e5 : Infinity;

const daysSince = (ts: string | null) =>
  ts ? (Date.now() - new Date(ts).getTime()) / 864e5 : 0;

/** Lenient date parse. Returns null when unusable (free-text like "Sept 19 or 26"). */
const parseEventDate = (raw: string | null): Date | null => {
  // Shared Pacific calendar-date parser; end of that day so today is not "past".
  const d = sharedParseEventDate(raw);
  return d ? new Date(Date.UTC(d.year, d.month - 1, d.day + 1, 8)) : null;
};

const PROPOSAL_COLS =
  "id, deal_id, slug, first_name, last_name, recipient_email, event_type, event_date, venue, tiers, sent_at, followup_step, last_followup_at, followup_paused, hold_until";

async function sendEmail(to: string, subject: string, html: string, text: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key || !to) return false;
  const result = await gatedSend({ to, subject, label: "proposal-followup" }, (to, subject) => fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      subject,
      html,
      text,
      reply_to: REPLY_TO,
      headers: {
        "List-Unsubscribe": `<${SITE_URL}/unsubscribe?email=${encodeURIComponent(to)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
  }));
  return result.sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    // CRON_SECRET was rotated to CRON_SECRET_V2; accept either.
    const acceptedCronSecrets = [
      Deno.env.get("CRON_SECRET"),
      Deno.env.get("CRON_SECRET_V2"),
    ].filter((s): s is string => !!s);
    const adminPassword = Deno.env.get("ADMIN_PASSWORD") || "";
    const body = await req.json().catch(() => ({} as any));
    const provided = req.headers.get("x-cron-secret") || body?.cron_secret || "";
    const authorized =
      (!!provided && acceptedCronSecrets.includes(provided)) ||
      (adminPassword && body?.adminPassword === adminPassword);
    if (!authorized) return json({ error: "Unauthorized" }, 401);

    const dryRun = body?.dryRun === true;
    const results = { sent: 0, skipped: 0, guardSkips: {} as Record<string, number>, errors: [] as string[], detail: [] as unknown[] };

    // ---- Test mode: render one or more of the three emails with sample details
    // and send only to the given address. Touches no proposal rows at all.
    const testEmail = typeof body?.testEmail === "string" ? body.testEmail.trim() : "";
    if (testEmail) {
      const steps: (1 | 2 | 3)[] = Array.isArray(body?.steps) && body.steps.length
        ? body.steps.filter((s: unknown) => s === 1 || s === 2 || s === 3)
        : [1, 2, 3];
      if (steps.length === 0) return json({ error: "steps must be 1, 2 or 3" }, 400);

      const sample: Proposal = {
        id: "00000000-0000-0000-0000-000000000000",
        slug: typeof body?.slug === "string" && body.slug ? body.slug : "sample",
        first_name: "Sample",
        last_name: "Client",
        recipient_email: testEmail,
        event_type: typeof body?.event_type === "string" ? body.event_type : "Wedding",
        event_date: "2026-11-14",
        venue: "The Ebell of Los Angeles",
        tiers: [{ name: "Parlor Show", recommended: true, items: ["Seated parlor show"] }],
        sent_at: new Date(Date.now() - 2 * 864e5).toISOString(),
        followup_step: 0,
        last_followup_at: null,
        followup_paused: false,
        // Optional: preview the template v2 wording with a chosen hold date.
        hold_until: typeof body?.hold_until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.hold_until) ? body.hold_until : null,
        template_v2: body?.template_v2 === true,
      };

      for (const step of steps) {
        const { subject, html, text } = buildEmail(sample, step);
        const ok = await sendEmail(testEmail, `[TEST ${step}/3] ${subject}`, html, text);
        if (ok) results.sent++;
        else results.errors.push(`test send failed for step ${step}`);
        results.detail.push({ test: true, step, to: testEmail, subject });
      }
      return json({ success: results.errors.length === 0, test: true, ...results }, results.errors.length ? 500 : 200);
    }


    const loadCandidates = (cols: string) =>
      supabase
        .from("proposals")
        .select(cols)
        .not("sent_at", "is", null)
        .not("recipient_email", "is", null)
        .lt("followup_step", 3)
        .eq("followup_paused", false)
        .limit(500);
    let { data, error } = await loadCandidates(`${PROPOSAL_COLS}, template_v2`);
    // A database without the template_v2 column yet: every proposal is the
    // original template, so read without it.
    if (error && /template_v2/.test(error.message || "")) ({ data, error } = await loadCandidates(PROPOSAL_COLS));
    if (error) return json({ error: error.message }, 500);

    const candidates = (data || []) as unknown as Proposal[];
    if (candidates.length === 0) return json({ success: true, dryRun, ...results });

    // Exclude anything already signed.
    const { data: signed } = await supabase
      .from("signed_agreements")
      .select("proposal_id")
      .in("proposal_id", candidates.map((c) => c.id));
    const signedIds = new Set((signed || []).map((s: any) => s.proposal_id));

    const emails = candidates
      .map((c) => (c.recipient_email || "").toLowerCase())
      .filter(Boolean);
    const [{ data: unsubs }, { data: suppressed }, { data: views }] = await Promise.all([
      supabase.from("email_unsubscribes").select("email").in("email", emails),
      supabase.from("email_suppression_list").select("email").in("email", emails),
      supabase
        .from("proposal_views")
        .select("proposal_id, viewed_at")
        .in("proposal_id", candidates.map((c) => c.id))
        .gte("viewed_at", new Date(Date.now() - 24 * 36e5).toISOString()),
    ]);
    const blocked = new Set(
      [...(unsubs || []), ...(suppressed || [])].map((r: any) => (r.email || "").toLowerCase()),
    );
    const recentlyViewed = new Set((views || []).map((v: any) => v.proposal_id));

    // No more check-ins once the client has written back after the proposal
    // went out, or once the deal is lost. If the lookup fails, send nothing
    // this run rather than risk a check-in that should have stopped.
    let stops: Awaited<ReturnType<typeof loadFollowupStops>>;
    try {
      stops = await loadFollowupStops(supabase, candidates);
    } catch (e) {
      console.error("proposal-followup reply/lost lookup failed", e);
      return json({ error: `reply/lost lookup failed: ${(e as Error).message}` }, 500);
    }

    for (const prop of candidates) {
      try {
        const email = (prop.recipient_email || "").toLowerCase();
        if (signedIds.has(prop.id)) { results.skipped++; continue; }
        if (blocked.has(email)) { results.skipped++; continue; }
        if (recentlyViewed.has(prop.id)) { results.skipped++; continue; }
        // Skipped for this run only: followup_step is left as it is.
        if (stops.has(prop.id)) { results.skipped++; continue; }
        // Shared pure rules: the admin email schedule preview uses the same check.
        const eventDate = parseEventDate(prop.event_date);
        const due = proposalFollowupDue({ ...prop, event_end_ms: eventDate ? eventDate.getTime() : null }, Date.now());
        if (!due) { results.skipped++; continue; }
        // Shared stop guard, checked right before the send (and in a dry run).
        // Skipped for this run only: followup_step is left as it is.
        const guard = await shouldStopEmailing(supabase, email, {
          context: "proposal", since: prop.sent_at, proposalId: prop.id, dealId: prop.deal_id || null,
        });
        if (guard.stop) {
          results.skipped++;
          results.guardSkips[guard.reason] = (results.guardSkips[guard.reason] || 0) + 1;
          continue;
        }
        const step = prop.followup_step || 0;
        const next = (step + 1) as 1 | 2 | 3;
        const { subject, html, text } = buildEmail(prop, next);

        if (dryRun) {
          results.sent++;
          results.detail.push({ id: prop.id, slug: prop.slug, step: next, subject });
          continue;
        }

        // Atomically claim the step before sending: only the invocation whose
        // conditional update returns a row proceeds; concurrent losers skip.
        const { data: claimed } = await supabase
          .from("proposals")
          .update({ followup_step: next, last_followup_at: new Date().toISOString() })
          .eq("id", prop.id)
          .eq("followup_step", step)
          .select("id");
        if (!claimed || claimed.length === 0) { results.skipped++; continue; }

        const ok = await sendEmail(email, subject, html, text);
        if (!ok) {
          // Roll the claim back so the email is retried tomorrow.
          await supabase
            .from("proposals")
            .update({ followup_step: step, last_followup_at: prop.last_followup_at })
            .eq("id", prop.id);
          results.errors.push(`send failed ${prop.id}`);
          continue;
        }
        results.sent++;
        results.detail.push({ id: prop.id, slug: prop.slug, step: next, subject });
      } catch (e) {
        results.errors.push(`${prop.id}: ${(e as Error).message}`);
      }
    }

    return json({ success: true, dryRun, ...results });
  } catch (e) {
    console.error("proposal-followup error", e);
    return json({ error: (e as Error).message }, 500);
  }
});
