/**
 * Maps a website inquiry's event type onto the deal.event_type values the CRM
 * already uses: corporate, wedding, private_party, parlor_show, or other.
 *
 * Accepts the quiz event id, the quiz label, a Contact-page free-text value,
 * or a leftover "Label (Format)" string from the earlier quiz.
 */
export type DealEventType = "corporate" | "wedding" | "private_party" | "parlor_show" | "other";

const fromId: Record<string, DealEventType> = {
  corporate: "corporate",
  wedding: "wedding",
  private: "private_party",
  parlor: "parlor_show",
  other: "other",
};

const fromAlias: Record<string, DealEventType> = {
  corporate: "corporate",
  "corporate event": "corporate",
  "corporate / brand": "corporate",
  wedding: "wedding",
  "private party": "private_party",
  "private magic show": "parlor_show",
  "parlor show": "parlor_show",
  parlor: "parlor_show",
  "something else": "other",
  other: "other",
};

const normalize = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().toLowerCase().replace(/\s+/g, " ") : "";

/** "Wedding (Wedding)" or "Private Party (Private)" -> "Wedding" / "Private Party". */
const withoutFormatSuffix = (s: string): string => {
  const m = s.match(/^(.*) \([^()]+\)$/);
  return m ? m[1].trim() : s;
};

const lookup = (raw: unknown): DealEventType | null => {
  const n = normalize(raw);
  if (!n) return null;
  if (fromId[n]) return fromId[n];
  if (fromAlias[n]) return fromAlias[n];
  const stripped = normalize(withoutFormatSuffix(typeof raw === "string" ? raw.trim() : ""));
  if (stripped && stripped !== n) {
    if (fromId[stripped]) return fromId[stripped];
    if (fromAlias[stripped]) return fromAlias[stripped];
  }
  return null;
};

/**
 * Prefer the quiz event id when it is one of the known ids, then the label or
 * free-text event type, including a trailing parenthetical. Anything else is
 * "other", including Contact-page wording such as "Holiday Party".
 */
export function mapDealEventType(eventType: unknown, eventTypeId?: unknown): DealEventType {
  return lookup(eventTypeId) || lookup(eventType) || "other";
}