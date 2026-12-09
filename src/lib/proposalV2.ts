// Pure display helpers for proposals with template_v2 = true. Nothing here
// runs for older proposals.

export const V2_INSURANCE_LINE = "Fully insured: $1M per occurrence, $2M aggregate. A certificate of insurance for your venue, on request.";

/** Display-only replacement; custom lines and stored tier items stay unchanged. */
export function v2TierItemDisplay(item: string): string {
  return item === "A certificate of insurance for your venue, on request."
    ? V2_INSURANCE_LINE
    : item;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

/** "2027-06-21" becomes "June 21", read from the string parts with no time zone math. */
export function formatHoldMonthDay(holdUntil: unknown): string | null {
  if (typeof holdUntil !== "string") return null;
  const m = holdUntil.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${MONTHS[month - 1]} ${day}`;
}

export interface V2TierDisplay {
  /** "Everything in {previous tier}, plus:" for every tier after the first. */
  lead: string | null;
  /** Items not already listed on any earlier tier. */
  items: string[];
}

/** Tier 0 shows as stored; later tiers show only what they add. */
export function v2TierDisplays(tiers: Array<{ name: string; items: string[] }>): V2TierDisplay[] {
  const seen = new Set<string>();
  const norm = (s: string) => s.trim().toLowerCase();
  return tiers.map((tier, i) => {
    const items = i === 0 ? tier.items : tier.items.filter((it) => !seen.has(norm(it)));
    for (const it of tier.items) seen.add(norm(it));
    const prev = i > 0 ? tiers[i - 1].name.trim() : "";
    return { lead: prev ? `Everything in ${prev}, plus:` : null, items: items.map(v2TierItemDisplay) };
  });
}
