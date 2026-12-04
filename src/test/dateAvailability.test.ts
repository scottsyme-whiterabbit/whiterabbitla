import { describe, expect, it } from "vitest";
import {
  alternateRange,
  availabilityStatus,
  dateLabelFromIso,
  dateLabelWithWeekday,
  nearestOpenDates,
  formatTime12h,
  parseIsoDate,
  preLookupStatus,
  scarcityMonth,
  scarcityRange,
} from "../../supabase/functions/_shared/date-availability";

const today = { year: 2026, month: 11, day: 23 };

describe("availabilityStatus", () => {
  it("is open when no booked deal is on that date", () => {
    expect(availabilityStatus({ iso: "2026-12-12", today, bookedCount: 0 })).toBe("open");
  });

  it("is booked when a booked or completed deal is on that date", () => {
    expect(availabilityStatus({ iso: "2026-12-12", today, bookedCount: 1 })).toBe("booked");
    expect(availabilityStatus({ iso: "2026-12-12", today, bookedCount: 3 })).toBe("booked");
  });

  it("is past for a date before today in Los Angeles", () => {
    expect(availabilityStatus({ iso: "2026-11-22", today, bookedCount: 0 })).toBe("past");
    expect(availabilityStatus({ iso: "2025-12-12", today, bookedCount: 1 })).toBe("past");
  });

  it("treats today as not past", () => {
    expect(availabilityStatus({ iso: "2026-11-23", today, bookedCount: 0 })).toBe("open");
    expect(preLookupStatus("2026-11-23", today)).toBeNull();
  });

  it("refuses strings that are not a strict YYYY-MM-DD", () => {
    for (const bad of ["", "12/12/2026", "2026-12-1", "2026-1-12", "December 12", "2026-12-12T00:00", " 2026-12-12", "2026-13-01", "2026-00-10", "2026-12-00", null, undefined, 20261212, {}]) {
      expect(availabilityStatus({ iso: bad, today, bookedCount: 0 })).toBe("invalid");
    }
  });

  it("accepts a real leap day and refuses one in a non leap year", () => {
    expect(availabilityStatus({ iso: "2028-02-29", today, bookedCount: 0 })).toBe("open");
    expect(availabilityStatus({ iso: "2027-02-29", today, bookedCount: 0 })).toBe("invalid");
  });

  it("refuses 2026-02-30", () => {
    expect(parseIsoDate("2026-02-30")).toBeNull();
    expect(availabilityStatus({ iso: "2026-02-30", today: { year: 2026, month: 1, day: 1 }, bookedCount: 0 })).toBe("invalid");
  });

  it("skips the lookup for invalid and past dates", () => {
    expect(preLookupStatus("nope", today)).toBe("invalid");
    expect(preLookupStatus("2026-01-01", today)).toBe("past");
  });
});

describe("labels", () => {
  it("builds the date label from the ISO parts", () => {
    expect(dateLabelFromIso("2026-12-12")).toBe("December 12");
    expect(dateLabelFromIso("2027-01-01")).toBe("January 1");
    expect(dateLabelFromIso("bad")).toBe("");
  });

  it("builds the date label with the weekday, from the ISO parts", () => {
    expect(dateLabelWithWeekday("2026-12-12")).toBe("Saturday, December 12");
    expect(dateLabelWithWeekday("2026-12-11")).toBe("Friday, December 11");
    expect(dateLabelWithWeekday("2027-01-01")).toBe("Friday, January 1");
    expect(dateLabelWithWeekday("2028-02-29")).toBe("Tuesday, February 29");
    expect(dateLabelWithWeekday("bad")).toBe("");
  });

  it("formats a time as h:mm AM/PM", () => {
    expect(formatTime12h("19:00")).toBe("7:00 PM");
    expect(formatTime12h("00:30")).toBe("12:30 AM");
    expect(formatTime12h("12:05")).toBe("12:05 PM");
    expect(formatTime12h("")).toBe("");
    expect(formatTime12h("25:00")).toBe("");
  });
});

