# Roadmap

## Open
- [ ] Log the free/donated show in the pipeline — waiting on details from Scott (date, occasion, venue, client name/email, how to record the value).
- [ ] Homepage brand logos: swap current block for actual businesses performed for (long-standing request).

## In progress
- [ ] Mobile-first CRM/PWA pass: improve navigation, dense lists, forms, dialogs, and touch use across every admin screen without removing features.
- [ ] PART A: Google sign-in for all admin pages (phase 1, alongside password)
  - [ ] Enable Google provider, disable open email signups
  - [ ] Shared AdminAuthProvider used by all admin pages; memory-only password fallback
  - [ ] Remove localStorage/sessionStorage password persistence
  - [ ] `_shared/require-admin.ts` helper (bearer token + ADMIN_EMAILS allowlist OR password)
  - [ ] Swap every browser-facing admin check to the helper
  - [ ] Frontend sends Authorization: Bearer <token>
  - [ ] Acceptance checks
- [ ] PART B: Harden public `sign` action in proposals-api
  - [ ] Require real stored proposal (else {ok:true, preview:true})
  - [ ] Remove client tier_price fallback
  - [ ] Idempotent signing returns existing invoice
  - [ ] 5 sign attempts/IP/hour + email format validation
  - [ ] No unique constraint yet

