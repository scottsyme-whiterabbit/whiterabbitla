import { describe, expect, it } from "vitest";
import {
  clockMinutes,
  dateReservation,
  endsByCutoff,
  parsePerformanceEndMinutes,
  reservedDates,
  showEndMinutes,
  showsByDate,
} from "../../supabase/functions/_shared/show-cutoff";

const agreement = (performanceTime: string | null, eventStartTime: string | null = null) => ({ performanceTime, eventStartTime });

describe("show end time cutoff", () => {
  it("a show ending at 4:30 PM leaves the date open", () => {
    const show = { eventTime: "13:00:00", agreements: [agreement("1:00-4:30 PM")] };
    expect(showEndMinutes(show)).toBe(16 * 60 + 30);
    expect(dateReservation([show])).toEqual({ reserved: false, earlyShowOnly: true });
  });

  it("a show ending exactly at 5:00 PM leaves the date open", () => {
    const show = { eventTime: "14:00", agreements: [agreement("2:00 - 5:00 PM")] };
    expect(showEndMinutes(show)).toBe(17 * 60);
    expect(endsByCutoff(show)).toBe(true);
    expect(dateReservation([show]).reserved).toBe(false);
  });

  it("a show ending at 5:30 PM reserves the date", () => {
    const show = { eventTime: "15:00", agreements: [agreement("3:00-5:30pm")] };
    expect(showEndMinutes(show)).toBe(17 * 60 + 30);
    expect(dateReservation([show])).toEqual({ reserved: true, earlyShowOnly: false });
  });

  it("a show with no time at all reserves the date", () => {
    expect(showEndMinutes({})).toBeNull();
    expect(dateReservation([{}])).toEqual({ reserved: true, earlyShowOnly: false });
    expect(dateReservation([{ agreements: [agreement("TBA")] }]).reserved).toBe(true);
  });

  it("two shows with one ending late reserve the date", () => {
    const early = { eventTime: "11:00", agreements: [agreement("11:00 AM - 1:00 PM")] };
    const late = { eventTime: "18:00", agreements: [agreement("6:00-8:00 PM")] };
    expect(dateReservation([early, late])).toEqual({ reserved: true, earlyShowOnly: false });
    expect(dateReservation([late, early]).reserved).toBe(true);
  });

  it("two early shows keep the date open, and one with no time reserves it", () => {
    const a = { eventTime: "09:00", agreements: [] };
    const b = { eventTime: "12:00", agreements: [agreement("12-2")] };
    expect(dateReservation([a, b]).reserved).toBe(false);
    expect(dateReservation([a, b, {}]).reserved).toBe(true);
  });

  it("a date with no shows is neither reserved nor an early show date", () => {
    expect(dateReservation([])).toEqual({ reserved: false, earlyShowOnly: false });
  });

  it("with only a start time it adds the two hour calendar block", () => {
    expect(showEndMinutes({ eventTime: "14:30:00" })).toBe(16 * 60 + 30);
    expect(dateReservation([{ eventTime: "14:30:00" }]).reserved).toBe(false);
    expect(dateReservation([{ eventTime: "15:30:00" }]).reserved).toBe(true);
    expect(dateReservation([{ eventTime: "15:00:00" }]).reserved).toBe(false);
  });

  it("takes a start from the signed agreement when the deal has none", () => {
    expect(showEndMinutes({ agreements: [agreement(null, "10:30")] })).toBe(12 * 60 + 30);
    expect(dateReservation([{ agreements: [agreement("TBA", "19:00")] }]).reserved).toBe(true);
  });

  it("a written end before the start is ignored in favour of the block", () => {
    expect(showEndMinutes({ eventTime: "13:00", agreements: [agreement("9-10 AM")] })).toBe(15 * 60);
  });

  it("an end written on the agreement is used even with no deal start time", () => {
    expect(showEndMinutes({ agreements: [agreement("4:30 - 6:30 PM")] })).toBe(18 * 60 + 30);
    expect(dateReservation([{ agreements: [agreement("4:30 - 6:30 PM")] }]).reserved).toBe(true);
  });

  it("an arrival time later than the worked out end counts as unknown and reserves the date", () => {
    const show = { eventTime: "10:30", arrivalTime: "19:00:00", agreements: [agreement("10:30 AM")] };
    expect(showEndMinutes(show)).toBeNull();
    expect(dateReservation([show]).reserved).toBe(true);
    expect(dateReservation([{ eventTime: "10:30", arrivalTime: "10:00:00" }]).reserved).toBe(false);
  });

  it("several signed agreements on one deal use the latest end", () => {
    const show = { eventTime: "13:00", agreements: [agreement("1-3 PM"), agreement("1-6 PM")] };
    expect(showEndMinutes(show)).toBe(18 * 60);
    expect(dateReservation([show]).reserved).toBe(true);
  });

  it("reads clock values and written ranges strictly", () => {
    expect(clockMinutes("17:00:00")).toBe(1020);
    expect(clockMinutes("24:00")).toBeNull();
    expect(clockMinutes(null)).toBeNull();
    expect(parsePerformanceEndMinutes("7:30-9")).toBe(21 * 60);
    expect(parsePerformanceEndMinutes("6:30-7:30pm")).toBe(19 * 60 + 30);
    expect(parsePerformanceEndMinutes("8:30")).toBeNull();
    expect(parsePerformanceEndMinutes("10:30 AM")).toBeNull();
    expect(parsePerformanceEndMinutes("TBA")).toBeNull();
  });
});

describe("reserved dates from deals and agreements", () => {
  const deals = [
    { id: "a", event_date: "2026-12-15", event_time: null, arrival_time: null },
    { id: "b", event_date: "2026-12-16", event_time: "13:00:00", arrival_time: null },
    { id: "c", event_date: "2026-12-17", event_time: null, arrival_time: null },
    { id: "d", event_date: "2026-12-16", event_time: "18:00:00", arrival_time: null },
    { id: "e", event_date: "2026-12-18", event_time: "10:00:00", arrival_time: null },
  ];
  const agreements = [
    { deal_id: "a", performance_time: "2:00 - 4:00 PM", event_start_time: null },
    { deal_id: "c", performance_time: "TBA", event_start_time: null },
  ];

  it("lists only dates with a late or unknown show", () => {
    expect(reservedDates(deals, agreements)).toEqual(["2026-12-16", "2026-12-17"]);
  });

  it("groups shows by date with their agreements", () => {
    const grouped = showsByDate(deals, agreements);
    expect(grouped.get("2026-12-16")?.length).toBe(2);
    expect(grouped.get("2026-12-15")?.[0].agreements).toEqual([{ performanceTime: "2:00 - 4:00 PM", eventStartTime: null }]);
  });

  it("ignores rows without a usable date", () => {
    expect(reservedDates([{ id: "x", event_date: null }], [])).toEqual([]);
  });
});
