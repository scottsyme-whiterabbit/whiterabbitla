/**
 * Sphere of Influence drip ("sphere-v1"): who gets it, when each step is due
 * and the four emails, as pure functions. No Deno or network imports, so the
 * site tests load this file directly (src/test/sphereDrip.test.ts).
 *
 * The copy below was approved by Scott word for word. Do not reword it, and
 * never add an em dash or an emoji. supabase/functions/sphere-drip/index.ts is
 * the only sender, behind SPHERE_DRIP_ENABLED in feature-flags.ts.
 */
import { DAY_MS, isShiftHoliday, pacificYmd } from "./email-schedule.ts";
import { commercialFooterHtml, commercialFooterText, FOOTER_WEBSITE_URL } from "./email-footer.ts";
import { renderSeasonPlaceholders } from "./season.ts";
import {
  STATIONERY_COLORS, STATIONERY_STRIP_LINE, STATIONERY_TAGLINE, escapeHtml, renderStationeryShell,
} from "./stationery-email.ts";

export const SPHERE_CAMPAIGN_ID = "sphere-v1";
/** Days after the first email (Los Angeles calendar days) that each step is due. */
export const SPHERE_CADENCE_DAYS = [0, 14, 35, 60] as const;
export const SPHERE_DAILY_CAP = 50;
export const SPHERE_WAVE1_SOURCES = ["csv", "square_import", "pipeline", "past_client", "quiz"] as const;
/** Wave 1 addresses Scott is holding back. Lowercase. */
export const SPHERE_WAVE1_HOLD_EMAILS = ["nicole.castaneda@laac.net"] as const;
/** The only address the admin test send accepts. */
export const SPHERE_TEST_EMAIL = "scott.syme@whiterabbitla.com";
export const SPHERE_FROM = "Scott Syme <scott.syme@whiterabbitla.com>";
export const SPHERE_REPLY_TO = "scott.syme@whiterabbitla.com";

export type SphereStep = 0 | 1 | 2 | 3;

export type SphereCandidateRow = {
  email?: string | null;
  source?: string | null;
  subscribed?: boolean | null;
  drip_campaign?: string | null;
};

const normEmail = (email: unknown) => String(email ?? "").trim().toLowerCase();

export function isSphereHeldEmail(email: unknown): boolean {
  return (SPHERE_WAVE1_HOLD_EMAILS as readonly string[]).includes(normEmail(email));
}

/** Wave 1: subscribed, from one of the approved sources, not a retired resident contact, not held. */
export function isWave1SphereCandidate(row: SphereCandidateRow): boolean {
  if (!row || row.subscribed !== true) return false;
  if (!(SPHERE_WAVE1_SOURCES as readonly string[]).includes(String(row.source ?? ""))) return false;
  if (row.drip_campaign === "resident-retired") return false;
  const email = normEmail(row.email);
  if (!email || isSphereHeldEmail(email)) return false;
  return true;
}

const ymdToUtc = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

/**
 * The step a contact is due for right now, or null when nothing is due.
 * A contact not yet in sphere-v1 is due for step 0. Inside sphere-v1,
 * drip_step is the number of emails already sent, and the next one is due
 * once enough Los Angeles calendar days have passed since drip_started_at.
 * An unreadable start date is never due.
 */
export function sphereStepDue(
  row: { drip_campaign?: string | null; drip_step?: number | null; drip_started_at?: string | null },
  nowMs: number,
): SphereStep | null {
  if (!row) return null;
  if (row.drip_campaign !== SPHERE_CAMPAIGN_ID) return 0;
  const step = Number(row.drip_step ?? 0);
  if (!Number.isInteger(step) || step < 0 || step >= SPHERE_CADENCE_DAYS.length) return null;
  if (step === 0) return 0;
  const started = Date.parse(String(row.drip_started_at ?? ""));
  if (!Number.isFinite(started) || !Number.isFinite(nowMs)) return null;
  const days = Math.round((ymdToUtc(pacificYmd(nowMs)) - ymdToUtc(pacificYmd(started))) / DAY_MS);
  return days >= SPHERE_CADENCE_DAYS[step] ? (step as SphereStep) : null;
}

/** Sends go out Tuesday to Thursday in Los Angeles, never on a holiday. */
export function sphereSendWindow(nowMs: number): { open: boolean; reason: string } {
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", weekday: "short" }).format(new Date(nowMs));
  if (!["Tue", "Wed", "Thu"].includes(day)) return { open: false, reason: `${day} is outside the Tue-Thu send window` };
  if (isShiftHoliday(pacificYmd(nowMs))) return { open: false, reason: "holiday" };
  return { open: true, reason: "open" };
}

