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

// ---------------------------------------------------------------------------
// PAID invoices, one per payment, for the paid in full email. Everything below
// is separate from the signing invoice above, which it never changes. Sent only
// while PAID_IN_FULL_INVOICE_EMAIL_ENABLED (feature-flags.ts) is true.
// ---------------------------------------------------------------------------

/** One settled Stripe payment on an invoice. */
export type PaidPayment = {
  paymentIntentId: string;
  chargeId: string;
  amountCents: number;
  paidAtIso: string;
  receiptUrl: string;
  /** Stripe payment_method_details.type, for example "card" or "us_bank_account". */
  methodType: string;
  cardBrand?: string | null;
  cardLast4?: string | null;
};

export type PaidInvoiceOptions = {
  /** Date the invoice number falls back to when the show date cannot be read. */
  numberFallbackIso?: string;
};

export type PaidInvoicePdfContent = {
  invoiceNumber: string;
  invoiceDate: string;
  showDate: string;
  status: string;
  stamp: string;
  business: string[];
  billTo: string[];
  event: string[];
  lineItem: { name: string; description: string; amount: string };
  paymentLabel: string;
  totals: { label: string; amount: string }[];
  paymentBlock: string[];
  receiptUrl: string;
  qrCaption: string;
};

const LA = "America/Los_Angeles";
const validDate = (iso: unknown): Date | null => {
  if (typeof iso !== "string" || !iso) return null;
  const d = new Date(iso);
  return isFinite(d.getTime()) ? d : null;
};

