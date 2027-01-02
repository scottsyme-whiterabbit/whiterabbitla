import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { freeMessage } from "../../supabase/functions/_shared/personal-reply";

// Never reach a real backend: every function call goes to this mock.
const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));

const quizState = { isOpen: true, closeQuiz: vi.fn(), defaultSource: "", prefill: null as null | Record<string, string> };
vi.mock("@/contexts/BookingQuizContext", () => ({ useBookingQuiz: () => quizState }));

const track = vi.fn();
vi.mock("@/lib/posthog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/posthog")>();
  return { ...actual, track: (...args: unknown[]) => track(...args) };
});
vi.mock("@/lib/analytics", () => ({ trackQuizComplete: vi.fn(), trackFormSubmit: vi.fn(), trackQuizStart: vi.fn() }));
const toast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

// Render framer-motion as plain elements so step changes are immediate in jsdom.
vi.mock("framer-motion", () => {
  const strip = ({ initial, animate, exit, transition, ...rest }: Record<string, unknown>) => rest;
  const cache = new Map<string, unknown>();
  const motion = new Proxy({}, {
    get: (_t, tag: string) => {
      if (!cache.has(tag)) cache.set(tag, React.forwardRef((props: Record<string, unknown>, ref) => React.createElement(tag, { ...strip(props), ref })));
      return cache.get(tag);
    },
  });
  return { motion, AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</> };
});

import BookingQuiz from "@/components/BookingQuiz";

// Small DOM helpers in the same style as the other screen tests (createRoot + act).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let host: HTMLDivElement | undefined;
function render(element: React.ReactNode) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root?.render(element));
  return { container: host };
}
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
});

const norm = (s: string | null) => (s || "").replace(/\s+/g, " ").trim();
const matches = (text: string, want: string | RegExp) => (typeof want === "string" ? text === want : want.test(text));

function queryText(want: string | RegExp): HTMLElement | null {
  const all = Array.from(document.body.querySelectorAll<HTMLElement>("*")).filter((el) => matches(norm(el.textContent), want));
  // The deepest element whose text matches.
  return all.find((el) => !all.some((other) => other !== el && el.contains(other))) || null;
}
function getText(want: string | RegExp): HTMLElement {
  const el = queryText(want);
  if (!el) throw new Error(`text not found: ${want}`);
  return el;
}
function queryButton(name: string | RegExp): HTMLButtonElement | null {
  return Array.from(document.body.querySelectorAll("button")).find((b) => matches(norm(b.getAttribute("aria-label") || b.textContent), name)) || null;
}
function getButton(name: string | RegExp): HTMLButtonElement {
  const b = queryButton(name);
  if (!b) throw new Error(`button not found: ${name}`);
  return b;
}
function getLabel(label: string): HTMLInputElement {
  const byAria = document.body.querySelector<HTMLInputElement>(`[aria-label="${label}"]`);
  if (byAria) return byAria;
  const l = Array.from(document.body.querySelectorAll("label")).find((x) => norm(x.textContent) === label);
  const el = l?.htmlFor ? document.getElementById(l.htmlFor) : null;
  if (!el) throw new Error(`field not found: ${label}`);
  return el as HTMLInputElement;
}
function getTestId(id: string): HTMLElement {
  const el = document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!el) throw new Error(`test id not found: ${id}`);
  return el;
}
const queryTestId = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const CONFIRM_LINE = "Scott will confirm personally.";
function setValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function click(el: HTMLElement) {
  act(() => el.click());
}
async function waitFor<T>(fn: () => T, timeout = 1500): Promise<T> {
  const start = Date.now();
  for (;;) {
    try {
      return fn();
    } catch (err) {
      if (Date.now() - start > timeout) throw err;
      await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    }
  }
}