## Done
- [x] Draft-only hot-lead cleanup: newsletter click alert emails removed; CRM ranking uses scanner-adjusted clicks, opens and recency with hygiene flags. 70 test files and 1,423 tests passed; typecheck and changed-file lint passed; browser checks used mocked responses only. No deployment or data changes.
- [x] Sphere of Influence drip (Dec 17): `sphere-drip` function built with `SPHERE_DRIP_ENABLED` false and deployed alone; four approved emails on days 0, 14, 35, 60 in the dark stationery; dry run and Scott-only test send work while off. No cron job, no migration, no contact emailed. Waiting on Scott: test send review, then the switch and a schedule.
- [x] Draft-only Welcome stationery refinement (Dec 17): shared ivory wordmark replaces the damask banner; photo-free header leads directly into the greeting and booking panel; all image files preserved. Both variants checked at 390px and 700px; 66 test files and 1,367 tests passed, both type checks and production build passed. Switch remains false; no publication, deployment, sends or data changes.
- [x] Draft-only email follow-up (Dec 16): Netflix exclusion removed from the stop guard at Scott's request; season wording now filled in at send time from the next calendar quarter in Los Angeles; holiday campaign calendar (Scott approved list with tiers, fixed push starts, Easter, Thanksgiving off) added as unused plumbing, switched off. 61 test files, 962 tests passed. Nothing deployed, sent or scheduled.
- [x] Preview-only Today reminder for past booked shows: read-only, paginated, Los Angeles cutoff, oldest first, existing client-file navigation and Block styling. No completion, emails, data writes or deployment.
- [x] Preview-only mobile homepage hero: tighter byline, clearer group spacing, balanced subhead, quiet gold trust divider, stronger mobile shade, and compact short-screen layout; desktop geometry unchanged. Browser checked at 390×844, 375×667, 360×640, 430×932, 390×768 and 1280×900.
- [x] Draft-only v2 insurance limits: planner bullet and exact stored tier item display show $1M per occurrence and $2M aggregate, including reserved packages; legacy wording and shared standard-line presets stay unchanged. Verified with local rendering tests only, without client proposal visits or external actions.
- [x] Draft-only gallery default: Celia DuMary's exact 15-photo list replaces Jenifer's for new and empty-gallery v2 proposals; event-type, auto-draft, duplicate and deal/new flows use it, while custom and old-template galleries stay unchanged. 52 test files and 825 tests passed; typecheck and preview build clean. No proposal-page visits, database writes, email, acceptance, publication, or deployment.
- [x] Draft-only follow-up: short-notice v2 pre-signing lines use shared pay-in-full wording; optional venue access label clarified; normal notice, old templates and stored FAQs unchanged.
- [x] Draft-only proposal v2 polish: moved the On-Cue line into the v2 planner bullets, added Jenifer Eddy's 15-photo empty-gallery and new-proposal v2 default, preserved custom and legacy galleries, and verified all eight remote photos return JPEG data. 46 test files and 728 tests passed; typecheck and preview build clean. No proposal-page visits, database writes, email, publication, or deployment.
- Preview-only quiz fixes: clean event labels and ids, deal guest ranges preserved, Telegram empty referral sources omitted; 41 test files and 671 tests passed with mocked sends, no records changed or deployment.
- Personal reply follow-ups (Nov 19): five more one-click replies in the client panel (Re-engage quiet lead, Proposal check-in, Date still open nudge, Stay in touch / Magic Castle invite, Smart AI draft) with their situation checks, still Booking Inquiry thread only. Drafts tried on real clients; nothing sent. Not published.
- Personal reply upgrade (Nov 20): Date still open nudge names their occasion; Smart AI draft sees company and event date, leans on their inquiry details, and is refused if it says a date is open. Tests pass. Server copy not yet updated; not published.
- PostHog on the public site (Nov 19): loads only after Accept, never on internal pages, seven custom events, page addresses cleaned. Waiting on Scott: turn on session replay in PostHog settings, OK to publish.
- Homepage hero copy and readability pass (Nov 19): gold "By reservation only" eyebrow, subline without the reservation phrase, radial dark overlay (65% behind the words to 35% at the edges) plus a vignette behind the stack and a bottom fade, soft text shadow on headline, subline and proof line. Measured WCAG AA on the brightest video frames at desktop and phone sizes. Not published.
- Homepage hero refined (Nov 19): centered stack, two line gold headline, hairline, vignette.
- Homepage hero (Nov 19): "Magic. Of course." headline, Check your date button, proof line, reduced motion posters, clear of the cookie banner. Waiting on Scott: OK to publish.
- Find the Queen switched off (Nov 19) with one switch; code, tables and functions kept for later.
- Find the Queen update (Nov 18): six screens, fair five card game, $250 LIGHTS-UP code, real quarterly drawing with winner picker, Find the Lady CRM tab, Move to pipeline, booking quiz link, final rules. One test claim passed end to end and was removed. Waiting on Scott: lawyer review of the rules, OK to publish.
- Find the Queen pop-up per Scott's brief: 5 steps, $500 WR500 credit, quarterly drawing entry, welcome email, single Telegram alert, corner tab, 14 day rest, phone 40s timer, draft /official-rules. One real test claim passed end to end and was removed. Waiting on Scott: credit minimum, rules legal review, OK to publish.
- Los Angeles hire page internal links: footer, homepage line, article and city landing lines, other area pages line, two article callouts, 45+ review count. Checked in the browser on desktop and phone. Not published.
- Telegram alert to Scott for each new website inquiry: built and tested, bot verified; waiting on Scott's OK to switch it on and publish the CRM link change.
- Personal reply helper: Needs your reply list on Today, five templates in the client panel, full preview with Gmail signature, send on the Booking Inquiry thread. Drafting verified live; a real send not yet tried. Not published.
- Approved city-page cleanup: 184 exact redirects verified in the browser, 32 kept area cards, retired links removed, existing Near You style reused, and 309 tests passed; no publication or deployment.
- Client-panel Emails tile uses sent plus upcoming timeline counts; tile labels wrap. Verified client Emails and Back → More → Money → Email schedule at 390 × 844 with intercepted sample responses. Network-first service worker unchanged; no deployment or data changes.
- Replaced proposal standard line catalog and event-filtered new-draft defaults; pricing presets and saved-load behavior unchanged. 35 tests and isolated builder checks passed without real service requests; build OK. No deployment or publication.
- Event-type buttons, selector, templates and preview defaults use shared three-tier presets with premium recommendation; line-item picker and its 33 options unchanged. 24 local tests passed and build OK. No deployment, publication, function invocation or database changes.
- Explicit manual booking payment logging and shared modal on all manual Booked paths; revenue source already uses actual net paid and no-invoice deal-value fallback. 23 isolated tests passed, build OK, newsletter-admin deployed only. No invocation, sends, Stripe calls, schema changes or data edits.
- Pre-ship fixes deployed: 240-character lost-reason cap, request-ID safe errors, public proposal/sign allowlists, locked backup tables and anonymous health RPC revocation. Logged-out real proposal checked at 1280px and 390px; no signature or payment submitted. Authenticated RPC advisor warnings remain outside the requested anonymous revocation.
- Authoritative agreement pricing deployed and pre-ship checks completed; public response minimization, server-side Other length cap, and error sanitization failed review and were reported without expanding scope. Not published.
- Shared lost-reason enforcement and display, proposal-tier safety audit and fixes, and five standard tier lines; payment execution left untested to avoid client emails or charges.
- Holiday party service copy rebuilt, shared service-page labels refined, and the homepage Private Evenings guest count corrected.
- Long Beach and Boston city hero videos added; the service-area page now uses the Los Angeles motion hero with reduced-motion support.
- City page FAQs now preserve local Southern California answers and use all-inclusive travel wording for destinations.
- Final approved inquiry copy and safe Gmail markdown hyperlinks deployed; both inquiry crons remain disabled.
- Inquiry email flow rebuilt: kill-switch schema, five-minute Gmail instant reply, two-step plain-text follow-up, and disabled follow-up schedule.
- Proposal follow-up ladder, invoice reminders, manual-booked client emails, reviews page updates.

