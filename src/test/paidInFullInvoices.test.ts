import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PAID_IN_FULL_INVOICE_EMAIL_ENABLED, SIGNING_INVOICE_PDF_ENABLED } from "../../supabase/functions/_shared/feature-flags";

// The send gate imports the database client from a URL. Nothing under test
// sends: every Stripe read, PDF build and send below is a local fake.
vi.mock("../../supabase/functions/_shared/send-gate.ts", () => ({ gatedSend: vi.fn(), gatedResendFetch: vi.fn() }));
// These tests pin the paid in full email as it is with the stationery switch
// off, so the switch is held off here; its dark look is covered in
// stationeryDark.test.ts.
vi.mock("../../supabase/functions/_shared/feature-flags.ts", async (original) => ({ ...(await original<Record<string, unknown>>()), STATIONERY_EMAILS_ENABLED: false }));

// Loaded by computed paths so the site type check does not pull server-only
// files into its scope.
const emailPath = "../../supabase/functions/_shared/paid-in-full-email.ts";
const flowPath = "../../supabase/functions/payments-webhook/paid-in-full.ts";
const pdfPath = "../../supabase/functions/_shared/invoice-pdf.ts";
/* eslint-disable @typescript-eslint/no-explicit-any */
const { paidInFullInvoicesEmail, paidInFullLabel }: any = await import(/* @vite-ignore */ emailPath);
const { sendPaidInFullInvoices, paidInFullDeps }: any = await import(/* @vite-ignore */ flowPath);
const { paidInvoicePdfContent, invoicePdfContent, invoiceBaseNumber, showDateWithYear }: any = await import(/* @vite-ignore */ pdfPath);

const invoice = (over: Record<string, unknown> = {}) => ({
  id: "inv-1", pay_token: "abcdef1234567890", client_name: "Test Client", client_email: "test@example.com",
  event_type: "Private Event", event_date: "2026-10-06", venue: "Lucky Tiki Test Room", tier_name: "The Cocktail Hour",
  total_cents: 150000, deposit_percent: 50, amount_paid_cents: 150000, status: "paid",
  created_at: "2026-09-01T18:00:00Z", ...over,
});

const intent = (id: string, amount: number, over: Record<string, unknown> = {}) => ({
  id,
  latest_charge: {
    id: `ch_${id.slice(3)}`, amount, paid: true, status: "succeeded", refunded: false, amount_refunded: 0,
    created: 1790000000, receipt_url: `https://pay.stripe.com/receipts/${id}`,
    payment_method_details: { type: "card", card: { brand: "visa", last4: "4242" } },
    ...over,
  },
});

const payment = (amountCents: number, n: string, methodType = "card") => ({
  paymentIntentId: `pi_${n}`, chargeId: `ch_${n}`, amountCents, paidAtIso: "2026-09-20T21:15:00Z",
  receiptUrl: `https://pay.stripe.com/receipts/${n}`, methodType, cardBrand: "visa", cardLast4: "4242",
});

function fakes(intents: Record<string, any>, over: Record<string, any> = {}) {
  const sent: any[] = [];
  const errors: string[] = [];
  const deps = {
    readPaymentIntent: vi.fn(async (id: string) => intents[id] ?? null),
    alreadySent: vi.fn(async () => false),
    buildPdf: vi.fn(async () => "UERGLWJhc2U2NA=="),
    send: vi.fn(async (to: string, email: any, attachments: any[], label: string) => { sent.push({ to, email, attachments, label }); return true; }),
    logError: (...a: unknown[]) => { errors.push(a.map(String).join(" ")); },
    ...over,
  };
  return { deps, sent, errors };
}

const twoPaymentInput = (over: Record<string, unknown> = {}) => ({
  inv: invoice(), priorPaymentIntentId: "pi_dep", alreadyPaidCents: 75000,
  finalPaymentIntentId: "pi_bal", finalPaidCents: 75000, ...over,
});
const twoIntents = { pi_dep: intent("pi_dep", 75000), pi_bal: intent("pi_bal", 75000) };

