// Pure eligibility rules for the "waiting on you" digest.
// A deal is listed only when the person actually contacted White Rabbit,
// and it is not an internal test. Anything uncertain is left out.

export const INBOUND_SOURCES = [
  "contact_form",
  "booking_quiz",
  "website",
  "quiz",
  "email_inquiry",
  "gigsalad",
  "referral",
] as const;

const INBOUND = new Set<string>(INBOUND_SOURCES);

export interface EligibilityDeal {
  id: string;
  source: string | null;
  source_id: string | null;
  contact_email: string | null;
  created_at: string;
}

export interface LinkedInquiry {
  id: string;
  source: string | null;
  sequence_stopped_reason: string | null;
}

export interface InboundMessage {
  deal_id: string | null;
  sent_at: string | null;
  from_email: string | null;
}

export interface EligibilityDecision {
  include: boolean;
  /** When set, a personal reply counts only if it was sent after this time. */
  replyAfter: string | null;
  /** True when the source is missing or unrecognized and there is no inbound evidence. */
  review: boolean;
  reason: string;
}

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isInternalAddress(email: string | null | undefined): boolean {
  const e = normalizeEmail(email);
  const at = e.lastIndexOf("@");
  if (at < 0) return false;
  return e.slice(at + 1) === "whiterabbitla.com";
}

function isBounceSender(email: string | null | undefined): boolean {
  const e = normalizeEmail(email);
  return e.includes("mailer-daemon@") || e.includes("postmaster@");
}

export function latestRealInbound(messages: InboundMessage[]): string | null {
  let latest: string | null = null;
  for (const m of messages) {
    if (!m.sent_at || isBounceSender(m.from_email)) continue;
    if (!latest || m.sent_at > latest) latest = m.sent_at;
  }
  return latest;
}

export function decideEligibility(
  deal: EligibilityDeal,
  linked: LinkedInquiry | null,
  inboundMessages: InboundMessage[],
): EligibilityDecision {
  if (deal.source === "find-the-queen-popup") {
    return { include: false, replyAfter: null, review: false, reason: "find-the-queen" };
  }
  if (isInternalAddress(deal.contact_email)) {
    return { include: false, replyAfter: null, review: false, reason: "internal-address" };
  }
  if (linked?.sequence_stopped_reason === "scott_own_test") {
    return { include: false, replyAfter: null, review: false, reason: "scott-own-test" };
  }

  const source = (deal.source ?? "").trim();
  if (source && INBOUND.has(source)) {
    return { include: true, replyAfter: deal.created_at, review: false, reason: "inbound-source" };
  }

  const inboundAt = latestRealInbound(inboundMessages.filter((m) => m.deal_id === deal.id));
  if (inboundAt) {
    return { include: true, replyAfter: inboundAt, review: false, reason: "inbound-message" };
  }

  if (linked && linked.source && INBOUND.has(linked.source)) {
    return { include: true, replyAfter: deal.created_at, review: false, reason: "linked-inbound-inquiry" };
  }

  const knownOutreach = new Set([
    "manual",
    "apollo_outreach",
    "planner_drip",
    "google_calendar",
    "invoice_payment",
    "Square Import",
    "proposal",
  ]);
  const review = !source || !knownOutreach.has(source);
  return { include: false, replyAfter: null, review, reason: review ? "unknown-source" : "not-inbound" };
}

export function hasPersonalReply(
  outbound: { gmail_message_id: string | null; sent_at: string | null }[],
  automatedIds: Set<string>,
  replyAfter: string | null,
): boolean {
  return outbound.some((m) => {
    if (!m.gmail_message_id || automatedIds.has(m.gmail_message_id)) return false;
    if (replyAfter && m.sent_at && m.sent_at <= replyAfter) return false;
    return true;
  });
}
