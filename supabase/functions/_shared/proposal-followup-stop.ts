// Read-only lookup behind the proposal check-in stops (client replied, deal lost).
// proposal-followup and the admin email schedule preview both call it, and the
// decision itself is the pure proposalFollowupStop in email-schedule.ts.
import {
  bareEmail, followupDealFor, proposalFollowupStop,
  type FollowupInbound, type FollowupStop, type FollowupStopDeal, type FollowupStopProposal,
} from "./email-schedule.ts";

type StopProposal = FollowupStopProposal & { id: string };

const DEAL_COLS = "id, contact_email, stage, last_inbound_at, created_at";
const MSG_COLS = "id, deal_id, from_email, subject, sent_at";
const PAGE = 1000;

const chunks = <T>(list: T[], size = 100): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

/** Every matching row, paged past the Data API response cap. Throws on a failed read. */
async function readAll(build: () => any): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) throw new Error(error.message || "read failed");
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}

/**
 * Proposal id -> why its check-ins stop. Proposals that may continue are absent.
 * Reads only. Throws when a lookup fails, so a caller that sends can refuse to
 * send rather than guess.
 */
export async function loadFollowupStops(supabase: any, proposals: StopProposal[]): Promise<Map<string, FollowupStop>> {
  const out = new Map<string, FollowupStop>();
  const live = proposals.filter((p) => p.sent_at);
  if (!live.length) return out;

  const dealIds = [...new Set(live.map((p) => p.deal_id).filter(Boolean) as string[])];
  const lowerEmails = [...new Set(live.map((p) => bareEmail(p.recipient_email)).filter(Boolean))];
  // Deals may store the address in its original case.
  const emailVariants = [...new Set([...lowerEmails, ...live.map((p) => String(p.recipient_email || "").trim()).filter(Boolean)])];

  const deals = new Map<string, FollowupStopDeal>();
  for (const ids of chunks(dealIds)) {
    for (const d of await readAll(() => supabase.from("deals").select(DEAL_COLS).in("id", ids).order("id"))) deals.set(d.id, d);
  }
  for (const emails of chunks(emailVariants)) {
    for (const d of await readAll(() => supabase.from("deals").select(DEAL_COLS).in("contact_email", emails).order("id"))) deals.set(d.id, d);
  }
  const dealList = [...deals.values()];

  const earliest = new Date(Math.min(...live.map((p) => Date.parse(p.sent_at as string)).filter(Number.isFinite))).toISOString();
  const usedDealIds = [...new Set(live.map((p) => followupDealFor(p, dealList)?.id).filter(Boolean) as string[])];
  const messages = new Map<string, FollowupInbound>();
  const inboundSince = (col: string, values: string[]) => () =>
    supabase.from("deal_email_messages").select(MSG_COLS).eq("direction", "inbound")
      .gt("sent_at", earliest).in(col, values).order("sent_at", { ascending: false }).order("id");
  for (const ids of chunks(usedDealIds)) for (const m of await readAll(inboundSince("deal_id", ids))) messages.set(m.id, m);
  for (const emails of chunks(lowerEmails)) for (const m of await readAll(inboundSince("from_email", emails))) messages.set(m.id, m);
  const inbound = [...messages.values()];

  for (const p of live) {
    const stop = proposalFollowupStop(p, dealList, inbound);
    if (stop) out.set(p.id, stop);
  }
  return out;
}
