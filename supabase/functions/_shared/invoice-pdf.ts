import { type Invoice, balanceCents, depositCents, money, payUrl } from "./invoice-email.ts";
import { eventDateForClient, parseEventDate, todayPacific } from "./event-date.ts";
import { isFullPaymentPercent } from "./payment-choice.ts";

// Branded invoice PDF for the signing email. It is attached only while
// SIGNING_INVOICE_PDF_ENABLED (feature-flags.ts) is true.

export type InvoicePdfOptions = { signedAtIso?: string };

export type InvoicePdfContent = {
  invoiceNumber: string;
  invoiceDate: string;
  showDate: string;
  status: string;
  business: string[];
  billTo: string[];
  event: string[];
  lineItem: { name: string; description: string; amount: string };
  totals: { label: string; amount: string }[];
  paymentLine: string;
};

export const INVOICE_BUSINESS_BLOCK = [
  "White Rabbit Entertainment Productions LLC",
  "DBA White Rabbit LA",
  "7393 W. Manchester Ave #209",
  "Los Angeles, CA 90045",
  "Office (424) 394-1850",
  "scott.syme@whiterabbitla.com",
  "whiterabbitla.com",
];

/** money() from the invoice emails, always shown with cents on the invoice. */
export function invoiceMoney(cents: number): string {
  const m = money(cents);
  const dot = m.indexOf(".");
  if (dot < 0) return `${m}.00`;
  return m.length - dot - 1 === 1 ? `${m}0` : m;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** The text of the invoice. Pure: no PDF library, no network, no database. */
export function invoicePdfContent(inv: Invoice, opts: InvoicePdfOptions = {}): InvoicePdfContent {
  const parsedSigned = opts.signedAtIso ? new Date(opts.signedAtIso) : new Date();
  const signedAt = isFinite(parsedSigned.getTime()) ? parsedSigned : new Date();
  const signedDay = todayPacific(signedAt);
  // The number uses the show date, or the signing date when the show date cannot be read.
  const numberDay = parseEventDate(inv.event_date, signedAt) || signedDay;
  const token = String(inv.pay_token || "").slice(0, 6).toUpperCase();
  const invoiceNumber = `WR-${numberDay.year}-${pad2(numberDay.month)}${pad2(numberDay.day)}-${token}`;

  const invoiceDate = signedAt.toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles", month: "long", day: "numeric", year: "numeric",
  });
  const showDate = eventDateForClient(inv.event_date);

  const total = inv.total_cents;
  const payInFull = isFullPaymentPercent(inv.deposit_percent);
  const dueNow = payInFull ? total : depositCents(inv);
  // What is left once the amount due now is paid.
  const remaining = Math.max(balanceCents(inv) - dueNow, 0);

  const event: string[] = [];
  if (inv.event_type) event.push(inv.event_type);
  if (inv.venue) event.push(inv.venue);
  if (showDate) event.push(showDate);

  return {
    invoiceNumber,
    invoiceDate,
    showDate,
    status: "Payment due",
    business: [...INVOICE_BUSINESS_BLOCK],
    billTo: [inv.client_name, inv.client_email].filter((v): v is string => !!v),
    event,
    lineItem: {
      name: inv.tier_name || "White Rabbit LA performance",
      description: "close-up magic performance by Scott Syme",
      amount: invoiceMoney(total),
    },
    totals: [
      { label: "Show total", amount: invoiceMoney(total) },
      { label: payInFull ? "Paid in full due now" : `Due now (${inv.deposit_percent}% deposit)`, amount: invoiceMoney(dueNow) },
      { label: "Balance remaining", amount: invoiceMoney(remaining) },
    ],
    paymentLine: `Pay securely by card at ${payUrl(inv)}`,
  };
}

