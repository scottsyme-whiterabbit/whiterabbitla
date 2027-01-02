import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import vm from "node:vm";
import * as eventDate from "../../supabase/functions/_shared/event-date";
import * as telegram from "../../supabase/functions/_shared/telegram-inquiry";

// Run the real edge function with every database and outbound message mocked.
async function submit(overrides: Record<string, unknown> = {}) {
  const source = readFileSync(resolve(__dirname, "../../supabase/functions/send-inquiry/index.ts"), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const inserts: Record<string, Record<string, unknown>[]> = {};
  const alerts: string[] = [];
  const emails: Record<string, unknown>[] = [];
  const db = {
    from(table: string) {
      const result = { data: table === "newsletter_contacts" ? null : { id: table === "deals" ? "11111111-1111-4111-8111-111111111111" : "22222222-2222-4222-8222-222222222222" }, error: null };
      const q: Record<string, unknown> = {};
      for (const method of ["select", "update", "delete", "eq", "lt"]) q[method] = () => q;
      q.insert = (row: Record<string, unknown>) => { (inserts[table] ||= []).push(row); return q; };
      q.single = async () => result;
      q.maybeSingle = async () => result;
      q.then = (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) => Promise.resolve(result).then(ok, fail);
      return q;
    },
  };
  let handler: (req: Request) => Promise<Response> = async () => new Response(null, { status: 500 });
  const env: Record<string, string> = {
    RESEND_API_KEY: "test", SUPABASE_URL: "https://supabase.example.com",
    SUPABASE_SERVICE_ROLE_KEY: "test", ADMIN_PASSWORD: "test",
    TELEGRAM_BOT_TOKEN: "test", TELEGRAM_CHAT_ID: "test",
  };
  const modules: Record<string, unknown> = {
    "https://deno.land/std@0.168.0/http/server.ts": { serve: (h: typeof handler) => { handler = h; } },
    "https://esm.sh/@supabase/supabase-js@2": { createClient: () => db },
    "../_shared/event-date.ts": eventDate,
    "../_shared/inquiry-email.ts": { CALENDAR_URL: "https://example.com/call", inquiryFirstName: (n: string) => n.split(" ")[0] },
    "../_shared/deal-event-type.ts": { mapDealEventType: (v: string) => v },
    "../_shared/telegram-inquiry.ts": {
      ...telegram,
      notifyInquiryTelegram: async (input: telegram.InquiryAlertInput) => { alerts.push(telegram.buildInquiryAlert(input)); return { sent: true }; },
    },
    "../_shared/send-gate.ts": {
      gatedSend: async (_opts: unknown, send: (to: string, subject: string) => Promise<Response>) => {
        await send("owner@example.com", "Test");
        return { sent: true };
      },
    },
  };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (!String(url).includes("api.resend.com") && !String(url).includes("/functions/v1/gmail-send")) throw new Error("Unexpected request");
    emails.push(JSON.parse(String(init?.body || "{}")));
    return new Response(JSON.stringify({ message_id: "test-message", id: "test-id" }), { status: 200 });
  });
  const errors: unknown[] = [];
  vm.runInNewContext(code, {
    exports: {}, module: { exports: {} },
    require: (name: string) => { if (!(name in modules)) throw new Error("Unexpected import " + name); return modules[name]; },
    Response, Request, Intl, Date, URL, setTimeout, fetch: fetchMock,
    Deno: { env: { get: (key: string) => env[key] } },
    console: { log: () => {}, warn: () => {}, error: (...args: unknown[]) => errors.push(args) },
  });
  const body = {
    name: "Ana Test", email: "ana@example.com", phone: "3105550100",
    eventType: "Wedding", eventTypeId: "wedding", date: null, dateNotChosen: true,
    location: "Pasadena", message: "Date Note: Date not chosen yet\nClient Type: Individual",
    source: "booking_quiz", ...overrides,
  };
  const response = await handler(new Request("https://example.com/send-inquiry", { method: "POST", body: JSON.stringify(body) }));
  return { response, inserts, alerts, emails, errors };
}

describe("send-inquiry without a chosen date", () => {
  it("saves null dates and tells Scott the date has not been chosen", async () => {
    const r = await submit();
    expect(r.errors).toEqual([]);
    expect(r.response.status).toBe(200);
    expect(r.inserts.contact_inquiries[0].date).toBeNull();
    expect(r.inserts.contact_inquiries[0].message).toContain("Date Note: Date not chosen yet");
    expect(r.inserts.deals[0].event_date).toBeNull();
    expect(r.inserts.deals[0].notes).toContain("Date Note: Date not chosen yet");
    expect(r.inserts.deals[0].notes).not.toContain("Event Date (raw)");
    expect(r.alerts).toHaveLength(1);
    expect(r.alerts[0]).toContain("Date: Not chosen yet");
    expect(r.alerts[0]).not.toContain("date unclear");
    expect(r.emails).toHaveLength(2);
    expect(r.emails[0].html).toContain(">Date</td><td style=\"padding:8px;border-bottom:1px solid #eee;\">Date not chosen yet</td>");
    expect(r.emails[0].html).not.toContain("date unclear");
    expect(JSON.stringify(r.emails[1])).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("adds the note when needed and does not store a conflicting date", async () => {
    const r = await submit({ date: "2027-03-10", message: "Client Type: Individual" });
    expect(r.errors).toEqual([]);
    expect(r.inserts.contact_inquiries[0].date).toBeNull();
    expect(r.inserts.deals[0].event_date).toBeNull();
    expect(r.inserts.deals[0].notes).toBe("Date Note: Date not chosen yet\nClient Type: Individual");
  });

  it.each([
    { dateNotChosen: undefined },
    { dateNotChosen: false },
    { dateNotChosen: "true" },
    { source: "contact_form" },
    { email: "" },
    { message: "" },
  ])("still rejects an incomplete inquiry: %j", async (overrides) => {
    const r = await submit(overrides);
    expect(r.response.status).toBe(400);
    expect(r.inserts).toEqual({});
    expect(r.alerts).toEqual([]);
    expect(r.emails).toEqual([]);
  });

  it("keeps an actual chosen date in the CRM, Telegram and email", async () => {
    const r = await submit({ date: "2027-03-10", dateNotChosen: undefined, message: "Client Type: Individual" });
    expect(r.errors).toEqual([]);
    expect(r.inserts.contact_inquiries[0].date).toBe("2027-03-10");
    expect(r.inserts.deals[0].event_date).toBe("2027-03-10");
    expect(r.alerts[0]).toContain("Date: Wednesday, March 10");
    expect(r.emails[0].html).toContain("Wednesday, March 10");
  });
});
