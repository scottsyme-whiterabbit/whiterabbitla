import { describe, expect, it } from "vitest";
import {
  clockMinutes,
  dateReservation,
  endsByCutoff,
  isLocalShow,
  isLosAngelesArea,
  leavesEveningOpen,
  parsePerformanceEndMinutes,
  reservedDates,
  showEndMinutes,
  showsByDate,
  type ShowTimes,
} from "../../supabase/functions/_shared/show-cutoff";

const agreement = (performanceTime: string | null, eventStartTime: string | null = null) => ({ performanceTime, eventStartTime });
// A show in the Los Angeles area, so the time rules are what is being tested.
const local = (show: ShowTimes): ShowTimes => ({ location: "Los Angeles, CA", ...show });

describe("show end time cutoff", () => {
  it("a show ending at 4:30 PM leaves the date open", () => {
    const show = local({ eventTime: "13:00:00", agreements: [agreement("1:00-4:30 PM")] });
    expect(showEndMinutes(show)).toBe(16 * 60 + 30);
    expect(dateReservation([show])).toEqual({ reserved: false, earlyShowOnly: true });
  });

  it("a show ending exactly at 5:00 PM leaves the date open", () => {
    const show = local({ eventTime: "14:00", agreements: [agreement("2:00 - 5:00 PM")] });
    expect(showEndMinutes(show)).toBe(17 * 60);
    expect(endsByCutoff(show)).toBe(true);
    expect(dateReservation([show]).reserved).toBe(false);
  });

  it("a show ending at 5:30 PM reserves the date", () => {
    const show = local({ eventTime: "15:00", agreements: [agreement("3:00-5:30pm")] });
    expect(showEndMinutes(show)).toBe(17 * 60 + 30);
    expect(dateReservation([show])).toEqual({ reserved: true, earlyShowOnly: false });
  });

  it("a show with no time at all reserves the date", () => {
    expect(showEndMinutes({})).toBeNull();
    expect(dateReservation([local({})])).toEqual({ reserved: true, earlyShowOnly: false });
    expect(dateReservation([local({ agreements: [agreement("TBA")] })]).reserved).toBe(true);
  });

  it("two shows with one ending late reserve the date", () => {
    const early = local({ eventTime: "11:00", agreements: [agreement("11:00 AM - 1:00 PM")] });
    const late = local({ eventTime: "18:00", agreements: [agreement("6:00-8:00 PM")] });
    expect(dateReservation([early, late])).toEqual({ reserved: true, earlyShowOnly: false });
    expect(dateReservation([late, early]).reserved).toBe(true);
  });

  it("two early shows keep the date open, and one with no time reserves it", () => {
    const a = local({ eventTime: "09:00", agreements: [] });
    const b = local({ eventTime: "12:00", agreements: [agreement("12-2")] });
    expect(dateReservation([a, b]).reserved).toBe(false);
    expect(dateReservation([a, b, local({})]).reserved).toBe(true);
  });

  it("a date with no shows is neither reserved nor an early show date", () => {
    expect(dateReservation([])).toEqual({ reserved: false, earlyShowOnly: false });
  });

  it("with only a start time it adds the two hour default", () => {
    expect(showEndMinutes({ eventTime: "14:30:00" })).toBe(16 * 60 + 30);
    expect(dateReservation([local({ eventTime: "14:30:00" })]).reserved).toBe(false);
    expect(dateReservation([local({ eventTime: "15:30:00" })]).reserved).toBe(true);
    expect(dateReservation([local({ eventTime: "15:00:00" })]).reserved).toBe(false);
  });

  it("takes a start from the signed agreement only when the deal has none", () => {
    expect(showEndMinutes({ agreements: [agreement(null, "10:30")] })).toBe(12 * 60 + 30);
    expect(dateReservation([local({ agreements: [agreement("TBA", "19:00")] })]).reserved).toBe(true);
    // A corrected deal start wins over an older agreement start.
    const corrected = local({ eventTime: "19:30:00", arrivalTime: "19:00:00", agreements: [agreement("10:30 AM", "10:30")] });
    expect(showEndMinutes(corrected)).toBe(21 * 60 + 30);
    expect(dateReservation([corrected]).reserved).toBe(true);
  });

  it("a written end before the start is ignored in favour of the default", () => {
    expect(showEndMinutes({ eventTime: "13:00", agreements: [agreement("9-10 AM")] })).toBe(15 * 60);
  });

  it("an end written on the agreement is used even with no deal start time", () => {
    expect(showEndMinutes({ agreements: [agreement("4:30 - 6:30 PM")] })).toBe(18 * 60 + 30);
    expect(dateReservation([local({ agreements: [agreement("4:30 - 6:30 PM")] })]).reserved).toBe(true);
  });

  it("an arrival time later than the worked out end counts as unknown and reserves the date", () => {
    const show = local({ eventTime: "10:30", arrivalTime: "19:00:00", agreements: [agreement("10:30 AM")] });
    expect(showEndMinutes(show)).toBeNull();
    expect(dateReservation([show]).reserved).toBe(true);
    expect(dateReservation([local({ eventTime: "10:30", arrivalTime: "10:00:00" })]).reserved).toBe(false);
  });

  it("several signed agreements on one deal use the latest end", () => {
    const show = local({ eventTime: "13:00", agreements: [agreement("1-3 PM"), agreement("1-6 PM")] });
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

describe("out of town shows", () => {
  const early = { eventTime: "11:00", agreements: [agreement("11:00 AM - 1:00 PM")] };

  it("recognises Los Angeles area places and ZIP codes", () => {
    for (const place of [
      "Los Angeles",
      "3102 W 36th Street, Los Angeles, CA 90018",
      "Lucky Tiki West Hollywood",
      "Point Dume, Malibu",
      "Motoring Club, West LA TBD",
      "Long Beach, CA",
      "Soho House Holloway, 8465 Holloway Dr, West Hollywood, CA 90069, USA",
      "Private Residence Calabasas ",
      "Langham Hotel Pasadena",
      "Somewhere, 91101",
      "LA",
    ]) {
      expect(isLosAngelesArea(place), place).toBe(true);
    }
  });

  it("treats everything else as out of town, including look alikes", () => {
    for (const place of [
      "Seattle",
      "The Evergreen - Portland, OR",
      "Napa, CA",
      "Coronado, CA",
      "La Quinta, California ",
      "La Quinta Palm Springs",
      "17942 Sky Park Cir, Suite E   Irvine, CA  92614 ",
      "Cipriani on Broadway 25 Broadway street New York New York",
      "New Orleans, LA",
      "Pasadena, TX",
      "Long Beach, NY",
      "Microsoft Teams Meeting",
      "Las Vegas, NV",
      "TBD",
      "",
      "   ",
      null,
      undefined,
    ]) {
      expect(isLosAngelesArea(place), String(place)).toBe(false);
    }
  });

  it("a Seattle show ending early never leaves the evening open", () => {
    const seattle: ShowTimes = { ...early, location: "Seattle" };
    expect(endsByCutoff(seattle)).toBe(true);
    expect(leavesEveningOpen(seattle)).toBe(false);
    expect(dateReservation([seattle])).toEqual({ reserved: true, earlyShowOnly: false });
  });

  it("the same early show in Los Angeles leaves the evening open", () => {
    expect(dateReservation([{ ...early, location: "Los Angeles" }])).toEqual({ reserved: false, earlyShowOnly: true });
  });

  it("a show with no location is unknown and reserves the date", () => {
    expect(isLocalShow({ ...early })).toBe(false);
    expect(isLocalShow({ ...early, location: "  ", venueAddress: null })).toBe(false);
    expect(dateReservation([{ ...early }]).reserved).toBe(true);
  });

  it("an out of town show among local early shows reserves the whole date", () => {
    const shows: ShowTimes[] = [{ ...early, location: "Beverly Hills" }, { ...early, location: "Napa, CA" }];
    expect(dateReservation(shows).reserved).toBe(true);
  });

  it("every location text on the show must be local", () => {
    expect(isLocalShow({ location: "Los Angeles", venueAddress: "3102 W 36th Street, Los Angeles, CA 90018" })).toBe(true);
    expect(isLocalShow({ location: "Los Angeles", venueAddress: "100 Pike St, Seattle, WA 98101" })).toBe(false);
    expect(isLocalShow({ location: null, venueAddress: "3102 W 36th Street, Los Angeles, CA 90018" })).toBe(true);
  });
});

describe("reserved dates from deals and agreements", () => {
  const deals = [
    { id: "a", event_date: "2026-12-15", event_time: null, arrival_time: null, location: "West Hollywood" },
    { id: "b", event_date: "2026-12-16", event_time: "13:00:00", arrival_time: null, location: "Santa Monica" },
    { id: "c", event_date: "2026-12-17", event_time: null, arrival_time: null, location: "Pasadena" },
    { id: "d", event_date: "2026-12-16", event_time: "18:00:00", arrival_time: null, location: "Santa Monica" },
    { id: "e", event_date: "2026-12-18", event_time: "10:00:00", arrival_time: null, location: "Seattle" },
    { id: "f", event_date: "2026-12-19", event_time: "10:00:00", arrival_time: null, location: null },
    { id: "g", event_date: "2026-12-20", event_time: "10:00:00", arrival_time: null, location: null, venue_address: "1 Main St, Burbank, CA 91502" },
  ];
  const agreements = [
    { deal_id: "a", performance_time: "2:00 - 4:00 PM", event_start_time: null },
    { deal_id: "c", performance_time: "TBA", event_start_time: null },
  ];

  it("lists dates with a late, unknown or out of town show", () => {
    expect(reservedDates(deals, agreements)).toEqual(["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]);
  });

  it("groups shows by date with their agreements and locations", () => {
    const grouped = showsByDate(deals, agreements);
    expect(grouped.get("2026-12-16")?.length).toBe(2);
    expect(grouped.get("2026-12-15")?.[0].agreements).toEqual([{ performanceTime: "2:00 - 4:00 PM", eventStartTime: null }]);
    expect(grouped.get("2026-12-18")?.[0].location).toBe("Seattle");
    expect(grouped.get("2026-12-20")?.[0].venueAddress).toBe("1 Main St, Burbank, CA 91502");
  });

  it("ignores rows without a usable date", () => {
    expect(reservedDates([{ id: "x", event_date: null }], [])).toEqual([]);
  });
});
