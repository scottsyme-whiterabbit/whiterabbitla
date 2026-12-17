/**
 * LWRC-69 "stationery" email templates, as pure functions: no network, no
 * database, no Deno-only APIs, so the site tests can load this file.
 *
 * Nothing here is used while STATIONERY_EMAILS_ENABLED (feature-flags.ts) is
 * false. The layouts, colors and copy were approved by Scott; do not reword
 * anything here without his approval. The palette is the dark one Scott chose
 * on Dec 17, 2026 (deep forest green card, ivory copy, champagne gold accents);
 * cold outreach never uses this file. src/test/stationeryEmails.test.ts covers
 * the rules below.
 *
 * The images are served by the published site from
 * public/email-assets/stationery-v1, so they only load once the site has been
 * published with those files.
 */
import type { ProposalSendRenderInput } from "./proposal-send-email.ts";

export const STATIONERY_ASSET_BASE = "https://whiterabbitla.com/email-assets/stationery-v1";

export const STATIONERY_ASSETS = {
  wordmark: `${STATIONERY_ASSET_BASE}/wr-wordmark-ivory-gold.png`,
  masthead: `${STATIONERY_ASSET_BASE}/wr-masthead-damask.jpg`,
  flourish: `${STATIONERY_ASSET_BASE}/wr-flourish-gold.png`,
  signature: `${STATIONERY_ASSET_BASE}/wr-signature-scott.png`,
  welcomeHero: `${STATIONERY_ASSET_BASE}/wr-welcome-desert-hero-vignette.jpg`,
} as const;

/**
 * The old cream wordmark. Opaque, so it cannot sit on the dark card; the file
 * stays in the folder untouched and no template uses it.
 */
export const STATIONERY_RETIRED_WORDMARK_FILE = "wr-wordmark-green-gold.png";

export const STATIONERY_COLORS = {
  /** Canvas behind the card. */
  outer: "#0B120E",
  /** The card. */
  card: "#121E17",
  /** Inner panels: the booking card, detail boxes. */
  panel: "#18261E",
  /** Body copy. */
  ink: "#F2ECE1",
  /** Secondary text, footer, signature strip. */
  muted: "#C7C1B5",
  /** Rules, section labels, the button. */
  gold: "#C8A96E",
  /** Headings, status, links. */
  goldBright: "#D4AF6A",
  /** Quiet borders and row dividers. */
  line: "#2E3A31",
} as const;

export const STATIONERY_TAGLINE = "Suspend Everything";
export const STATIONERY_STRIP_LINE = "SCOTT SYME | WHITE RABBIT LA\nFOUNDER & MAGICIAN";
/** The signature lines of every stationery plain text part. */
export const STATIONERY_TEXT_SIGNATURE = "Scott Syme | White Rabbit LA\nFounder & Magician";
export const STATIONERY_CONTACT_LINE = "(424) 394-1850 | scott.syme@whiterabbitla.com";
export const STATIONERY_LEGAL_NAME = "White Rabbit Entertainment Productions LLC, DBA White Rabbit LA";
export const STATIONERY_LEGAL_ADDRESS = "7393 W Manchester Ave #209, Los Angeles, CA 90045";
export const STATIONERY_CLOSING_LINE = "Please let me know if there is anything I can do for you.";

const C = STATIONERY_COLORS;
const SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
const SANS = "Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif";
const OWNER_EMAIL = "scott.syme@whiterabbitla.com";

/** Escape client text for HTML, in text and in attribute values. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const clean = (value: unknown) => String(value ?? "").replace(/\r\n?/g, "\n").trim();

/* ---------- shared pieces, used by every stationery template ---------- */

const P_STYLE = `margin:0 0 20px;font-family:${SERIF};font-size:19px;line-height:1.7;color:${C.ink};`;
const LABEL_STYLE = `margin:0 0 6px;font-family:${SANS};font-size:10px;line-height:16px;letter-spacing:3px;font-weight:600;text-transform:uppercase;color:${C.gold};`;

/** One body paragraph. `text` is plain text; line breaks inside it are kept. */
const paragraph = (text: string) =>
  `<p class="ink" style="${P_STYLE}">${escapeHtml(text).replace(/\n/g, "<br>")}</p>`;

const emphasisParagraph = (text: string) =>
  `<p class="mut" style="margin:0 0 20px;font-family:${SERIF};font-size:21px;line-height:1.6;font-style:italic;color:${C.muted};">${escapeHtml(text)}</p>`;