/** The instant today began in Los Angeles, as ISO. Correct in both standard and daylight time. */
export function pacificDayStartIso(nowMs: number): string {
  const ymd = pacificYmd(nowMs);
  for (const offset of ["-08:00", "-07:00"]) {
    const t = Date.parse(`${ymd}T00:00:00${offset}`);
    const hour = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(new Date(t));
    if (pacificYmd(t) === ymd && Number(hour) === 0) return new Date(t).toISOString();
  }
  return new Date(Date.parse(`${ymd}T00:00:00-08:00`)).toISOString();
}

/* ------------------------------ the emails ------------------------------ */

const EXPERIENCE_URL = "https://whiterabbitla.com/experience";
const BOOK_URL = "https://whiterabbitla.com/book";
const CLOSING = "Please let me know if there is anything I can do for you.";

type SphereTemplate = {
  subject: string;
  preheader: string;
  /** Body paragraphs between the greeting and the closing line. */
  paragraphs: string[];
  ctaLabel: string;
  ctaUrl: string;
};

const TEMPLATES: readonly SphereTemplate[] = [
  {
    subject: "Quick note from White Rabbit LA",
    preheader: "What I have been up to, and a look ahead at {{upcoming_quarter}}.",
    paragraphs: [
      "I wanted to send a quick note and say hello.",
      "Things have been busy with White Rabbit LA. Between private dinners around Los Angeles, corporate receptions, and nights at the Magic Castle, this past stretch has been one of my favorite runs yet. After spending a year and a half as the resident magician at Arden, I have been focused on bringing that same close-up, high-touch energy directly into private homes, hotels, and company rooms.",
      "My calendar for {{upcoming_quarter}} is starting to fill in. If you are planning a dinner party, milestone celebration, cocktail hour, or company evening, I would love to be part of it.",
      "You can take a quick look at what an evening looks like here, or simply reply to this email with a date you are eyeing.",
    ],
    ctaLabel: "See the Experience",
    ctaUrl: EXPERIENCE_URL,
  },
  {
    subject: "Word traveled fast at Morgan Stanley",
    preheader: "How a downstairs parlor at a Beverly Hills estate became the talk of the evening.",
    paragraphs: [
      "Most hosts tell me the same thing when they start planning an event. The room looks great, the food and drinks are dialed in, and yet the first hour can still feel a little stiff while guests find their footing.",
      "At a Morgan Stanley evening held at a private estate in Beverly Hills, I was stationed downstairs on the lower level. Within minutes, word traveled through the house that a magician was performing wonders downstairs. Guests began bringing their colleagues down with them, drinks in hand, and the room downstairs quickly became the center of the night.",
      "That is where corporate and private hosts plug me in most. Sometimes it is cocktail hour to break the ice and give every group a shared moment. Other times we pair cocktail hour with a 30 to 45 minute show later in the evening after food service.",
      "If you have an event coming up in {{upcoming_quarter}} and want the room to feel electric from the first drink, hit reply and tell me what you are putting together.",
    ],
    ctaLabel: "Check Date Availability",
    ctaUrl: BOOK_URL,
  },
  {
    subject: "From Rolls-Royce receptions to private tastings",
    preheader: "Why close-up magic works in rooms that have seen everything.",
    paragraphs: [
      "People often ask what kinds of rooms White Rabbit actually fits into.",
      "The short answer is any room where the guests have already seen everything. Over the past couple of years, that has meant a private reception for Rolls-Royce, evenings at Soho House, holiday and wrap parties for Netflix, and product lunch tastings for Taittinger Champagne, Cazcanes Tequila, and Hard Cut Vodka, where founder Dolph Lundgren loved the magic. I even spent a week consulting one-on-one with Olivia Rodrigo on her Disney Channel show.",
      "Different rooms, same result. When something impossible happens six inches from a guest's hands, phones go away, strangers start laughing together, and the host gets all the credit.",
      "If you are hosting clients, friends, or a team in {{upcoming_quarter}}, I would be glad to share a few ideas tailored to your space and guest count.",
    ],
    ctaLabel: "Explore Private & Corporate Shows",
    ctaUrl: EXPERIENCE_URL,
  },
  {
    subject: "Keeping my number handy",
    preheader: "For your next night, or someone in your circle.",
    paragraphs: [
      "I will keep this one short.",
      "I am not big on crowding your inbox, so this is my last note for now. Whether you are planning something next month or later in the year, my line is always open at (424) 394-1850 if you ever want to bounce an idea around.",
      "And if a friend, colleague, or planner in your circle mentions they are looking for something memorable for a birthday, dinner party, or company night, feel free to forward this note along. Most of my favorite nights start with an introduction like that.",
      "Hope our paths cross in a great room soon!",
    ],
    ctaLabel: "Reply or Book a Quick Call",
    ctaUrl: BOOK_URL,
  },
];

