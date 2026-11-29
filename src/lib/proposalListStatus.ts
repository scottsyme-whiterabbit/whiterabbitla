export type ProposalListStatus =
  | "Draft" | "Sent" | "Viewed" | "Signed" | "Deposit paid" | "Paid" | "Hold expired" | "Lost";

export interface StatusInput {
  sent_at?: string | null;
  view_count?: number | null;
  hold_until?: string | null;
  signed_at?: string | null;
  invoice_status?: string | null;
  deal_stage?: string | null;
}

/** Today as YYYY-MM-DD in the browser's local time. */
export function localTodayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** One primary status, highest priority first. */
export function proposalListStatus(p: StatusInput, today: string = localTodayISO()): ProposalListStatus {
  if (p.invoice_status === "paid") return "Paid";
  if (p.invoice_status === "deposit_paid") return "Deposit paid";
  if (p.signed_at) return "Signed";
  if ((p.deal_stage ?? "").toLowerCase() === "lost") return "Lost";
  if (p.sent_at && p.hold_until && /^\d{4}-\d{2}-\d{2}$/.test(p.hold_until) && p.hold_until < today) return "Hold expired";
  if (p.sent_at && (p.view_count ?? 0) > 0) return "Viewed";
  if (p.sent_at) return "Sent";
  return "Draft";
}

/** "Tue, Dec 15, 2026" from YYYY-MM-DD at local noon; null when not a date. */
export function formatListEventDate(raw: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((raw ?? "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