const spacer = (px: number) => `<div style="height:${px}px;line-height:${px}px;font-size:0;">&nbsp;</div>`;

// The same dark palette in every color scheme, so a mail app that restyles
// for light or dark mode lands on the colors already set inline.
const DARK_RULES =
  `.bgo{background-color:${C.outer}!important}.bgp{background-color:${C.card}!important}.bgn{background-color:${C.panel}!important}` +
  `.ink{color:${C.ink}!important}.mut{color:${C.muted}!important}.lbl{color:${C.gold}!important}.gld{color:${C.goldBright}!important}` +
  `.lnk{color:${C.goldBright}!important}.btn{color:${C.card}!important}`;

const head = (title: string) => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting"><meta name="format-detection" content="telephone=no,address=no,email=no,date=no">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>td,p,a,span,h1,h2,h3{font-family:Georgia,'Times New Roman',serif!important}.sans{font-family:Arial,sans-serif!important}</style><![endif]-->
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Montserrat:wght@500;600&display=swap" rel="stylesheet"><!--<![endif]-->
<style>
:root{color-scheme:dark;supported-color-schemes:dark}
body{margin:0!important;padding:0!important;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table,td{mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse}
img{-ms-interpolation-mode:bicubic}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media screen and (max-width:620px){.wrap{width:100%!important}.px,.padding-mobile{padding-left:26px!important;padding-right:26px!important}.outer{padding:0!important}}
@media screen and (max-width:480px){.wel{font-size:12px!important;letter-spacing:2.5px!important;padding-left:2.5px!important}.sig-contact{font-size:8px!important;letter-spacing:0!important;white-space:nowrap!important}}
${DARK_RULES}
@media (prefers-color-scheme:dark){${DARK_RULES}}
@media (prefers-color-scheme:light){${DARK_RULES}}
${DARK_RULES.split("}").filter(Boolean).map((r) => `[data-ogsc] ${r}}[data-ogsb] ${r}}`).join("")}
</style>
</head>`;

/** The whole email around the rows of the 600px card. `after` is trusted HTML placed after the card. */
function stationeryDocument(opts: { title: string; preheader: string; rows: string; topRule: boolean; after?: string }): string {
  return `${head(opts.title)}
<body class="bgo" bgcolor="${C.outer}" style="margin:0;padding:0;background-color:${C.outer};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bgo" bgcolor="${C.outer}" style="background-color:${C.outer};">
<tr><td align="center" class="outer bgo" bgcolor="${C.outer}" style="padding:36px 12px;background-color:${C.outer};">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="wrap bgp" bgcolor="${C.card}" style="width:600px;max-width:600px;background-color:${C.card};border:1px solid ${C.line};${opts.topRule ? `border-top:2px solid ${C.gold};` : ""}">
${opts.rows}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>${opts.after ? `\n${opts.after}` : ""}
</body></html>`;
}

const flourish = (margin: string) =>
  `<img src="${STATIONERY_ASSETS.flourish}" width="150" height="35" alt="" style="display:block;border:0;outline:none;text-decoration:none;width:150px;max-width:100%;height:auto;margin:${margin};">`;

const tagline = (marginTop: number) =>
  `<p class="mut" style="margin:${marginTop}px 0 0;font-family:${SERIF};font-size:17px;line-height:24px;font-style:italic;color:${C.muted};">${STATIONERY_TAGLINE}</p>`;

/** Header for the letters: wordmark, gold flourish, tagline. */
const wordmarkHeader = (heading?: string) => `<tr><td align="center" class="px" style="padding:40px 56px 0;">
<img src="${STATIONERY_ASSETS.wordmark}" width="168" height="110" alt="White Rabbit, Los Angeles" style="display:block;border:0;outline:none;text-decoration:none;width:168px;max-width:100%;height:auto;margin:0 auto;">
${flourish("22px auto 0")}
${heading ? `<h1 class="gld wel" style="margin:18px 0 0;font-family:${SANS};font-size:17px;line-height:26px;font-weight:600;color:${C.goldBright};letter-spacing:5px;text-transform:uppercase;padding-left:5px;white-space:nowrap;">${escapeHtml(heading)}</h1>\n${tagline(8)}` : tagline(14)}
</td></tr>`;

const button = (url: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:8px auto 16px;"><tr><td align="center" bgcolor="${C.gold}" style="background-color:${C.gold};">
<a href="${escapeHtml(url)}" target="_blank" class="sans btn" style="display:inline-block;padding:15px 38px;font-family:${SANS};font-size:11px;line-height:14px;letter-spacing:3px;font-weight:600;text-transform:uppercase;color:${C.card};text-decoration:none;border:1px solid ${C.goldBright};">${escapeHtml(label)}</a>
</td></tr></table>`;

/** The handwritten signature and the three-line contact strip. */
const signatureBlock = () => `<img src="${STATIONERY_ASSETS.signature}" width="168" height="38" alt="Scott Syme signature" style="display:block;border:0;outline:none;text-decoration:none;width:168px;max-width:100%;height:auto;margin:10px 0 0 -4px;">
<p class="sans mut" style="margin:10px 0 0;font-family:${SANS};font-size:10px;line-height:18px;letter-spacing:2px;font-weight:500;color:${C.muted};">SCOTT SYME &nbsp;|&nbsp; WHITE RABBIT LA<br>FOUNDER &amp; MAGICIAN<br><span class="sig-contact"><a href="tel:+14243941850" class="mut" style="color:${C.muted};text-decoration:none;">(424) 394-1850</a> &nbsp;|&nbsp; <a href="mailto:${OWNER_EMAIL}" class="mut" style="color:${C.muted};text-decoration:none;">${OWNER_EMAIL}</a></span></p>`;

/** "Best," / "-Scott", the handwritten signature and the contact strip. Never a second typed name. */
const signOff = () => `<p class="ink" style="margin:0;font-family:${SERIF};font-size:19px;line-height:1.7;color:${C.ink};">Best,</p>
<p class="ink" style="margin:0 0 2px;font-family:${SERIF};font-size:19px;line-height:1.7;color:${C.ink};">-Scott</p>
${signatureBlock()}`;

const goldRule = () =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.gold};font-size:0;line-height:0;">&nbsp;</td></tr></table>`;