/** Step 0 only: the quiet second link under the "here" paragraph. */
const STEP0_SECONDARY = "or grab 15 minutes on my calendar";
const STEP0_HERE = "what an evening looks like here,";

const C = STATIONERY_COLORS;
const SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
const SANS = "Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif";
const P_STYLE = `margin:0 0 20px;font-family:${SERIF};font-size:19px;line-height:1.7;color:${C.ink};`;
const LINK_STYLE = `color:${C.goldBright};text-decoration:underline;`;
const p = (inner: string, style = P_STYLE) => `<p class="ink" style="${style}">${inner}</p>`;

export function sphereGreeting(firstName?: string | null): string {
  const first = String(firstName ?? "").trim().split(/\s+/)[0] || "";
  return first ? `Hi ${first},` : "Hi there,";
}

/** The promotional disclosure for this list (not the cold-outreach wording). */
export const SPHERE_AD_TEXT = "This is a promotional message from White Rabbit LA.";

/** The commercial footer's lines, without its wrapper, recolored for the dark card. */
function footerLines(email: string): string {
  return commercialFooterHtml({ email, variant: "plain", adLine: true, adText: SPHERE_AD_TEXT })
    .replace(/^<div[^>]*>\s*/, "")
    .replace(/\s*<\/div>\s*$/, "")
    .replace(`<a href="${FOOTER_WEBSITE_URL}" style="color:#888;`, `<a href="${FOOTER_WEBSITE_URL}" class="lnk" style="color:${C.goldBright};`)
    .replace(/color:#888/g, `color:${C.muted}`);
}

export function renderSphereEmail(
  step: SphereStep,
  opts: { firstName?: string | null; email: string; now?: Date; testPrefix?: boolean },
): { subject: string; preheader: string; html: string; text: string } {
  const t = TEMPLATES[step];
  if (!t) throw new Error(`sphere-drip: no template for step ${step}`);
  const now = opts.now ?? new Date();
  const season = (s: string) => renderSeasonPlaceholders(s, now);

  const greeting = sphereGreeting(opts.firstName);
  const paragraphs = t.paragraphs.map(season);
  const subject = `${opts.testPrefix ? `[TEST ${step + 1}/4] ` : ""}${season(t.subject)}`;
  const preheader = season(t.preheader);

  const htmlParagraphs = paragraphs.map((text) => {
    const safe = escapeHtml(text);
    if (step !== 0 || !text.includes(STEP0_HERE)) return p(safe);
    const linked = safe.replace(
      escapeHtml(STEP0_HERE),
      `what an evening looks like <a href="${EXPERIENCE_URL}" target="_blank" class="lnk" style="${LINK_STYLE}">here</a>,`,
    );
    return `${p(linked, P_STYLE.replace("0 0 20px", "0 0 8px"))}
<p class="sans mut" style="margin:0 0 20px;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted};">or <a href="${BOOK_URL}" target="_blank" class="lnk" style="${LINK_STYLE}">grab 15 minutes on my calendar</a></p>`;
  });

  const bodyHtml = [
    p(escapeHtml(greeting)),
    ...htmlParagraphs,
    p(escapeHtml(CLOSING)),
    p("Best,<br/>- Scott", P_STYLE.replace("0 0 20px", "0 0 12px")),
  ].join("\n");

  const html = renderStationeryShell({
    bodyHtml,
    ctaUrl: t.ctaUrl,
    ctaLabel: t.ctaLabel,
    footerHtml: footerLines(opts.email),
    preheader,
  });

  const textParagraphs = paragraphs.flatMap((text) =>
    step === 0 && text.includes(STEP0_HERE) ? [text, `${STEP0_SECONDARY}: ${BOOK_URL}`] : [text],
  );
  const text = [
    greeting,
    ...textParagraphs,
    CLOSING,
    "Best,\n- Scott",
    `${t.ctaLabel}: ${t.ctaUrl}`,
    `${STATIONERY_STRIP_LINE}\n(424) 394-1850 | ${SPHERE_REPLY_TO}\n${STATIONERY_TAGLINE}`,
    commercialFooterText({ email: opts.email, adLine: true, adText: SPHERE_AD_TEXT }),
  ].join("\n\n");

  return { subject, preheader, html, text };
}
