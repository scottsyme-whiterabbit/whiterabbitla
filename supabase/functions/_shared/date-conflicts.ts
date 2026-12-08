/**
 * Read-only check used by the v2 proposal page: does a REAL other party
 * currently hold the same event date? Returns only a boolean, so no name,
 * email or id of another client can reach public output. Booked or completed
 * deals do not count here; that is a separate decision.
 */
import { eventDateIso, parseEventDate, todayPacific } from "./event-date.ts";

const HOLDING_DEAL_STAGES = ["proposal_sent", "negotiating", "on_hold"];

// deno-lint-ignore no-explicit-any
export async function hasCompetingHold(supabase: any, proposal: Record<string, unknown>): Promise<boolean> {
  try {
    const parsed = parseEventDate(proposal?.event_date);
    if (!parsed) return false;
    const dateIso = eventDateIso(parsed);
    const ownId = typeof proposal.id === "string" ? proposal.id : null;
    const ownDealId = typeof proposal.deal_id === "string" ? proposal.deal_id : null;

    // (a) Another client's deal that is holding the date.
    const { data: deals, error: dealsError } = await supabase
      .from("deals")
      .select("id")
      .eq("event_date", dateIso)
      .in("stage", HOLDING_DEAL_STAGES)
      .limit(20);
    if (dealsError) return false;
    if ((deals || []).some((d: { id: string }) => d.id !== ownDealId)) return true;

    // (b) Another sent proposal with a live hold on the same date.
    const todayIso = eventDateIso(todayPacific());
    const { data: others, error: othersError } = await supabase
      .from("proposals")
      .select("id, event_date, deal_id")
      .not("sent_at", "is", null)
      .gte("hold_until", todayIso)
      .limit(500);
    if (othersError) return false;
    const candidates = (others || []).filter((p: { id: string; event_date: unknown; deal_id: string | null }) => {
      if (p.id === ownId) return false;
      // A second proposal for this same client's deal is not another party.
      if (ownDealId && p.deal_id === ownDealId) return false;
      const d = parseEventDate(p.event_date);
      return !!d && eventDateIso(d) === dateIso;
    });
    if (!candidates.length) return false;

    const ids = candidates.map((p: { id: string }) => p.id);
    const { data: signed, error: signedError } = await supabase
      .from("signed_agreements")
      .select("proposal_id")
      .in("proposal_id", ids);
    if (signedError) return false;
    const signedIds = new Set((signed || []).map((s: { proposal_id: string }) => s.proposal_id));

    const dealIds = candidates.map((p: { deal_id: string | null }) => p.deal_id).filter(Boolean);
    const lostDeals = new Set<string>();
    if (dealIds.length) {
      const { data: lost, error: lostError } = await supabase
        .from("deals")
        .select("id")
        .in("id", dealIds)
        .eq("stage", "lost");
      if (lostError) return false;
      for (const d of lost || []) lostDeals.add(d.id);
    }

    return candidates.some((p: { id: string; deal_id: string | null }) =>
      !signedIds.has(p.id) && !(p.deal_id && lostDeals.has(p.deal_id)));
  } catch (_e) {
    return false;
  }
}
