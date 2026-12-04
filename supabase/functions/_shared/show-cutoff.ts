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
 */

export const CUTOFF_MINUTES = 17 * 60;
export const DEFAULT_SHOW_BLOCK_MINUTES = 120;

export type ShowTimes = {
  eventTime?: unknown;
  arrivalTime?: unknown;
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

/** When one booked show ends, in minutes from midnight, or null when it cannot be told. */
export function showEndMinutes(show: ShowTimes): number | null {
  const agreements = Array.isArray(show.agreements) ? show.agreements : [];
  const startCandidates = [show.eventTime, ...agreements.map((a) => a.eventStartTime)]
    .map(clockMinutes)
    .filter((n): n is number => n !== null);
  const start = startCandidates.length ? Math.min(...startCandidates) : null;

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

/** True when this show is known to end by 5:00 PM (inclusive). */
export function endsByCutoff(show: ShowTimes): boolean {
  const end = showEndMinutes(show);
  return end !== null && end <= CUTOFF_MINUTES;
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
  const early = shows.every(endsByCutoff);
  return { reserved: !early, earlyShowOnly: early };
}

export type ShowRow = {
  id?: unknown;
  event_date?: unknown;
  event_time?: unknown;
  arrival_time?: unknown;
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