/** Render the invoice to a one-page PDF. Returns base64, or null on any failure. Never throws. */
export async function buildInvoicePdf(inv: Invoice, opts: InvoicePdfOptions = {}): Promise<string | null> {
  try {
    const c = invoicePdfContent(inv, opts);
    const { PDFDocument, StandardFonts, rgb } = await import("https://esm.sh/pdf-lib@1.17.1");
    const doc = await PDFDocument.create();
    const serif = await doc.embedFont(StandardFonts.TimesRoman);
    const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
    const cream = rgb(0xF8 / 255, 0xF5 / 255, 0xF0 / 255);
    const ink = rgb(0x22 / 255, 0x3D / 255, 0x34 / 255);
    const gold = rgb(0xB0 / 255, 0x8D / 255, 0x57 / 255);

    const W = 612, H = 792, M = 56;
    const right = W - M;
    const page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: cream });

    // pdf-lib's standard fonts are WinAnsi-only; strip anything they can't encode.
    const safe = (s: unknown) => String(s ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, "-").replace(/[\r\n]+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
    // Keep every value on one line so the invoice always fits a single page.
    const fit = (s: unknown, font: any, size: number, maxW: number) => {
      let t = safe(s);
      if (font.widthOfTextAtSize(t, size) <= maxW) return t;
      while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, size) > maxW) t = t.slice(0, -1);
      return `${t.trimEnd()}...`;
    };
    const text = (s: unknown, x: number, y: number, size: number, font: any = serif, color: any = ink, maxW = right - x) =>
      page.drawText(fit(s, font, size, maxW), { x, y, size, font, color });
    const textRight = (s: unknown, y: number, size: number, font: any = serif, color: any = ink, maxW = 220) => {
      const t = fit(s, font, size, maxW);
      page.drawText(t, { x: right - font.widthOfTextAtSize(t, size), y, size, font, color });
    };
    const rule = (y: number, color: any, thickness: number) =>
      page.drawLine({ start: { x: M, y }, end: { x: right, y }, thickness, color });

    // Header
    let y = H - M - 10;
    text("White Rabbit LA", M, y, 20, serifBold);
    textRight("INVOICE", y, 22, serifBold, gold);
    y -= 14;
    rule(y, gold, 1.2);

    // Business block (left) and invoice details (right)
    y -= 24;
    let ly = y;
    c.business.forEach((line, i) => { text(line, M, ly, 10.5, i === 0 ? serifBold : serif, ink, 290); ly -= 14; });
    let ry = y;
    const meta: [string, string][] = [
      ["Invoice number", c.invoiceNumber],
      ["Invoice date", c.invoiceDate],
      ["Show date", c.showDate || "-"],
      ["Status", c.status],
    ];
    for (const [label, value] of meta) {
      textRight(label.toUpperCase(), ry, 8, serif, gold);
      ry -= 12;
      textRight(value, ry, 11, label === "Status" ? serifBold : serif);
      ry -= 18;
    }

    // Bill to / Event
    y = Math.min(ly, ry) - 18;
    const col2 = M + 260;
    text("BILL TO", M, y, 8.5, serifBold, gold);
    text("EVENT", col2, y, 8.5, serifBold, gold);
    let by = y - 16, ey = y - 16;
    (c.billTo.length ? c.billTo : ["-"]).forEach((line, i) => { text(line, M, by, 11, i === 0 ? serifBold : serif, ink, 240); by -= 15; });
    (c.event.length ? c.event : ["-"]).forEach((line) => { text(line, col2, ey, 11, serif, ink, right - col2); ey -= 15; });

    // Line item
    y = Math.min(by, ey) - 22;
    text("DESCRIPTION", M, y, 8.5, serifBold, gold);
    textRight("AMOUNT", y, 8.5, serifBold, gold);
    y -= 8;
    rule(y, gold, 0.6);
    y -= 20;
    text(c.lineItem.name, M, y, 12, serifBold, ink, 360);
    textRight(c.lineItem.amount, y, 12, serifBold);
    y -= 15;
    text(c.lineItem.description, M, y, 10.5, serif, ink, 360);
    y -= 14;
    rule(y, gold, 0.6);

    // Totals
    y -= 26;
    const labelX = M + 270;
    c.totals.forEach((t, i) => {
      const bold = i === 1;
      text(t.label, labelX, y, bold ? 12 : 11, bold ? serifBold : serif, ink, 150);
      textRight(t.amount, y, bold ? 12 : 11, bold ? serifBold : serif, ink, 90);
      y -= 20;
    });

    // Payment line
    y -= 14;
    rule(y, gold, 0.6);
    y -= 24;
    text(c.paymentLine, M, y, 11, serif);

    // Footer
    rule(M + 22, gold, 0.6);
    text("White Rabbit LA", M, M + 6, 9, serif, gold);
    textRight(c.invoiceNumber, M + 6, 9, serif, gold);

    const bytes = await doc.save();
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  } catch (e) {
    console.error("invoice PDF generation failed", e);
    return null;
  }
}