/** Rule plus the legal lines. `firstLine` is fixed copy, never client text. */
const footer = (firstLine: string, topPadding: number) => `<tr><td class="px" style="padding:${topPadding}px 56px 34px;">
${goldRule()}
<p class="mut" style="margin:18px 0 0;font-family:${SERIF};font-size:15px;line-height:1.6;color:${C.muted};text-align:center;">${firstLine}<br>White Rabbit Entertainment Productions LLC, DBA&nbsp;White&nbsp;Rabbit&nbsp;LA<br>${STATIONERY_LEGAL_ADDRESS}<br><a href="tel:+14243941850" style="color:inherit;text-decoration:none;">(424) 394-1850</a></p>
</td></tr>`;

/* ---------- invoice, receipt and paid-in-full emails ---------- */

const PANEL_TD = `bgcolor="${C.panel}" class="bgn ink" style="background-color:${C.panel};color:${C.ink};`;

/**
 * Recolors the fragments the invoice emails already build (their words,
 * links and amounts are not touched): the white detail boxes become dark
 * panels in a table, and the old greens and greys become ivory and sage.
 */
export function darkenInvoiceFragment(html: string): string {
  return String(html ?? "")
    .replace(
      /<div style="background:#ffffff;border:1px solid #e3ddd3;([^"]*)">([\s\S]*?)<\/div>/g,
      (_m, style: string, inner: string) =>
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bgn" bgcolor="${C.panel}" style="margin:24px 0;background-color:${C.panel};border:1px solid ${C.line};"><tr><td ${PANEL_TD}${style.replace(/margin:[^;]*;/g, "")}">${inner}</td></tr></table>`,
    )
    .replace(/#223D34/gi, C.ink)
    .replace(/#6c7a72/gi, C.muted)
    .replace(/#e3ddd3/gi, C.line)
    .replace(/#ffffff/gi, C.panel);
}

export interface StationeryShellInput {
  /** The email's existing body HTML, exactly as the invoice templates build it. */
  bodyHtml: string;
  ctaUrl?: string | null;
  ctaLabel?: string | null;
  /** The email's own footer lines, when it has them (paid in full). */
  footerHtml?: string | null;
  /** Hidden inbox preview line. Optional; left out, the shell is unchanged. */
  preheader?: string | null;
}

/**
 * The dark stationery shell for the invoice emails. emailShell in
 * invoice-email.ts returns this instead of its own shell only while
 * STATIONERY_EMAILS_ENABLED is true. The words, links and amounts come in
 * unchanged; the contact strip takes the place of the old one-line footer.
 */
export function renderStationeryShell(input: StationeryShellInput): string {
  const url = clean(input.ctaUrl);
  const custom = typeof input.footerHtml === "string" ? input.footerHtml : "";
  const rows = `${wordmarkHeader()}
