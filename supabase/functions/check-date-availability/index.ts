// Public, read-only "Check your date" answer for the booking quiz.
// POST { date: "YYYY-MM-DD" } returns only { status }. It counts deals on that
// date in a booked stage and never selects or returns any client data.
// When the date is reserved it also returns { alternatives }: up to 3 nearby
// ISO dates with no booked deal on them, and nothing else about any booking.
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

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const respond = (status: string, httpStatus = 200, alternatives?: string[]) =>
  new Response(JSON.stringify(alternatives ? { status, alternatives } : { status }), {
    status: httpStatus,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const respondMonth = (month: string | null) =>
  new Response(JSON.stringify({ month }), {
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

async function scarcity(): Promise<Response> {
  try {
    const today = todayPacific();
    const { from, to } = scarcityRange(today);
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { data, error } = await supabase
      .from("deals")
      .select("event_date")
      .in("stage", [...BOOKED_STAGES])
      .gte("event_date", from)
      .lte("event_date", to);
    if (error) throw error;
    return respondMonth(scarcityMonth({ today, bookedDates: (data || []).map((r) => r.event_date) }));
  } catch (err) {
    console.error("check-date-availability scarcity failed:", err);
    return respondMonth(null);
  }
}

// Booked or completed event dates in the window around a reserved date, reduced
// at once to the nearest open ISO dates. Any failure gives an empty list, and
// the date is still reported as reserved.
async function alternatives(
  supabase: ReturnType<typeof createClient>,
  date: unknown,
  today: ReturnType<typeof todayPacific>,
): Promise<string[]> {
  try {
    const range = alternateRange(date, today);
    if (!range) return [];
    const { data, error } = await supabase
      .from("deals")
      .select("event_date")
      .in("stage", [...BOOKED_STAGES])
      .gte("event_date", range.from)
      .lte("event_date", range.to);
    if (error) throw error;
    return nearestOpenDates({ iso: date, today, bookedDates: (data || []).map((r: { event_date: unknown }) => r.event_date) });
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
    const { count, error } = await supabase
      .from("deals")
      .select("id", { count: "exact", head: true })
      .eq("event_date", date as string)
      .in("stage", [...BOOKED_STAGES]);
    if (error) throw error;
    const status = availabilityStatus({ iso: date, today, bookedCount: count || 0 });
    if (status !== "booked") return respond(status);
    return respond(status, 200, await alternatives(supabase, date, today));
  } catch (err) {
    console.error("check-date-availability lookup failed:", err);
    return respond("unknown", 500);
  }
});