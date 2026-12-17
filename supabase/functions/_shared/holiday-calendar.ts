// Holiday campaign calendar. PLUMBING ONLY: no copy, no sending, no schedule.
// Nothing calls this yet, and HOLIDAY_PUSHES_ENABLED in feature-flags.ts is
// false. Pure (no network, no Deno), so the site's tests can load it.
//
// To edit the calendar, change HOLIDAY_CAMPAIGNS below:
//   key         stable id, never reuse one for a different holiday
//   holiday     the name people read
//   tier        "major" | "standard" | "light" | "gratitude" (gratitude is a thank you, not a sales push)
//   dateRule    { type: "fixed", month, day }                     Dec 31
//               { type: "nthWeekday", month, weekday, nth }       2nd Sunday in May (weekday 0 = Sunday ... 6 = Saturday)
//               { type: "seasonStart", month, day }               the first day of a season, such as spring on Mar 1
//               { type: "easter" }                                Western Easter Sunday, worked out for each year
//   pushStart   optional { type: "fixed", month, day }: the push starts on that date in the holiday's
//               year, or the year before when that date falls after the holiday (Dec 15 for a Mar 31 date).
//               When set it is used INSTEAD of leadMonths.
//   leadMonths  how many calendar months before the date the push starts (used when there is no pushStart)
//   buckets     which cold_email_campaigns categories it is for
//   kind        optional note on what the message is, for campaigns that are not a sales push
//   enabled     false leaves the campaign out without deleting it
// The push window runs from push start up to and including the holiday date,
// read as calendar dates in America/Los_Angeles. With leadMonths the start is
// the date minus that many calendar months, clamped to the end of a shorter month.
import { HOLIDAY_PUSHES_ENABLED } from "./feature-flags.ts";
import { pacificDateParts, type DateInput } from "./season.ts";

export type HolidayDateRule =
  | { type: "fixed"; month: number; day: number }
  | { type: "nthWeekday"; month: number; weekday: number; nth: number }
  | { type: "seasonStart"; month: number; day: number }
  | { type: "easter" };

export type HolidayTier = "major" | "standard" | "light" | "gratitude";

export type HolidayCampaign = {
  key: string;
  holiday: string;
  tier: HolidayTier;
  dateRule: HolidayDateRule;
  pushStart?: { type: "fixed"; month: number; day: number };
  leadMonths?: number;
  buckets: string[];
  kind?: string;
  enabled: boolean;
};

export type HolidayPush = {
  key: string;
  holiday: string;
  tier: HolidayTier;
  /** "YYYY-MM-DD" */
  holidayDate: string;
  /** "YYYY-MM-DD" */
  pushStart: string;
  /** null when the campaign starts on a fixed pushStart date */
  leadMonths: number | null;
  buckets: string[];
};

const HOLIDAY_PARTY_BUCKETS = ["corporate_planner", "pr_agency", "spirits", "country_club", "restaurant"];

/** Approved by Scott on Dec 16, 2026, except where a comment says otherwise. */
export const HOLIDAY_CAMPAIGNS: HolidayCampaign[] = [
  // MAJOR
  { key: "holiday_parties", holiday: "Holiday party season", tier: "major", dateRule: { type: "fixed", month: 12, day: 1 }, pushStart: { type: "fixed", month: 9, day: 15 }, buckets: [...HOLIDAY_PARTY_BUCKETS], enabled: true },
  { key: "new_years_eve", holiday: "New Year's Eve", tier: "major", dateRule: { type: "fixed", month: 12, day: 31 }, pushStart: { type: "fixed", month: 9, day: 15 }, buckets: [...HOLIDAY_PARTY_BUCKETS], enabled: true },
  { key: "halloween", holiday: "Halloween", tier: "major", dateRule: { type: "fixed", month: 10, day: 31 }, pushStart: { type: "fixed", month: 8, day: 24 }, buckets: ["corporate_planner", "country_club"], enabled: true },
  // STANDARD (about 2 months ahead)
  // Oscars season is late February to March; the date is the season's end, so the window crosses the new year.
  { key: "oscars_season", holiday: "Oscars season", tier: "standard", dateRule: { type: "fixed", month: 3, day: 31 }, pushStart: { type: "fixed", month: 12, day: 15 }, buckets: ["corporate_planner", "pr_agency", "talent", "restaurant", "spirits"], enabled: true },
  // "hotel" is not a campaign_category that exists today; it is kept here for when one is added.
  { key: "valentines_day", holiday: "Valentine's Day", tier: "standard", dateRule: { type: "fixed", month: 2, day: 14 }, leadMonths: 2, buckets: ["restaurant", "spirits", "hotel"], enabled: true },
  { key: "mothers_day", holiday: "Mother's Day", tier: "standard", dateRule: { type: "nthWeekday", month: 5, weekday: 0, nth: 2 }, leadMonths: 2, buckets: ["country_club", "restaurant"], enabled: true },
  { key: "summer_july4", holiday: "Fourth of July / summer parties", tier: "standard", dateRule: { type: "fixed", month: 7, day: 4 }, leadMonths: 2, buckets: ["country_club", "corporate_planner"], enabled: true },
  // Graduation season is May to June; the date is the season's end and the push starts 2 months before May.
  { key: "graduation", holiday: "Graduation season", tier: "standard", dateRule: { type: "fixed", month: 6, day: 30 }, pushStart: { type: "fixed", month: 3, day: 1 }, buckets: ["nonprofit", "country_club"], enabled: true },
  // The push starts Nov 1 of the year before.
  { key: "january_kickoffs", holiday: "January kickoffs", tier: "standard", dateRule: { type: "fixed", month: 1, day: 31 }, pushStart: { type: "fixed", month: 11, day: 1 }, buckets: ["corporate_planner"], enabled: true },
  // From the first seed. Scott has NOT reviewed this one.
  { key: "wedding_season", holiday: "Wedding season (spring)", tier: "standard", dateRule: { type: "seasonStart", month: 3, day: 1 }, leadMonths: 3, buckets: ["wedding_planner"], enabled: true },
  // LIGHT
  { key: "easter", holiday: "Easter", tier: "light", dateRule: { type: "easter" }, leadMonths: 2, buckets: ["country_club"], enabled: true },
  // GRATITUDE: a thank you to past clients, not a sales push. Off, with no buckets and no lead time decided yet.
  { key: "thanksgiving", holiday: "Thanksgiving", tier: "gratitude", dateRule: { type: "nthWeekday", month: 11, weekday: 4, nth: 4 }, leadMonths: 0, buckets: [], kind: "past-client gratitude note", enabled: false },
];

