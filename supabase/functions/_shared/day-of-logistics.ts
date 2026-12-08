// Pure day-of logistics rules for the booked-client "Two weeks to go" email.
// Reads deals columns only; never signed_agreements arrival text.

/** Day-of logistics from the linked deal (deals columns only). */
export type DealLogistics = {
  arrival_time?: string | null;
  on_site_contact_name?: string | null;
  on_site_contact_phone?: string | null;
  parking_access?: string | null;
  venue_address?: string | null;
  /** invoice.venue or deal.location */
  venueName?: string | null;
};

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** deals.arrival_time as "5:45 PM", or null when not a confirmed clock time. */
export function clockArrival(v: unknown): string | null {
  const s = clean(v);
  if (!s) return null;
  if (/^(tba|tbd)$/i.test(s) || /30 minutes before show time/i.test(s)) return null;
  let m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m) {
    const h = Number(m[1]), min = Number(m[2]);
    if (h > 23 || min > 59) return null;
    return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
  }
  m = s.match(/^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/i);
  if (m) {
    const h = Number(m[1]), min = Number(m[2]);
    if (h < 1 || h > 12 || min > 59) return null;
    return `${h}:${m[2]} ${m[3].toUpperCase()}M`;
  }
  return null;
}

const VENUE_WORDS = /\b(the|hotel|resort|restaurant|club|dining|cafe|theatre|theater|hall|center|centre|venue|garden|loews|hilton|marriott|tiki|evergreen)\b/i;
const hasStreetNumber = (s: string) => /\b\d+[a-z]?\s+[A-Za-z]/i.test(s);

/** True when a venue string is only a city (or empty / TBD) and needs a real address. */
export function isCityOnlyVenue(v: unknown): boolean {
  const s = clean(v);
  if (!s) return true;
  if (/\btbd\b/i.test(s)) return true;
  if (hasStreetNumber(s)) return false;
  if (VENUE_WORDS.test(s)) return false;
  if (/^[A-Za-z .'-]+,\s*[A-Za-z .]+$/.test(s)) return true;
  const words = s.split(/\s+/).filter(Boolean);
  return words.length <= 3;
}

/** The venue we can confirm back to the client, or null when we must ask. */
export function confirmableVenue(l: DealLogistics | null | undefined): string | null {
  const addr = clean(l?.venue_address);
  if (addr) return addr;
  const name = clean(l?.venueName);
  if (name && !isCityOnlyVenue(name)) return name;
  return null;
}

/** Plain-text logistics paragraph for the "Two weeks to go" email. */
export function twoWeeksLogisticsText(l: DealLogistics | null | undefined): string {
  const arrival = clockArrival(l?.arrival_time);
  const contact = clean(l?.on_site_contact_name);
  const phone = clean(l?.on_site_contact_phone);
  const venue = confirmableVenue(l);
  const parking = clean(l?.parking_access);

  if (!arrival && !contact && !venue && !parking) {
    return "To make the evening seamless, could you send me a few details: what time I should arrive, who my contact on site will be (name and phone), the full venue address, and any notes on parking or load-in?";
  }

  const known: string[] = [];
  if (arrival) known.push(`I'll plan to arrive at ${arrival}.`);
  if (contact) known.push(`${contact} will be my contact on site${phone ? `, and I have ${phone} if I need to reach them` : ""}.`);
  if (venue) known.push(`I'll head to ${venue}.`);
  if (parking) known.push(`For parking and load-in, I'll use ${parking}.`);

  if (arrival && contact && venue && parking) {
    return `${known.join(" ")} Please reply only if anything has changed.`;
  }

  const asks: string[] = [];
  if (!arrival) asks.push("what time I should arrive");
  if (!contact) asks.push("who my contact on site will be that evening (name and phone)");
  if (!venue) asks.push("the full venue address");
  const askParking = !parking;
  const join = (a: string[]) =>
    a.length === 1 ? a[0] : `${a.slice(0, -1).join(", ")}, and ${a[a.length - 1]}`;

  let ask: string;
  if (askParking && asks.length && venue && hasStreetNumber(venue)) {
    ask = `Could you send me ${join(asks)}? Any notes on parking or load-in would also help.`;
  } else {
    if (askParking) asks.push("any notes on parking or load-in");
    ask = `Could you send me ${join(asks)}?`;
  }
  return `${known.join(" ")} ${ask}`;
}


/* ---------------- Day-of details the client gives at signing (template v2) ---------------- */

/** The four optional answers from the v2 sign form, already cleaned. */
export type DayOfDetails = {
  /** "HH:MM", 24 hour, or null. */
  arrival_time: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  parking_notes: string | null;
};

export const DAY_OF_LIMITS = { contact_name: 120, contact_phone: 40, parking_notes: 500 } as const;

/** Shown under the three fields in the sign form. */
export const DAY_OF_SIGN_NOTE = "If you don't know yet, no problem. We'll confirm these two weeks before the show.";

/** Plain text only: tags, angle brackets and control characters removed, spaces collapsed, length capped. */
export function cleanDayOfText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>]/g, " ")
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return s || null;
}

