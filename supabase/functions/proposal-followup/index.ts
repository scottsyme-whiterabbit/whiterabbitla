// Proposal follow-up ladder.
// Three emails on a sent-but-unsigned proposal: day 2, day 5, day 7 (the day
// the seven-day hold lapses). Modelled on invoice-reminders.
// Proposals with template_v2 = true hold for two days: their emails name the
// hold only while it is still running, and every other proposal keeps the
// original wording exactly.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { eventDateForClient, parseEventDate as sharedParseEventDate } from "../_shared/event-date.ts";
import { gatedSend } from "../_shared/send-gate.ts";
import { followupHoldState, proposalFollowupDue, v2FollowupHoldLine, type FollowupHold } from "../_shared/email-schedule.ts";
import { formatHoldDate } from "../_shared/proposal-send-email.ts";
import { loadFollowupStops } from "../_shared/proposal-followup-stop.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

/* ---------- assets (swap these when the files change) ---------- */
const LOGO_URL = "https://whiterabbitla.com/email-assets/wr-logo-stars.png";

/* ---------- brand ---------- */
const GROUND = "#283932";
const GOLD = "#C79A54";
const CREAM = "#F8F6F1";
const CREAM_SOFT = "#EDE9E1";
const SAND = "#DDCEB1";
const SAGE = "#7E9188";
const HEAD_FONT = "'Playfair Display', Georgia, serif";
const BODY_FONT = "'Montserrat', Helvetica, Arial, sans-serif";

const SITE_URL = "https://whiterabbitla.com";
const FROM = "Scott Syme <scott.syme@whiterabbitla.com>";
const REPLY_TO = "scott.syme@whiterabbitla.com";

const FOLLOWUP_OFFSETS = [2, 5, 7];
const MIN_HOURS_BETWEEN = 20;

const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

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

const firstNameOf = (p: { first_name?: string | null }) =>
  (p.first_name || "there").trim().split(/\s+/)[0] || "there";

const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        timeZone: "America/Los_Angeles",
      })
    : "";

/* ---------- key line + production block ---------- */
const keyLineFor = (eventType: string | null) => {
  const t = (eventType || "").toLowerCase();
  if (t.includes("wedding")) return "It feels like being let in on something.";
  if (t.includes("corporate") || t.includes("holiday"))
    return "Shared moments your guests talk about long after the evening ends.";
  return "Your guests do not watch the show, they become the show.";
};

const SHOW_RE = /(parlor|parlour|stage|show|theater|theatre|seated|speakeasy|drape)/i;

const offersShow = (tiers: unknown): boolean => {
  if (!Array.isArray(tiers) || tiers.length === 0) return false;
  const test = (t: any) =>
    SHOW_RE.test(`${t?.name || ""} ${Array.isArray(t?.items) ? t.items.join(" ") : ""}`);
  if (tiers.length === 1) return test(tiers[0]);
  const recommended = tiers.filter((t: any) => t?.recommended === true);
  if (recommended.length === 1) return test(recommended[0]);
  return false;
};

const PRODUCTION_BLOCK =
  "For your evening there is also the show itself, which I build in before your first guest arrives. The drapes, the lighting and the soundtrack all travel with me.";

/* ---------- email shell ---------- */
const p = (text: string) =>
  `<p style="margin:0 0 18px;font-family:${BODY_FONT};font-size:15px;line-height:1.75;color:${CREAM};">${text}</p>`;

const button = (url: string, label: string) =>
  `<div style="text-align:center;margin:30px 0 26px;"><a href="${url}" style="display:inline-block;background:${GOLD};color:${GROUND};text-decoration:none;padding:15px 32px;font-family:${BODY_FONT};font-size:12px;letter-spacing:.16em;text-transform:uppercase;">${esc(label)}</a></div>`;

const signature = () =>
  `<div style="margin:30px 0 0;font-family:${BODY_FONT};font-size:14px;line-height:1.7;color:${CREAM_SOFT};">
    Scott Syme<br/>
    Magician<br/>
    (424) 394-1850<br/>
    <a href="${SITE_URL}" style="color:${SAND};text-decoration:none;">whiterabbitla.com</a>
  </div>`;

const shell = (inner: string) =>
  `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:${GROUND};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${GROUND};">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px;max-width:100%;background:${GROUND};">
        <tr><td style="padding:24px 40px 28px;text-align:center;">
          <img src="${LOGO_URL}" alt="White Rabbit LA" width="150" style="width:150px;max-width:60%;height:auto;display:block;margin:0 auto;border:0;outline:none;text-decoration:none;" />
        </td></tr>
        <tr><td style="padding:0 40px 36px;">${inner}</td></tr>
        <tr><td style="padding:0 40px 36px;text-align:center;">
          <div style="height:1px;background:${GOLD};opacity:.5;margin:0 0 16px;"></div>
          <div style="font-family:${BODY_FONT};font-size:11px;color:${SAGE};line-height:1.6;">
            White Rabbit LA &middot; Los Angeles, CA<br/>
            7393 W. Manchester Ave #209, Los Angeles, CA 90045
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

type Proposal = {
  id: string;
  deal_id?: string | null;
  slug: string;
  first_name: string | null;
  last_name: string | null;
  recipient_email: string | null;
  event_type: string | null;
  event_date: string | null;
  venue: string | null;
  tiers: unknown;
  sent_at: string | null;
  followup_step: number;
  last_followup_at: string | null;
  followup_paused: boolean;
  hold_until: string | null;
  template_v2?: boolean | null;
};

const PROPOSAL_COLS =
  "id, deal_id, slug, first_name, last_name, recipient_email, event_type, event_date, venue, tiers, sent_at, followup_step, last_followup_at, followup_paused, hold_until";

function buildEmail(prop: Proposal, step: 1 | 2 | 3, now: number = Date.now()) {
  // Template v2 only. null keeps the original wording for every other proposal.
  const v2Hold: FollowupHold | null = prop.template_v2 === true ? followupHoldState(prop.hold_until, now) : null;
  const v2HoldLine = v2Hold === "held" || v2Hold === "ends_today"
    ? v2FollowupHoldLine(formatHoldDate(String(prop.hold_until).slice(0, 10)))
    : null;
  const name = firstNameOf(prop);
  const nameE = esc(name);
  const url = `${SITE_URL}/proposal/${prop.slug}`;
  const eventDate = eventDateForClient(prop.event_date) || "your date";

  if (step === 1) {
    const sentDate = fmtDate(prop.sent_at);
    const subject = `${name}, just wanted to make sure this found you`;
    if (v2HoldLine) {
      const landed = `I sent your proposal over on ${sentDate}. Just making sure it landed, since email has a way of burying things.`;
      const adjust = "If anything in there needs adjusting, or you want to talk a detail through before you decide, call me anytime.";
      return {
        subject,
        html: shell(p(`${nameE},`) + p(esc(landed)) + p(esc(v2HoldLine)) + p(adjust) + button(url, "View your proposal") + signature()),
        text: `${name},

