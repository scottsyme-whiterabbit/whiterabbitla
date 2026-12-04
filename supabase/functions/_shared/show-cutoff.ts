/**
 * Show end time cutoff for the public "Check your date" answer, as pure functions.
 *
 * A date with a booked or completed show still reads open for an evening
 * inquiry when every show on it ends by 5:00 PM Pacific, inclusive. That leaves
 * room for a second show starting at 6:30 or 7:00 PM. If any show ends after
 * 5:00 PM, or an end time cannot be worked out, the date reads reserved.
 *
 * Fields used (all wall clock, Pacific, no time zone arithmetic):
 *   deals.event_time                  start time (HH:MM[:SS]), when set
 *   deals.arrival_time                only to spot a conflict, see below
 *   signed_agreements.performance_time  free text such as "6:30-7:30pm", for an end
 *   signed_agreements.event_start_time  a start time, when deals.event_time is empty
 *
 * End time, in order:
 *   1. An end time written in performance_time, when it is after the start.
 *   2. The start time plus DEFAULT_SHOW_BLOCK_MINUTES (the same two hour block
 *      the calendar sync uses when a package states no length).
 *   3. Unknown, which is treated as reserved.
 * A booked show whose arrival time is later than its worked out end is
 * contradictory data, so it is treated as unknown (reserved).
 *
 * Out of town: a show whose location is not recognised as the Los Angeles area
 * (or has no location at all) never lets a date read open, however early it
 * ends. See isLosAngelesArea.
 */

export const CUTOFF_MINUTES = 17 * 60;
export const DEFAULT_SHOW_BLOCK_MINUTES = 120;

export type ShowTimes = {
  eventTime?: unknown;
  arrivalTime?: unknown;
  /** deals.location and deals.venue_address, free text. */
  location?: unknown;
  venueAddress?: unknown;
  /** One entry per signed agreement on the deal. */
  agreements?: { performanceTime?: unknown; eventStartTime?: unknown }[];
};

/** "19:30" or "19:30:00" as minutes from midnight, or null. */
export function clockMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * The end written in free text such as "6:00-9:00", "7:30 to 9:00 PM" or
 * "4:30 - 6:30 PM", as minutes from midnight. Null when there is no range or
 * the text is unclear ("TBA", "8:30", "10:30 AM").
 */
export function parsePerformanceEndMinutes(text: unknown): number | null {
  if (typeof text !== "string" || !text) return null;
  const tokens = [...text.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/gi)]
    .map((m) => ({
      hour: parseInt(m[1], 10),
      minute: m[2] ? parseInt(m[2], 10) : 0,
      meridiem: m[3] ? m[3].toLowerCase().replace(/\./g, "").charAt(0) : null,
    }))
    .filter((t) => t.hour >= 1 && t.hour <= 23 && t.minute < 60);
  if (tokens.length < 2) return null;
  const end = tokens[tokens.length - 1];
  let hour = end.hour;
  const meridiem = end.meridiem
    || tokens.map((t) => t.meridiem).filter(Boolean).pop()
    || (hour >= 1 && hour <= 11 ? "p" : null);
  if (meridiem === "p" && hour < 12) hour += 12;
  if (meridiem === "a" && hour === 12) hour = 0;
  if (hour > 23) return null;
  return hour * 60 + end.minute;
}

const LA_PLACES = [
  "los angeles", "hollywood", "beverly hills", "santa monica", "malibu", "point dume", "pasadena", "burbank",
  "glendale", "culver city", "long beach", "torrance", "calabasas", "woodland hills", "sherman oaks", "encino",
  "studio city", "van nuys", "northridge", "winnetka", "westlake village", "santa clarita", "bel air", "brentwood",
  "venice beach", "marina del rey", "el segundo", "manhattan beach", "hermosa beach", "redondo beach",
  "palos verdes", "terranea", "inglewood", "downey", "rosemead", "west covina", "whittier", "arcadia",
  "san marino", "monrovia", "altadena", "sherman oaks", "silver lake", "echo park", "los feliz", "westwood",
  "century city", "playa vista", "topanga", "agoura hills", "thousand oaks", "la canada", "la crescenta",
  "south pasadena", "san pedro", "wilmington", "carson", "compton", "lakewood", "norwalk", "alhambra",
];
const LA_PLACES_RE = new RegExp(`\\b(${LA_PLACES.join("|")})\\b`, "i");
// "West LA" or "LA" on its own, in capitals and not after a comma (", LA" is Louisiana).
const LA_ABBREV_RE = /(^|[^,A-Za-z])\s*LA\b(?!\s*Quinta)/;
// Los Angeles County ZIP codes: 900xx to 918xx.
const LA_ZIP_RE = /\b(90\d{3}|91[0-8]\d{2})\b/;
// ", OR", ", NY", ", WA": a state other than California after a comma.
const OTHER_STATE_RE = /,\s*(?!CA\b)[A-Z]{2}\b/;