/** "Tuesday, October 6, 2026", or "" when the date cannot be read. */
export function showDateWithYear(raw: unknown): string {
  const d = parseEventDate(raw);
  if (!d) return "";
  // Noon UTC on that date is the same calendar day in Los Angeles.
  return new Date(Date.UTC(d.year, d.month - 1, d.day, 12))
    .toLocaleDateString("en-US", { timeZone: LA, weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

/** The same base number the signing invoice uses: WR-YYYY-MMDD-TOKEN. */
export function invoiceBaseNumber(inv: Invoice, fallbackIso?: string): string {
  const fallback = validDate(fallbackIso) || validDate((inv as { created_at?: string }).created_at) || new Date();
  const day = parseEventDate(inv.event_date, fallback) || todayPacific(fallback);
  const token = String(inv.pay_token || "").slice(0, 6).toUpperCase();
  return `WR-${day.year}-${pad2(day.month)}${pad2(day.day)}-${token}`;
}

/** Base number plus "-1", "-2": one invoice per payment. */
export function paidInvoiceNumber(inv: Invoice, index: number, fallbackIso?: string): string {
  return `${invoiceBaseNumber(inv, fallbackIso)}-${index}`;
}

const CARD_BRANDS: Record<string, string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover",
  diners: "Diners Club", jcb: "JCB", unionpay: "UnionPay",
};

/** "Paid by card through Stripe (Visa ending 4242)", or a plain Stripe line when not a card. */
export function paidByLine(p: PaidPayment): string {
  if (p.methodType !== "card") return "Paid through Stripe";
  const raw = String(p.cardBrand || "").trim();
  const brand = CARD_BRANDS[raw.toLowerCase()] || (raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "");
  const last4 = String(p.cardLast4 || "").trim();
  if (brand && last4) return `Paid by card through Stripe (${brand} ending ${last4})`;
  if (last4) return `Paid by card through Stripe (card ending ${last4})`;
  return "Paid by card through Stripe";
}

/** The text of one PAID invoice. Pure: no PDF library, no network, no database. */
export function paidInvoicePdfContent(
  inv: Invoice, payment: PaidPayment, index: number, count: number, opts: PaidInvoiceOptions = {},
): PaidInvoicePdfContent {
  const paidAt = validDate(payment.paidAtIso) || new Date();
  const total = inv.total_cents;
  const last = index >= count;
  // What is still owed once this payment has landed.
  const remaining = last ? 0 : Math.max(total - payment.amountCents, 0);
  const showDate = showDateWithYear(inv.event_date);

  const invoiceDate = paidAt.toLocaleDateString("en-US", { timeZone: LA, month: "long", day: "numeric", year: "numeric" });
  const time = paidAt.toLocaleTimeString("en-US", { timeZone: LA, hour: "numeric", minute: "2-digit" })
    .replace(/[\u202F\u00A0]/g, " ");

  let paymentLabel = "Paid in full";
  if (count > 1) {
    const pct = total > 0 ? Math.round((payment.amountCents / total) * 100) : 0;
    paymentLabel = last ? `Payment ${index} of ${count}: balance` : `Payment ${index} of ${count}: ${pct}% deposit`;
  }

  const event: string[] = [];
  if (inv.event_type) event.push(inv.event_type);
  if (inv.venue) event.push(inv.venue);
  if (showDate) event.push(showDate);

  return {
    invoiceNumber: paidInvoiceNumber(inv, index, opts.numberFallbackIso || (inv as { created_at?: string }).created_at || payment.paidAtIso),
    invoiceDate,
    showDate,
    status: "Paid",
    stamp: "PAID",
    business: [...INVOICE_BUSINESS_BLOCK],
    billTo: [inv.client_name, inv.client_email].filter((v): v is string => !!v),
    event,
    lineItem: {
      name: inv.tier_name || "White Rabbit LA performance",
      description: "close-up magic performance by Scott Syme",
      amount: invoiceMoney(total),
    },
    paymentLabel,
    totals: [
      { label: "Show total", amount: invoiceMoney(total) },
      { label: "Paid on this invoice", amount: invoiceMoney(payment.amountCents) },
      { label: "Balance remaining", amount: invoiceMoney(remaining) },
    ],
    paymentBlock: [
      `Received on ${invoiceDate} at ${time} PT`,
      paidByLine(payment),
      `Stripe payment reference: ${payment.paymentIntentId}`,
      `Stripe charge reference: ${payment.chargeId}`,
    ],
    receiptUrl: payment.receiptUrl,
    qrCaption: "Scan for Stripe receipt",
  };
}

/** Render one PAID invoice to a one-page PDF with a receipt QR code. Returns base64, or null on any failure. Never throws. */
export async function buildPaidInvoicePdf(
  inv: Invoice, payment: PaidPayment, index: number, count: number, opts: PaidInvoiceOptions = {},
): Promise<string | null> {
  try {
    const c = paidInvoicePdfContent(inv, payment, index, count, opts);
    if (!/^https:\/\/\S+$/.test(c.receiptUrl)) throw new Error("receipt link is missing or not https");
    const { PDFDocument, StandardFonts, rgb, degrees } = await import("https://esm.sh/pdf-lib@1.17.1");
    // Small pure QR encoder: byte mode, error correction M, size chosen to fit the link.
    const qrMod: any = await import("https://esm.sh/qrcode-generator@1.4.4");
    const qr = (qrMod.default || qrMod)(0, "M");
    qr.addData(c.receiptUrl, "Byte");
    qr.make();
    const modules: number = qr.getModuleCount();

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
    const rule = (y: number, color: any, thickness: number, x2 = right) =>
      page.drawLine({ start: { x: M, y }, end: { x: x2, y }, thickness, color });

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

    // Totals, with the PAID stamp in the open space to their left
    y -= 26;
    const labelX = M + 270;
    const stampSize = 34;
    const stampW = serifBold.widthOfTextAtSize(c.stamp, stampSize);
    const stampX = M + 34, stampY = y - 46;
    page.drawRectangle({
      x: stampX - 14, y: stampY - 10, width: stampW + 28, height: stampSize + 12,
      borderColor: ink, borderWidth: 2.2, rotate: degrees(10), opacity: 0, borderOpacity: 0.9,
    });
    page.drawText(c.stamp, { x: stampX, y: stampY, size: stampSize, font: serifBold, color: ink, rotate: degrees(10), opacity: 0.9 });

    text(c.paymentLabel, labelX, y, 11, serifBold, gold, right - labelX);
    y -= 20;
    c.totals.forEach((t, i) => {
      const bold = i === 1;
      text(t.label, labelX, y, bold ? 12 : 11, bold ? serifBold : serif, ink, 150);
      textRight(t.amount, y, bold ? 12 : 11, bold ? serifBold : serif, ink, 90);
      y -= 20;
    });

    // Payment block (left) and receipt QR code (bottom right)
    const qrSize = 96, quiet = 4;
    const cell = qrSize / (modules + quiet * 2);
    const qrX = right - qrSize;
    const qrTop = Math.min(y - 30, M + 60 + qrSize + 60);
    const qrY = Math.max(qrTop - qrSize, M + 52);
    y -= 14;
    rule(y, gold, 0.6, qrX - 20);
    y -= 22;
    text("PAYMENT", M, y, 8.5, serifBold, gold);
    y -= 16;
    const blockW = qrX - 24 - M;
    for (const line of c.paymentBlock) { text(line, M, y, 10.5, serif, ink, blockW); y -= 15; }

    page.drawRectangle({ x: qrX, y: qrY, width: qrSize, height: qrSize, color: rgb(1, 1, 1) });
    for (let r = 0; r < modules; r++) {
      let run = -1;
      for (let col = 0; col <= modules; col++) {
        const dark = col < modules && qr.isDark(r, col);
        if (dark && run < 0) run = col;
        if (!dark && run >= 0) {
          // One rectangle per run of dark squares keeps the file small and seam free.
          page.drawRectangle({
            x: qrX + (quiet + run) * cell,
            y: qrY + qrSize - (quiet + r + 1) * cell,
            width: (col - run) * cell,
            height: cell,
            color: ink,
          });
          run = -1;
        }
      }
    }
    const cap = safe(c.qrCaption);
    page.drawText(cap, { x: qrX + (qrSize - serif.widthOfTextAtSize(cap, 8.5)) / 2, y: qrY - 12, size: 8.5, font: serif, color: ink });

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
    console.error("paid invoice PDF generation failed", e);
    return null;
  }
}
