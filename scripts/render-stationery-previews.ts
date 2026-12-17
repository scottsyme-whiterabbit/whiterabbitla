// LWRC-69 dry run: renders the stationery emails to HTML files. No network,
// no database, no email. Run with: bun scripts/render-stationery-previews.ts
//
// The files in docs/email-previews/stationery-v1 are what would be sent with
// STATIONERY_EMAILS_ENABLED on, with one difference so they can be opened
// straight from the project: the image address
// https://whiterabbitla.com/email-assets/stationery-v1 is swapped for the
// local copy in public/email-assets/stationery-v1.
//
// The invoice, receipt and paid-in-full previews need the switch turned on
// inside the invoice code, which only the tests can do without touching it:
//   UPDATE_STATIONERY_PREVIEWS=1 bunx vitest run src/test/stationeryDark.test.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { buildProposalSendMessage, renderProposalSendEmailHtml } from "../supabase/functions/_shared/proposal-send-email";
import { STATIONERY_ASSET_BASE, renderWelcomeConfirmation } from "../supabase/functions/_shared/stationery-email";
import { buildEmail, type Proposal } from "../supabase/functions/proposal-followup/templates";
import { loadPostShowTemplates, type PostShowDeal } from "./load-post-show-templates";

export const PREVIEW_DIR = "docs/email-previews/stationery-v1";
const LOCAL_ASSETS = "../../../public/email-assets/stationery-v1";
const NOW = Date.UTC(2026, 11, 16, 20, 0, 0);

const sampleProposal: Proposal = {
  id: "00000000-0000-0000-0000-000000000000",
  slug: "sample",
  first_name: "Alexandra",
  last_name: "Reed",
  recipient_email: "alexandra@example.com",
  event_type: "Corporate Event",
  event_date: "2027-01-23",
  venue: "Los Angeles",
  tiers: [{ name: "Parlor Show", recommended: true, items: ["Seated parlor show"] }],
  sent_at: "2026-12-14T18:00:00Z",
  followup_step: 0,
  last_followup_at: null,
  followup_paused: false,
  hold_until: "2026-12-18",
  template_v2: true,
};

const welcome = (paidInFull: boolean) =>
  renderWelcomeConfirmation({
    firstName: "Alexandra",
    eventDateLabel: "Saturday, January 23, 2027",
    eventLabel: "Corporate Reception, Los Angeles",
    paidInFull,
    agreementFilename: "White-Rabbit-Agreement-Reed.pdf",
    receiptFilename: "White-Rabbit-Receipt-Reed.pdf",
  }).html;

const sampleDeal: PostShowDeal = {
  id: "00000000-0000-0000-0000-000000000000",
  contact_email: "alexandra@example.com",
  contact_name: "Alexandra Reed",
  company: null,
  event_type: "Corporate Event",
  event_date: "2026-12-10",
  location: "Los Angeles",
  post_show_step: 0,
  post_show_started_at: "2026-12-11T18:00:00Z",
  post_show_last_sent_at: null,
  review_completed_at: null,
};

const localAssets = (html: string) => html.split(STATIONERY_ASSET_BASE).join(LOCAL_ASSETS);

const sampleInvoice = (over: Record<string, unknown> = {}) => ({
  id: "00000000-0000-0000-0000-000000000000", pay_token: "sample", client_name: "Alexandra Reed", client_email: "alexandra@example.com",
  event_type: "Corporate Reception", event_date: "2027-01-23", venue: "Sunset Tower Hotel", tier_name: "The Cocktail Hour",
  total_cents: 300000, deposit_percent: 50, amount_paid_cents: 150000, status: "deposit_paid", agreement_id: null, ...over,
});

const samplePayment = (amountCents: number, n: string) => ({
  paymentIntentId: `pi_${n}`, chargeId: `ch_${n}`, amountCents, paidAtIso: "2026-12-20T21:15:00Z",
  receiptUrl: `https://pay.stripe.com/receipts/${n}`, methodType: "card", cardBrand: "visa", cardLast4: "4242",
});

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The invoice, receipt and paid-in-full previews. `invoice` and `paidInFull`
 * are the invoice-email.ts and paid-in-full-email.ts modules, loaded by the
 * caller with the stationery switch on. Pure.
 */
export function renderInvoicePreviews(invoice: any, paidInFull: any): Record<string, string> {
  const unpaid = sampleInvoice({ amount_paid_cents: 0, status: "sent" });
  const paid = sampleInvoice({ amount_paid_cents: 300000, status: "paid" });
  const files: Record<string, string> = {
    "invoice.html": invoice.invoiceEmail(unpaid).html,
    "invoice-reminder.html": invoice.reminderEmail(unpaid, 1).html,
    "balance-reminder.html": invoice.balanceReminderEmail(sampleInvoice(), 7).html,
    "two-weeks.html": invoice.anticipationEmail(sampleInvoice(), 14, { venueName: "Sunset Tower Hotel" }).html,
    "tomorrow.html": invoice.anticipationEmail(sampleInvoice(), 1).html,
    "receipt-deposit.html": invoice.receiptEmail(sampleInvoice(), 150000, false).html,
    "payment-failed.html": invoice.paymentFailedEmail(unpaid).html,
    "paid-in-full.html": paidInFull.paidInFullInvoicesEmail(paid, [
      { number: "WR-1001-1", payment: samplePayment(150000, "dep") },
      { number: "WR-1001-2", payment: samplePayment(150000, "bal") },
    ]).html,
  };
  for (const name of Object.keys(files)) files[name] = localAssets(files[name]);
  return files;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Every preview that needs no switch inside the invoice code, as file name to HTML. Pure. */
export function renderStationeryPreviews(): Record<string, string> {
  const files: Record<string, string> = {
    "proposal-send.html": renderProposalSendEmailHtml({
      firstName: "Alexandra",
      message: buildProposalSendMessage({
        eventType: "Corporate Event", eventDate: "2027-01-23", holdUntil: "2026-12-18", now: new Date(NOW), templateV2: true,
      }),
      link: "https://whiterabbitla.com/proposal/sample",
    }, true),
    "nudge-1.html": buildEmail(sampleProposal, 1, NOW, true).html,
    "nudge-2.html": buildEmail(sampleProposal, 2, NOW, true).html,
    "nudge-3.html": buildEmail(sampleProposal, 3, NOW, true).html,
    "welcome-deposit.html": welcome(false),
    "welcome-paid.html": welcome(true),
  };
  const postShow = loadPostShowTemplates(true);
  files["post-show-thank-you.html"] = postShow.email1ThankYou(sampleDeal).html;
  files["post-show-referral.html"] = postShow.email2Referral(sampleDeal).html;
  files["post-show-holiday.html"] = postShow.buildHolidayEmail(sampleDeal, postShow.HOLIDAYS[0]).html;
  for (const name of Object.keys(files)) files[name] = localAssets(files[name]);
  return files;
}

if ((import.meta as { main?: boolean }).main) {
  mkdirSync(PREVIEW_DIR, { recursive: true });
  for (const [name, html] of Object.entries(renderStationeryPreviews())) {
    writeFileSync(`${PREVIEW_DIR}/${name}`, html);
    console.log(`wrote ${PREVIEW_DIR}/${name} (${html.length} characters)`);
  }
}
