import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  bookingWindow, pacificDateParts, renderSeasonPlaceholders, seasonPlaceholderValues, SEASON_FALLBACK,
} from "../../supabase/functions/_shared/season";
import {
  HOLIDAY_CAMPAIGNS, activeHolidayPushes, easterSunday, holidayDateInYear, holidayPushesInWindow, minusCalendarMonths, pushStartFor,
} from "../../supabase/functions/_shared/holiday-calendar";
import * as flags from "../../supabase/functions/_shared/feature-flags";

const read = (fn: string) => readFileSync(`supabase/functions/${fn}`, "utf8");
/** Midday in Los Angeles on a calendar date. */
const pt = (ymd: string) => new Date(`${ymd}T20:00:00Z`);
const pad = (n: number) => String(n).padStart(2, "0");

const Q = {
  1: { months: "January through March", season: "winter", adj: "winter", friendly: "the new year", start: 1, end: 3 },
  2: { months: "April through June", season: "spring", adj: "spring", friendly: "spring", start: 4, end: 6 },
  3: { months: "July through September", season: "summer", adj: "summer", friendly: "summer", start: 7, end: 9 },
  4: { months: "October through December", season: "the holidays", adj: "holiday", friendly: "the holidays", start: 10, end: 12 },
} as const;

function expectWindow(date: Date | string, quarter: 1 | 2 | 3 | 4, year: number) {
  const w = bookingWindow(date);
  expect(w).toEqual({
    quarter, year,
    upcomingQuarter: `Q${quarter} ${year}`,
    months: `${Q[quarter].months} ${year}`,
    startMonth: Q[quarter].start, endMonth: Q[quarter].end,
    season: Q[quarter].season, seasonAdjective: Q[quarter].adj, friendly: Q[quarter].friendly,
  });
}

