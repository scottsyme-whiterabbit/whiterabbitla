// Season wording for marketing emails. Pure (no network, no Deno), so the
// site's tests can load it. Everything is worked out from the SEND date in
// America/Los_Angeles: the booking window is the calendar quarter AFTER the
// one the send date falls in, with year rollover (December 2026 -> Q1 2027).
//
// Copy uses these placeholders, rendered at send time:
//   {{upcoming_quarter}}     "Q1 2027"
//   {{upcoming_season}}      "winter" | "spring" | "summer" | "the holidays"
//   {{upcoming_season_adj}}  "winter" | "spring" | "summer" | "holiday"  (before a noun)
//   {{upcoming_months}}      "January through March 2027"
//
// FAIL SAFE: an invalid date or any error renders neutral wording ("the coming
// months") instead. renderSeasonPlaceholders never throws and never leaves a
// raw {{upcoming_...}} in an email.

export type DateInput = Date | string | number;

export type BookingWindow = {
  /** 1 to 4: the quarter after the one containing the send date */
  quarter: number;
  year: number;
  /** "Q1 2027" */
  upcomingQuarter: string;
  /** "January through March 2027" */
  months: string;
  /** 1 to 12 */
  startMonth: number;
  endMonth: number;
  /** "winter" | "spring" | "summer" | "the holidays" */
  season: string;
  /** the same season in front of a noun: "holiday" for Q4 */
  seasonAdjective: string;
  /** "the new year" | "spring" | "summer" | "the holidays" */
  friendly: string;
};

export const PACIFIC_TIME_ZONE = "America/Los_Angeles";
export const SEASON_FALLBACK = "the coming months";
const SEASON_ADJ_FALLBACK = "upcoming";

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Edit here to change what each quarter is called. */
const QUARTERS: Record<number, { season: string; seasonAdjective: string; friendly: string }> = {
  1: { season: "winter", seasonAdjective: "winter", friendly: "the new year" },
  2: { season: "spring", seasonAdjective: "spring", friendly: "spring" },
  3: { season: "summer", seasonAdjective: "summer", friendly: "summer" },
  4: { season: "the holidays", seasonAdjective: "holiday", friendly: "the holidays" },
};

/** The calendar date in Los Angeles for an instant, or null when the date is invalid. */
export function pacificDateParts(date: DateInput = new Date()): { year: number; month: number; day: number } | null {
  try {
    if (!(date instanceof Date) && typeof date !== "string" && typeof date !== "number") return null;
    const d = date instanceof Date ? date : new Date(date);
    if (!Number.isFinite(d.getTime())) return null;
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: PACIFIC_TIME_ZONE, year: "numeric", month: "numeric", day: "numeric",
    }).formatToParts(d);
    const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const out = { year: n("year"), month: n("month"), day: n("day") };
    if (![out.year, out.month, out.day].every((v) => Number.isInteger(v) && v > 0) || out.month > 12 || out.day > 31) return null;
    return out;
  } catch {
    return null;
  }
}

/** The next calendar quarter after the send date's quarter, or null when the date is invalid. */
export function bookingWindow(date: DateInput = new Date()): BookingWindow | null {
  const today = pacificDateParts(date);
  if (!today) return null;
  const current = Math.ceil(today.month / 3);
  const quarter = current === 4 ? 1 : current + 1;
  const year = current === 4 ? today.year + 1 : today.year;
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  const names = QUARTERS[quarter];
  if (!names) return null;
  return {
    quarter,
    year,
    upcomingQuarter: `Q${quarter} ${year}`,
    months: `${MONTH_NAMES[startMonth - 1]} through ${MONTH_NAMES[endMonth - 1]} ${year}`,
    startMonth,
    endMonth,
    season: names.season,
    seasonAdjective: names.seasonAdjective,
    friendly: names.friendly,
  };
}

/** The value of every placeholder for a send date; neutral wording when the date is invalid. */
export function seasonPlaceholderValues(date: DateInput = new Date()): Record<string, string> {
  let w: BookingWindow | null = null;
  try { w = bookingWindow(date); } catch { w = null; }
  return {
    upcoming_quarter: w ? w.upcomingQuarter : SEASON_FALLBACK,
    upcoming_quarter_lower: w ? w.upcomingQuarter.toLowerCase() : SEASON_FALLBACK,
    upcoming_season: w ? w.season : SEASON_FALLBACK,
    upcoming_season_adj: w ? w.seasonAdjective : SEASON_ADJ_FALLBACK,
    upcoming_months: w ? w.months : SEASON_FALLBACK,
  };
}

const PLACEHOLDER = /\{\{\s*(upcoming_[a-z_]*)\s*\}\}/gi;
/** The placeholder opens the text, a sentence or a paragraph, so it takes a capital. */
const SENTENCE_START = /(^|[.!?]\s+|<p[^>]*>\s*|<br\s*\/?>\s*)$/i;

/**
 * Replaces every {{upcoming_...}} placeholder for the send date. An unknown
 * {{upcoming_...}} name becomes the neutral wording too, so none is ever left.
 */
export function renderSeasonPlaceholders(text: string, date: DateInput = new Date()): string {
  if (typeof text !== "string" || !text.includes("{{")) return typeof text === "string" ? text : "";
  let values: Record<string, string>;
  try { values = seasonPlaceholderValues(date); } catch { values = {}; }
  try {
    return text.replace(PLACEHOLDER, (_m, name: string, offset: number) => {
      const value = values[String(name).toLowerCase()] ?? SEASON_FALLBACK;
      return SENTENCE_START.test(text.slice(0, offset)) ? value.charAt(0).toUpperCase() + value.slice(1) : value;
    });
  } catch {
    return text.split(/\{\{\s*upcoming_[a-z_]*\s*\}\}/i).join(SEASON_FALLBACK);
  }
}