/** A clock time as "HH:MM" (24 hour), from "17:45", "17:45:00" or "5:45 pm". Anything else is null. */
export function dayOfArrival24(v: unknown): string | null {
  const s = clean(v);
  let m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m) {
    const h = Number(m[1]), min = Number(m[2]);
    return h > 23 || min > 59 ? null : `${String(h).padStart(2, "0")}:${m[2]}`;
  }
  m = s.match(/^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/i);
  if (m) {
    const h = Number(m[1]), min = Number(m[2]);
    if (h < 1 || h > 12 || min > 59) return null;
    const h24 = (h % 12) + (m[3].toLowerCase() === "p" ? 12 : 0);
    return `${String(h24).padStart(2, "0")}:${m[2]}`;
  }
  return null;
}

/** Clean whatever the sign form posted. Never throws; anything unusable becomes null. */
export function sanitizeDayOfDetails(raw: unknown): DayOfDetails {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    arrival_time: dayOfArrival24(r.arrival_time),
    contact_name: cleanDayOfText(r.contact_name, DAY_OF_LIMITS.contact_name),
    contact_phone: cleanDayOfText(r.contact_phone, DAY_OF_LIMITS.contact_phone),
    parking_notes: cleanDayOfText(r.parking_notes, DAY_OF_LIMITS.parking_notes),
  };
}

export const hasDayOfDetails = (d: DayOfDetails | null | undefined): boolean =>
  !!d && !!(d.arrival_time || d.contact_name || d.contact_phone || d.parking_notes);

/** The signed_agreements columns that keep the client's own answers. */
export function dayOfAgreementColumns(d: DayOfDetails): Record<string, string | null> {
  return {
    day_of_arrival_time: d.arrival_time,
    day_of_contact_name: d.contact_name,
    day_of_contact_phone: d.contact_phone,
    day_of_parking_notes: d.parking_notes,
  };
}

/** Read the client's answers back off a signed_agreements row. */
export function dayOfFromAgreement(row: Record<string, unknown> | null | undefined): DayOfDetails {
  return sanitizeDayOfDetails({
    arrival_time: row?.day_of_arrival_time,
    contact_name: row?.day_of_contact_name,
    contact_phone: row?.day_of_contact_phone,
    parking_notes: row?.day_of_parking_notes,
  });
}

/**
 * The deal columns to fill from the client's answers. Only an EMPTY deal field
 * is filled: a blank answer never clears anything, and a value already on the
 * deal is never replaced (the client's own answer stays on the agreement).
 */
