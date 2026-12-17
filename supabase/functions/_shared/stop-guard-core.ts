// Core of the shared stop guard (see stop-guard.ts, which the senders import).
// This file has no Deno or network imports, so the site's tests can load it:
// the decision is the pure decideStop, and the loader takes the send gate's
// blockReason as a parameter.
//
// FAIL SAFE: a missing or invalid address, a failed lookup or incomplete data
// always returns { stop: true, reason: "guard_error:<detail>" }. Never send
// when unsure.
import { bareEmail, isAutomatedInbound } from "./email-schedule.ts";

export type StopContext = "cold" | "nurture" | "seasonal" | "inquiry" | "proposal";

export type StopOpts = {
  context: StopContext;
  /** ISO time. Replies and booked calls count only after it (inquiry created_at, proposal sent_at). */
  since?: string | null;
  /** Carried into the log line only. */
  proposalId?: string | null;
  dealId?: string | null;
};

export type StopDecision = { stop: boolean; reason: string };

/** Everything the decision needs, already loaded for one address. */
export type StopFacts = {
  email: string;
  /** status of every cold_email_campaigns row for the address */
  coldStatuses: string[];
  /** blockReason() from the send gate: suppression list, unsubscribes, hard bounce or complaint */
  blockReason: string | null;
  /** inbound deal_email_messages from the address */
  inbound: { from_email?: string | null; subject?: string | null; sent_at?: string | null }[];
  /** when each booked call was recorded; null when the time is unknown */
  callBookedAt: (string | null)[];
  signedAgreement: boolean;
  acceptedProposal: boolean;
  /** stage of every deal for the address */
  dealStages: string[];
  /** set by the loader when anything could not be read */
  error?: string | null;
};

const CONTEXTS: StopContext[] = ["cold", "nurture", "seasonal", "inquiry", "proposal"];
const MARKETING: StopContext[] = ["cold", "nurture", "seasonal"];
/** Cold rows in these states must never be emailed again, in any sequence. */
const COLD_HARD_STOP = ["unsubscribed", "bounced", "suppressed", "scrubbed_zerobounce"];
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const guardError = (detail: string): StopDecision => ({ stop: true, reason: `guard_error:${detail}` });

export function guardEmail(raw: unknown): string {
  return bareEmail(typeof raw === "string" ? raw : "");
}

export function guardEmailValid(raw: unknown): boolean {
  const e = guardEmail(raw);
  return e.length > 3 && e.length <= 254 && EMAIL_RE.test(e);
}

/**
 * Pure decision. Stops when the address is blocked, has engaged (reply, booked
 * call, signed agreement, accepted proposal, live deal).
 */
