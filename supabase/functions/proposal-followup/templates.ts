// Proposal follow-up emails: the three check-ins, as pure functions (no
// network, no database), so the site tests can load them. Moved here from
// index.ts unchanged; index.ts keeps the schedule, the guards and the send.
import { eventDateForClient } from "../_shared/event-date.ts";
import { followupHoldState, v2FollowupHoldLine, type FollowupHold } from "../_shared/email-schedule.ts";
import { formatHoldDate } from "../_shared/proposal-send-email.ts";
import { STATIONERY_EMAILS_ENABLED } from "../_shared/feature-flags.ts";
import { renderStationeryNudge, renderStationeryNudgeText } from "../_shared/stationery-email.ts";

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

const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");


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

export type Proposal = {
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


/** The check-in as it has always been. Not reworded or restyled by LWRC-69. */
export function buildLegacyEmail(prop: Proposal, step: 1 | 2 | 3, now: number = Date.now()) {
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
    const subject = `${name}, about your event`;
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
      : "The date is open again, and if someone asks for it I will not be able to turn them down on your behalf.";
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
      p("The date is open again, and if someone asks for it I will not be able to turn them down on your behalf.") +
      p("If you want me to keep holding it, say the word.") +
      button(url, "View your proposal") +
      signature(),
  );
  const text = `${name},

The hold on ${eventDate} comes off today.

The date is open again, and if someone asks for it I will not be able to turn them down on your behalf.

If you want me to keep holding it, say the word.

View your proposal: ${url}

Scott Syme
Magician
(424) 394-1850
whiterabbitla.com`;
  return { subject, html, text };
}

/**
 * The email a check-in sends. `stationery` defaults to
 * STATIONERY_EMAILS_ENABLED (LWRC-69). false: the existing email, exactly.
 * true: the same subject and words in the stationery layout, with the
 * stationery sign-off in the plain text part instead of the old signature; if
 * that layout cannot be built the existing email is used instead.
 */
export function buildEmail(
  prop: Proposal,
  step: 1 | 2 | 3,
  now: number = Date.now(),
  stationery: boolean = STATIONERY_EMAILS_ENABLED,
) {
  const legacy = buildLegacyEmail(prop, step, now);
  if (!stationery) return legacy;
  try {
    const html = renderStationeryNudge(step, {
      subject: legacy.subject,
      text: legacy.text,
      url: `${SITE_URL}/proposal/${prop.slug}`,
      emphasis: step === 2 ? keyLineFor(prop.event_type) : null,
    });
    const text = renderStationeryNudgeText(legacy.text);
    if (html && text) return { ...legacy, html, text };
    console.error(`proposal-followup: stationery layout not built for step ${step}, existing email used`);
  } catch (e) {
    console.error("proposal-followup: stationery layout failed, existing email used", e);
  }
  return legacy;
}
