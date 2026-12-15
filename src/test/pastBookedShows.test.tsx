import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { getPastBookedShows } from "../../supabase/functions/newsletter-admin/past-shows";
import TodayTab from "@/components/TodayTab";

const { openClient } = vi.hoisted(() => ({ openClient: vi.fn() }));
vi.mock("@/components/admin/ClientFileContext", () => ({ useClientFile: () => openClient }));
vi.mock("@/components/admin/PersonalReplyHelper", () => ({ callPersonalReply: vi.fn().mockResolvedValue({ items: [] }), PERSONAL_REPLY_SENT_EVENT: "test-reply" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } } }));
vi.mock("@/lib/adminAuth", () => ({ getAdminPassword: () => "test-only" }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let host: HTMLDivElement | undefined;
async function renderToday() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<TodayTab storedPassword="test-only" />));
  return host;
}
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = undefined; host = undefined; vi.unstubAllGlobals(); vi.clearAllMocks(); });

const rows = [
  { id: "old", contact_name: "Example Client One", contact_email: "one@example.com", event_date: "2026-12-05", location: "Example Hall" },
  { id: "recent", contact_name: "Example Client Two", contact_email: "two@example.com", event_date: "2026-12-11", location: "Example Hotel" },
];

describe("past booked show query", () => {
  it("reads only past booked shows, oldest first, continuing even when the server returns short pages", async () => {
    const cutoff = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date("2026-12-15T01:18:00Z"));
    expect(cutoff).toBe("2026-12-14");
    const all = [...rows, { ...rows[0], id: "today", event_date: cutoff }, { ...rows[0], id: "future", event_date: "2026-12-16" }, { ...rows[0], id: "completed", stage: "completed" }, { ...rows[0], id: "undated", event_date: null }];
    const matching = all.filter(r => ("stage" in r ? r.stage : "booked") === "booked" && r.event_date && r.event_date < cutoff);
    const query: any = {};
    for (const method of ["select", "eq", "lt", "order"]) query[method] = vi.fn().mockReturnValue(query);
    query.range = vi.fn(async (offset: number) => ({ data: matching.slice(offset, offset + 1), error: null }));
    const db = { from: vi.fn().mockReturnValue(query) };
    expect(await getPastBookedShows(db, cutoff)).toEqual(rows);
    expect(db.from).toHaveBeenCalledWith("deals");
    expect(query.eq).toHaveBeenCalledWith("stage", "booked");
    expect(query.lt).toHaveBeenCalledWith("event_date", "2026-12-14");
    expect(query.order.mock.calls).toEqual(Array(3).fill([["event_date", { ascending: true }], ["id", { ascending: true }]]).flat());
    expect(query.range.mock.calls).toEqual([[0, 999], [1, 1000], [2, 1001]]);
  });

  it("reports a failed read instead of silently presenting an incomplete list", async () => {
    const query: any = {};
    for (const method of ["select", "eq", "lt", "order"]) query[method] = () => query;
    query.range = async () => ({ error: { message: "Read failed" } });
    await expect(getPastBookedShows({ from: () => query }, "2026-12-14")).rejects.toThrow("Read failed");
  });
});

function mockToday(past_shows?: typeof rows) {
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const action = JSON.parse(init.body as string).action;
    return { ok: true, json: async () => action === "get_today" ? { today: "2026-12-14", past_shows } : { waiting: [] } };
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Today past shows reminder", () => {
  it("opens the existing client file by click and keyboard without a stage change or send", async () => {
    const fetchMock = mockToday(rows);
    const page = await renderToday();
    const section = Array.from(page.querySelectorAll("section")).find(s => s.querySelector("h2")?.textContent?.startsWith("Past shows to mark complete"));
    expect(section).toBeDefined();
    expect(section).toHaveTextContent("Sat 5 Dec · Example Hall");
    expect(section).toHaveTextContent("Fri 11 Dec · Example Hotel");
    const buttons = section!.querySelectorAll<HTMLElement>('[role="button"]');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toHaveTextContent("Example Client One");
    const first = buttons[0];
    act(() => {
      first.click();
      first.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      first.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    });
    expect(openClient).toHaveBeenCalledTimes(3);
    expect(openClient).toHaveBeenCalledWith({ email: "one@example.com", name: "Example Client One", dealId: "old", folder: null });
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body as string).action)).toEqual(["list", "get_today"]);
  });

  it.each([{ pastShows: [] }, { pastShows: undefined }])("hides the section for empty or older responses ($pastShows)", async ({ pastShows }) => {
    const fetchMock = mockToday(pastShows);
    const page = await renderToday();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(page.querySelector('[aria-label="Refresh"]')).not.toBeDisabled();
    expect(page).not.toHaveTextContent("Past shows to mark complete");
  });
});