export function decideStop(facts: StopFacts | null | undefined, opts: StopOpts): StopDecision {
  if (!opts || !CONTEXTS.includes(opts.context)) return guardError("bad_context");
  if (!facts) return guardError("no_data");
  if (facts.error) return guardError(String(facts.error));
  if (!guardEmailValid(facts.email)) return guardError("invalid_email");
  if (![facts.coldStatuses, facts.inbound, facts.callBookedAt, facts.dealStages].every(Array.isArray)
    || typeof facts.signedAgreement !== "boolean" || typeof facts.acceptedProposal !== "boolean") {
    return guardError("incomplete_data");
  }
  let since: number | null = null;
  if (opts.since) {
    since = Date.parse(opts.since);
    if (!Number.isFinite(since)) return guardError("bad_since");
  }
  const marketing = MARKETING.includes(opts.context);

  // b. Suppression list, unsubscribes, hard bounce or complaint.
  const block = norm(facts.blockReason);
  if (block === "gate_unavailable") return guardError("gate_unavailable");
  if (block === "invalid_address") return guardError("invalid_email");
  if (block) return { stop: true, reason: `blocked:${block}` };

  // a. The cold row itself says stop. "replied" only stops the marketing
  // sequences: a cold contact who wrote back and then asked for a proposal
  // must still get that proposal's check-ins.
  const statuses = facts.coldStatuses.map(norm);
  const hard = statuses.find((s) => COLD_HARD_STOP.includes(s));
  if (hard) return { stop: true, reason: `cold_status:${hard}` };
  if (marketing && statuses.includes("replied")) return { stop: true, reason: "cold_status:replied" };

  // e. Signed agreement, or a proposal that was accepted.
  if (facts.signedAgreement) return { stop: true, reason: "signed_agreement" };
  if (facts.acceptedProposal) return { stop: true, reason: "proposal_accepted" };

  // f. Deals. Marketing stops for any deal that is not lost. An inquiry's own
  // fresh deal (new or contacted) and a proposal's own open deal must not stop
  // their follow-ups, so those contexts only stop further along.
  const stages = facts.dealStages.map(norm).filter(Boolean);
  const stopStage = stages.find((s) => {
    if (opts.context === "proposal") return s === "booked" || s === "completed";
    if (opts.context === "inquiry") return !["lost", "new", "contacted"].includes(s);
    return s !== "lost";
  });
  if (stopStage) return { stop: true, reason: `deal:${stopStage}` };

  // c. A real reply (not an auto-reply or a system message).
  const replied = facts.inbound.some((m) => {
    if (isAutomatedInbound(m)) return false;
    if (since === null) return true;
    const at = Date.parse(m.sent_at || "");
    return !Number.isFinite(at) || at > since;
  });
  if (replied) return { stop: true, reason: "replied" };

  // d. A booked call.
  const call = facts.callBookedAt.some((at) => {
    if (since === null || !at) return true;
    const t = Date.parse(at);
    return !Number.isFinite(t) || t >= since;
  });
  if (call) return { stop: true, reason: "call_booked" };

  return { stop: false, reason: "clear" };
}

/** True when the stop means the person engaged (reply, call, signed, deal). */
export function isEngagementStop(reason: string): boolean {
  return ["replied", "call_booked", "signed_agreement", "proposal_accepted"].includes(reason)
    || reason.startsWith("deal:");
}

/** Exact, case-insensitive match for ilike: % and _ in an address are literal. */
const likeExact = (email: string) => email.replace(/[\\%_]/g, "\\$&");

/** The send gate's blockReason. stop-guard.ts passes the real one. */
export type GuardDeps = { blockReason?: (email: string, supabase: any) => Promise<string | null> };

/**
 * Read-only lookup of the facts for one address. Never throws: any failed read
 * comes back as facts.error, which decideStop turns into a guard_error stop.
 */