${landed}

${v2HoldLine}

${adjust}

View your proposal: ${url}

Scott Syme
Magician
(424) 394-1850
whiterabbitla.com`,
      };
    }
    const html = shell(
      p(`${nameE},`) +
      p(`I sent your proposal over on ${esc(sentDate)}. Just making sure it landed, since email has a way of burying things.`) +
      p("No rush on it. If anything in there needs adjusting, or you want to talk a detail through before you decide, call me anytime.") +
      button(url, "View your proposal") +
      signature(),
    );
    const text = `${name},

I sent your proposal over on ${sentDate}. Just making sure it landed, since email has a way of burying things.

No rush on it. If anything in there needs adjusting, or you want to talk a detail through before you decide, call me anytime.

View your proposal: ${url}

Scott Syme
Magician
(424) 394-1850
whiterabbitla.com`;
    return { subject, html, text };
  }

  if (step === 2) {
    const keyLine = keyLineFor(prop.event_type);
    const showBlock = offersShow(prop.tiers) ? p(PRODUCTION_BLOCK) : "";
    const subject = "What your guests will actually remember";
    const html = shell(
      p(`${nameE},`) +
      p("Nothing needed here. I wanted to tell you the part that does not fit in a proposal.") +
      p("The magic happens close. Inches away, in your guests' own hands. A card they are holding. A ring they just took off. Their own phone. Close enough that there is nowhere for it to hide.") +
      showBlock +
      p("You are the one building that evening. I am there to help your guests feel alive inside it.") +
      `<p style="margin:0 0 18px;font-family:${HEAD_FONT};font-style:italic;font-size:19px;line-height:1.6;color:${SAND};">${esc(keyLine)}</p>` +
      p("Whenever you are ready.") +
      signature(),
    );
    const text = `${name},

Nothing needed here. I wanted to tell you the part that does not fit in a proposal.

The magic happens close. Inches away, in your guests' own hands. A card they are holding. A ring they just took off. Their own phone. Close enough that there is nowhere for it to hide.
${offersShow(prop.tiers) ? `\n${PRODUCTION_BLOCK}\n` : ""}
You are the one building that evening. I am there to help your guests feel alive inside it.

${keyLine}

Whenever you are ready.

Scott Syme
Magician
(424) 394-1850
whiterabbitla.com`;
    return { subject, html, text };
  }

  const subject = `${name}, about ${eventDate}`;
  if (v2Hold !== null) {
    // Template v2: say the hold "comes off today" only on its last day.
    const opening = v2Hold === "held" && v2HoldLine
      ? v2HoldLine
      : v2Hold === "ends_today"
      ? `The hold on ${eventDate} comes off today.`
      : `The hold on ${eventDate} has come off.`;
    const middle = v2Hold === "held"
      ? "Until a date is reserved, it remains open to other clients."
      : "Not a push. It just means the date is open again, and if someone asks for it I will not be able to turn them down on your behalf.";
    const closing = v2Hold === "held"
      ? ""
      : v2Hold === "ends_today"
      ? "If you need a little more time, call or email me and I'm happy to extend it."
      : "If you would like me to hold it again, call or email me and I'm happy to do that.";
    return {
      subject,
      html: shell(p(`${nameE},`) + p(esc(opening)) + p(middle) + (closing ? p(esc(closing)) : "") + button(url, "View your proposal") + signature()),
      text: `${name},

${opening}

${middle}
${closing ? `\n${closing}\n` : ""}
View your proposal: ${url}

Scott Syme
Magician
(424) 394-1850
whiterabbitla.com`,
    };
  }
  const html = shell(
    p(`${nameE},`) +
      p(`The hold on ${esc(eventDate)} comes off today.`) +
      p("Not a push. It just means the date is open again, and if someone asks for it I will not be able to turn them down on your behalf.") +
      p("If you want me to keep holding it, say the word.") +
      button(url, "View your proposal") +
      signature(),
  );
  const text = `${name},

The hold on ${eventDate} comes off today.

Not a push. It just means the date is open again, and if someone asks for it I will not be able to turn them down on your behalf.

If you want me to keep holding it, say the word.

View your proposal: ${url}

Scott Syme
Magician
(424) 394-1850
whiterabbitla.com`;
  return { subject, html, text };
}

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
    const results = { sent: 0, skipped: 0, errors: [] as string[], detail: [] as unknown[] };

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