## Admin Google sign-in (phase 1) — DONE 2026-09-21
- Google provider enabled, open email signups off, ADMIN_EMAILS set.
- _shared/require-admin.ts used by all browser-facing admin functions.
- AdminAuthProvider + AdminGate on /admin/newsletter, /admin/proposals, /admin/social.
- Password path kept in memory only; biometric unlock removed (it persisted the password).
- Phase 2 (remove password path) pending Scott's confirmation on laptop + phone.
- [x] Payment wording 'before the performance' + invoice-reminders holiday shift
- [x] Proposal photo strip 1: one-time card flip (Ace of Spades, Queen of Hearts)
- [x] Sign form start time, package-aware booked calendar timing, reserved state on the client proposal page (migration 0015 adds signed_agreements.event_start_time)
- [x] Proposal send: in-page preview with full rendered email replaces the three prompt boxes (frontend only)
- [x] Proposal email: Scott's new body (event, date, hold), Hi greeting, whiterabbitla.com link, comma signature; old default auto-upgraded on the server
- [x] Booking quiz rebuilt date first (6 steps) with the public read-only check-date-availability function; Which best describes you is the second question
- [x] Reserved dates offer the nearest open dates instead of asking for a time; real scarcity month line; entertainment prices removed from blog copy
- [x] Proposal template v2, gated per proposal (migration 0017: template_v2, castle_invitation, hold_mode); mock proposal avery-sample-v2mock lives only in the draft's data
- [x] Template v2 pre-launch: v2 follow-up hold wording and timing, new proposals default to v2 (migration 0018), list and send tolerate a missing template_v2 column
- [ ] Template v2 signing test on the mock: waiting on Scott, because signing emails scott.syme@whiterabbitla.com and writes to the real Google Calendar
- [x] Pay in full or 50% deposit choice at signing, template v2 only (no migration; pay in full is stored as deposit_percent 100); tested on the mock avery-sample-paymock in the draft's data only
- [x] Template v2 agreement payment wording (no deposit assumption) and dash free client confirmation emails after signing; draft only, no migration
- [x] Template v2 only, draft only: pay in full only when the event is 7 days away or less; optional day-of details at signing (migration 0019 adds signed_agreements.day_of_*) shown back in the two weeks email; holds capped to the day before the event and nudges paused on short notice; one shared payment wording for the agreement and the new v2 FAQ default
- [x] Proposal check-ins stop once the client has replied after the proposal was sent or the deal is lost (draft only, no migration, not deployed)
- [x] Email audit fixes (draft only, not deployed, no migration): shared stop guard in five sequences, five email kill switches (all off), shared commercial footer, dead links fixed, cold drip claim before send and dry run, Castle invitation copy, cron-runner key moved to a secret
- [x] LWRC-69 locked cold copy (draft only, not deployed, no migration): eight buckets send Scott's approved three emails, cold sends use the hello.whiterabbitla.com sender, cold drip stays switched off
- [x] LWRC-69 stationery emails (draft only, not deployed, no migration): proposal email, three check-ins and one welcome confirmation in the new layout behind STATIONERY_EMAILS_ENABLED (off); images in public/email-assets/stationery-v1; previews in docs/email-previews/stationery-v1; map, go-live steps and rollback in supabase/functions/AGENTS.md; Welcome now omits the hero photo entirely while preserving all image assets
- [x] Dark stationery (draft only, not deployed, no migration): proposal email, check-ins and welcome restyled to the dark palette with the ivory wordmark; invoice, receipt, paid-in-full and post-show emails get a dark version; all behind STATIONERY_EMAILS_ENABLED (off), cold outreach untouched
- [ ] Stationery go-live: STATIONERY_EMAILS_ENABLED set to true in source on Dec 17, 2026 at Scott's request (not deployed or published by the agent; Scott publishes). Remaining for Scott: Publish so the images load (including the ivory wordmark), approve a test send, then turn STATIONERY_EMAILS_ENABLED on and deploy proposals-api, proposal-followup, payments-webhook, invoice-api, invoice-reminders and post-show-sequence. Rollback: set it back to false
- [ ] Set the CRON_RUNNER_KEY secret before publishing: waiting on Scott, cron-runner GET calls are refused without it
- [x] Sphere pre-launch: website line in the shared footer, sphere disclosure, unsubscribe clicks no longer hot leads, opens reach warm at two and never hot. Switch still off; only sphere-drip and email-webhook deployed.
