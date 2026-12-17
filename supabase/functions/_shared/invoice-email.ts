import { gatedSend } from "./send-gate.ts";
import { eventDateForClient } from "./event-date.ts";
import { isFullPaymentPercent } from "./payment-choice.ts";
import { type InvoiceWording, balanceReminderDuePhrase, receiptBalanceDuePhrase } from "./invoice-template.ts";
import { confirmableVenue, twoWeeksDayOfParagraphsV2, twoWeeksLogisticsText, type DealLogistics } from "./day-of-logistics.ts";
import { STATIONERY_EMAILS_ENABLED } from "./feature-flags.ts";
import { renderStationeryShell } from "./stationery-email.ts";
// Shared helpers for White Rabbit LA event invoices: money math, brand-styled
// email templates, and Resend delivery.

export const SITE_URL = "https://whiterabbitla.com";
export const FROM = "Scott Syme <scott.syme@whiterabbitla.com>";
export const REPLY_TO = "scott.syme@whiterabbitla.com";

export type Invoice = {
  id: string;
  pay_token: string;
  client_name: string | null;
  client_email: string | null;
  event_type: string | null;
  event_date: string | null;
  venue: string | null;
  tier_name: string | null;
  total_cents: number;
  deposit_percent: number;
  amount_paid_cents: number;
  status: string;
  agreement_id?: string | null;
};

export const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const depositCents = (inv: Invoice) =>
  Math.round((inv.total_cents * inv.deposit_percent) / 100);

export const balanceCents = (inv: Invoice) =>
  Math.max(inv.total_cents - (inv.amount_paid_cents || 0), 0);

export const payUrl = (inv: Invoice) => `${SITE_URL}/pay/${inv.pay_token}`;

