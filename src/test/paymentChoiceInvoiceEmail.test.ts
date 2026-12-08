import { describe, expect, it, vi } from "vitest";

// invoice-email.ts pulls in the send gate, which imports the database client
// from a URL. The templates under test never touch it.
vi.mock("../../supabase/functions/_shared/send-gate.ts", () => ({ gatedSend: vi.fn() }));

// Loaded by a computed path so the site type check does not pull the
// server-only send gate into its scope.
const modulePath = "../../supabase/functions/_shared/invoice-email.ts";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { depositCents, invoiceEmail, reminderEmail }: any = await import(/* @vite-ignore */ modulePath);

const inv = (deposit_percent: number) => ({
  id: "i1", pay_token: "tok", client_name: "Avery Sample", client_email: "avery.sample@example.com",
  event_type: "Private Event", event_date: null, venue: null, tier_name: "Two Hours",
  total_cents: 200000, deposit_percent, amount_paid_cents: 0, status: "open",
});

describe("invoice emails by payment choice", () => {
  it("a 50% invoice keeps today's wording", () => {
    const first = invoiceEmail(inv(50)).html;
    expect(first).toContain("You can secure it with the 50% deposit of <strong>$1,000</strong>, or settle the full <strong>$2,000</strong> now and be done with it.");
    const r1 = reminderEmail(inv(50), 1).html;
    expect(r1).toContain("The date is held until the deposit lands.");
    expect(r1).toContain("Deposit: <strong>$1,000</strong> &nbsp;·&nbsp; Pay in full: <strong>$2,000</strong>");
    expect(reminderEmail(inv(50), 2).html).toContain("Either the 50% deposit or payment in full will lock the date.");
  });

  it("a pay in full invoice asks for the full amount and never mentions a deposit", () => {
    expect(depositCents(inv(100))).toBe(200000);
    const first = invoiceEmail(inv(100)).html;
    expect(first).toContain("the full <strong>$2,000</strong>");
    expect(first).not.toMatch(/deposit/i);
    for (const n of [1, 2, 3, 4]) {
      const html = reminderEmail(inv(100), n).html;
      expect(html).toContain("Pay in full: <strong>$2,000</strong>");
      expect(html).not.toMatch(/deposit/i);
      expect(html).not.toMatch(/[\u2013\u2014]/);
    }
  });
});