describe("season helper", () => {
  it("Dec 16, 2026 looks ahead to Q1 2027", () => {
    expect(bookingWindow(pt("2026-12-16"))).toEqual({
      quarter: 1, year: 2027, upcomingQuarter: "Q1 2027", months: "January through March 2027",
      startMonth: 1, endMonth: 3, season: "winter", seasonAdjective: "winter", friendly: "the new year",
    });
  });
  it("the 15th of every month gives the next calendar quarter", () => {
    const expected: [number, 1 | 2 | 3 | 4, number][] = [
      [1, 2, 2026], [2, 2, 2026], [3, 2, 2026],
      [4, 3, 2026], [5, 3, 2026], [6, 3, 2026],
      [7, 4, 2026], [8, 4, 2026], [9, 4, 2026],
      [10, 1, 2027], [11, 1, 2027], [12, 1, 2027],
    ];
    for (const [month, quarter, year] of expected) expectWindow(pt(`2026-${pad(month)}-15`), quarter, year);
  });
  it("quarter boundaries switch on the first day of the quarter", () => {
    expectWindow(pt("2026-12-31"), 1, 2027);
    expectWindow(pt("2027-01-01"), 2, 2027);
    expectWindow(pt("2027-03-31"), 2, 2027);
    expectWindow(pt("2027-04-01"), 3, 2027);
    expectWindow(pt("2027-06-30"), 3, 2027);
    expectWindow(pt("2027-07-01"), 4, 2027);
    expectWindow(pt("2027-09-30"), 4, 2027);
    expectWindow(pt("2027-10-01"), 1, 2028);
  });
  it("rolls the year over into 2028", () => {
    expectWindow(pt("2027-11-15"), 1, 2028);
    expectWindow(pt("2027-12-31"), 1, 2028);
    expectWindow(pt("2028-01-01"), 2, 2028);
  });
  it("uses the Los Angeles date, not the UTC date", () => {
    // 05:00 UTC on Jan 1 is still 9 PM on Dec 31 in Los Angeles.
    expect(pacificDateParts("2027-01-01T05:00:00Z")).toEqual({ year: 2026, month: 12, day: 31 });
    expectWindow("2027-01-01T05:00:00Z", 1, 2027);
    expectWindow("2027-01-01T08:00:00Z", 2, 2027); // midnight in Los Angeles
    // 06:59 UTC on Apr 1 is still 11:59 PM on Mar 31 in Los Angeles (daylight time).
    expectWindow("2027-04-01T06:59:00Z", 2, 2027);
    expectWindow("2027-04-01T07:00:00Z", 3, 2027);
  });
  it("renders every placeholder and leaves none behind", () => {
    const text = "Your {{upcoming_quarter}} dates. {{upcoming_season}} is close, {{upcoming_season_adj}} gatherings in {{upcoming_months}} ({{upcoming_quarter_lower}}).";
    expect(renderSeasonPlaceholders(text, pt("2026-12-16")))
      .toBe("Your Q1 2027 dates. Winter is close, winter gatherings in January through March 2027 (q1 2027).");
    expect(renderSeasonPlaceholders(text, pt("2027-08-15")))
      .toBe("Your Q4 2027 dates. The holidays is close, holiday gatherings in October through December 2027 (q4 2027).");
    for (let m = 1; m <= 12; m++) expect(renderSeasonPlaceholders(text, pt(`2027-${pad(m)}-15`))).not.toContain("{{upcoming_");
    expect(renderSeasonPlaceholders("{{ upcoming_quarter }} and {{UPCOMING_MONTHS}}", pt("2026-12-16"))).toBe("Q1 2027 and January through March 2027");
    expect(renderSeasonPlaceholders("Hi {{first}}, no season here", pt("2026-12-16"))).toBe("Hi {{first}}, no season here");
  });
  it("falls back to neutral wording and never throws", () => {
    for (const bad of ["not a date", NaN, new Date("nope"), undefined as never, null as never, {} as never]) {
      if (bad === undefined) continue; // undefined means "now"
      expect(bookingWindow(bad)).toBeNull();
      expect(seasonPlaceholderValues(bad)).toMatchObject({
        upcoming_quarter: "the coming months", upcoming_season: "the coming months", upcoming_months: "the coming months",
      });
      const out = renderSeasonPlaceholders("Booking {{upcoming_quarter}}, {{upcoming_season}}, {{upcoming_months}}.", bad);
      expect(out).toBe("Booking the coming months, the coming months, the coming months.");
    }
    expect(SEASON_FALLBACK).toBe("the coming months");
    // An unknown placeholder name is never left raw.
    expect(renderSeasonPlaceholders("See you in {{upcoming_typo}}.", pt("2026-12-16"))).toBe("See you in the coming months.");
    expect(renderSeasonPlaceholders(undefined as never, pt("2026-12-16"))).toBe("");
  });
});

describe("season wording in the emails", () => {
  const nurture = read("nurture-drip/index.ts");
  it("nurture copy uses placeholders, not a fixed quarter or season", () => {
    expect(nurture).toContain('subject: "Your {{upcoming_quarter}} dates are going fast"');
    expect(nurture).toContain("My calendar is filling up for {{upcoming_quarter}}. Client events, {{upcoming_season_adj}} gatherings, and team dinners all tend to cluster in {{upcoming_months}}, and the best dates go fast.");
    expect(nurture).toContain('preheader: "{{upcoming_quarter}} is the biggest opportunity."');
    expect(nurture).toContain("{{upcoming_quarter}} is your biggest opportunity.");
    expect(nurture).toContain("Holiday Magic Dinner");
    for (const gone of ["Your Q4 dates", "filling up for the fall", "between October and December", "Holiday season is"]) expect(nurture).not.toContain(gone);
  });
  it("the nurture sentence reads cleanly in every quarter", () => {
    const body = "My calendar is filling up for {{upcoming_quarter}}. Client events, {{upcoming_season_adj}} gatherings, and team dinners all tend to cluster in {{upcoming_months}}, and the best dates go fast.";
    expect(renderSeasonPlaceholders(body, pt("2026-12-16")))
      .toBe("My calendar is filling up for Q1 2027. Client events, winter gatherings, and team dinners all tend to cluster in January through March 2027, and the best dates go fast.");
    expect(renderSeasonPlaceholders(body, pt("2027-08-15")))
      .toBe("My calendar is filling up for Q4 2027. Client events, holiday gatherings, and team dinners all tend to cluster in October through December 2027, and the best dates go fast.");
    expect(renderSeasonPlaceholders('<p style="margin:0 0 18px;">{{upcoming_quarter}} is your biggest opportunity.', "bad date"))
      .toBe('<p style="margin:0 0 18px;">The coming months is your biggest opportunity.');
  });
  it("nurture, cold and seasonal render the placeholders at send time", () => {
    for (const fn of ["nurture-drip/index.ts", "cold-drip/index.ts", "seasonal-campaign-process/index.ts"]) {
      const src = read(fn);
      expect(src).toContain('import { renderSeasonPlaceholders } from "../_shared/season.ts";');
      expect(src).toMatch(/renderSeasonPlaceholders\([a-z.]+, (now|new Date\(\))\)/i);
    }
    expect(read("seasonal-campaign-process/index.ts")).toContain("return renderSeasonPlaceholders(text, new Date())");
  });
});

