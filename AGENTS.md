# Project architecture rules

- Inquiry deal event types resolve through `_shared/deal-event-type.ts`: one mapping for quiz ids, labels, legacy suffixes and Contact wording.

- Area pages render a dedicated "hire" layout only when their cityContent entry sets the optional `hirePage` field (see `src/data/cityHirePages.ts`); every other city keeps the default CityPage template output unchanged.

- Retired city routes use the exact-path set in retiredCityRoutes for redirects, data generation, sitemap output, and independent link lists so retirement never prunes unrelated editorial content.

- Client-panel Emails tile counts use the timeline records the Sent and Upcoming sections load, avoiding count drift.

- Shared inquiry-email parsing and Pacific-time rules live in `supabase/functions/_shared/inquiry-email.ts` so instant and scheduled messages make identical eligibility decisions.
- Service-page CTAs use the optional `ctaLabel` data field to override the default "Inquire" label without branching the template.
- Customer-facing copy must place magic during cocktail hour, before or after meals, or only once plates are cleared, because Scott never performs while guests eat.
- Lost-stage UI transitions use LostReasonPicker; frontend and newsletter-admin share the pure lost-reason validator, keeping required reasons consistent.
- Normalize legacy proposal tier fields at editor/render boundaries without inventing pricing; empty arrays stay empty and render no pricing section.
- Agreement signing resolves tier identity against the stored proposal before writing; agreement name and price are server-authoritative to prevent browser price tampering.
- Public proposal and signing responses use explicit field allowlists; authenticated admin reads retain their existing shapes to keep internal data private without breaking editing.
- Browser-facing infrastructure failures use the shared safe-error payload with a per-request ID; real errors are logged only server side for traceable diagnostics.
- Manual Booked transitions share BookingPaymentModal and the pure manual-booking validator; a read-only admin guard endpoint checks agreements and active invoices before prompting, and payment validation precedes deal writes to avoid false paid records.
- Proposal event templates, event selectors and preview defaults resolve tiers through the shared pricing-set mapping and clone tier items, preventing stale duplicate prices and edits leaking into later presets.
- Proposal tiers start with empty items; dropdown additions use the pure addLineCascading helper to inherit upward by index, while edits and removals stay local, preserving preset metadata and saved-load behavior.
- Stripe refund/dispute webhooks claim each event id in stripe_webhook_events and store absolute refund totals from the Charge, so retries and duplicate deliveries never double count; this path never writes to Stripe or emails clients.
- Email timing rules for invoice reminders, proposal follow-ups and post-show live as pure functions in supabase/functions/_shared/email-schedule.ts; the cron jobs and the admin email schedule preview both call them so the preview cannot drift from what actually sends. Every send attempt is logged to email_log from the send gate (and gmail-send), and logging failures are swallowed so they never block a send.
- Sitemap `<lastmod>` comes only from a page-specific date (article publishDate); pages without one omit it, so rebuilds never stamp build dates.
- Personal replies use the pure templates, situation checks (quiet 7 days, sent proposal, open date) and send checks in `supabase/functions/_shared/personal-reply.ts`; `personal-reply` re-runs the situation check at send, finds the Booking Inquiry thread in Gmail, claims a `personal_replies` row, and sends only through gmail-send's `personal_reply` mode, so the signature is attached once and no new thread is ever started. The Smart AI draft gets only a redacted client record and is refused, never patched, when it fails the checks, so it cannot invent facts or prices.
- Inquiry Telegram alerts are formatted and sent by `supabase/functions/_shared/telegram-inquiry.ts`; send-inquiry starts it after the inquiry saves, in the background with a short timeout, and a hashed-details claim in telegram_inquiry_alerts keeps it to one alert per inquiry, so Telegram can never block or duplicate the inquiry flow.
- Blog articles opt into a bordered callout after the first paragraph with the optional `hostCallout` field (linked segments render as router Links); articles without one show the shared LosAngelesHireLine, so the two never appear together.
- Find the Queen codes are issued only by `find-the-lady-claim` via `supabase/functions/_shared/find-the-lady.ts`; the one-active-per-email credit row is the claim record (CRM Find the Lady tab), written before the welcome email is claimed on that row (rolled back on failure) and before the single Telegram alert, so repeat submits return the same code with one email and one alert. Claims never create deals or contact_inquiries; deals come only from the CRM "Move to pipeline" action (its own source) or a booking quiz carrying the code, and pipeline, Action List, unanswered and awaiting-reply lists exclude the pop-up source.
- Site feature switches live only in `supabase/functions/_shared/feature-flags.ts` (the site re-exports them via `src/lib/featureFlags.ts`); a switched-off feature keeps its code, tables and functions but is unmounted, its pages fall to NotFound, and its backend refuses before reading the request, so one edit turns it fully on or off.
- The quarterly drawing pool and random pick are pure functions in the same shared file; picks are written once per quarter to find_the_queen_drawings, and only after the quarter ends, so a winner can never be redrawn or picked early.
- The site-wide pop-up is FindTheQueenPopup alone; its page exclusions, scroll point and rest period live in the pure `src/lib/findTheLadyPopup.ts` so the rules stay testable and two pop-ups never compete.
- All web fonts (Ogg, Montserrat, Homemade Apple) are self-hosted woff2 files in public/fonts with @font-face in src/index.css; no third-party font stylesheet, because prerendered copies turned the async Google Fonts link into a render-blocking one.
- PostHog lives only in `src/lib/posthog.ts`: it loads after the cookie banner's Accept, never on internal path prefixes (admin, proposals, residency, pay, unsubscribe), custom events pass a per-event property allowlist and before_send strips query values from every URL, so no visitor details or CRM screens reach PostHog. The public project token is served at runtime by the `posthog-config` function.
- The proposal card-flip strip is self-contained in `src/components/proposal/ProposalPhotoStrip.tsx` with its own card art, so it never imports or depends on the switched-off Find the Queen modules.
- Package calendar timing lives only in `_shared/package-timing.ts`; newsletter-admin applies it only to booked deals whose latest agreement has `event_start_time`, so older signings, manual bookings and HOLD events are unchanged. The public proposal GET adds a separate allowlisted `reservation` object and never changes `proposal`.
- The proposal email (wording, default message, legacy-default detection, hold date, whiterabbitla.com link, HTML and text) lives only in `supabase/functions/_shared/proposal-send-email.ts`; proposals-api send and the admin send preview (via `src/lib/proposalSendEmail.ts`) both render from it, so the preview cannot drift from what goes out.
- Proposal template v2 is opt-in per row via `proposals.template_v2`; every v2 branch (page, `src/lib/proposalV2.ts`, `publicProposal` keys, send hold) checks it first so other rows stay identical. The competing-hold line comes only from read-only `_shared/date-conflicts.ts` (boolean).
- v2 follow-ups name a hold only while `followupHoldState` runs; `template_v2` reads retry without it.
- Sign-time payment choice: `_shared/payment-choice.ts`; v2 only, stored as invoice `deposit_percent`.
- v2 payment wording: `applyV2PaymentWording`; invoice emails: read-only `_shared/invoice-template.ts`.
- v2 short notice: `isShortNoticeEvent`, server side from the stored date (sign pays in full, send caps hold, pauses nudges).
- Signing day-of answers: `_shared/day-of-logistics.ts`; kept on `signed_agreements.day_of_*`, fill only EMPTY deal fields.
- v2 payment timing: `V2_PAYMENT_TIMING` feeds agreement line and new v2 FAQ default.
