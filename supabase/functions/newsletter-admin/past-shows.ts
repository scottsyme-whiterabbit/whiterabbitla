/** Read-only, paginated Today reminder. The cutoff is the Today action's LA date. */
export async function getPastBookedShows(supabase: any, today: string) {
  const rows = [];
  for (;;) {
    const { data, error } = await supabase.from("deals")
      .select("id, contact_name, contact_email, event_type, event_date, location")
      .eq("stage", "booked").lt("event_date", today)
      .order("event_date", { ascending: true }).order("id", { ascending: true })
      .range(rows.length, rows.length + 999);
    if (error) throw new Error(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
  }
}