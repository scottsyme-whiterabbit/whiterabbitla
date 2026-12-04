/**
 * Public "Check your date" logic, as pure functions.
 *
 * Used by the check-date-availability edge function (the real answer) and by
 * the booking quiz (labels only). The availability rule matches the "Date is
 * open" check in personal-reply dateCheckFor: a date is taken when a deal on
 * that event_date is in stage booked or completed.
 *
 * Dates are handled as calendar parts only. Never pass the string through
 * new Date(): "2026-12-05" is UTC midnight and reads as the day before in
 * Los Angeles.
 */
import { eventDateIso, parseEventDate, type EventDate } from "./event-date.ts";

export type AvailabilityStatus = "open" | "booked" | "past" | "invalid";

export const BOOKED_STAGES = ["booked", "completed"] as const;

const STRICT_ISO = /^\d{4}-\d{2}-\d{2}$/;

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** A strict YYYY-MM-DD string that is a real calendar date, or null. */
export function parseIsoDate(raw: unknown): EventDate | null {
  if (typeof raw !== "string" || !STRICT_ISO.test(raw)) return null;
  const d = parseEventDate(raw);
  // parseEventDate also validates the day against the month (leap years included).
  if (!d || eventDateIso(d) !== raw) return null;
  return d;
}

const cmp = (a: EventDate, b: EventDate) => a.year - b.year || a.month - b.month || a.day - b.day;

/** True when the date is valid and before today in Los Angeles (today itself is not past). */
export function isPastDate(d: EventDate, today: EventDate): boolean {
  return cmp(d, today) < 0;
}

/**
 * Status before any database lookup: "invalid", "past", or null when the date
 * needs a booked count to decide.
 */
export function preLookupStatus(iso: unknown, today: EventDate): "invalid" | "past" | null {
  const d = parseIsoDate(iso);
  if (!d) return "invalid";
  if (isPastDate(d, today)) return "past";
  return null;
}

/** The single public decision. bookedCount is deals on that date in a booked stage. */
export function availabilityStatus(input: { iso: unknown; today: EventDate; bookedCount: number }): AvailabilityStatus {
  const pre = preLookupStatus(input.iso, input.today);
  if (pre) return pre;
  return input.bookedCount > 0 ? "booked" : "open";
}

/** "December 12", built from the ISO parts. Empty string for an unreadable date. */
export function dateLabelFromIso(iso: unknown): string {
  const d = parseIsoDate(iso);
  return d ? `${MONTH_NAMES[d.month - 1]} ${d.day}` : "";
}

/** "7:00 PM" from an HH:MM 24 hour value, or "" when it cannot be read. */
export function formatTime12h(value: unknown): string {
  if (typeof value !== "string") return "";
  const m = value.trim().match(/^([01]\d|2[0-3]):([0-5]\d)(?::\d{2})?$/);
  if (!m) return "";
  const h = Number(m[1]);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** 0 Sunday to 6 Saturday, from calendar parts (never from an ISO string). */
const weekday = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day)).getUTCDay();
const nextMonthOf = (d: { year: number; month: number }) =>
  d.month === 12 ? { year: d.year + 1, month: 1 } : { year: d.year, month: d.month + 1 };

/** The date span the scarcity line looks at: today through the last day of next month. */
export function scarcityRange(today: EventDate): { from: string; to: string } {
  const n = nextMonthOf(today);
  return { from: eventDateIso(today), to: `${n.year}-${pad2(n.month)}-${pad2(daysInMonth(n.year, n.month))}` };
}

/**
 * The month to name in "Limited dates left in {month}.", or null.
 *
 * Looks at the current month, then the next. A month qualifies when it has at
 * least 2 Fridays and Saturdays left from today onward and at least half of
 * them have a booked deal. Only the month name ever leaves this function.
 */