// The price parser lives in its own pure file so the sign form can show the
// same amounts the invoice will use.
export { parsePriceToCents } from "./price-cents.ts";

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// `footerHtml` is optional: left out or null, the output is exactly what it
// has always been; a string replaces only what sits inside the footer div.
export function emailShell(bodyHtml: string, ctaUrl?: string | null, ctaLabel?: string | null, footerHtml?: string | null) {
  // stationery:start. Dark stationery shell, only while the switch is on; if it
  // cannot be built the existing shell below is used. Words, links and amounts are the same.
  if (STATIONERY_EMAILS_ENABLED) {
    try {
      return renderStationeryShell({ bodyHtml, ctaUrl, ctaLabel, footerHtml });
    } catch (e) {
      console.error("stationery invoice shell failed, using the existing shell", e);
    }
  }
  // stationery:end
  const cta = ctaUrl
    ? `<div style="text-align:center;margin:34px 0 30px;">
      <a href="${ctaUrl}" style="display:inline-block;background:#C9A3A8;color:#223D34;text-decoration:none;padding:15px 34px;border-radius:2px;font-family:Montserrat,Arial,sans-serif;font-size:13px;letter-spacing:.16em;text-transform:uppercase;">${esc(ctaLabel)}</a>
    </div>`
    : "";
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#F8F5F0;">
  <div style="max-width:600px;margin:0 auto;padding:40px 24px;font-family:Georgia,'Times New Roman',serif;color:#223D34;font-size:16px;line-height:1.7;">
    <div style="text-align:center;margin-bottom:24px;">
      <img src="https://whiterabbitla.com/email-logo.png" alt="White Rabbit LA" width="46" height="64" style="display:inline-block;width:46px;height:64px;border:0;outline:none;text-decoration:none;" />
      <div style="letter-spacing:.28em;font-size:12px;color:#D4A843;text-transform:uppercase;margin-top:12px;">White Rabbit LA</div>
    </div>
    ${bodyHtml}
    ${cta}
    <div style="border-top:1px solid #e3ddd3;padding-top:18px;font-family:Montserrat,Arial,sans-serif;font-size:12px;color:#6c7a72;line-height:1.6;">
      ${typeof footerHtml === "string" ? footerHtml : `Scott Syme · White Rabbit LA<br/>
      (424) 394-1850 · <a href="mailto:${REPLY_TO}" style="color:#6c7a72;">${REPLY_TO}</a>`}
    </div>
  </div></body></html>`;
}

function detailsBlock(inv: Invoice) {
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
}

/** The first invoice email, sent alongside the signed agreement. */
export function invoiceEmail(inv: Invoice) {
  const name = inv.client_name?.split(" ")[0] || "there";
  // The client chose to pay in full when signing: one amount, no deposit wording.
  if (isFullPaymentPercent(inv.deposit_percent)) {
    const fullBody = `<p>${esc(name)},</p>
  <p>Your agreement is signed and your date is being held. Below is the invoice for the full <strong>${money(inv.total_cents)}</strong>, as you chose when you signed.</p>
  ${detailsBlock(inv)}
  <p>Payment takes about a minute. Once it lands, the date is locked and I take it from there.</p>`;
    return {
      subject: `Invoice for ${inv.tier_name || "your White Rabbit LA evening"}`,
      html: emailShell(fullBody, payUrl(inv), "View & pay invoice"),
    };
  }
  const body = `<p>${esc(name)},</p>
  <p>Your agreement is signed and your date is being held. Below is the invoice. You can secure it with the ${inv.deposit_percent}% deposit of <strong>${money(depositCents(inv))}</strong>, or settle the full <strong>${money(inv.total_cents)}</strong> now and be done with it.</p>
  ${detailsBlock(inv)}
  <p>Payment takes about a minute. Once it lands, the date is locked and I take it from there.</p>`;
  return {
    subject: `Invoice for ${inv.tier_name || "your White Rabbit LA evening"}`,
    html: emailShell(body, payUrl(inv), "View & pay invoice"),
  };
}

/** Daily reminder while nothing has been paid. Four of these go out. */
export function reminderEmail(inv: Invoice, n: number) {
  const name = inv.client_name?.split(" ")[0] || "there";
  const payInFull = isFullPaymentPercent(inv.deposit_percent);
  const lines = payInFull ? [
    `Just making sure the invoice reached you. The date is held until payment lands.`,
    `Following up on the invoice for your evening. Payment in full will lock the date.`,
    `Your date is still being held, though I can only hold it so long. The invoice is one click away.`,
    `Last note from me on this one. If the timing has changed, tell me and I'll release the date with no hard feelings.`,
  ] : [
    `Just making sure the invoice reached you. The date is held until the deposit lands.`,
    `Following up on the invoice for your evening. Either the ${inv.deposit_percent}% deposit or payment in full will lock the date.`,
    `Your date is still being held, though I can only hold it so long. The invoice is one click away.`,
    `Last note from me on this one. If the timing has changed, tell me and I'll release the date with no hard feelings.`,
  ];
  const body = `<p>${esc(name)},</p>
  <p>${esc(lines[Math.min(n - 1, lines.length - 1)])}</p>
  ${detailsBlock(inv)}
  ${payInFull
    ? `<p>Pay in full: <strong>${money(inv.total_cents)}</strong></p>`
    : `<p>Deposit: <strong>${money(depositCents(inv))}</strong> &nbsp;·&nbsp; Pay in full: <strong>${money(inv.total_cents)}</strong></p>`}`;
  return {
    subject: n >= 4
      ? `Closing the loop on ${inv.tier_name || "your evening"}`
      : `Reminder: invoice for ${inv.tier_name || "your evening"}`,
    html: emailShell(body, payUrl(inv), "Pay invoice"),
  };
}

/** Balance reminder before the event, for clients who paid the deposit only. */
export function balanceReminderEmail(inv: Invoice, daysOut: number, wording: InvoiceWording = {}) {
  const due = balanceReminderDuePhrase(wording);
  const name = inv.client_name?.split(" ")[0] || "there";
  const lead =
    daysOut <= 0
      ? wording.templateV2 === true
        ? `Your remaining balance of <strong>${money(balanceCents(inv))}</strong> was due yesterday. Please take care of it before this evening's performance using the link below.`
        : `A gentle reminder that the remaining balance of <strong>${money(balanceCents(inv))}</strong> is due before this evening's performance.`
      : `We're ${daysOut} ${daysOut === 1 ? "day" : "days"} out. The remaining balance of <strong>${money(balanceCents(inv))}</strong> is due ${due}.`;
  const body = `<p>${esc(name)},</p>
  <p>${lead}</p>
  ${detailsBlock(inv)}
  <p>Paid to date: ${money(inv.amount_paid_cents || 0)}. Everything else is handled on my end.</p>`;
  return {
    subject: daysOut <= 0
      ? `A gentle reminder for this evening`
      : `Balance due for ${eventDateForClient(inv.event_date) || inv.tier_name || "your evening"}`,
    html: emailShell(body, payUrl(inv), "Pay balance"),
  };
}

/** Pre-event anticipation note. Non-transactional — no CTA, no amounts. Format-agnostic and time-of-day agnostic. */
export { clockArrival, isCityOnlyVenue, confirmableVenue, twoWeeksLogisticsText } from "./day-of-logistics.ts";
export type { DealLogistics } from "./day-of-logistics.ts";