export function dealLogisticsFill(
  deal: DealLogistics | null | undefined,
  d: DayOfDetails,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (d.arrival_time && !clean(deal?.arrival_time)) out.arrival_time = d.arrival_time;
  if (d.contact_name && !clean(deal?.on_site_contact_name)) out.on_site_contact_name = d.contact_name;
  if (d.contact_phone && !clean(deal?.on_site_contact_phone)) out.on_site_contact_phone = d.contact_phone;
  if (d.parking_notes && !clean(deal?.parking_access)) out.parking_access = d.parking_notes;
  return out;
}

/** Deal logistics with the client's signing answers filling only the gaps. */
export function mergeDayOfLogistics(
  deal: DealLogistics | null | undefined,
  d: DayOfDetails | null | undefined,
): DealLogistics {
  const base: DealLogistics = { ...(deal || {}) };
  if (!d) return base;
  return { ...base, ...dealLogisticsFill(base, d) };
}

const contactLine = (name: string | null, phone: string | null) => [name, phone].filter(Boolean).join(", ");

/** Labeled plain-text lines, only for the answers that were given. */
export function dayOfDetailLines(d: DayOfDetails): string[] {
  const lines: string[] = [];
  const arrival = clockArrival(d.arrival_time);
  if (arrival) lines.push(`Arrival or load-in time: ${arrival}`);
  const contact = contactLine(d.contact_name, d.contact_phone);
  if (contact) lines.push(`On-site contact: ${contact}`);
  if (d.parking_notes) lines.push(`Parking or load-in notes: ${d.parking_notes}`);
  return lines;
}

/** The block in Scott's signing alert. "" when the client left everything blank. */
export function ownerDayOfDetailsBlock(d: DayOfDetails | null | undefined): string {
  if (!d || !hasDayOfDetails(d)) return "";
  return `--- DAY-OF DETAILS FROM THE CLIENT ---\n${dayOfDetailLines(d).join("\n")}\n--- END DAY-OF DETAILS ---\n`;
}

/**
 * Template v2 only: the day-of part of the "Two weeks to go" email, as
 * paragraphs of lines. With details on file they are shown back and the client
 * is asked to confirm or correct them by replying; with none, they are asked
 * for. The caller escapes every line.
 */
export function twoWeeksDayOfParagraphsV2(l: DealLogistics | null | undefined): string[][] {
  const arrival = clockArrival(l?.arrival_time);
  const contact = clean(l?.on_site_contact_name);
  const phone = clean(l?.on_site_contact_phone);
  const parking = clean(l?.parking_access);
  const venue = confirmableVenue(l);
  const join = (a: string[]) =>
    a.length === 1 ? a[0] : a.length === 2 ? `${a[0]} and ${a[1]}` : `${a.slice(0, -1).join(", ")}, and ${a[a.length - 1]}`;

  if (!arrival && !contact && !phone && !parking) {
    const asks = [
      "your arrival or load-in time",
      "the name and phone number of my on-site contact",
      "any parking or load-in notes",
    ];
    if (!venue) asks.push("the full venue address");
    return [[`To make the evening seamless, could you reply with a few day-of details: ${join(asks)}?`]];
  }

  const shown = ["Here are the day-of details I have for your event:"];
  if (arrival) shown.push(`Arrival or load-in time: ${arrival}`);
  if (contact || phone) shown.push(`On-site contact: ${contactLine(contact || null, phone || null)}`);
  if (parking) shown.push(`Parking or load-in notes: ${parking}`);
  if (venue) shown.push(`Venue: ${venue}`);

  const missing: string[] = [];
  if (!arrival) missing.push("your arrival or load-in time");
  if (!contact && !phone) missing.push("the name and phone number of my on-site contact");
  else if (!contact) missing.push("the name of my on-site contact");
  else if (!phone) missing.push("a phone number for my on-site contact");
  if (!parking) missing.push("any parking or load-in notes");
  if (!venue) missing.push("the full venue address");

  const confirm = "Could you reply to confirm these are right, or send me any corrections?";
  return [shown, [missing.length ? `${confirm} Could you also send me ${join(missing)}?` : confirm]];
}
