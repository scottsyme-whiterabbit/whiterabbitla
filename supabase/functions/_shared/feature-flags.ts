// Site feature switches. This file is the one place to turn features on or off.
// Both the website and the backend functions read it, so a switch can never be
// on in one place and off in the other.

/**
 * Find the Queen pop-up (called Find the Lady in the CRM and Telegram).
 * false: the pop-up, its corner tab and every trigger (exit intent, scroll,
 * timer) are not mounted, /official-rules shows the normal 404 page,
 * /find-the-lady goes home, and find-the-lady-claim refuses every claim before
 * it reads the request, so no code, deal, welcome email or Telegram alert is
 * created. All components, tables and functions are kept for a later return.
 */
export const FIND_THE_QUEEN_ENABLED = false;

/** The refusal find-the-lady-claim sends while the feature is off, or null when on. */
export function findTheQueenClosed(enabled: boolean = FIND_THE_QUEEN_ENABLED): { status: number; body: { error: string; code: string } } | null {
  if (enabled) return null;
  return { status: 503, body: { error: "This offer is not available right now.", code: "find_the_queen_disabled" } };
}

/**
 * Invoice PDF on the signing email.
 * true: the combined "Agreement & Reservation Invoice" email a client gets on
 * signing also carries a branded invoice PDF next to the agreement PDF.
 * false: that email is byte for byte what it is today.
 */
export const SIGNING_INVOICE_PDF_ENABLED = false;

/**
 * Paid in full invoice email.
 * true: the moment a booking's invoice becomes paid in full, the client gets
 * ONE follow-up email with a PAID invoice PDF for each payment, each carrying
 * a QR code to that payment's Stripe receipt.
 * false: nothing is sent and Stripe is never read for it.
 */
export const PAID_IN_FULL_INVOICE_EMAIL_ENABLED = false;

// ---------------------------------------------------------------------------
// Email kill switches. While a switch is false its function answers 200 with
// { sent: 0, disabled: "<SWITCH_NAME>" } before it reads or writes any data.
// To turn one on: set it to true here and deploy that function. Nothing else
// needs to change, and no function or table is deleted while it is off.
// ---------------------------------------------------------------------------

/**
 * cold-drip sends. false: paused until Scott's copy rewrite. A dry run
 * (POST { dryRun: true }) still works while false, and sends nothing.
 * To turn on: set to true, then deploy cold-drip.
 */
export const COLD_DRIP_ENABLED = false;

/**
 * nurture-drip sends and nurture enrollment. false: the sequence is retired.
 * To turn on: set to true, then deploy nurture-drip.
 */
export const NURTURE_DRIP_ENABLED = false;

/**
 * Scheduled (cron) newsletter sends in send-newsletter. false: only the
 * scheduled path is refused; admin sends and admin test sends still work.
 * To turn on: set to true, then deploy send-newsletter.
 */
export const NEWSLETTER_SCHEDULED_SEND_ENABLED = false;

/**
 * castle-invite-send. false: no Magic Castle invitations go out.
 * To turn on: set to true, then deploy castle-invite-send.
 */
export const CASTLE_INVITE_SEND_ENABLED = false;

/**
 * planner-drip "process" action (the scheduled sends). false: enroll, preview,
 * stats and test-send still work; only the scheduled sending is refused.
 * To turn on: set to true, then deploy planner-drip.
 */
export const PLANNER_DRIP_ENABLED = false;

/**
 * Holiday campaign calendar (_shared/holiday-calendar.ts). false: plumbing
 * only. Nothing sends, schedules or reads the calendar yet; a future sender
 * must go through activeHolidayPushes, which returns nothing while this is off.
 * To turn on: build and approve the sender first, then set to true and deploy it.
 */
export const HOLIDAY_PUSHES_ENABLED = false;

/**
 * LWRC-69 stationery emails (_shared/stationery-email.ts). false: the proposal
 * email, the three proposal check-ins and every email after signing and
 * payment are exactly what they are today.
 * true: the proposal email and the check-ins use the dark stationery layout,
 * the invoice, receipt, paid-in-full and post-show emails use its dark shell
 * (same words, links and amounts), and a
 * client gets ONE welcome confirmation (signed agreement and payment receipt
 * attached) when their first payment lands, instead of a separate signing
 * email and a separate receipt.
 * Flip only after the images under /email-assets/stationery-v1 load from the
 * published site and Scott approves a test send, then deploy proposals-api,
 * proposal-followup, payments-webhook, invoice-api, invoice-reminders and
 * post-show-sequence. Roll back: set this to false.
 */
export const STATIONERY_EMAILS_ENABLED = true;

/**
 * sphere-drip (Sphere of Influence drip, campaign "sphere-v1") is on.
 * Scheduled Tuesday to Thursday at 16:00 UTC, capped at 50 per day.
 * Rollback: set this back to false and redeploy sphere-drip. While false,
 * live send runs answer HTTP 200 with emailDisabledBody("SPHERE_DRIP_ENABLED")
 * before reading or writing any contact, so no real contact is emailed.
 * Two things still work while false, and neither emails a contact:
 *   POST { dryRun: true }  counts who would be emailed; sends and writes nothing.
 *   POST { testEmail: "scott.syme@whiterabbitla.com" }  (admin only) sends the
 *   four emails to Scott's own inbox, the only address it accepts.
 */
export const SPHERE_DRIP_ENABLED = true;

/** The body a switched-off email function answers with (HTTP 200). */
export function emailDisabledBody(flagName: string): { sent: 0; disabled: string } {
  return { sent: 0, disabled: flagName };
}