// `wording.templateV2` is true only for invoices that came from a template v2
// proposal. Without it the email is word for word what it has always been.
export function anticipationEmail(inv: Invoice, daysOut: number, logistics?: DealLogistics | null, wording: InvoiceWording & { lateBooking?: boolean } = {}) {
  const name = inv.client_name?.split(" ")[0] || "there";
  const whenDate = eventDateForClient(inv.event_date);
  const when = whenDate ? `<div style="font-family:Montserrat,Arial,sans-serif;font-size:13px;color:#6c7a72;margin:22px 0;letter-spacing:.04em;">${esc(whenDate)}${inv.venue ? ` &nbsp;·&nbsp; ${esc(inv.venue)}` : ""}</div>` : "";

  if (daysOut >= 7) {
    const l: DealLogistics = { ...(logistics || {}), venueName: logistics?.venueName ?? inv.venue };
    const venue = confirmableVenue(l);
    const twoWeeksWhen = whenDate
      ? `<div style="font-family:Montserrat,Arial,sans-serif;font-size:13px;color:#6c7a72;margin:22px 0;letter-spacing:.04em;">${esc(whenDate)}${venue ? ` &nbsp;·&nbsp; ${esc(venue)}` : ""}</div>`
      : "";
    const lateBooking = wording.lateBooking === true;
    const opening = lateBooking ? "" : `\n    <p>Your event is a little under two weeks away now, and I couldn't be more excited for it!</p>`;
    const body = `<p>Hi ${esc(name)},</p>${opening}
    <p>I'm looking forward to being there with you and your guests. When I'm in the room, my whole focus is on making people feel looked after, surprised, and completely present.</p>
    ${twoWeeksWhen}
    ${wording.templateV2 === true
      ? twoWeeksDayOfParagraphsV2(l).map((lines) => `<p>${lines.map((line) => esc(line)).join("<br/>")}</p>`).join("\n    ")
      : `<p>${esc(twoWeeksLogisticsText(l))}</p>`}
    <p>Please let me know if there is anything I can do for you.</p>`;
    return {
      subject: lateBooking ? `Your evening is almost here` : `Two weeks to go`,
      html: emailShell(body),
    };
  }

  const body = `<p>${esc(name)},</p>
  <p>Tomorrow's the day, and I'm looking forward to it.</p>
  <p>I'll arrive early and get everything set before your guests do, so that by the time you're all together the room is ready and so am I. All you have to do is enjoy it.</p>
  ${when}
  <p>Nothing is needed from you between now and then. Rest easy, I have every detail handled. See you tomorrow.</p>
  <p style="margin-top:26px;">Scott</p>`;
  return {
    subject: `See you tomorrow`,
    html: emailShell(body),
  };
}



/** Receipt after a payment clears. */
export function receiptEmail(inv: Invoice, paidCents: number, fullyPaid: boolean, wording: InvoiceWording = {}) {
  const due = receiptBalanceDuePhrase(wording);
  const name = inv.client_name?.split(" ")[0] || "there";
  const body = `<p>${esc(name)},</p>
  <p>Received, and thank you. ${money(paidCents)} is in${fullyPaid ? " and you are paid in full." : `, leaving a balance of <strong>${money(balanceCents(inv))}</strong> ${due}.`}</p>
  ${detailsBlock(inv)}
  <p>Your date is confirmed. I'll be in touch closer to the evening with timing.</p>`;
  return {
    subject: fullyPaid ? `Paid in full. Thank you.` : `Deposit received, your date is confirmed`,
    html: emailShell(body, payUrl(inv), "View invoice"),
  };
}

/** Sent to the client when a bank payment does not go through. */
export function paymentFailedEmail(inv: Invoice) {
  const name = inv.client_name?.split(" ")[0] || "there";
  const body = `<p>${esc(name)},</p>
  <p>A quick note: your bank payment did not go through. Nothing is wrong on your end that a second attempt will not fix, and your invoice is open again whenever you are ready.</p>
  ${detailsBlock(inv)}
  <p>If anything looks off, reply here and I'll sort it out with you.</p>`;
  return {
    subject: `Your payment did not go through`,
    html: emailShell(body, payUrl(inv), "Try payment again"),
  };
}


export async function sendEmail(to: string, subject: string, html: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key || !to) return false;
  const result = await gatedSend({ to, subject, label: "invoice-email" }, (to, subject) => fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, reply_to: REPLY_TO }),
  }));
  return result.sent;
}
