// One shared stop guard for every automated sequence (cold, nurture, seasonal,
// inquiry follow-up, proposal follow-up). Each sender calls shouldStopEmailing
// right before a send.
//
// The rules live in stop-guard-core.ts (pure decideStop plus the read-only
// loader). This file only binds the loader to the send gate's blockReason, so
// the core stays free of Deno imports and can be tested by the site's tests.
//
// FAIL SAFE: a missing or invalid address, a failed lookup or incomplete data
// always returns { stop: true, reason: "guard_error:<detail>" }. Never send
// when unsure.
import { blockReason } from "./send-gate.ts";
import {
  loadStopFacts as loadStopFactsCore, shouldStopEmailing as shouldStopEmailingCore,
  type StopDecision, type StopFacts, type StopOpts,
} from "./stop-guard-core.ts";

export {
  GUARD_ERROR_LIMIT, decideStop, isEngagementStop, markColdRowReplied,
} from "./stop-guard-core.ts";
export type { StopContext, StopDecision, StopFacts, StopOpts } from "./stop-guard-core.ts";

/** Read-only lookup of everything the decision needs for one address. Never throws. */
export function loadStopFacts(supabase: any, email: unknown, opts: StopOpts): Promise<StopFacts> {
  return loadStopFactsCore(supabase, email, opts, { blockReason });
}

/** Load, decide and log. Call it right before each send. Never throws. */
export function shouldStopEmailing(supabase: any, email: unknown, opts: StopOpts): Promise<StopDecision> {
  return shouldStopEmailingCore(supabase, email, opts, { blockReason });
}
