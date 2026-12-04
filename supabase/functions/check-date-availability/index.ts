// Public, read-only "Check your date" answer for the booking quiz.
// POST { date: "YYYY-MM-DD" } returns { status } and, only when the date is open
// because every show on it is in the Los Angeles area and ends by 5:00 PM, { earlyShow: true }. It reads booked
// deals on that date and their show times, and never returns any client data.
// When the date is reserved it also returns { alternatives }: up to 3 nearby
// ISO dates that read open, and nothing else about any booking.
// POST { action: "scarcity" } returns only { month }: a month name or null,
// never dates or counts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { todayPacific } from "../_shared/event-date.ts";
import {
  BOOKED_STAGES,
  alternateRange,
  availabilityStatus,
  nearestOpenDates,
  preLookupStatus,
  scarcityMonth,
  scarcityRange,
} from "../_shared/date-availability.ts";
import { dateReservation, reservedDates, showsByDate, type AgreementRow, type ShowRow } from "../_shared/show-cutoff.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const respond = (status: string, httpStatus = 200, extra: { alternatives?: string[]; earlyShow?: boolean } = {}) =>
  new Response(
    JSON.stringify({
      status,
      ...(extra.alternatives ? { alternatives: extra.alternatives } : {}),
      ...(extra.earlyShow ? { earlyShow: true } : {}),
    }),
    {
      status: httpStatus,
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    },
  );

const respondMonth = (month: string | null) =>
  new Response(JSON.stringify({ month }), {
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

type Db = ReturnType<typeof createClient>;

// Booked or completed deals in a date span, with the signed agreements that hold
// their show times. Throws on any database error so the caller can stay safe.
async function loadShows(db: Db, range: { from: string; to: string }): Promise<{ deals: ShowRow[]; agreements: AgreementRow[] }> {
  const { data, error } = await db
    .from("deals")
    .select("id, event_date, event_time, arrival_time, location, venue_address")
    .in("stage", [...BOOKED_STAGES])
    .gte("event_date", range.from)
    .lte("event_date", range.to);
  if (error) throw error;
  const deals = (data || []) as ShowRow[];
  const ids = deals.map((d) => d.id).filter((id): id is string => typeof id === "string");
  if (ids.length === 0) return { deals, agreements: [] };
  const { data: agreementData, error: agreementError } = await db
    .from("signed_agreements")
    .select("deal_id, performance_time, event_start_time")
    .in("deal_id", ids);
  if (agreementError) throw agreementError;
  return { deals, agreements: (agreementData || []) as AgreementRow[] };
}

async function scarcity(): Promise<Response> {
  try {
    const today = todayPacific();
    const range = scarcityRange(today);
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { deals, agreements } = await loadShows(supabase, range);
    return respondMonth(scarcityMonth({ today, bookedDates: reservedDates(deals, agreements) }));
  } catch (err) {
    console.error("check-date-availability scarcity failed:", err);
    return respondMonth(null);
  }
}

// Reserved dates in the window around a reserved date, reduced at once to the
// nearest open ISO dates. Any failure gives an empty list, and the date is still
// reported as reserved.
async function alternatives(supabase: Db, date: unknown, today: ReturnType<typeof todayPacific>): Promise<string[]> {
  try {
    const range = alternateRange(date, today);
    if (!range) return [];
    const { deals, agreements } = await loadShows(supabase, range);
    return nearestOpenDates({ iso: date, today, bookedDates: reservedDates(deals, agreements) });
  } catch (err) {
    console.error("check-date-availability alternatives failed:", err);
    return [];
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return respond("invalid", 405);

  let date: unknown;
  let action: unknown;
  try {
    const body = await req.json();
    const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    date = fields.date;
    action = fields.action;
  } catch {
    return respond("invalid", 400);
  }

  if (action === "scarcity") return scarcity();

  const today = todayPacific();
  const pre = preLookupStatus(date, today);
  if (pre) return respond(pre);

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const iso = date as string;
    const { deals, agreements } = await loadShows(supabase, { from: iso, to: iso });
    const shows = showsByDate(deals, agreements).get(iso) ?? [];
    const reservation = dateReservation(shows);
    const status = availabilityStatus({ iso, today, bookedCount: reservation.reserved ? 1 : 0 });
    if (status !== "booked") return respond(status, 200, { earlyShow: reservation.earlyShowOnly });
    return respond(status, 200, { alternatives: await alternatives(supabase, date, today) });
  } catch (err) {
    console.error("check-date-availability lookup failed:", err);
    return respond("unknown", 500);
  }
});