describe("scarcityMonth", () => {
  // December 2026: Fridays 4, 11, 18, 25 and Saturdays 5, 12, 19, 26.
  const dec1 = { year: 2026, month: 12, day: 1 };

  it("names the current month when at least half of its remaining weekend dates are booked", () => {
    const bookedDates = ["2026-12-04", "2026-12-05", "2026-12-12", "2026-12-19"];
    expect(scarcityMonth({ today: dec1, bookedDates })).toBe("December");
  });

  it("counts distinct dates, so two deals on one night are one booked date", () => {
    const bookedDates = ["2026-12-04", "2026-12-04", "2026-12-04", "2026-12-04"];
    expect(scarcityMonth({ today: dec1, bookedDates })).toBeNull();
  });

  it("is null when fewer than half are booked, and ignores weekdays and unreadable values", () => {
    const bookedDates = ["2026-12-04", "2026-12-05", "2026-12-12", "2026-12-07", "2026-12-08", "june", null, ""];
    expect(scarcityMonth({ today: dec1, bookedDates })).toBeNull();
  });

  it("only counts weekend dates from today onward", () => {
    // From December 18: 18, 19, 25, 26 remain. Earlier bookings do not count.
    const today = { year: 2026, month: 12, day: 18 };
    expect(scarcityMonth({ today, bookedDates: ["2026-12-04", "2026-12-05", "2026-12-11", "2026-12-12"] })).toBeNull();
    expect(scarcityMonth({ today, bookedDates: ["2026-12-18", "2026-12-26"] })).toBe("December");
  });

  it("skips a month with fewer than 2 weekend dates left, even when that one is booked", () => {
    // From December 27 (a Sunday) no Friday or Saturday is left; from the 26th only one.
    const bookedDates = ["2026-12-26"];
    expect(scarcityMonth({ today: { year: 2026, month: 12, day: 26 }, bookedDates })).toBeNull();
    expect(scarcityMonth({ today: { year: 2026, month: 12, day: 27 }, bookedDates })).toBeNull();
  });

  it("rolls over from December to January of the next year", () => {
    // January 2027: Fridays 1, 8, 15, 22, 29 and Saturdays 2, 9, 16, 23, 30.
    const today = { year: 2026, month: 12, day: 27 };
    const bookedDates = ["2027-01-01", "2027-01-02", "2027-01-08", "2027-01-09", "2027-01-15"];
    expect(scarcityMonth({ today, bookedDates })).toBe("January");
    expect(scarcityMonth({ today, bookedDates: bookedDates.slice(0, 4) })).toBeNull();
    // The same dates a year earlier are a different month and do not count.
    expect(scarcityMonth({ today, bookedDates: bookedDates.map((d) => d.replace("2027", "2026")) })).toBeNull();
  });

  it("returns the current month first when both qualify, and the next when only it does", () => {
    const december = ["2026-12-04", "2026-12-05", "2026-12-11", "2026-12-12"];
    const january = ["2027-01-01", "2027-01-02", "2027-01-08", "2027-01-09", "2027-01-15"];
    expect(scarcityMonth({ today: dec1, bookedDates: [...december, ...january] })).toBe("December");
    expect(scarcityMonth({ today: dec1, bookedDates: january })).toBe("January");
  });

  it("is null with no bookings", () => {
    expect(scarcityMonth({ today: dec1, bookedDates: [] })).toBeNull();
  });
});

describe("scarcityRange", () => {
  it("runs from today to the last day of next month, across the year end and leap years", () => {
    expect(scarcityRange({ year: 2026, month: 12, day: 1 })).toEqual({ from: "2026-12-01", to: "2027-01-31" });
    expect(scarcityRange({ year: 2026, month: 11, day: 23 })).toEqual({ from: "2026-11-23", to: "2026-12-31" });
    expect(scarcityRange({ year: 2028, month: 1, day: 15 })).toEqual({ from: "2028-01-15", to: "2028-02-29" });
  });
});

