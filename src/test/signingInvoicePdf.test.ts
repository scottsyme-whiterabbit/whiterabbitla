import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { SIGNING_INVOICE_PDF_ENABLED } from "../../supabase/functions/_shared/feature-flags";

// invoice-email.ts pulls in the send gate, which imports the database client
// from a URL. The invoice content under test never touches it.
vi.mock("../../supabase/functions/_shared/send-gate.ts", () => ({ gatedSend: vi.fn() }));

// Loaded by a computed path so the site type check does not pull the
// server-only send gate into its scope.
const modulePath = "../../supabase/functions/_shared/invoice-pdf.ts";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { invoicePdfContent }: any = await import(/* @vite-ignore */ modulePath);

const record = (over: Record<string, unknown> = {}) => ({
  id: "inv-test", pay_token: "abcdef1234567890abcdef", client_name: "Test Client", client_email: "test@example.com",
  event_type: "Private Event", event_date: "2027-03-14", venue: "Test Venue", tier_name: "The Cocktail Hour",
  total_cents: 150000, deposit_percent: 50, amount_paid_cents: 0, status: "open", ...over,
});
const signed = { signedAtIso: "2026-12-15T20:00:00Z" };
const amount = (c: { totals: { label: string; amount: string }[] }, label: string) =>
  c.totals.find((t) => t.label.startsWith(label))?.amount;

describe("signing invoice PDF", () => {
  it("is switched off", () => {
    expect(SIGNING_INVOICE_PDF_ENABLED).toBe(false);
  });

  it("carries the business block exactly", () => {
    expect(invoicePdfContent(record(), signed).business).toEqual([
      "White Rabbit Entertainment Productions LLC",
      "DBA White Rabbit LA",
      "7393 W. Manchester Ave #209",
      "Los Angeles, CA 90045",
      "Office (424) 394-1850",
      "scott.syme@whiterabbitla.com",
      "whiterabbitla.com",
    ]);
  });

  it("numbers the invoice from the show date and pay token", () => {
    const c = invoicePdfContent(record(), signed);
    expect(c.invoiceNumber).toBe("WR-2027-0314-ABCDEF");
    expect(c.invoiceDate).toBe("December 15, 2026");
    expect(c.showDate).toBe("Sunday, March 14");
    expect(c.status).toBe("Payment due");
  });

  it("falls back to the signing date in Los Angeles when the show date cannot be read", () => {
    // 05:00 UTC on Dec 16 is still Dec 15 in Los Angeles.
    const c = invoicePdfContent(record({ event_date: "june" }), { signedAtIso: "2026-12-16T05:00:00Z" });
    expect(c.invoiceNumber).toBe("WR-2026-1215-ABCDEF");
    expect(c.showDate).toBe("");
  });

  it("a 50% deposit splits $1,500.00 into $750.00 now and $750.00 remaining", () => {
    const c = invoicePdfContent(record(), signed);
    expect(c.billTo).toEqual(["Test Client", "test@example.com"]);
    expect(c.lineItem).toEqual({
      name: "The Cocktail Hour",
      description: "close-up magic performance by Scott Syme",
      amount: "$1,500.00",
    });
    expect(amount(c, "Show total")).toBe("$1,500.00");
    expect(amount(c, "Due now")).toBe("$750.00");
    expect(amount(c, "Balance remaining")).toBe("$750.00");
    expect(c.paymentLine).toBe("Pay securely by card at https://whiterabbitla.com/pay/abcdef1234567890abcdef");
  });

  it("pay in full leaves a $0.00 balance", () => {
    const c = invoicePdfContent(record({ deposit_percent: 100 }), signed);
    expect(amount(c, "Paid in full due now")).toBe("$1,500.00");
    expect(amount(c, "Balance remaining")).toBe("$0.00");
    expect(c.totals.some((t) => t.label.startsWith("Due now"))).toBe(false);
  });

  it("the signing email keeps its subject and only attaches the invoice behind the switch", () => {
    const src = readFileSync("supabase/functions/proposals-api/index.ts", "utf8");
    expect(src).toContain("subject: `Your White Rabbit Agreement & Reservation Invoice, ${inv.tier_name || \"your evening\"}`,");
    const calls = [...src.matchAll(/buildInvoicePdf\(/g)];
    expect(calls).toHaveLength(1);
    const before = src.slice(0, calls[0].index);
    const guard = before.lastIndexOf("if (SIGNING_INVOICE_PDF_ENABLED) {");
    expect(guard).toBeGreaterThan(-1);
    // Nothing closes the guard between it and the call.
    const between = before.slice(guard + "if (SIGNING_INVOICE_PDF_ENABLED) {".length);
    const opens = (between.match(/\{/g) || []).length;
    const closes = (between.match(/\}/g) || []).length;
    expect(opens).toBeGreaterThanOrEqual(closes);
  });
});