type Ymd = { year: number; month: number; day: number };

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Ymd) => `${d.year}-${pad(d.month)}-${pad(d.day)}`;
const ordinal = (d: Ymd) => d.year * 10000 + d.month * 100 + d.day;

/** Western (Gregorian) Easter Sunday, by the standard computus. */
export function easterSunday(year: number): Ymd | null {
  if (!Number.isInteger(year) || year < 1583) return null;
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return { year, month, day: ((h + l - 7 * m + 114) % 31) + 1 };
}

/** The holiday's calendar date in a given year, or null when the rule has no such date. */
export function holidayDateInYear(rule: HolidayDateRule, year: number): Ymd | null {
  if (!rule || !Number.isInteger(year)) return null;
  if (rule.type === "easter") return easterSunday(year);
  if (!Number.isInteger(rule.month) || rule.month < 1 || rule.month > 12) return null;
  if (rule.type === "fixed" || rule.type === "seasonStart") {
    if (!Number.isInteger(rule.day) || rule.day < 1 || rule.day > daysInMonth(year, rule.month)) return null;
    return { year, month: rule.month, day: rule.day };
  }
  if (rule.type === "nthWeekday") {
    if (!Number.isInteger(rule.weekday) || rule.weekday < 0 || rule.weekday > 6 || !Number.isInteger(rule.nth) || rule.nth < 1) return null;
    const firstWeekday = new Date(Date.UTC(year, rule.month - 1, 1)).getUTCDay();
    const day = 1 + ((rule.weekday - firstWeekday + 7) % 7) + (rule.nth - 1) * 7;
    return day > daysInMonth(year, rule.month) ? null : { year, month: rule.month, day };
  }
  return null;
}

/** A date minus whole calendar months, clamped to the last day of a shorter month. */
export function minusCalendarMonths(date: Ymd, months: number): Ymd {
  const index = date.year * 12 + (date.month - 1) - Math.max(0, Math.trunc(months) || 0);
  const year = Math.floor(index / 12);
  const month = (index % 12 + 12) % 12 + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

/**
 * When a campaign's push starts for one holiday date: its fixed pushStart date
 * (the year before when that date falls after the holiday), otherwise the
 * holiday minus leadMonths. Null when a fixed start date does not exist.
 */
export function pushStartFor(campaign: HolidayCampaign, holiday: Ymd): Ymd | null {
  const fixed = campaign.pushStart;
  if (!fixed) return minusCalendarMonths(holiday, campaign.leadMonths ?? 0);
  const same = holidayDateInYear({ type: "fixed", month: fixed.month, day: fixed.day }, holiday.year);
  if (same && ordinal(same) <= ordinal(holiday)) return same;
  return holidayDateInYear({ type: "fixed", month: fixed.month, day: fixed.day }, holiday.year - 1);
}

/**
 * The campaigns whose push window contains the date (Los Angeles calendar date)
 * for one bucket. Looks at this year's and next year's holiday, so a window
 * that started the year before (Valentine's in January) is found. An invalid
 * date or an empty bucket returns an empty list.
 */
export function holidayPushesInWindow(
  date: DateInput,
  bucket: string,
  campaigns: HolidayCampaign[] = HOLIDAY_CAMPAIGNS,
): HolidayPush[] {
  const today = pacificDateParts(date);
  const wanted = String(bucket ?? "").trim().toLowerCase();
  if (!today || !wanted || !Array.isArray(campaigns)) return [];
  const out: HolidayPush[] = [];
  for (const c of campaigns) {
    if (!c || !c.enabled || !Array.isArray(c.buckets) || !c.buckets.includes(wanted)) continue;
    for (const year of [today.year, today.year + 1]) {
      const holiday = holidayDateInYear(c.dateRule, year);
      if (!holiday) continue;
      const start = pushStartFor(c, holiday);
      if (!start || ordinal(today) < ordinal(start) || ordinal(today) > ordinal(holiday)) continue;
      out.push({ key: c.key, holiday: c.holiday, tier: c.tier, holidayDate: iso(holiday), pushStart: iso(start), leadMonths: c.pushStart ? null : c.leadMonths ?? 0, buckets: [...c.buckets] });
      break;
    }
  }
  return out;
}

/** What a future sender should call: an empty list while HOLIDAY_PUSHES_ENABLED is false. */
export function activeHolidayPushes(date: DateInput, bucket: string, enabled: boolean = HOLIDAY_PUSHES_ENABLED): HolidayPush[] {
  return enabled ? holidayPushesInWindow(date, bucket) : [];
}