describe("nearestOpenDates", () => {
  // December 2026: Fridays 4, 11, 18, 25 and Saturdays 5, 12, 19, 26. The 12th is a Saturday.
  const today = { year: 2026, month: 11, day: 23 };

  it("offers the nearest open Fridays and Saturdays around a reserved weekend date, in calendar order", () => {
    const bookedDates = ["2026-12-12"];
    expect(nearestOpenDates({ iso: "2026-12-12", today, bookedDates })).toEqual(["2026-12-05", "2026-12-11", "2026-12-18"]);
  });

  it("skips weekend dates that are booked too, and never returns the reserved date", () => {
    const bookedDates = ["2026-12-12", "2026-12-11", "2026-12-19"];
    const out = nearestOpenDates({ iso: "2026-12-12", today, bookedDates });
    expect(out).toEqual(["2026-12-04", "2026-12-05", "2026-12-18"]);
    expect(out).not.toContain("2026-12-12");
  });

  it("counts a booked date once however many deals are on it, and reads only the date part", () => {
    const bookedDates = ["2026-12-12", "2026-12-11T00:00:00+00:00", "2026-12-11", "2026-12-05"];
    expect(nearestOpenDates({ iso: "2026-12-12", today, bookedDates })).toEqual(["2026-12-04", "2026-12-18", "2026-12-19"]);
  });

  it("for a weekday date offers the nearest open dates of any day, earlier first on a tie", () => {
    // Wednesday December 16: the 15th and 17th are one day away, the 14th and 18th two.
    expect(nearestOpenDates({ iso: "2026-12-16", today, bookedDates: ["2026-12-16"] })).toEqual(["2026-12-14", "2026-12-15", "2026-12-17"]);
    expect(nearestOpenDates({ iso: "2026-12-16", today, bookedDates: ["2026-12-16", "2026-12-15"] })).toEqual(["2026-12-14", "2026-12-17", "2026-12-18"]);
  });

  it("never offers a date before today", () => {
    const t = { year: 2026, month: 12, day: 11 };
    const out = nearestOpenDates({ iso: "2026-12-12", today: t, bookedDates: ["2026-12-12"] });
    expect(out).toEqual(["2026-12-11", "2026-12-18", "2026-12-19"]);
    expect(out.every((d) => d >= "2026-12-11")).toBe(true);
  });

  it("works across the year end and leap days", () => {
    // Saturday January 2, 2027 is reserved.
    expect(nearestOpenDates({ iso: "2027-01-02", today: { year: 2026, month: 12, day: 20 }, bookedDates: ["2027-01-02"] }))
      .toEqual(["2026-12-26", "2027-01-01", "2027-01-08"]);
    // Saturday February 26, 2028 is reserved; the 29th is a real date that year.
    const out = nearestOpenDates({ iso: "2028-02-26", today: { year: 2028, month: 1, day: 1 }, bookedDates: ["2028-02-26"] });
    expect(out).toEqual(["2028-02-19", "2028-02-25", "2028-03-03"]);
  });

  it("returns nothing for a past, invalid or non-string date", () => {
    expect(nearestOpenDates({ iso: "2026-11-01", today, bookedDates: [] })).toEqual([]);
    expect(nearestOpenDates({ iso: "2026-02-30", today, bookedDates: [] })).toEqual([]);
    expect(nearestOpenDates({ iso: 20261212, today, bookedDates: [] })).toEqual([]);
  });

  it("returns fewer than three, or none, when the window is full, and ignores unreadable booked values", () => {
    const window = [] as string[];
    for (let d = 1; d <= 31; d++) window.push(`2026-12-${String(d).padStart(2, "0")}`);
    for (let d = 1; d <= 31; d++) window.push(`2027-01-${String(d).padStart(2, "0")}`);
    const all = [...window, "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"];
    expect(nearestOpenDates({ iso: "2026-12-12", today, bookedDates: [...all, null, "june", 5] })).toEqual([]);
    expect(nearestOpenDates({ iso: "2026-12-12", today, bookedDates: all.filter((d) => d !== "2027-01-05") })).toEqual(["2027-01-05"]);
  });

  it("honors a smaller limit and never returns more than three", () => {
    expect(nearestOpenDates({ iso: "2026-12-12", today, bookedDates: [], limit: 1 })).toHaveLength(1);
    expect(nearestOpenDates({ iso: "2026-12-12", today, bookedDates: [], limit: 10 })).toHaveLength(3);
    expect(nearestOpenDates({ iso: "2026-12-12", today, bookedDates: [], limit: 0 })).toEqual([]);
  });

  it("returns only ISO date strings", () => {
    for (const d of nearestOpenDates({ iso: "2026-12-12", today, bookedDates: [] })) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("alternateRange", () => {
  it("covers 28 days either side, never starting before today", () => {
    expect(alternateRange("2026-12-12", { year: 2026, month: 11, day: 23 })).toEqual({ from: "2026-11-23", to: "2027-01-09" });
    expect(alternateRange("2026-12-12", { year: 2026, month: 12, day: 1 })).toEqual({ from: "2026-12-01", to: "2027-01-09" });
    expect(alternateRange("2027-06-15", { year: 2026, month: 12, day: 1 })).toEqual({ from: "2027-05-18", to: "2027-07-13" });
  });

  it("is null for a past or unreadable date", () => {
    expect(alternateRange("2026-11-01", { year: 2026, month: 11, day: 23 })).toBeNull();
    expect(alternateRange("bad", { year: 2026, month: 11, day: 23 })).toBeNull();
  });
});