export function scarcityMonth(input: { today: EventDate; bookedDates: readonly unknown[] }): string | null {
  const { today } = input;
  const booked = new Set<string>();
  for (const raw of input.bookedDates) {
    if (typeof raw === "string" && parseIsoDate(raw.slice(0, 10))) booked.add(raw.slice(0, 10));
  }
  const months = [{ year: today.year, month: today.month, from: today.day }, { ...nextMonthOf(today), from: 1 }];
  for (const m of months) {
    let weekendDates = 0;
    let taken = 0;
    for (let day = m.from; day <= daysInMonth(m.year, m.month); day++) {
      const wd = weekday(m.year, m.month, day);
      if (wd !== 5 && wd !== 6) continue;
      weekendDates++;
      if (booked.has(`${m.year}-${pad2(m.month)}-${pad2(day)}`)) taken++;
    }
    if (weekendDates >= 2 && taken * 2 >= weekendDates) return MONTH_NAMES[m.month - 1];
  }
  return null;
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Friday, December 11", from the ISO parts. Empty string for an unreadable date. */
export function dateLabelWithWeekday(iso: unknown): string {
  const d = parseIsoDate(iso);
  return d ? `${WEEKDAY_NAMES[weekday(d.year, d.month, d.day)]}, ${MONTH_NAMES[d.month - 1]} ${d.day}` : "";
}

/** Calendar parts moved by a whole number of days, with no time zone involved. */
function addDays(d: EventDate, days: number): EventDate {
  const t = new Date(Date.UTC(d.year, d.month - 1, d.day + days));
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

/** How far on either side of a reserved date the alternates are looked for. */
export const ALTERNATE_WINDOW_DAYS = 28;
export const MAX_ALTERNATES = 3;

/** The date span the alternates need booked dates for: the window around the date, never before today. */
export function alternateRange(iso: unknown, today: EventDate): { from: string; to: string } | null {
  const d = parseIsoDate(iso);
  if (!d || isPastDate(d, today)) return null;
  const lo = addDays(d, -ALTERNATE_WINDOW_DAYS);
  return { from: eventDateIso(cmp(lo, today) < 0 ? today : lo), to: eventDateIso(addDays(d, ALTERNATE_WINDOW_DAYS)) };
}

/**
 * The nearest open dates around a reserved date, in calendar order (up to 3).
 *
 * A date is open when no deal in a booked stage is on it, the same rule as the
 * date check. Dates before today and the reserved date itself are never offered.
 * When the reserved date is a Friday or Saturday, open Fridays and Saturdays are
 * offered first, then the nearest other open dates fill any remaining places.
 * Ties go to the earlier date. Only ISO dates ever leave this function.
 */
export function nearestOpenDates(input: {
  iso: unknown;
  today: EventDate;
  bookedDates: readonly unknown[];
  limit?: number;
}): string[] {
  const origin = parseIsoDate(input.iso);
  if (!origin || isPastDate(origin, input.today)) return [];
  const limit = Math.max(0, Math.min(input.limit ?? MAX_ALTERNATES, MAX_ALTERNATES));
  const booked = new Set<string>();
  for (const raw of input.bookedDates) {
    if (typeof raw === "string" && parseIsoDate(raw.slice(0, 10))) booked.add(raw.slice(0, 10));
  }
  const isWeekendNight = (d: EventDate) => {
    const wd = weekday(d.year, d.month, d.day);
    return wd === 5 || wd === 6;
  };
  const preferWeekend = isWeekendNight(origin);

  // Candidates by distance, earlier first on a tie.
  const found: { iso: string; weekend: boolean }[] = [];
  for (let offset = 1; offset <= ALTERNATE_WINDOW_DAYS; offset++) {
    for (const sign of [-1, 1]) {
      const d = addDays(origin, sign * offset);
      if (isPastDate(d, input.today)) continue;
      const iso = eventDateIso(d);
      if (booked.has(iso)) continue;
      found.push({ iso, weekend: isWeekendNight(d) });
    }
  }
  const ordered = preferWeekend ? [...found.filter((f) => f.weekend), ...found.filter((f) => !f.weekend)] : found;
  return ordered.slice(0, limit).map((f) => f.iso).sort();
}