/**
 * True only when the free text names a Los Angeles area place or ZIP, with no
 * other state in it. Anything unrecognised, such as Seattle, Napa, La Quinta,
 * Coronado, Irvine or Portland, OR, is treated as out of town. This is a
 * conservative allow list: an unrecognised venue only means the date keeps
 * reading reserved, which is the earlier behaviour.
 */
export function isLosAngelesArea(text: unknown): boolean {
  if (typeof text !== "string") return false;
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return false;
  if (OTHER_STATE_RE.test(t)) return false;
  return LA_PLACES_RE.test(t) || LA_ABBREV_RE.test(t) || LA_ZIP_RE.test(t);
}

/**
 * A show is local when it has a location and every location text on it
 * (location, venue_address) is in the Los Angeles area. No location is unknown,
 * so not local.
 */
export function isLocalShow(show: ShowTimes): boolean {
  const texts = [show.location, show.venueAddress].filter((v): v is string => typeof v === "string" && v.trim() !== "");
  return texts.length > 0 && texts.every(isLosAngelesArea);
}

/** When one booked show ends, in minutes from midnight, or null when it cannot be told. */
export function showEndMinutes(show: ShowTimes): number | null {
  const agreements = Array.isArray(show.agreements) ? show.agreements : [];
  // The deal's own start time wins: it is the one kept up to date. An agreement's
  // start time is only a fallback, because it can be older than a later change.
  const dealStart = clockMinutes(show.eventTime);
  const agreementStarts = agreements.map((a) => clockMinutes(a.eventStartTime)).filter((n): n is number => n !== null);
  const start = dealStart !== null ? dealStart : agreementStarts.length ? Math.min(...agreementStarts) : null;

  const ends: number[] = [];
  for (const a of agreements) {
    const written = parsePerformanceEndMinutes(a.performanceTime);
    if (written !== null && (start === null || written > start)) ends.push(written);
  }
  let end: number | null = null;
  if (ends.length) end = Math.max(...ends);
  else if (start !== null) end = start + DEFAULT_SHOW_BLOCK_MINUTES;
  if (end === null) return null;

  const arrival = clockMinutes(show.arrivalTime);
  if (arrival !== null && arrival > end) return null;
  return end;
}

/** True when this show is known to end by 5:00 PM (inclusive). Location is not looked at. */
export function endsByCutoff(show: ShowTimes): boolean {
  const end = showEndMinutes(show);
  return end !== null && end <= CUTOFF_MINUTES;
}

/** True when this show leaves the evening open: it is local and ends by 5:00 PM. */
export function leavesEveningOpen(show: ShowTimes): boolean {
  return isLocalShow(show) && endsByCutoff(show);
}

export type DateReservation = {
  /** True when any show is late, unknown, or there is no evidence it ends early. */
  reserved: boolean;
  /** True only when there is at least one show and every one ends by 5:00 PM. */
  earlyShowOnly: boolean;
};

/** The decision for one date from every booked or completed show on it. */
export function dateReservation(shows: readonly ShowTimes[]): DateReservation {
  if (shows.length === 0) return { reserved: false, earlyShowOnly: false };
  const early = shows.every(leavesEveningOpen);
  return { reserved: !early, earlyShowOnly: early };
}

export type ShowRow = {
  id?: unknown;
  event_date?: unknown;
  event_time?: unknown;
  arrival_time?: unknown;
  location?: unknown;
  venue_address?: unknown;
};
export type AgreementRow = {
  deal_id?: unknown;
  performance_time?: unknown;
  event_start_time?: unknown;
};

/** Booked or completed deals grouped by ISO date, each with its signed agreements attached. */
export function showsByDate(deals: readonly ShowRow[], agreements: readonly AgreementRow[]): Map<string, ShowTimes[]> {
  const byDeal = new Map<string, { performanceTime?: unknown; eventStartTime?: unknown }[]>();
  for (const a of agreements) {
    if (typeof a.deal_id !== "string") continue;
    const list = byDeal.get(a.deal_id) ?? [];
    list.push({ performanceTime: a.performance_time, eventStartTime: a.event_start_time });
    byDeal.set(a.deal_id, list);
  }
  const out = new Map<string, ShowTimes[]>();
  for (const d of deals) {
    if (typeof d.event_date !== "string") continue;
    const iso = d.event_date.slice(0, 10);
    const list = out.get(iso) ?? [];
    list.push({
      eventTime: d.event_time,
      arrivalTime: d.arrival_time,
      location: d.location,
      venueAddress: d.venue_address,
      agreements: typeof d.id === "string" ? byDeal.get(d.id) ?? [] : [],
    });
    out.set(iso, list);
  }
  return out;
}

/** ISO dates that read reserved: any date with a show that is late or has no usable end time. */
export function reservedDates(deals: readonly ShowRow[], agreements: readonly AgreementRow[]): string[] {
  const out: string[] = [];
  for (const [iso, shows] of showsByDate(deals, agreements)) {
    if (dateReservation(shows).reserved) out.push(iso);
  }
  return out.sort();
}