export async function loadStopFacts(supabase: any, rawEmail: unknown, opts: StopOpts, deps: GuardDeps = {}): Promise<StopFacts> {
  const email = guardEmail(rawEmail);
  const facts: StopFacts = {
    email, coldStatuses: [], blockReason: null, inbound: [], callBookedAt: [],
    signedAgreement: false, acceptedProposal: false, dealStages: [],
  };
  if (!guardEmailValid(email)) return { ...facts, error: "invalid_email" };
  if (!supabase) return { ...facts, error: "no_database" };
  try {
    const since = opts?.since ? Date.parse(opts.since) : null;
    if (opts?.since && !Number.isFinite(since)) return { ...facts, error: "bad_since" };
    const sinceIso = since === null ? null : new Date(since as number).toISOString();
    const like = likeExact(email);
    const block = deps.blockReason;
    // Without the send gate check we cannot prove the address is clear.
    if (!block) return { ...facts, error: "no_block_check" };

    let inboundQ = supabase.from("deal_email_messages").select("from_email, subject, sent_at")
      .eq("direction", "inbound").ilike("from_email", like);
    if (sinceIso) inboundQ = inboundQ.gt("sent_at", sinceIso);
    let leadsQ = supabase.from("consultation_leads").select("created_at").ilike("email", like);
    if (sinceIso) leadsQ = leadsQ.gte("created_at", sinceIso);

    const [cold, blocked, inbound, deals, leads, agreements, proposals] = await Promise.all([
      supabase.from("cold_email_campaigns").select("status").ilike("email", like).limit(200),
      block(email, supabase),
      inboundQ.order("sent_at", { ascending: false }).limit(500),
      supabase.from("deals").select("id, stage, consultation_event_id, last_calendar_sync_at").ilike("contact_email", like).limit(200),
      leadsQ.limit(50),
      supabase.from("signed_agreements").select("id").ilike("client_email", like).limit(1),
      supabase.from("proposals").select("id").ilike("recipient_email", like).limit(200),
    ]);
    const failed = [cold, inbound, deals, leads, agreements, proposals].find((r: any) => !r || r.error);
    if (failed) return { ...facts, error: `lookup_failed:${String(failed?.error?.message || "no_result").slice(0, 80)}` };

    const dealRows = (deals.data || []) as any[];
    const proposalIds = ((proposals.data || []) as any[]).map((p) => p.id).filter(Boolean);
    const dealIds = dealRows.map((d) => d.id).filter(Boolean);
    let acceptedProposal = false;
    let signedOnDeal = false;
    if (proposalIds.length) {
      const r = await supabase.from("signed_agreements").select("id").in("proposal_id", proposalIds).limit(1);
      if (r.error) return { ...facts, error: `lookup_failed:${String(r.error.message).slice(0, 80)}` };
      acceptedProposal = !!r.data?.length;
    }
    if (dealIds.length) {
      const r = await supabase.from("signed_agreements").select("id").in("deal_id", dealIds).limit(1);
      if (r.error) return { ...facts, error: `lookup_failed:${String(r.error.message).slice(0, 80)}` };
      signedOnDeal = !!r.data?.length;
    }

    return {
      email,
      coldStatuses: ((cold.data || []) as any[]).map((r) => String(r.status || "")),
      blockReason: blocked || null,
      inbound: (inbound.data || []) as StopFacts["inbound"],
      // calendar-sync writes a booked 15 minute call to deals.consultation_event_id;
      // consultation_leads holds consultation requests. calendar_event_id is NOT
      // used: it is the show or HOLD entry of the proposal's own deal.
      callBookedAt: [
        ...dealRows.filter((d) => d.consultation_event_id).map((d) => d.last_calendar_sync_at || null),
        ...((leads.data || []) as any[]).map((l) => l.created_at || null),
      ],
      signedAgreement: !!agreements.data?.length || signedOnDeal,
      acceptedProposal,
      dealStages: dealRows.map((d) => String(d.stage || "")),
    };
  } catch (e) {
    return { ...facts, error: `lookup_threw:${String((e as Error)?.message || e).slice(0, 80)}` };
  }
}

/** Load, decide and log. Call it right before each send. Never throws. */
export async function shouldStopEmailing(supabase: any, email: unknown, opts: StopOpts, deps: GuardDeps = {}): Promise<StopDecision> {
  let decision: StopDecision;
  try {
    decision = decideStop(await loadStopFacts(supabase, email, opts, deps), opts);
  } catch (e) {
    decision = guardError(`threw:${String((e as Error)?.message || e).slice(0, 80)}`);
  }
  if (decision.stop) {
    const ref = [opts?.proposalId ? `proposal ${opts.proposalId}` : "", opts?.dealId ? `deal ${opts.dealId}` : ""].filter(Boolean).join(", ");
    const line = `[stop-guard] ${opts?.context}: not sending to ${guardEmail(email) || "(none)"} (${decision.reason})${ref ? ` [${ref}]` : ""}`;
    if (decision.reason.startsWith("guard_error")) console.error(line); else console.warn(line);
  }
  return decision;
}

/**
 * A cold contact the guard stopped because they engaged is marked replied, so
 * no cold, nurture or seasonal run picks them up again. Guard errors and
 * blocks leave the row untouched. Never throws.
 */
export async function markColdRowReplied(supabase: any, coldRowId: string, reason: string): Promise<boolean> {
  if (!isEngagementStop(reason) || !coldRowId) return false;
  try {
    const { error } = await supabase.from("cold_email_campaigns")
      .update({ status: "replied", updated_at: new Date().toISOString() }).eq("id", coldRowId);
    if (error) console.error("[stop-guard] could not mark cold row replied", coldRowId, error.message);
    return !error;
  } catch (e) {
    console.error("[stop-guard] could not mark cold row replied", coldRowId, e);
    return false;
  }
}

/** After this many guard errors in one run, a sender stops trying: something is down. */
export const GUARD_ERROR_LIMIT = 25;
