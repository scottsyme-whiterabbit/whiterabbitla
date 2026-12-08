/** Parse a price string like "$2,500" or "2500" into cents. Returns null when unusable. */
export function parsePriceToCents(raw: unknown): number | null {
  if (typeof raw === "number" && isFinite(raw)) return Math.round(raw * 100);
  if (typeof raw !== "string") return null;
  const match = raw.replace(/,/g, "").match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (!isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}