describe("holiday campaign calendar", () => {
  const PARTY = ["corporate_planner", "pr_agency", "spirits", "country_club", "restaurant"];
  const fixed = (month: number, day: number) => ({ type: "fixed", month, day });
  it("is seeded as approved", () => {
    expect(HOLIDAY_CAMPAIGNS.map((c) => [c.key, c.tier, c.dateRule, c.pushStart ?? c.leadMonths, c.buckets, c.enabled])).toEqual([
      ["holiday_parties", "major", fixed(12, 1), fixed(9, 15), PARTY, true],
      ["new_years_eve", "major", fixed(12, 31), fixed(9, 15), PARTY, true],
      ["halloween", "major", fixed(10, 31), fixed(8, 24), ["corporate_planner", "country_club"], true],
      ["oscars_season", "standard", fixed(3, 31), fixed(12, 15), ["corporate_planner", "pr_agency", "talent", "restaurant", "spirits"], true],
      ["valentines_day", "standard", fixed(2, 14), 2, ["restaurant", "spirits", "hotel"], true],
      ["mothers_day", "standard", { type: "nthWeekday", month: 5, weekday: 0, nth: 2 }, 2, ["country_club", "restaurant"], true],
      ["summer_july4", "standard", fixed(7, 4), 2, ["country_club", "corporate_planner"], true],
      ["graduation", "standard", fixed(6, 30), fixed(3, 1), ["nonprofit", "country_club"], true],
      ["january_kickoffs", "standard", fixed(1, 31), fixed(11, 1), ["corporate_planner"], true],
      ["wedding_season", "standard", { type: "seasonStart", month: 3, day: 1 }, 3, ["wedding_planner"], true],
      ["easter", "light", { type: "easter" }, 2, ["country_club"], true],
      ["thanksgiving", "gratitude", { type: "nthWeekday", month: 11, weekday: 4, nth: 4 }, 0, [], false],
    ]);
    expect(HOLIDAY_CAMPAIGNS.find((c) => c.key === "thanksgiving")!.kind).toBe("past-client gratitude note");
    expect(new Set(HOLIDAY_CAMPAIGNS.map((c) => c.key)).size).toBe(HOLIDAY_CAMPAIGNS.length);
  });
  it("every push carries its campaign's tier", () => {
    const tiers: Record<string, string> = {};
    for (const month of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      for (const c of HOLIDAY_CAMPAIGNS) for (const b of c.buckets) {
        for (const p of holidayPushesInWindow(pt(`2027-${pad(month)}-20`), b)) tiers[p.key] = p.tier;
      }
    }
    expect(tiers).toEqual({
      holiday_parties: "major", new_years_eve: "major", halloween: "major",
      oscars_season: "standard", valentines_day: "standard", mothers_day: "standard", summer_july4: "standard",
      graduation: "standard", january_kickoffs: "standard", wedding_season: "standard", easter: "light",
    });
  });
  it("works out dates: the nth weekday, Easter and month-end clamping", () => {
    const mothers = HOLIDAY_CAMPAIGNS.find((c) => c.key === "mothers_day")!.dateRule;
    expect(holidayDateInYear(mothers, 2026)).toEqual({ year: 2026, month: 5, day: 10 });
    expect(holidayDateInYear(mothers, 2027)).toEqual({ year: 2027, month: 5, day: 9 });
    expect(holidayDateInYear(mothers, 2028)).toEqual({ year: 2028, month: 5, day: 14 });
    const thanksgiving = HOLIDAY_CAMPAIGNS.find((c) => c.key === "thanksgiving")!.dateRule;
    expect(holidayDateInYear(thanksgiving, 2026)).toEqual({ year: 2026, month: 11, day: 26 });
    expect(holidayDateInYear(thanksgiving, 2027)).toEqual({ year: 2027, month: 11, day: 25 });
    expect(holidayDateInYear(thanksgiving, 2028)).toEqual({ year: 2028, month: 11, day: 23 });
    expect(holidayDateInYear({ type: "nthWeekday", month: 2, weekday: 1, nth: 5 }, 2027)).toBeNull();
    expect(holidayDateInYear({ type: "fixed", month: 2, day: 30 }, 2027)).toBeNull();
    const easters: [number, number, number][] = [
      [2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2028, 4, 16], [2029, 4, 1], [2030, 4, 21], [2038, 4, 25], [2285, 3, 22],
    ];
    for (const [year, month, day] of easters) {
      expect(easterSunday(year)).toEqual({ year, month, day });
      expect(holidayDateInYear({ type: "easter" }, year)).toEqual({ year, month, day });
    }
    expect(easterSunday(1500)).toBeNull();
    expect(minusCalendarMonths({ year: 2027, month: 12, day: 31 }, 2)).toEqual({ year: 2027, month: 10, day: 31 });
    expect(minusCalendarMonths({ year: 2027, month: 12, day: 31 }, 3)).toEqual({ year: 2027, month: 9, day: 30 });
    expect(minusCalendarMonths({ year: 2027, month: 3, day: 31 }, 1)).toEqual({ year: 2027, month: 2, day: 28 });
    expect(minusCalendarMonths({ year: 2028, month: 3, day: 31 }, 1)).toEqual({ year: 2028, month: 2, day: 29 });
    expect(minusCalendarMonths({ year: 2027, month: 2, day: 14 }, 2)).toEqual({ year: 2026, month: 12, day: 14 });
  });
  it("a fixed pushStart replaces leadMonths and rolls back a year when it falls after the date", () => {
    const by = (key: string) => HOLIDAY_CAMPAIGNS.find((c) => c.key === key)!;
    expect(pushStartFor(by("holiday_parties"), { year: 2027, month: 12, day: 1 })).toEqual({ year: 2027, month: 9, day: 15 });
    expect(pushStartFor(by("new_years_eve"), { year: 2027, month: 12, day: 31 })).toEqual({ year: 2027, month: 9, day: 15 });
    expect(pushStartFor(by("halloween"), { year: 2027, month: 10, day: 31 })).toEqual({ year: 2027, month: 8, day: 24 });
    expect(pushStartFor(by("graduation"), { year: 2027, month: 6, day: 30 })).toEqual({ year: 2027, month: 3, day: 1 });
    expect(pushStartFor(by("oscars_season"), { year: 2027, month: 3, day: 31 })).toEqual({ year: 2026, month: 12, day: 15 });
    expect(pushStartFor(by("january_kickoffs"), { year: 2027, month: 1, day: 31 })).toEqual({ year: 2026, month: 11, day: 1 });
    // With both set, pushStart wins.
    expect(pushStartFor({ ...by("valentines_day"), pushStart: { type: "fixed", month: 1, day: 5 } }, { year: 2027, month: 2, day: 14 })).toEqual({ year: 2027, month: 1, day: 5 });
    // A start on the holiday itself stays in the same year; a date that does not exist gives no window.
    expect(pushStartFor({ ...by("halloween"), pushStart: { type: "fixed", month: 10, day: 31 } }, { year: 2027, month: 10, day: 31 })).toEqual({ year: 2027, month: 10, day: 31 });
    expect(pushStartFor({ ...by("halloween"), pushStart: { type: "fixed", month: 2, day: 30 } }, { year: 2027, month: 10, day: 31 })).toBeNull();
    const push = holidayPushesInWindow(pt("2027-10-15"), "pr_agency")[0];
    expect(push).toMatchObject({ key: "holiday_parties", leadMonths: null, pushStart: "2027-09-15" });
    expect(holidayPushesInWindow(pt("2027-01-10"), "hotel")[0]).toMatchObject({ key: "valentines_day", leadMonths: 2 });
  });

  // key, a bucket it is for, day before push start, push start, the holiday, day after
  const cases: [string, string, string, string, string, string][] = [
    ["holiday_parties", "pr_agency", "2027-09-14", "2027-09-15", "2027-12-01", "2027-12-02"],
    ["new_years_eve", "corporate_planner", "2027-09-14", "2027-09-15", "2027-12-31", "2028-01-01"],
    ["halloween", "corporate_planner", "2027-08-23", "2027-08-24", "2027-10-31", "2027-11-01"],
    ["oscars_season", "talent", "2026-12-14", "2026-12-15", "2027-03-31", "2027-04-01"],
    ["valentines_day", "restaurant", "2026-12-13", "2026-12-14", "2027-02-14", "2027-02-15"],
    ["mothers_day", "country_club", "2027-03-08", "2027-03-09", "2027-05-09", "2027-05-10"],
    ["summer_july4", "country_club", "2027-05-03", "2027-05-04", "2027-07-04", "2027-07-05"],
    ["graduation", "nonprofit", "2027-02-28", "2027-03-01", "2027-06-30", "2027-07-01"],
    ["january_kickoffs", "corporate_planner", "2026-10-31", "2026-11-01", "2027-01-31", "2027-02-01"],
    ["wedding_season", "wedding_planner", "2026-11-30", "2026-12-01", "2027-03-01", "2027-03-02"],
    ["easter", "country_club", "2027-01-27", "2027-01-28", "2027-03-28", "2027-03-29"],
  ];
  for (const [key, bucket, before, start, holiday, after] of cases) {
    it(`${key}: closed the day before, open from push start through the date, closed the day after`, () => {
      const keys = (d: string) => holidayPushesInWindow(pt(d), bucket).map((p) => p.key);
      expect(keys(before)).not.toContain(key);
      expect(keys(after)).not.toContain(key);
      for (const d of [start, holiday]) {
        const push = holidayPushesInWindow(pt(d), bucket).find((p) => p.key === key);
        expect(push).toMatchObject({ key, holidayDate: holiday, pushStart: start });
      }
    });
  }
  it("Oscars season and January kickoffs run across the year boundary", () => {
    const find = (d: string, bucket: string, key: string) => holidayPushesInWindow(pt(d), bucket).find((p) => p.key === key);
    for (const d of ["2026-12-15", "2026-12-31", "2027-01-01", "2027-02-20", "2027-03-31"]) {
      expect(find(d, "pr_agency", "oscars_season")).toMatchObject({ pushStart: "2026-12-15", holidayDate: "2027-03-31", tier: "standard" });
    }
    expect(find("2027-06-01", "pr_agency", "oscars_season")).toBeUndefined();
    expect(find("2027-12-20", "pr_agency", "oscars_season")).toMatchObject({ pushStart: "2027-12-15", holidayDate: "2028-03-31" });
    for (const d of ["2026-11-01", "2026-12-31", "2027-01-01", "2027-01-31"]) {
      expect(find(d, "corporate_planner", "january_kickoffs")).toMatchObject({ pushStart: "2026-11-01", holidayDate: "2027-01-31" });
    }
    expect(find("2027-02-01", "corporate_planner", "january_kickoffs")).toBeUndefined();
    expect(find("2027-11-01", "corporate_planner", "january_kickoffs")).toMatchObject({ pushStart: "2027-11-01", holidayDate: "2028-01-31" });
  });
  it("finds a window that started the year before", () => {
    expect(holidayPushesInWindow(pt("2027-01-10"), "restaurant").map((p) => [p.key, p.pushStart, p.holidayDate]))
      .toEqual([["oscars_season", "2026-12-15", "2027-03-31"], ["valentines_day", "2026-12-14", "2027-02-14"]]);
    expect(holidayPushesInWindow(pt("2027-01-10"), "wedding_planner").map((p) => [p.key, p.pushStart, p.holidayDate]))
      .toEqual([["wedding_season", "2026-12-01", "2027-03-01"]]);
    // Dec 31 in Los Angeles while UTC is already Jan 1.
    expect(holidayPushesInWindow("2027-01-01T05:00:00Z", "pr_agency").map((p) => p.key)).toEqual(["new_years_eve", "oscars_season"]);
    expect(holidayPushesInWindow("2027-01-01T08:00:00Z", "pr_agency").map((p) => p.key)).toEqual(["oscars_season"]);
  });
  it("Dec 16, 2026 by bucket", () => {
    const keys = (b: string) => holidayPushesInWindow(pt("2026-12-16"), b).map((p) => p.key);
    expect(keys("corporate_planner")).toEqual(["new_years_eve", "oscars_season", "january_kickoffs"]);
    expect(keys("pr_agency")).toEqual(["new_years_eve", "oscars_season"]);
    expect(keys("country_club")).toEqual(["new_years_eve"]);
    expect(keys("restaurant")).toEqual(["new_years_eve", "oscars_season", "valentines_day"]);
    expect(keys("spirits")).toEqual(["new_years_eve", "oscars_season", "valentines_day"]);
    expect(keys("talent")).toEqual(["oscars_season"]);
    expect(keys("hotel")).toEqual(["valentines_day"]);
    expect(keys("wedding_planner")).toEqual(["wedding_season"]);
    expect(keys("nonprofit")).toEqual([]);
  });
  it("Thanksgiving is left out while it is disabled", () => {
    const allBuckets = [...new Set(HOLIDAY_CAMPAIGNS.flatMap((c) => c.buckets)), "past_client"];
    for (const d of ["2027-11-01", "2027-11-24", "2027-11-25"]) {
      for (const b of allBuckets) expect(holidayPushesInWindow(pt(d), b).map((p) => p.key)).not.toContain("thanksgiving");
    }
    // The date rule itself works once it is switched on and given a bucket.
    const on = HOLIDAY_CAMPAIGNS.map((c) => (c.key === "thanksgiving" ? { ...c, enabled: true, buckets: ["past_client"] } : c));
    expect(holidayPushesInWindow(pt("2027-11-25"), "past_client", on)).toMatchObject([{ key: "thanksgiving", tier: "gratitude", holidayDate: "2027-11-25", pushStart: "2027-11-25" }]);
    expect(holidayPushesInWindow(pt("2027-11-24"), "past_client", on)).toEqual([]);
  });
  it("filters by bucket, skips disabled campaigns and is safe on bad input", () => {
    expect(holidayPushesInWindow(pt("2027-10-15"), "wedding_planner")).toEqual([]);
    expect(holidayPushesInWindow(pt("2027-10-15"), "corporate_planner").map((p) => p.key)).toEqual(["holiday_parties", "new_years_eve", "halloween"]);
    expect(holidayPushesInWindow(pt("2027-10-15"), " Corporate_Planner ").map((p) => p.key)).toEqual(["holiday_parties", "new_years_eve", "halloween"]);
    const off = HOLIDAY_CAMPAIGNS.map((c) => ({ ...c, enabled: c.key !== "halloween" }));
    expect(holidayPushesInWindow(pt("2027-10-15"), "corporate_planner", off).map((p) => p.key)).toEqual(["holiday_parties", "new_years_eve"]);
    expect(holidayPushesInWindow("not a date", "restaurant")).toEqual([]);
    expect(holidayPushesInWindow(pt("2027-01-10"), "")).toEqual([]);
  });
  it("the switch is off, so nothing is active, and nothing calls the calendar", () => {
    expect(flags.HOLIDAY_PUSHES_ENABLED).toBe(false);
    expect(activeHolidayPushes(pt("2027-01-10"), "restaurant")).toEqual([]);
    expect(activeHolidayPushes(pt("2027-01-10"), "restaurant", true).map((p) => p.key)).toEqual(["oscars_season", "valentines_day"]);
    for (const fn of ["cold-drip", "nurture-drip", "seasonal-campaign-process", "castle-invite-send", "planner-drip", "cron-runner"]) {
      expect(read(`${fn}/index.ts`)).not.toContain("holiday-calendar");
    }
  });
});