<tr><td class="px ink" style="padding:30px 56px ${custom ? 8 : 40}px;font-family:${SERIF};font-size:19px;line-height:1.7;color:${C.ink};">
${darkenInvoiceFragment(input.bodyHtml)}
${url ? `${spacer(8)}\n${button(url, clean(input.ctaLabel))}\n${spacer(6)}` : spacer(4)}
${signatureBlock()}
</td></tr>${custom ? `
<tr><td class="px" style="padding:14px 56px 34px;">
${goldRule()}
<p class="sans mut" style="margin:18px 0 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted};text-align:center;">${darkenInvoiceFragment(custom)}</p>
</td></tr>` : ""}`;
  return stationeryDocument({ title: "White Rabbit LA", preheader: clean(input.preheader), rows, topRule: true });
}

/* ---------- post-show emails ---------- */

/**
 * Recolors the rows the post-show emails already build (words and tracking
 * links untouched): rose becomes champagne gold, and the faded creams become
 * ivory for copy and sage for secondary text so nothing is hard to read.
 */
export function darkenPostShowFragment(html: string): string {
  return String(html ?? "")
    .replace(
      /<div style="width:40px; height:1px; background-color:#C9A3A8; margin:0 auto;"><\/div>/g,
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;"><tr><td width="40" height="1" bgcolor="${C.gold}" style="width:40px;height:1px;font-size:0;line-height:0;background-color:${C.gold};">&nbsp;</td></tr></table>`,
    )
    .replace(/rgba\(245,\s*240,\s*232,\s*([\d.]+)\)/g, (_m, alpha: string) => (Number(alpha) >= 0.7 ? C.ink : C.muted))
    .replace(/rgba\(201,\s*163,\s*168,\s*[\d.]+\)/g, "rgba(200,169,110,0.4)")
    .replace(/#F5F0E8/gi, C.ink)
    .replace(/#C9A3A8/gi, C.gold)
    .replace(/#1e352c/gi, C.card)
    .replace(/#223D34|#335747/gi, C.card);
}

export interface StationeryPostShowInput {
  preheader: string;
  /** The email's existing table rows, exactly as post-show-sequence builds them. */
  innerHtml: string;
  /** The existing commercial footer rows, with the unsubscribe link. */
  footerHtml: string;
  /** The existing open-tracking pixel. */
  openPixelHtml: string;
}

/**
 * The dark stationery shell for the post-show emails (thank you, referral and
 * the holiday notes). post-show-sequence uses it only while
 * STATIONERY_EMAILS_ENABLED is true; copy, tracked links, the unsubscribe
 * footer and the open pixel all come in unchanged.
 */
export function renderStationeryPostShow(input: StationeryPostShowInput): string {
  const rows = `${wordmarkHeader()}
<tr><td style="font-size:0;line-height:0;height:30px;">&nbsp;</td></tr>
${darkenPostShowFragment(input.innerHtml)}
${darkenPostShowFragment(input.footerHtml)}`;
  return stationeryDocument({
    title: "White Rabbit LA",
    preheader: String(input.preheader ?? "").replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&"),
    rows,
    topRule: true,
    after: input.openPixelHtml,
  });
}

/* ---------- proposal send ---------- */

const CLOSING_RE = /(?:^|\n)[ \t]*please let me know if there is anything i can do for you\.?[ \t]*$/i;
const SIGNED_RE = /(?:^|\n)[ \t]*[-\u2013\u2014]?[ \t]*scott(?:[ \t]+syme)?[.!]?[ \t]*$/i;
const BEST_RE = /(?:^|\n)[ \t]*best,?[ \t]*$/i;
// A sign-off word and the name, on one line ("Thanks, Scott") or two
// ("Best,\nScott"). The word must start its line and the name must end the message.
const SIGN_OFF_WORDS =
  "thank you so much|thanks so much|many thanks|thank you|thanks|best regards|warm regards|kind regards|all the best|best|cheers|warmly|regards|sincerely";
const SIGN_OFF_RE = new RegExp(
  `(?:^|\\n)[ \\t]*(?:${SIGN_OFF_WORDS})[,.!]?\\s*[-\\u2013\\u2014]?[ \\t]*scott(?:[ \\t]+syme)?[.!]?[ \\t]*$`,
  "i",
);

/**
 * The editable message without its closing, because the template always
 * renders that closing itself below the button. Removes, in any spacing or
 * line ending:
 * - a trailing sign-off with the name: "Best,\n-Scott", "Best, Scott",
 *   "Thanks, Scott", "Thank you, Scott", "Cheers, Scott" and the like;
 * - a trailing "-Scott", "- Scott" or "Scott" line, and a trailing "Best,";
 * - a trailing "Please let me know if there is anything I can do for you."
 * A sign-off word with no name after it ("Thank you.") is part of the message
 * and stays.
 */
export function stripStandardClosing(message: string | null | undefined): string {
  let s = clean(message);
  s = s.replace(SIGN_OFF_RE, "").trimEnd();
  s = s.replace(SIGNED_RE, "").trimEnd();
  s = s.replace(BEST_RE, "").trimEnd();
  s = s.replace(CLOSING_RE, "").trimEnd();
  return s;
}

const greeting = (firstName: string | null | undefined) => {
  const name = clean(firstName);
  return `Hi${name ? ` ${name}` : ""},`;
};

const toParagraphs = (text: string) =>
  text.split(/\n[ \t]*\n+/).map((b) => b.trim()).filter(Boolean);

/**
 * The proposal email in the stationery layout. Takes what
 * renderProposalSendEmailHtml takes. Order: greeting, the message, the button
 * and browser link, the closing line, then the sign-off.
 */
export function renderStationeryProposalSend(input: ProposalSendRenderInput): string {
  const link = clean(input.link);
  const body = toParagraphs(stripStandardClosing(input.message)).map(paragraph).join("\n");
  const rows = `${wordmarkHeader()}
<tr><td class="px" style="padding:30px 56px 8px;">
${paragraph(greeting(input.firstName))}
${body}
${spacer(8)}
${button(link, "View Your Proposal")}
<p class="mut" style="margin:0 0 28px;font-family:${SERIF};font-size:15px;line-height:1.6;color:${C.muted};text-align:center;">Or open in your browser:<br><a class="lnk" href="${escapeHtml(link)}" style="color:${C.goldBright};text-decoration:none;word-break:break-all;">${escapeHtml(link)}</a></p>
${paragraph(STATIONERY_CLOSING_LINE)}
${signOff()}
</td></tr>
${footer("You&#39;re receiving this because you requested a proposal from White Rabbit LA.", 14)}`;
  return stationeryDocument({
    title: "Your White Rabbit LA Proposal",
    preheader: "Your White Rabbit LA proposal is ready to view.",
    rows,
    topRule: true,
  });
}

const TEXT_SIGN_OFF = `Best,\n-Scott\n\n${STATIONERY_TEXT_SIGNATURE}\n${STATIONERY_CONTACT_LINE}`;

/**
 * The plain text part of the stationery proposal email: the same order as the
 * layout, with the closing rendered once and the stationery signature.
 */
export function renderStationeryProposalSendText(input: ProposalSendRenderInput): string {
  return [
    greeting(input.firstName),
    stripStandardClosing(input.message),
    `View your proposal: ${clean(input.link)}`,
    STATIONERY_CLOSING_LINE,
    TEXT_SIGN_OFF,
    `You're receiving this because you requested a proposal from White Rabbit LA.\n${STATIONERY_LEGAL_NAME}\n${STATIONERY_LEGAL_ADDRESS}\n(424) 394-1850`,
  ].filter(Boolean).join("\n\n");
}

/* ---------- proposal check-ins (nudges) ---------- */

export interface StationeryNudgeInput {
  /** The check-in's existing subject, unchanged. */
  subject: string;
  /** The check-in's existing plain text, exactly as proposal-followup builds it. */
  text: string;
  /** The proposal link the button opens. */
  url: string;
  /** A line of the existing copy to set in the italic serif, when the email has one. */
  emphasis?: string | null;
}

const NUDGE_SIGNATURE = "\n\nScott Syme\nMagician\n";
const NUDGE_LINK_PREFIX = "View your proposal: ";
const NUDGE_PREHEADERS: Record<number, string> = { 1: "Just making sure your proposal landed." };

/**
 * A proposal check-in in the stationery layout. The words come from the
 * existing plain text, so the copy cannot drift from what Scott approved: only
 * the shell changes. Returns null when that text is not in the expected shape,
 * and the caller then sends the existing email instead.
 */
export function renderStationeryNudge(step: 1 | 2 | 3, input: StationeryNudgeInput): string | null {
  const text = clean(input.text);
  const cut = text.lastIndexOf(NUDGE_SIGNATURE);
  if (cut < 0) return null;
  const blocks = toParagraphs(text.slice(0, cut));
  let hasButton = false;
  if (blocks.length && blocks[blocks.length - 1].startsWith(NUDGE_LINK_PREFIX)) {
    blocks.pop();
    hasButton = true;
  }
  const url = clean(input.url);
  if (blocks.length < 2 || (hasButton && !url)) return null;
  const emphasis = clean(input.emphasis);
  const body = blocks.map((b) => (emphasis && b === emphasis ? emphasisParagraph(b) : paragraph(b))).join("\n");
  const rows = `${wordmarkHeader()}
<tr><td class="px" style="padding:30px 56px 8px;">
${body}
${hasButton ? `${spacer(8)}\n${button(url, "View your proposal")}\n${spacer(6)}` : spacer(4)}
${signOff()}
</td></tr>
${footer("White Rabbit LA &middot; Los Angeles, CA", 14)}`;
  return stationeryDocument({
    title: clean(input.subject),
    preheader: NUDGE_PREHEADERS[step] || blocks[1],
    rows,
    topRule: true,
  });
}

/**
 * The plain text part of a stationery check-in: the existing words with the
 * old text signature replaced by the stationery sign-off. Returns null when
 * the text is not in the expected shape, and the caller keeps the existing text.
 */
export function renderStationeryNudgeText(legacyText: string): string | null {
  const text = clean(legacyText);
  const cut = text.lastIndexOf(NUDGE_SIGNATURE);
  if (cut < 0) return null;
  const body = text.slice(0, cut).trimEnd();
  if (!body) return null;
  return `${body}\n\n${TEXT_SIGN_OFF}`;
}

/* ---------- welcome confirmation ---------- */

export interface WelcomeConfirmationInput {
  firstName?: string | null;
  /** For example "Saturday, January 23, 2027". Blank leaves the row out. */
  eventDateLabel?: string | null;
  /** For example "Corporate Reception, Los Angeles". Blank leaves the row out. */
  eventLabel?: string | null;
  paidInFull: boolean;
  agreementFilename: string;
  receiptFilename: string;
}

export interface WelcomeConfirmationEmail { subject: string; html: string; text: string }

export const WELCOME_SUBJECT = "Welcome to White Rabbit LA: you're confirmed";
const WELCOME_PREHEADER = "Your date is officially in the books and reserved. Your signed agreement and receipt are attached.";
const WELCOME_NEXT = "A week or two before your event, I will reach out to lock in the final timeline and on-site details.";

const welcomeOpening = (paidInFull: boolean) =>
  paidInFull
    ? "Your date is officially in the books and reserved. Thank you for signing and for taking care of payment in full. I am delighted to have you with us."
    : "Your date is officially in the books and reserved. Thank you for signing and for your deposit. I am delighted to have you with us.";

const welcomeStatus = (paidInFull: boolean) => (paidInFull ? "Paid in Full" : "Deposit Received");

const CARD_LABEL = `font-family:${SANS};font-size:10px;line-height:16px;letter-spacing:3px;font-weight:600;text-transform:uppercase;color:${C.muted};width:120px;vertical-align:top;`;
const CARD_VALUE = `font-family:${SERIF};font-size:19px;line-height:1.4;color:${C.ink};vertical-align:top;`;

const cardRow = (label: string, valueHtml: string, last: boolean) => {
  const rule = last ? "" : "border-bottom:1px solid ${C.line};";
  return `<tr><td class="mut" style="padding:13px 0;${rule}${CARD_LABEL}">${label}</td>
<td class="ink" style="padding:11px 0;${rule}${CARD_VALUE}">${valueHtml}</td></tr>`;
};

const attachmentRow = (filename: string, kind: string, last: boolean) => {
  const rule = last ? "" : "border-bottom:1px solid ${C.line};";
  return `<tr><td style="padding:12px 14px 12px 0;${rule}width:40px;vertical-align:middle;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="width:34px;height:42px;border:1px solid ${C.gold};font-family:${SANS};font-size:8px;letter-spacing:1px;font-weight:600;color:${C.gold};">PDF</td></tr></table></td>
<td style="padding:12px 0;${rule}vertical-align:middle;"><span class="ink" style="font-family:${SERIF};font-size:18px;line-height:1.4;color:${C.ink};">${escapeHtml(filename)}</span><br>
<span class="mut" style="font-family:${SERIF};font-size:15px;font-style:italic;color:${C.muted};">${kind}</span></td></tr>`;
};

/** The one email a client gets when their first payment lands on a signed proposal. No prices. */
export function renderWelcomeConfirmation(input: WelcomeConfirmationInput): WelcomeConfirmationEmail {
  const paidInFull = input.paidInFull === true;
  const hello = greeting(input.firstName);
  const dateLabel = clean(input.eventDateLabel);
  const eventLabel = clean(input.eventLabel);
  const agreementFile = clean(input.agreementFilename);
  const receiptFile = clean(input.receiptFilename);
  const status = welcomeStatus(paidInFull);

  const cardRows = [
    dateLabel ? cardRow("Date", escapeHtml(dateLabel), false) : "",
    eventLabel ? cardRow("Event", escapeHtml(eventLabel), false) : "",
    cardRow("Status", `<span class="gld" style="color:${C.goldBright};font-weight:600;">Confirmed</span> &nbsp;&middot;&nbsp; ${status}`, true),
  ].filter(Boolean).join("\n");

  const rows = `${wordmarkHeader("Welcome to White Rabbit LA")}
<tr><td class="px" style="padding:32px 56px 8px;">
${paragraph(hello)}
${paragraph(welcomeOpening(paidInFull))}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bgn" bgcolor="${C.panel}" style="margin:6px 0 28px;background-color:${C.panel};border:1px solid ${C.line};">
<tr><td class="bgn" bgcolor="${C.panel}" style="padding:20px 26px 8px;background-color:${C.panel};">
<p class="lbl" style="margin:0 0 4px;font-family:${SANS};font-size:10px;line-height:16px;letter-spacing:3px;font-weight:600;text-transform:uppercase;color:${C.gold};">Your Booking</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${cardRows}
</table>
</td></tr></table>
<p class="lbl" style="${LABEL_STYLE}">Attached for Your Records</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-top:1px solid ${C.gold};border-bottom:1px solid ${C.gold};">
${attachmentRow(agreementFile, "Signed Performance Agreement", false)}
${attachmentRow(receiptFile, "Payment Receipt", true)}
</table>
<p class="lbl" style="${LABEL_STYLE}">What Happens Next</p>
${paragraph(WELCOME_NEXT)}
${paragraph(STATIONERY_CLOSING_LINE)}
${signOff()}
</td></tr>
${footer("You&#39;re receiving this because you booked White Rabbit LA.", 30)}`;

  const html = stationeryDocument({
    title: "Welcome to White Rabbit LA",
    preheader: WELCOME_PREHEADER,
    rows,
    topRule: true,
  });

  const text = [
    hello,
    welcomeOpening(paidInFull),
    [
      "YOUR BOOKING",
      dateLabel ? `Date: ${dateLabel}` : "",
      eventLabel ? `Event: ${eventLabel}` : "",
      `Status: Confirmed \u00B7 ${status}`,
    ].filter(Boolean).join("\n"),
    [
      "ATTACHED FOR YOUR RECORDS",
      `${agreementFile} (Signed Performance Agreement)`,
      `${receiptFile} (Payment Receipt)`,
    ].join("\n"),
    `WHAT HAPPENS NEXT\n${WELCOME_NEXT}`,
    STATIONERY_CLOSING_LINE,
    TEXT_SIGN_OFF,
    `You're receiving this because you booked White Rabbit LA.\n${STATIONERY_LEGAL_NAME}\n${STATIONERY_LEGAL_ADDRESS}\n(424) 394-1850`,
  ].join("\n\n");

  return { subject: WELCOME_SUBJECT, html, text };
}