describe("paid in full invoice email: switch", () => {
  it("is switched off, and the signing invoice switch is untouched", () => {
    expect(PAID_IN_FULL_INVOICE_EMAIL_ENABLED).toBe(false);
    expect(SIGNING_INVOICE_PDF_ENABLED).toBe(false);
  });
});

describe("paid in full invoice email: wording", () => {
  it("two payments, exact subject and body", () => {
    const e = paidInFullInvoicesEmail(invoice(), [
      { number: "WR-2026-1006-ABCDEF-1", payment: payment(75000, "dep") },
      { number: "WR-2026-1006-ABCDEF-2", payment: payment(75000, "bal") },
    ]);
    expect(e.subject).toBe("Your confirmed reservation receipts from White Rabbit");
    expect(e.text).toBe([
      "Hi Test,",
      "Attached are the invoices for the Cocktail Hour at Lucky Tiki Test Room on October 6, 2026, for your records.",
      "Invoice WR-2026-1006-ABCDEF-1 covers the $750.00 deposit, and Invoice WR-2026-1006-ABCDEF-2 covers the $750.00 balance, for a total of $1,500.00. Both payments were received by card, and both invoices are marked paid. The QR code on each invoice links to the Stripe receipt for that payment.",
      "Thank you again for having me.",
      "Please let me know if there is anything I can do for you.",
      "Best,\n- Scott",
    ].join("\n\n"));
  });

  it("one payment, exact subject and body", () => {
    const e = paidInFullInvoicesEmail(invoice(), [{ number: "WR-2026-1006-ABCDEF-1", payment: payment(150000, "one") }]);
    expect(e.subject).toBe("Your confirmed reservation receipts from White Rabbit");
    expect(e.text).toBe([
      "Hi Test,",
      "Attached is the invoice for the Cocktail Hour at Lucky Tiki Test Room on October 6, 2026, for your records.",
      "Invoice WR-2026-1006-ABCDEF-1 covers the $1,500.00 payment in full. The payment was received by card, and the invoice is marked paid. The QR code on the invoice links to the Stripe receipt for that payment.",
      "Thank you again for having me.",
      "Please let me know if there is anything I can do for you.",
      "Best,\n- Scott",
    ].join("\n\n"));
  });

  it("says through Stripe when any payment was not by card", () => {
    const two = paidInFullInvoicesEmail(invoice(), [
      { number: "N-1", payment: payment(75000, "dep") },
      { number: "N-2", payment: payment(75000, "bal", "us_bank_account") },
    ]);
    expect(two.text).toContain("Both payments were received through Stripe, and both invoices are marked paid.");
    expect(two.text).not.toContain("by card");
    const one = paidInFullInvoicesEmail(invoice(), [{ number: "N-1", payment: payment(150000, "one", "us_bank_account") }]);
    expect(one.text).toContain("The payment was received through Stripe, and the invoice is marked paid.");
  });

  it("keeps the same subject whatever the venue, and drops the venue from the body when there is none", () => {
    const none = paidInFullInvoicesEmail(invoice({ venue: null }), [{ number: "N-1", payment: payment(150000, "one") }]);
    expect(none.text).toContain("Attached is the invoice for the Cocktail Hour on October 6, 2026, for your records.");
    expect(none.subject).toBe("Your confirmed reservation receipts from White Rabbit");
    const long = paidInFullInvoicesEmail(invoice({ venue: "The Very Long Named Grand Ballroom Of Beverly Hills" }), [{ number: "N-1", payment: payment(150000, "one") }]);
    expect(long.subject).toBe("Your confirmed reservation receipts from White Rabbit");
    const bare = paidInFullInvoicesEmail(invoice({ venue: null, event_type: null }), [{ number: "N-1", payment: payment(150000, "one") }]);
    expect(bare.subject).toBe("Your confirmed reservation receipts from White Rabbit");
  });

  it("never states a date it cannot read", () => {
    const e = paidInFullInvoicesEmail(invoice({ event_date: "june" }), [{ number: "N-1", payment: payment(150000, "one") }]);
    expect(e.subject).toBe("Your confirmed reservation receipts from White Rabbit");
    expect(e.text).toContain("Attached is the invoice for the Cocktail Hour at Lucky Tiki Test Room, for your records.");
  });

  it("has no em dashes, no pay button, and html that carries the same text", () => {
    const e = paidInFullInvoicesEmail(invoice(), [
      { number: "N-1", payment: payment(75000, "dep") }, { number: "N-2", payment: payment(75000, "bal") },
    ]);
    expect(e.text + e.html + e.subject).not.toMatch(/[\u2013\u2014]/);
    // No pay button: nothing links to the pay page and the button style is absent.
    expect(e.html).not.toMatch(/\/pay\//);
    expect(e.html).not.toContain("background:#C9A3A8");
    expect(e.html).not.toMatch(/text-transform:uppercase;">[^<]*pay/i);
    expect(e.html).toContain("Georgia");
    expect(e.html).toContain("#223D34");
    expect(e.html).toContain("Best,<br/>- Scott");
    expect(e.html.match(/Best,/g)).toHaveLength(1);
  });
});

describe("paid in full invoice email: branded shell", () => {
  const shellPath = "../../supabase/functions/_shared/invoice-email.ts";
  const two = () => paidInFullInvoicesEmail(invoice(), [
    { number: "N-1", payment: payment(75000, "dep") }, { number: "N-2", payment: payment(75000, "bal") },
  ]);

  it("leaves the shared shell byte-identical when no footer is given", async () => {
    const { emailShell }: any = await import(/* @vite-ignore */ shellPath);
    const body = "<p>Test body</p>";
    const plain = emailShell(body);
    expect(emailShell(body, undefined, undefined, null)).toBe(plain);
    expect(emailShell(body, undefined, undefined, undefined)).toBe(plain);
    expect(plain).toContain("Scott Syme · White Rabbit LA<br/>");
    expect(plain).toContain('(424) 394-1850 · <a href="mailto:scott.syme@whiterabbitla.com" style="color:#6c7a72;">scott.syme@whiterabbitla.com</a>');
    // With a pay button too, as the signing email uses it.
    const cta = emailShell(body, "https://whiterabbitla.com/pay/x", "View & pay invoice");
    expect(emailShell(body, "https://whiterabbitla.com/pay/x", "View & pay invoice", null)).toBe(cta);
    expect(cta).toContain("Scott Syme · White Rabbit LA");
    // The exact footer the shell has always produced.
    expect(plain.endsWith(`<div style="border-top:1px solid #e3ddd3;padding-top:18px;font-family:Montserrat,Arial,sans-serif;font-size:12px;color:#6c7a72;line-height:1.6;">
      Scott Syme · White Rabbit LA<br/>
      (424) 394-1850 · <a href="mailto:scott.syme@whiterabbitla.com" style="color:#6c7a72;">scott.syme@whiterabbitla.com</a>
    </div>
  </div></body></html>`)).toBe(true);
  });

  it("a custom footer replaces only the inside of the footer div", async () => {
    const { emailShell }: any = await import(/* @vite-ignore */ shellPath);
    const body = "<p>Test body</p>";
    const custom = emailShell(body, null, null, "CUSTOM FOOTER");
    const [before, after] = emailShell(body).split(/Scott Syme · White Rabbit LA<br\/>\n.*<\/a>/);
    expect(custom).toBe(`${before}CUSTOM FOOTER${after}`);
  });

  it("uses the signing email's look: logo, gold header, cream background, green text", () => {
    const html = two().html;
    expect(html).toContain('<img src="https://whiterabbitla.com/email-logo.png" alt="White Rabbit LA"');
    expect(html).toContain('color:#D4A843;text-transform:uppercase;margin-top:12px;">White Rabbit LA</div>');
    expect(html).toContain("background:#F8F5F0");
    expect(html).toContain("color:#223D34");
    expect(html).toContain("font-family:Georgia,'Times New Roman',serif");
    expect(html).toContain("font-family:Montserrat,Arial,sans-serif");
  });

  it("has no pay button", () => {
    const html = two().html;
    expect(html).not.toContain("background:#C9A3A8");
    expect(html).not.toMatch(/\/pay\//);
    expect(html).not.toMatch(/pay invoice|pay balance|view &amp; pay/i);
  });

  it("carries all seven business lines in the footer, each on its own line, and not the default footer", () => {
    const html = two().html;
    const footer = html.slice(html.indexOf("border-top:1px solid #e3ddd3"));
    const lines = footer.split("<br/>").map((l: string) => l.replace(/<[^>]+>/g, "").replace(/^[^>]*>/, "").trim());
    expect(lines).toEqual([
      "White Rabbit Entertainment Productions LLC",
      "DBA White Rabbit LA",
      "7393 W. Manchester Ave #209",
      "Los Angeles, CA 90045",
      "(424) 394-1850",
      "scott.syme@whiterabbitla.com",
      "whiterabbitla.com",
    ]);
    expect(html).not.toContain("Scott Syme · White Rabbit LA");
  });

  it("keeps the approved paragraphs and their markup inside the shell", () => {
    const e = two();
    for (const p of e.text.split("\n\n")) {
      expect(e.html).toContain(`<p style="margin:0 0 18px;">${p.replace(/\n/g, "<br/>")}</p>`);
    }
  });
});

describe("paid invoice content", () => {
  it("numbers, labels and balances for a deposit and a balance", () => {
    const inv = invoice();
    const one = paidInvoicePdfContent(inv, payment(75000, "dep"), 1, 2);
    const two = paidInvoicePdfContent(inv, payment(75000, "bal"), 2, 2);
    expect(one.invoiceNumber).toBe("WR-2026-1006-ABCDEF-1");
    expect(two.invoiceNumber).toBe("WR-2026-1006-ABCDEF-2");
    expect(one.paymentLabel).toBe("Payment 1 of 2: 50% deposit");
    expect(two.paymentLabel).toBe("Payment 2 of 2: balance");
    expect(one.totals.map((t: any) => t.amount)).toEqual(["$1,500.00", "$750.00", "$750.00"]);
    expect(two.totals.map((t: any) => t.amount)).toEqual(["$1,500.00", "$750.00", "$0.00"]);
    expect(one.status).toBe("Paid");
    expect(one.stamp).toBe("PAID");
    expect(one.showDate).toBe("Tuesday, October 6, 2026");
    expect(one.invoiceDate).toBe("September 20, 2026");
    expect(one.paymentBlock).toEqual([
      "Received on September 20, 2026 at 2:15 PM PT",
      "Paid by card through Stripe (Visa ending 4242)",
      "Stripe payment reference: pi_dep",
      "Stripe charge reference: ch_dep",
    ]);
    expect(one.qrCaption).toBe("Scan for Stripe receipt");
    expect(one.receiptUrl).toBe("https://pay.stripe.com/receipts/dep");
    expect(one.business[0]).toBe("White Rabbit Entertainment Productions LLC");
    expect(one.business).toContain("Office (424) 394-1850");
  });

  it("a single payment is Paid in full with number -1", () => {
    const c = paidInvoicePdfContent(invoice(), payment(150000, "one"), 1, 1);
    expect(c.invoiceNumber).toBe("WR-2026-1006-ABCDEF-1");
    expect(c.paymentLabel).toBe("Paid in full");
    expect(c.totals.map((t: any) => t.amount)).toEqual(["$1,500.00", "$1,500.00", "$0.00"]);
  });

  it("shares its base number with the signing invoice, whose output is unchanged", () => {
    const inv = invoice();
    const signing = invoicePdfContent(inv, { signedAtIso: "2026-09-01T18:00:00Z" });
    expect(signing.invoiceNumber).toBe("WR-2026-1006-ABCDEF");
    expect(invoiceBaseNumber(inv)).toBe(signing.invoiceNumber);
    expect(signing.status).toBe("Payment due");
    expect(signing.showDate).toBe("Tuesday, October 6");
    expect(showDateWithYear("june")).toBe("");
  });
});

describe("paid in full invoice email: sending rules", () => {
  it("sends one email with two invoices for a deposit plus balance", async () => {
    const { deps, sent } = fakes(twoIntents);
    expect(await sendPaidInFullInvoices(twoPaymentInput(), deps)).toEqual({ sent: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("test@example.com");
    expect(sent[0].label).toBe("paid-in-full-invoices:inv-1");
    expect(paidInFullLabel("inv-1")).toBe("paid-in-full-invoices:inv-1");
    expect(sent[0].attachments.map((a: any) => a.filename)).toEqual([
      "White-Rabbit-Invoice-WR-2026-1006-ABCDEF-1.pdf",
      "White-Rabbit-Invoice-WR-2026-1006-ABCDEF-2.pdf",
    ]);
    expect(sent[0].email.subject).toBe("Your confirmed reservation receipts from White Rabbit");
    expect(deps.readPaymentIntent.mock.calls.map((c: any[]) => c[0])).toEqual(["pi_dep", "pi_bal"]);
  });

  it("carries both PDFs for two payments: the deposit invoice -1 and the balance invoice -2", async () => {
    const { deps, sent } = fakes(twoIntents);
    expect(await sendPaidInFullInvoices(twoPaymentInput(), deps)).toEqual({ sent: true });
    const names = sent[0].attachments.map((a: any) => a.filename);
    expect(names).toHaveLength(2);
    expect(names[0]).toBe("White-Rabbit-Invoice-WR-2026-1006-ABCDEF-1.pdf");
    expect(names[1]).toBe("White-Rabbit-Invoice-WR-2026-1006-ABCDEF-2.pdf");
    expect(sent[0].attachments.every((a: any) => typeof a.content === "string" && a.content.length > 0)).toBe(true);
    expect(deps.buildPdf).toHaveBeenCalledTimes(2);
  });

  it("sends one invoice for a single payment in full", async () => {
    const { deps, sent } = fakes({ pi_one: intent("pi_one", 150000) });
    const r = await sendPaidInFullInvoices({ inv: invoice(), priorPaymentIntentId: null, alreadyPaidCents: 0, finalPaymentIntentId: "pi_one", finalPaidCents: 150000 }, deps);
    expect(r.sent).toBe(true);
    expect(sent[0].attachments).toHaveLength(1);
    expect(sent[0].email.subject).toBe("Your confirmed reservation receipts from White Rabbit");
  });

  const skips = async (input: any, intents: any, over: any = {}) => {
    const f = fakes(intents, over);
    const r = await sendPaidInFullInvoices(input, f.deps);
    expect(r.sent).toBe(false);
    expect(f.deps.send).not.toHaveBeenCalled();
    expect(f.sent).toHaveLength(0);
    expect(f.errors.length).toBeGreaterThan(0);
    return { r, ...f };
  };

  it("skips when a receipt link is missing", async () => {
    const { r } = await skips(twoPaymentInput(), { ...twoIntents, pi_bal: intent("pi_bal", 75000, { receipt_url: null }) });
    expect(r.reason).toContain("no receipt link");
  });

  it("skips when the earlier payment has no Stripe reference", async () => {
    const { r, deps } = await skips(twoPaymentInput({ priorPaymentIntentId: null }), twoIntents);
    expect(r.reason).toContain("earlier payment");
    expect(deps.readPaymentIntent).not.toHaveBeenCalled();
  });

  it("skips when amounts do not match, which covers three or more payments", async () => {
    // Three payments of $500: the row only remembers the last earlier one.
    const three = twoPaymentInput({ alreadyPaidCents: 100000, finalPaidCents: 50000 });
    const { r } = await skips(three, { pi_dep: intent("pi_dep", 50000), pi_bal: intent("pi_bal", 50000) });
    expect(r.reason).toContain("expected 100000");
    const short = await skips(twoPaymentInput({ finalPaidCents: 50000 }), twoIntents);
    expect(short.r.reason).toContain("do not add up");
  });

  it("skips when email_log already has a sent row for the label", async () => {
    const { r, deps } = await skips(twoPaymentInput(), twoIntents, { alreadySent: vi.fn(async () => true) });
    expect(r.reason).toBe("already sent");
    expect(deps.alreadySent).toHaveBeenCalledWith("paid-in-full-invoices:inv-1");
    expect(deps.readPaymentIntent).not.toHaveBeenCalled();
    expect(deps.buildPdf).not.toHaveBeenCalled();
  });

  it("skips when a PDF cannot be built", async () => {
    const { r } = await skips(twoPaymentInput(), twoIntents, { buildPdf: vi.fn(async () => null) });
    expect(r.reason).toContain("could not be built");
  });

  it("skips when Stripe cannot be read, a charge was refunded, or there is no client email", async () => {
    await skips(twoPaymentInput(), { pi_dep: intent("pi_dep", 75000) });
    await skips(twoPaymentInput(), { ...twoIntents, pi_dep: intent("pi_dep", 75000, { amount_refunded: 100 }) });
    await skips(twoPaymentInput({ inv: invoice({ client_email: null }) }), twoIntents);
  });

  it("a thrown error never propagates", async () => {
    for (const over of [
      { readPaymentIntent: vi.fn(async () => { throw new Error("stripe down"); }) },
      { alreadySent: vi.fn(async () => { throw new Error("db down"); }) },
      { buildPdf: vi.fn(async () => { throw new Error("pdf broke"); }) },
      { send: vi.fn(async () => { throw new Error("send broke"); }) },
      { logError: () => { throw new Error("logger broke"); }, alreadySent: vi.fn(async () => { throw new Error("db down"); }) },
    ]) {
      const { deps } = fakes(twoIntents, over);
      await expect(sendPaidInFullInvoices(twoPaymentInput(), deps)).resolves.toMatchObject({ sent: false });
    }
    await expect(sendPaidInFullInvoices(undefined, fakes({}).deps)).resolves.toMatchObject({ sent: false });
  });

  it("the real email_log check stops when the lookup fails", async () => {
    const chain: any = { select: () => chain, eq: () => chain, limit: async () => ({ data: null, error: { message: "nope" } }) };
    const deps = paidInFullDeps({ from: () => chain }, vi.fn());
    await expect(deps.alreadySent("x")).rejects.toThrow("email_log lookup failed");
    const rows: any = { select: () => rows, eq: () => rows, limit: async () => ({ data: [{ id: 1 }], error: null }) };
    expect(await paidInFullDeps({ from: () => rows }, vi.fn()).alreadySent("x")).toBe(true);
  });
});

describe("payment handler wiring", () => {
  const src = readFileSync("supabase/functions/payments-webhook/index.ts", "utf8");

  it("calls the step once, inside the switch guard", () => {
    const calls = [...src.matchAll(/sendPaidInFullInvoices\(/g)];
    expect(calls).toHaveLength(1);
    const guard = "if (fullyPaid && PAID_IN_FULL_INVOICE_EMAIL_ENABLED) {";
    const at = src.indexOf(guard);
    expect(at).toBeGreaterThan(-1);
    expect(src.indexOf(guard, at + 1)).toBe(-1);
    const between = src.slice(at + guard.length, calls[0].index);
    // Still inside the guard and its try block: nothing has closed.
    expect(between).toMatch(/^\s*try \{\s*await $/);
  });

  it("runs after the existing receipts and the calendar safety net, before the handler ends", () => {
    const call = src.indexOf("sendPaidInFullInvoices(");
    expect(call).toBeGreaterThan(src.lastIndexOf("receiptEmail(updated, paid, fullyPaid"));
    expect(call).toBeGreaterThan(src.indexOf('console.error("calendar safety net error (ignored):", e);'));
    expect(call).toBeLessThan(src.indexOf("async function setPendingLock"));
  });

  it("leaves the existing receipt sends as they were", () => {
    expect(src).toContain("const { subject, html } = receiptEmail(updated, paid, fullyPaid, { templateV2 });\n    await sendEmail(inv.client_email, subject, html);");
    expect(src.match(/receiptEmail\(updated, paid, fullyPaid, \{ templateV2 \}\)/g)).toHaveLength(2);
  });
});