type Availability = { data: unknown; error: unknown } | Error;
function mockBackend(availability: Availability, scarcity: Availability = { data: { month: null }, error: null }) {
  invoke.mockImplementation(async (name: string, options?: { body?: Record<string, unknown> }) => {
    if (name === "check-date-availability" && options?.body?.action === "scarcity") {
      if (scarcity instanceof Error) throw scarcity;
      return scarcity;
    }
    if (name === "check-date-availability") {
      if (availability instanceof Error) throw availability;
      return availability;
    }
    if (name === "send-inquiry") return { data: { ok: true }, error: null };
    throw new Error(`unexpected function ${name}`);
  });
}

const sendInquiryBody = () => {
  const call = invoke.mock.calls.find(([name]) => name === "send-inquiry");
  return call?.[1]?.body as Record<string, unknown>;
};

async function chooseDateAndCheck(iso = "2026-12-12") {
  setValue(getLabel("Event date"), iso);
  click(getButton("Check availability"));
  await waitFor(() => expect(invoke).toHaveBeenCalledWith("check-date-availability", { body: { date: iso } }));
  await waitFor(() => { if (queryText("Checking...")) throw new Error("still checking"); });
}

// Option cards carry a short description under the label, so match on how the text starts.
const startsWith = (label: string) => new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`);

async function finishQuiz(eventLabel: string, guestLabel: string, clientLabel = "Individual") {
  click(await waitFor(() => getButton(eventLabel)));
  expect(await waitFor(() => getText("Which best describes you?"))).toBeInTheDocument();
  click(getButton(startsWith(clientLabel)));
  click(await waitFor(() => getButton(guestLabel)));
  const location = await waitFor(() => getLabel("Event location"));
  setValue(location, "Pasadena");
  click(getButton("Continue"));
  expect(getText("Where should I send your proposal?")).toBeInTheDocument();
  setValue(getLabel("Name"), "Ana Test");
  setValue(getLabel("Email"), "ana@example.com");
  setValue(getLabel("Phone"), "310 555 0100");
  click(getButton("Send Inquiry"));
  await waitFor(() => { getText("Thank you."); getText("Scott will be in touch soon. We've sent you an email with next steps."); return getText("Thank you."); });
}

beforeEach(() => {
  invoke.mockReset();
  track.mockReset();
  toast.mockReset();
  quizState.defaultSource = "";
  quizState.prefill = null;
});

describe("BookingQuiz date first flow", () => {
  it("first screen shows the heading, one date field, Check availability and the option to continue without a date", () => {
    const { container } = render(<BookingQuiz />);
    expect(getText("Check your date")).toBeInTheDocument();
    const inputs = container.querySelectorAll("input");
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toHaveAttribute("type", "date");
    expect(queryText(/Step \d of 6/)).toBeNull();
    expect(queryButton(/Back/)).toBeNull();
    const check = getButton("Check availability");
    expect(check).toBeDisabled();
    setValue(getLabel("Event date"), "2026-12-12");
    expect(check).toBeEnabled();
    expect(track).toHaveBeenCalledWith("quiz_step_viewed", { step_number: 1, step_name: "check_date" });
  });

  it("open answer names the date and offers Continue", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    expect(await waitFor(() => getText("December 12 appears open."))).toBeInTheDocument();
    expect(getTestId("quiz-confirm-line")).toHaveTextContent(CONFIRM_LINE);
    click(getButton("Continue"));
    expect(getText("Step 2 of 6")).toBeInTheDocument();
    expect(getTestId("quiz-date-line")).toHaveTextContent(/^December 12$/);
  });

  it("an open date held only by an earlier show says evening show, still asks for Scott's confirmation, and never calls it booked", async () => {
    mockBackend({ data: { status: "open", earlyShow: true }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck("2026-12-15");
    expect(await waitFor(() => getText("There is already a show earlier that day. An evening performance may still work."))).toBeInTheDocument();
    expect(getTestId("quiz-confirm-line")).toHaveTextContent(CONFIRM_LINE);
    expect(queryText(/already has a reservation/)).toBeNull();
    expect(queryTestId("quiz-alternates")).toBeNull();
    expect(queryText(/guarantee|secured|confirmed booking/i)).toBeNull();
    click(getButton("Continue"));
    await finishQuiz("Wedding", "30 to 75", "Event Planner");
    const body = sendInquiryBody();
    expect(body.date).toBe("2026-12-15");
    const lines = (body.message as string).split("\n");
    expect(lines[0]).toBe("Date Note: Earlier show that day ends by 5 PM; evening open.");
    expect(body.message as string).not.toMatch(/has a reservation/);
    expect(freeMessage(body.message as string)).toBe("");
  });

  it("an open date with no early show flag has no Date Note and the plain open wording", async () => {
    mockBackend({ data: { status: "open", earlyShow: false }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    expect(await waitFor(() => getText("December 12 appears open."))).toBeInTheDocument();
    expect(queryText(/show earlier that day/)).toBeNull();
  });

  it("an early show flag is ignored on a reserved date", async () => {
    mockBackend({ data: { status: "booked", earlyShow: true, alternatives: ["2026-12-18"] }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck("2026-12-05");
    expect(await waitFor(() => getText("December 5 already has a reservation."))).toBeInTheDocument();
    expect(queryText(/show earlier that day/)).toBeNull();
  });

  it("changing the date clears an early show answer", async () => {
    mockBackend({ data: { status: "open", earlyShow: true }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck("2026-12-15");
    await waitFor(() => getText(/show earlier that day/));
    setValue(getLabel("Event date"), "2026-12-16");
    expect(queryText(/appears open/)).toBeNull();
  });

  it("changing the date clears the previous answer", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    await waitFor(() => getText(/appears open/));
    setValue(getLabel("Event date"), "2026-12-13");
    expect(queryText(/appears open/)).toBeNull();
    expect(queryTestId("quiz-confirm-line")).toBeNull();
    expect(getButton("Check availability")).toBeEnabled();
  });

  const ALTERNATES = ["2026-12-11", "2026-12-18", "2026-12-19"];
  const bookedWithAlternates = { data: { status: "booked", alternatives: ALTERNATES }, error: null };

  it("booked answer offers the nearest open dates and never asks for a time or claims the date is open", async () => {
    mockBackend(bookedWithAlternates);
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    expect(await waitFor(() => getText("December 12 already has a reservation."))).toBeInTheDocument();
    expect(getText("These nearby dates appear open.")).toBeInTheDocument();
    expect(queryText(/appears open\./)).toBeNull();
    expect(getTestId("quiz-confirm-line")).toHaveTextContent(CONFIRM_LINE);
    // No time field and no "not sure of the time" path in this version.
    expect(document.body.querySelector("input[type=time]")).toBeNull();
    expect(queryText(/Event time/)).toBeNull();
    expect(queryButton(/not sure of the time/)).toBeNull();
    expect(queryButton("Check this time")).toBeNull();
    const cards = Array.from(getTestId("quiz-alternates").querySelectorAll("button[aria-pressed]")).map((b) => norm(b.textContent));
    expect(cards).toEqual(["Friday, December 11", "Friday, December 18", "Saturday, December 19"]);
    expect(getButton("Continue with December 12 anyway")).toBeInTheDocument();
    // The date field is still the only input.
    expect(document.body.querySelectorAll("input")).toHaveLength(1);
  });

  it("picking a nearby date makes it the inquiry date and records the reserved original in the Date Note", async () => {
    mockBackend(bookedWithAlternates);
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Friday, December 18")));
    await waitFor(() => getText("Step 2 of 6"));
    expect(getTestId("quiz-date-line")).toHaveTextContent(/^December 18$/);
    await finishQuiz("Private Party", "Under 30");
    const body = sendInquiryBody();
    expect(body.date).toBe("2026-12-18");
    const lines = (body.message as string).split("\n");
    expect(lines[0]).toBe("Date Note: Date requested 2026-12-12 has a reservation. Visitor chose 2026-12-18 from the nearest open dates.");
    expect(lines[1]).toBe("Client Type: Individual");
    expect(freeMessage(body.message as string)).toBe("");
  });

  it("continuing with the original date keeps it and records that it has a reservation", async () => {
    mockBackend(bookedWithAlternates);
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue with December 12 anyway")));
    await waitFor(() => getText("Step 2 of 6"));
    expect(getTestId("quiz-date-line")).toHaveTextContent("December 12. I'll check the timing and confirm.");
    await finishQuiz("Corporate Event", "30 to 75", "Corporate / Brand");
    const body = sendInquiryBody();
    expect(body.date).toBe("2026-12-12");
    expect(body.eventType).toBe("Corporate Event");
    expect(body.eventTypeId).toBe("corporate");
    expect(body.guestCount).toBe("30 to 75");
    expect(body.clientType).toBe("corporate");
    expect((body.message as string).split("\n")).toEqual([
      "Date Note: Date requested 2026-12-12 has a reservation. Visitor kept this date.",
      "Client Type: Corporate / Brand",
      "Guest Count: 30 to 75",
      "Budget: Not specified",
      "Recommended: Corporate & Grand Event Experience",
      "",
      "No additional message.",
    ]);
    expect(freeMessage(body.message as string)).toBe("");
  });

  it("going Back from the inquiry returns to the reserved result with the picked date marked", async () => {
    mockBackend(bookedWithAlternates);
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Saturday, December 19")));
    await waitFor(() => getText("What's the occasion?"));
    click(getButton(/Back/));
    expect(getText("December 12 already has a reservation.")).toBeInTheDocument();
    expect(getButton("Saturday, December 19")).toHaveAttribute("aria-pressed", "true");
    expect(getButton("Friday, December 11")).toHaveAttribute("aria-pressed", "false");
    expect((getLabel("Event date") as HTMLInputElement).value).toBe("2026-12-12");
  });

  it("changing the date after a reserved answer clears the nearby dates and the pick", async () => {
    mockBackend(bookedWithAlternates);
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    await waitFor(() => getTestId("quiz-alternates"));
    setValue(getLabel("Event date"), "2026-12-14");
    expect(queryTestId("quiz-alternates")).toBeNull();
    expect(queryText(/already has a reservation/)).toBeNull();
    expect(getButton("Check availability")).toBeEnabled();
  });

  it("with no nearby open dates it says so plainly and offers Continue with the original date", async () => {
    mockBackend({ data: { status: "booked", alternatives: [] }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    expect(await waitFor(() => getText(
      "December 12 already has a reservation. Share a few details and Scott will see whether two shows can work.",
    ))).toBeInTheDocument();
    expect(queryTestId("quiz-alternates")).toBeNull();
    expect(document.body.querySelector("input[type=time]")).toBeNull();
    click(getButton("Continue"));
    expect(getText("Step 2 of 6")).toBeInTheDocument();
    await finishQuiz("Private Party", "Under 30");
    const lines = (sendInquiryBody().message as string).split("\n");
    expect(lines[0]).toBe("Date Note: Date requested 2026-12-12 has a reservation. Visitor kept this date.");
  });

  it("ignores anything in the nearby list that is not a different real ISO date, and shows at most three", async () => {
    mockBackend({ data: { status: "booked", alternatives: ["2026-12-12", "nope", "2026-13-01", "2026-12-11", "2026-12-11", "2026-12-18", "2026-12-19", "2026-12-20"] }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    await waitFor(() => getTestId("quiz-alternates"));
    const cards = Array.from(getTestId("quiz-alternates").querySelectorAll("button[aria-pressed]")).map((b) => norm(b.textContent));
    expect(cards).toEqual(["Friday, December 11", "Friday, December 18", "Saturday, December 19"]);
  });

  it("a nearby list on an open answer is ignored", async () => {
    mockBackend({ data: { status: "open", alternatives: ["2026-12-11"] }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    await waitFor(() => getText("December 12 appears open."));
    expect(queryTestId("quiz-alternates")).toBeNull();
  });

  it("past and invalid answers ask for a date from today onward", async () => {
    mockBackend({ data: { status: "past" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck("2026-01-02");
    expect(await waitFor(() => getText("Please choose a date from today onward."))).toBeInTheDocument();
    expect(getButton("Check availability")).toBeInTheDocument();
    expect(queryTestId("quiz-confirm-line")).toBeNull();
  });

  it("shows the scarcity line under the date field when a month comes back, before and after checking", async () => {
    mockBackend({ data: { status: "open" }, error: null }, { data: { month: "December" }, error: null });
    render(<BookingQuiz />);
    expect(invoke).toHaveBeenCalledWith("check-date-availability", { body: { action: "scarcity" } });
    await waitFor(() => expect(getTestId("quiz-scarcity-line")).toHaveTextContent(/^Limited dates left in December\.$/));
    await chooseDateAndCheck();
    await waitFor(() => getText("December 12 appears open."));
    expect(getTestId("quiz-scarcity-line")).toBeInTheDocument();
    expect(invoke.mock.calls.filter(([, o]) => o?.body?.action === "scarcity")).toHaveLength(1);
    click(getButton("Continue"));
    expect(queryTestId("quiz-scarcity-line")).toBeNull();
  });

  it.each([
    ["no month qualifies", { data: { month: null }, error: null }],
    ["the call fails", new Error("network")],
    ["the server errors", { data: { month: "December" }, error: new Error("500") }],
  ])("hides the scarcity line when %s", async (_label, scarcity) => {
    mockBackend({ data: { status: "open" }, error: null }, scarcity as Availability);
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    await waitFor(() => getText("December 12 appears open."));
    expect(queryTestId("quiz-scarcity-line")).toBeNull();
  });

  it.each([
    ["a server error", { data: { status: "unknown" }, error: new Error("500") }],
    ["a failed request", new Error("network")],
    ["an unexpected answer", { data: { status: "maybe" }, error: null }],
  ])("after %s it continues without claiming anything about availability", async (_label, answer) => {
    mockBackend(answer as Availability);
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    expect(await waitFor(() => getText("Thank you. Let's start with a few details, and Scott will confirm your date personally."))).toBeInTheDocument();
    expect(queryText(/appears open/)).toBeNull();
    expect(queryText(/reservation/)).toBeNull();
    expect(queryTestId("quiz-confirm-line")).toBeNull();
    click(getButton("Continue"));
    expect(getText("Step 2 of 6")).toBeInTheDocument();
  });

  it("occasion, client type and guest cards auto advance, and Back then Continue works without re-tapping", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue")));
    expect(queryButton("Continue")).toBeNull();
    click(getButton("Wedding"));
    await waitFor(() => getText("Which best describes you?"));
    click(getButton(startsWith("Wedding Planner")));
    await waitFor(() => getText("How many guests?"));
    click(getButton(/Back/));
    expect(getText("Which best describes you?")).toBeInTheDocument();
    click(getButton("Continue"));
    expect(getText("How many guests?")).toBeInTheDocument();
    expect(document.body.querySelector("input[type=number]")).toBeNull();
  });

  it("Which best describes you? is the second question, after the occasion, with the original four options", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue")));
    expect(getText("What's the occasion?")).toBeInTheDocument();
    expect(getText("Step 2 of 6")).toBeInTheDocument();
    click(getButton("Private Party"));
    expect(await waitFor(() => getText("Which best describes you?"))).toBeInTheDocument();
    expect(getText("Step 3 of 6")).toBeInTheDocument();
    expect(getText("This helps us tailor the experience.")).toBeInTheDocument();
    const options = Array.from(document.body.querySelectorAll("button[aria-pressed]")).map((b) => norm(b.textContent));
    expect(options).toEqual([
      "Corporate / BrandPlanning on behalf of a company or brand",
      "Event PlannerProfessional planner booking for a client",
      "Wedding PlannerCoordinating a wedding celebration",
      "IndividualPlanning my own private event",
    ]);
    click(getButton(startsWith("Event Planner")));
    await waitFor(() => getText("How many guests?"));
    expect(getText("Step 4 of 6")).toBeInTheDocument();
  });

  it.each([
    ["Corporate / Brand", "corporate"],
    ["Event Planner", "event_planner"],
    ["Wedding Planner", "wedding_planner"],
    ["Individual", "individual"],
  ])("tags the inquiry with the chosen client type: %s", async (label, id) => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue")));
    await finishQuiz("Private Party", "Under 30", label);
    const body = sendInquiryBody();
    expect(body.clientType).toBe(id);
    expect((body.message as string).split("\n")[0]).toBe(`Client Type: ${label}`);
  });

  it("open path payload has no Date Note and carries the chosen client type", async () => {
    quizState.defaultSource = "Instagram";
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue")));
    await finishQuiz("Wedding", "75 to 150");
    const body = sendInquiryBody();
    expect(body.date).toBe("2026-12-12");
    expect(body.eventType).toBe("Wedding");
    expect(body.eventTypeId).toBe("wedding");
    expect(body.guestCount).toBe("75 to 150");
    expect(body.clientType).toBe("individual");
    expect(body.budget).toBeNull();
    const message = body.message as string;
    expect(message.trim().length).toBeGreaterThan(0);
    expect(message).not.toMatch(/Date Note/);
    expect(message).not.toMatch(/\(Wedding\)|\(Corporate\)/);
    expect(message.split("\n")[0]).toBe("Client Type: Individual");
    expect(message).toContain("How They Found Us: Instagram");
    expect(message).not.toContain("How They Found Us: Not specified");
  });

  it("send inquiry stays disabled until name, a valid email and phone are filled", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue")));
    click(getButton("Wedding"));
    click(await waitFor(() => getButton(startsWith("Wedding Planner"))));
    click(await waitFor(() => getButton("Under 30")));
    setValue(await waitFor(() => getLabel("Event location")), "LA");
    click(getButton("Continue"));
    const send = getButton("Send Inquiry");
    setValue(getLabel("Name"), "Ana");
    setValue(getLabel("Email"), "ana@");
    setValue(getLabel("Phone"), "310");
    expect(send).toBeDisabled();
    setValue(getLabel("Email"), "ana@example.com");
    expect(send).toBeEnabled();
    expect(invoke.mock.calls.some(([n]) => n === "send-inquiry")).toBe(false);
  });

  it("reports PostHog step names 1 to 6 in order", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue")));
    await finishQuiz("Wedding", "Under 30");
    const viewed = track.mock.calls.filter(([e]) => e === "quiz_step_viewed").map(([, p]) => p);
    expect(viewed).toEqual([
      { step_number: 1, step_name: "check_date" },
      { step_number: 2, step_name: "event_type" },
      { step_number: 3, step_name: "client_type" },
      { step_number: 4, step_name: "guest_count" },
      { step_number: 5, step_name: "location" },
      { step_number: 6, step_name: "contact_details" },
    ]);
    expect(queryText(/Want to lock in your date/)).toBeNull();
  });


  it("sends a clean Wedding event type and the quiz id, with no How They Found Us filler", async () => {
    mockBackend({ data: { status: "booked", alternatives: ["2026-12-11", "2026-12-18", "2026-12-19"] }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck("2026-12-05");
    click(await waitFor(() => getButton("Continue with December 5 anyway")));
    await finishQuiz("Wedding", "30 to 75", "Event Planner");
    const body = sendInquiryBody();
    expect(body.eventType).toBe("Wedding");
    expect(body.eventTypeId).toBe("wedding");
    expect(body.guestCount).toBe("30 to 75");
    expect(body.clientType).toBe("event_planner");
    expect(body.date).toBe("2026-12-05");
    const message = body.message as string;
    expect(message).toContain("Date Note: Date requested 2026-12-05 has a reservation. Visitor kept this date.");
    expect(message).not.toContain("How They Found Us");
    expect(message).not.toMatch(/Wedding \(Wedding\)/);
  });

  it("thank-you screen says Thank you. and that Scott will be in touch soon", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck();
    click(await waitFor(() => getButton("Continue")));
    await finishQuiz("Wedding", "Under 30");
    expect(getText("Thank you.")).toBeInTheDocument();
    expect(getText("Scott will be in touch soon. We've sent you an email with next steps.")).toBeInTheDocument();
    expect(queryText(/You're All Set/)).toBeNull();
    expect(queryText(/personalized plan/)).toBeNull();
    expect(queryText(/always within a day/)).toBeNull();
  });

  it("continues without a date and submits a null date with a clear note", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    const option = getButton("I haven't chosen a date yet");
    expect(option).toHaveAttribute("type", "button");
    expect(getLabel("Event date").nextElementSibling).toBe(option);
    click(option);
    expect(await waitFor(() => getText("What's the occasion?"))).toBeInTheDocument();
    expect(getTestId("quiz-date-line")).toHaveTextContent("Date not chosen yet");
    expect(invoke.mock.calls.some(([name, options]) => name === "check-date-availability" && options?.body?.date)).toBe(false);
    await finishQuiz("Wedding", "75 to 150");
    const body = sendInquiryBody();
    expect(body.date).toBeNull();
    expect(body.dateNotChosen).toBe(true);
    expect((body.message as string).split("\n")[0]).toBe("Date Note: Date not chosen yet");
    expect(body.message as string).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(freeMessage(body.message as string)).not.toContain("Date not chosen yet");
  });

  it("clears a previously selected alternate date when the visitor chooses no date", async () => {
    mockBackend({ data: { status: "booked", alternatives: ["2027-03-11"] }, error: null });
    render(<BookingQuiz />);
    await chooseDateAndCheck("2027-03-10");
    click(await waitFor(() => getButton(startsWith("Thursday, March 11"))));
    await waitFor(() => getText("What's the occasion?"));
    click(getButton("Back"));
    click(getButton("I haven't chosen a date yet"));
    await waitFor(() => getText("What's the occasion?"));
    expect(getTestId("quiz-date-line")).toHaveTextContent("Date not chosen yet");
    await finishQuiz("Wedding", "75 to 150");
    const body = sendInquiryBody();
    expect(body.date).toBeNull();
    expect(body.dateNotChosen).toBe(true);
    expect(body.message as string).not.toContain("2027-03");
  });

  it("ignores a pending availability answer after the visitor continues without a date", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    const base = invoke.getMockImplementation()!;
    let resolveCheck: (value: unknown) => void = () => {};
    invoke.mockImplementation((name: string, options?: { body?: Record<string, unknown> }) => {
      if (name === "check-date-availability" && options?.body?.date) {
        return new Promise((resolve) => { resolveCheck = resolve; });
      }
      return base(name, options);
    });
    render(<BookingQuiz />);
    setValue(getLabel("Event date"), "2027-03-10");
    click(getButton("Check availability"));
    click(getButton("I haven't chosen a date yet"));
    await act(async () => { resolveCheck({ data: { status: "open", earlyShow: true }, error: null }); });
    click(getButton("Back"));
    expect(getLabel("Event date")).toHaveValue("");
    expect(queryText(/appears open/)).toBeNull();
    click(getButton("Continue"));
    expect(getTestId("quiz-date-line")).toHaveTextContent("Date not chosen yet");
    await finishQuiz("Wedding", "75 to 150");
    expect(sendInquiryBody().date).toBeNull();
  });

  it("lets the visitor go back and choose a date instead", async () => {
    mockBackend({ data: { status: "open" }, error: null });
    render(<BookingQuiz />);
    click(getButton("I haven't chosen a date yet"));
    await waitFor(() => getText("What's the occasion?"));
    click(getButton("Back"));
    await chooseDateAndCheck("2027-03-10");
    click(await waitFor(() => getButton("Continue")));
    expect(getTestId("quiz-date-line")).toHaveTextContent("March 10");
    await finishQuiz("Wedding", "75 to 150");
    const body = sendInquiryBody();
    expect(body.date).toBe("2027-03-10");
    expect(body).not.toHaveProperty("dateNotChosen");
    expect(body.message as string).not.toContain("Date Note");
  });

});
