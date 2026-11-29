import { proposalListStatus, type StatusInput } from "./proposalListStatus";

export interface SearchableProposal extends StatusInput {
  first_name?: string | null;
  last_name?: string | null;
  recipient_email?: string | null;
  event_type?: string | null;
  venue?: string | null;
  slug?: string | null;
  event_date?: string | null;
}

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

/** Raw YYYY-MM-DD plus common formatted forms, so "Dec", "December", "12/15" all match. */
export function eventDateSearchForms(raw: string | null | undefined): string[] {
  const value = (raw ?? "").trim();
  if (!value) return [];
  const forms = [value];
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (m) {
    const [, y, mm, dd] = m;
    const mi = Number(mm) - 1;
    const d = Number(dd);
    const month = MONTHS[mi];
    if (month) {
      const mNum = Number(mm);
      forms.push(
        `${mm}/${dd}/${y}`, `${mNum}/${d}/${y}`, `${mm}/${dd}`, `${mNum}/${d}`,
        `${month} ${d}, ${y}`, `${month.slice(0, 3)} ${d}, ${y}`,
      );
    }
  }
  return forms;
}

export function proposalMatchesQuery(p: SearchableProposal, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const first = p.first_name ?? "";
  const last = p.last_name ?? "";
  const fields = [
    first, last, `${first} ${last}`.trim(),
    p.recipient_email ?? "", p.event_type ?? "", p.venue ?? "", p.slug ?? "",
    ...eventDateSearchForms(p.event_date),
    proposalListStatus(p),
  ];
  return fields.some((f) => f.toLowerCase().includes(q));
}

/** Filters in place order (no re-sort). */
export function filterProposals<T extends SearchableProposal>(list: T[], query: string): T[] {
  if (!query.trim()) return list;
  return list.filter((p) => proposalMatchesQuery(p, query));
}
