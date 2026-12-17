import { beforeAll, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import legacy from "./fixtures/stationery-dark-legacy.json";
import { STATIONERY_EMAILS_ENABLED } from "../../supabase/functions/_shared/feature-flags";
import {
  STATIONERY_ASSETS,
  STATIONERY_ASSET_BASE,
  STATIONERY_COLORS,
  darkenInvoiceFragment,
  darkenPostShowFragment,
  renderStationeryPostShow,
  renderStationeryShell,
  renderWelcomeConfirmation,
} from "../../supabase/functions/_shared/stationery-email";
import { POST_SHOW_SOURCE, loadPostShowTemplates } from "../../scripts/load-post-show-templates";
import { PREVIEW_DIR, renderInvoicePreviews } from "../../scripts/render-stationery-previews";

// Dark stationery for the invoice, paid-in-full and post-show emails. The
// fixture holds those emails exactly as the code built them before this work.
// With the switch off every one must still equal it, character for character.

// invoice-email.ts pulls in the send gate, which imports the database client
// from a URL. Nothing under test sends.
vi.mock("../../supabase/functions/_shared/send-gate.ts", () => ({ gatedSend: vi.fn(), gatedResendFetch: vi.fn() }));
const invoicePath = "../../supabase/functions/_shared/invoice-email.ts";
const paidInFullPath = "../../supabase/functions/_shared/paid-in-full-email.ts";
const flagsPath = "../../supabase/functions/_shared/feature-flags.ts";
/* eslint-disable @typescript-eslint/no-explicit-any */

const read = (path: string) => readFileSync(path, "utf8");
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const C = STATIONERY_COLORS;

type Case = { key: string; fn: string; args: any[]; out: { subject: string; html: string; text?: string } };
const invoiceCases = legacy.invoice as Case[];
const postShowCases = legacy.postShow as any[];

/** The source with the switched-off stationery lines taken out again. */
const withoutStationery = (src: string) =>
  src
    .replace(/^import \{ STATIONERY_EMAILS_ENABLED \} from "[^"]*feature-flags\.ts";\n/m, "")
    .replace(/^import \{ renderStationery\w+ \} from "[^"]*stationery-email\.ts";\n/m, "")
    .replace(/^ {2}\/\/ stationery:start[\s\S]*?^ {2}\/\/ stationery:end\n/m, "");

const textNodes = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/g, "")
    .replace(/<title>[\s\S]*?<\/title>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/<[^>]+>/)
    .map((t) => t.replace(/&#39;/g, "'").replace(/\s+/g, " ").trim())
    .filter(Boolean);

const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !h.includes("fonts.googleapis.com"));

/** Every piece of `want` appears in `have`, in the same order. */
function expectInOrder(have: string[], want: string[], label: string) {
  let at = 0;
  for (const piece of want) {
    const found = have.indexOf(piece, at);
    expect(found, `${label}: ${piece}`).toBeGreaterThan(-1);
    at = found + 1;
  }
}

const TEXT_COLORS = [C.ink, C.muted, C.gold, C.goldBright, C.card, "inherit"];
const BACKGROUNDS = [C.outer, C.card, C.panel, C.gold];
const OLD_COLORS = [
  "#FBF7EE", "#EFE7D5", "#1E3B2F", "#33261D", "#6E604F", "#722433", "#B08D4C", "#D8C69E", "#F6F0E2", "#0F2A1E", // cream stationery
  "#F8F5F0", "#223D34", "#ffffff", "#e3ddd3", "#6c7a72", "#C9A3A8", "#D4A843", // invoice shell
  "#335747", "#F5F0E8", "#1e352c", "rgba(245,240,232", "rgba(201,163,168", // post-show
];

/** The checks every dark email must pass. */
function expectDark(html: string, label: string) {
  expect(html, label).toContain('<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">');
  expect(html).toContain(":root{color-scheme:dark;supported-color-schemes:dark}");
  expect(html).not.toMatch(/content="[^"]*light|:root\{[^}]*light/);
  expect(html).toContain(`<body class="bgo" bgcolor="${C.outer}" style="margin:0;padding:0;background-color:${C.outer};">`);
  expect(html).toContain(`class="bgo" bgcolor="${C.outer}" style="background-color:${C.outer};">`);
  expect(html).toContain(`class="wrap bgp" bgcolor="${C.card}" style="width:600px;max-width:600px;background-color:${C.card};`);
  // Light or dark mode in the mail app, the overrides land on the same palette.
  for (const scheme of ["dark", "light"])
    expect(html).toContain(`@media (prefers-color-scheme:${scheme}){.bgo{background-color:${C.outer}!important}.bgp{background-color:${C.card}!important}`);
  expect(html).toContain(`[data-ogsc] .ink{color:${C.ink}!important}`);
  expect(html).toContain(`[data-ogsb] .bgp{background-color:${C.card}!important}`);
  expect(html).toContain(`${STATIONERY_ASSET_BASE}/wr-wordmark-ivory-gold.png`);
  expect(html).not.toContain("wr-wordmark-green-gold.png");
  for (const old of OLD_COLORS) expect(html.toLowerCase(), `${label} ${old}`).not.toContain(old.toLowerCase());

  const body = html.slice(html.indexOf("<body"));
  // Every text color is ivory, sage or gold (deep green only on the gold button).
  for (const m of body.matchAll(/(?:^|[;"\s])color:\s*([^;"]+)/g)) expect(TEXT_COLORS, `${label} color ${m[1]}`).toContain(m[1].trim());
  for (const m of body.matchAll(/background(?:-color)?:\s*([^;"]+)/g)) expect(BACKGROUNDS, `${label} background ${m[1]}`).toContain(m[1].trim());
  for (const m of body.matchAll(/bgcolor="([^"]*)"/g)) expect(BACKGROUNDS).toContain(m[1]);
  // Deep green text only ever sits on the gold button.
  for (const m of body.matchAll(/<(\w+)[^>]*[;"\s]color:#121E17[^>]*>/gi)) expect(m[0].includes('class="sans btn"') || m[0].includes(`background-color:${C.gold}`), m[0]).toBe(true);
  // Every background has its bgcolor twin, so Outlook and forced dark modes keep it.
  for (const m of body.matchAll(/<(?:body|table|td)[^>]*background-color:(#[0-9A-Fa-f]{6})[^>]*>/g)) expect(m[0], label).toContain(`bgcolor="${m[1]}"`);
  expect(body).not.toMatch(/<div[^>]*background/);
}

describe("switch off: invoice, paid-in-full and post-show emails are unchanged", () => {
  // The switch is on now, so this block holds it off itself.
  let invoice: any;
  let paidInFull: any;

  beforeAll(async () => {
    vi.resetModules();
    vi.doMock(flagsPath, async (original) => ({ ...(await original<Record<string, unknown>>()), STATIONERY_EMAILS_ENABLED: false }));
    invoice = await import(/* @vite-ignore */ invoicePath);
    paidInFull = await import(/* @vite-ignore */ paidInFullPath);
    vi.doUnmock(flagsPath);
  });

  it("the switch itself is on", () => {
    expect(STATIONERY_EMAILS_ENABLED).toBe(true);
  });

  it("every invoice, reminder, receipt, payment failed and paid-in-full email", () => {
    expect(invoiceCases.length).toBe(29);
    for (const c of invoiceCases) {
      const fn = c.fn === "paidInFullInvoicesEmail" ? paidInFull[c.fn] : invoice[c.fn];
      expect(fn(...c.args), c.key).toEqual(c.out);
    }
    for (const s of legacy.shells as any[]) expect(invoice.emailShell(...s.args)).toBe(s.out);
  });

  it("every post-show email: thank you, referral and the five holiday notes", () => {
    const t = loadPostShowTemplates(false);
    expect(postShowCases.length).toBe(9);
    for (const c of postShowCases) {
      const out = c.fn === "buildHolidayEmail"
        ? t.buildHolidayEmail(c.deal, t.HOLIDAYS.find((h) => h.key === c.holiday))
        : (t as any)[c.fn](c.deal);
      expect(out, c.key).toEqual(c.out);
    }
  });

  it("the only source change is the switched-off stationery block", () => {
    expect(sha(withoutStationery(read(POST_SHOW_SOURCE)))).toBe(legacy.postShowSourceSha);
    expect(sha(withoutStationery(read("supabase/functions/_shared/invoice-email.ts")))).toBe(legacy.invoiceEmailSourceSha);
    expect(sha(read("supabase/functions/_shared/paid-in-full-email.ts"))).toBe(legacy.paidInFullSourceSha);
    for (const path of [POST_SHOW_SOURCE, "supabase/functions/_shared/invoice-email.ts"]) {
      const src = read(path);
      expect(src.split("// stationery:start").length).toBe(2);
      expect(src).toMatch(/\/\/ stationery:start[^\n]*\n[^\n]*\n {2}if \(STATIONERY_EMAILS_ENABLED\) \{\n {4}try \{/);
    }
    // The holiday phase and the cold emails were not part of this.
    expect(read(POST_SHOW_SOURCE)).toContain("const HOLIDAY_PHASE_ENABLED = false;");
    for (const path of ["supabase/functions/cold-drip/index.ts", "supabase/functions/_shared/cold-locked-sequences.ts"])
      expect(read(path)).not.toMatch(/stationery/i);
  });
});

describe("switch on: invoice and paid-in-full emails use the dark stationery", () => {
  let invoice: any;
  let paidInFull: any;
  const render = (c: Case) => (c.fn === "paidInFullInvoicesEmail" ? paidInFull[c.fn] : invoice[c.fn])(...c.args);

  beforeAll(async () => {
    vi.resetModules();
    vi.doMock(flagsPath, async (original) => ({ ...(await original<Record<string, unknown>>()), STATIONERY_EMAILS_ENABLED: true }));
    invoice = await import(/* @vite-ignore */ invoicePath);
    paidInFull = await import(/* @vite-ignore */ paidInFullPath);
    vi.doUnmock(flagsPath);
  });

  it.each(invoiceCases.map((c) => [c.key, c] as const))("%s", (_key, c) => {
    const on = render(c);
    expect(on.subject).toBe(c.out.subject);
    if (c.out.text !== undefined) expect(on.text).toBe(c.out.text);
    expect(on.html).not.toBe(c.out.html);
    expectDark(on.html, c.key);
    expect(on.html).toContain("Suspend Everything");
    expect(on.html).toContain(STATIONERY_ASSETS.flourish);
    expect(on.html).toContain(STATIONERY_ASSETS.signature);
    expect(on.html).toContain("SCOTT SYME &nbsp;|&nbsp; WHITE RABBIT LA<br>FOUNDER &amp; MAGICIAN<br><span class=\"sig-contact\"><a href=\"tel:+14243941850\"");

    // Words, in order. The old one-line footer is the only thing replaced, by the contact strip.
    const nodes = textNodes(c.out.html);
    expect(nodes[0]).toBe("White Rabbit LA");
    const footerAt = nodes.findIndex((n) => n.startsWith("Scott Syme · White Rabbit LA"));
    const kept = nodes.slice(1, footerAt < 0 ? undefined : footerAt);
    expect(kept.length).toBeGreaterThan(2);
    expectInOrder(textNodes(on.html), kept, c.key);

    // Links and amounts.
    const oldLinks = hrefs(c.out.html).filter((h) => !h.startsWith("mailto:") || footerAt < 0);
    for (const link of oldLinks) expect(hrefs(on.html), link).toContain(link);
    const amounts = (html: string) => (html.match(/\$[\d,]+(?:\.\d+)?/g) || []).join(" ");
    expect(amounts(on.html)).toBe(amounts(c.out.html));
    expect(on.html).not.toMatch(/undefined|\{\{/);
  });

  it("keeps every invoice and paid-in-full contact line together on phones", () => {
    for (const c of invoiceCases) {
      const html = render(c).html;
      expect(html, c.key).toContain(".sig-contact{font-size:8px!important;letter-spacing:0!important;white-space:nowrap!important}");
      expect(html, c.key).toContain('<br><span class="sig-contact"><a href="tel:+14243941850"');
      expect(html, c.key).toContain("scott.syme@whiterabbitla.com</a></span></p>");
    }
  });

  it("the pay button is champagne gold with deep green lettering", () => {
    const html = invoice.invoiceEmail(invoiceCases[0].args[0]).html;
    expect(html).toContain(`<td align="center" bgcolor="${C.gold}" style="background-color:${C.gold};">`);
    expect(html).toMatch(new RegExp(`<a href="https://whiterabbitla.com/pay/abcdef1234567890" target="_blank" class="sans btn" style="[^"]*color:${C.card};[^"]*">View &amp; pay invoice</a>`));
  });

  it("the detail box is a dark panel in a table", () => {
    const html = invoice.invoiceEmail(invoiceCases[0].args[0]).html;
    expect(html).toContain(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bgn" bgcolor="${C.panel}" style="margin:24px 0;background-color:${C.panel};border:1px solid ${C.line};"><tr><td bgcolor="${C.panel}" class="bgn ink" style="background-color:${C.panel};color:${C.ink};padding:20px 22px;`);
    expect(html).toContain("<strong>Total:</strong> $3,000");
  });

  it("paid in full keeps its own business footer under the strip", () => {
    const c = invoiceCases.find((x) => x.key === "paid in full, two payments")!;
    const html = render(c).html;
    for (const line of ["White Rabbit Entertainment Productions LLC", "DBA White Rabbit LA", "7393 W. Manchester Ave #209", "Los Angeles, CA 90045", ">whiterabbitla.com</a>"])
      expect(html.indexOf(line)).toBeGreaterThan(html.indexOf("FOUNDER &amp; MAGICIAN"));
    expect(html).not.toContain("View invoice");
  });

  it("saved previews are current", () => {
    const files = renderInvoicePreviews(invoice, paidInFull);
    expect(Object.keys(files).sort()).toEqual([
      "balance-reminder.html", "invoice-reminder.html", "invoice.html", "paid-in-full.html", "payment-failed.html",
      "receipt-deposit.html", "tomorrow.html", "two-weeks.html",
    ]);
    for (const [name, html] of Object.entries(files)) {
      if (process.env.UPDATE_STATIONERY_PREVIEWS === "1") {
        mkdirSync(PREVIEW_DIR, { recursive: true });
        writeFileSync(`${PREVIEW_DIR}/${name}`, html);
      }
      expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
      expect(read(`${PREVIEW_DIR}/${name}`), name).toBe(html);
    }
  });
});

describe("switch on: post-show emails use the dark stationery", () => {
  const t = loadPostShowTemplates(true);
  const render = (c: any) =>
    c.fn === "buildHolidayEmail" ? t.buildHolidayEmail(c.deal, t.HOLIDAYS.find((h) => h.key === c.holiday)) : (t as any)[c.fn](c.deal);

  it.each(postShowCases.map((c) => [c.key, c] as const))("%s", (_key, c) => {
    const on = render(c);
    expect(on.subject).toBe(c.out.subject);
    expect(on.preheader).toBe(c.out.preheader);
    expect(on.html).not.toBe(c.out.html);
    expectDark(on.html, c.key);
    expect(on.html).toContain("Suspend Everything");
    // Copy, in order, and every link: tracked buttons, phone, site, unsubscribe.
    expectInOrder(textNodes(on.html), textNodes(c.out.html), c.key);
    expect(hrefs(on.html)).toEqual(hrefs(c.out.html));
    expect(on.html).toContain("https://whiterabbitla.com/unsubscribe?email=alexandra%2Breed%40example.com");
    // The open pixel is the same one, after the card.
    const pixel = c.out.html.match(/<img src="[^"]*track-open[^"]*"[^>]*>/)![0];
    expect(on.html.endsWith(`</td></tr></table>\n${pixel}\n</body></html>`)).toBe(true);
    expect(on.html).toContain("White Rabbit Entertainment Productions LLC, DBA White Rabbit LA");
  });

  it("the button is champagne gold with deep green lettering", () => {
    const html = render(postShowCases[0]).html;
    expect(html).toMatch(new RegExp(`color:${C.card}; background-color:${C.gold}; text-decoration:none; font-weight:bold; border-radius:2px;">Share A Few Words</a>`));
  });
});

describe("dark stationery helpers", () => {
  it.each([false, true])("welcome paidInFull=%s uses the dark letter header without a hero image", (paidInFull) => {
    const { html } = renderWelcomeConfirmation({ paidInFull, agreementFilename: "Agreement.pdf", receiptFilename: "Receipt.pdf" });
    expectDark(html, "welcome");
    expect(html).not.toContain(STATIONERY_ASSETS.masthead);
    const images = [...html.matchAll(/<img[^>]*src="([^"]*)"/g)].map((m) => m[1]);
    expect(images).toEqual([STATIONERY_ASSETS.wordmark, STATIONERY_ASSETS.flourish, STATIONERY_ASSETS.signature]);
    expect(STATIONERY_ASSETS.welcomeHero).toBe(`${STATIONERY_ASSET_BASE}/wr-welcome-desert-hero-vignette.jpg`);
    expect(html).not.toContain(STATIONERY_ASSETS.welcomeHero);
    expect(html).not.toContain('padding:30px 56px 0;background-color:#121E17;');
    expect(html).not.toContain('border:1px solid #2A352C');
    expect(html).not.toContain('padding:8px;background-color:#0B120E');
    expect(html).not.toContain('wr-welcome-desert-hero.jpg');
  });

  it("recolor without touching words", () => {
    expect(darkenInvoiceFragment('<p style="color:#6c7a72;">A &amp; B $1,500</p>')).toBe(`<p style="color:${C.muted};">A &amp; B $1,500</p>`);
    expect(darkenInvoiceFragment('<h1 style="color:#223D34;">T</h1>')).toBe(`<h1 style="color:${C.ink};">T</h1>`);
    expect(darkenInvoiceFragment(null as any)).toBe("");
    expect(darkenPostShowFragment('<a style="color:#C9A3A8; border-bottom:1px solid rgba(201,163,168,0.3);">x</a>'))
      .toBe(`<a style="color:${C.gold}; border-bottom:1px solid rgba(200,169,110,0.4);">x</a>`);
    expect(darkenPostShowFragment('<p style="color:rgba(245,240,232,0.75);">a</p><p style="color:rgba(245,240,232,0.35);">b</p>'))
      .toBe(`<p style="color:${C.ink};">a</p><p style="color:${C.muted};">b</p>`);
  });

  it("the shells stand alone: no button without a link, footer only when given", () => {
    const plain = renderStationeryShell({ bodyHtml: "<p>Body</p>" });
    expect(plain).not.toContain('class="sans btn"');
    expect(plain).toContain("<p>Body</p>");
    expectDark(plain, "plain shell");
    const withFooter = renderStationeryShell({ bodyHtml: "<p>Body</p>", ctaUrl: "https://whiterabbitla.com/pay/x", ctaLabel: "Pay & go", footerHtml: "CUSTOM FOOTER" });
    expect(withFooter).toContain(">Pay &amp; go</a>");
    expect(withFooter).toContain("CUSTOM FOOTER</p>");
    const post = renderStationeryPostShow({ preheader: "It's here", innerHtml: "<tr><td>Row</td></tr>", footerHtml: "<tr><td>Foot</td></tr>", openPixelHtml: "<img src=\"p\" />" });
    expect(post).toContain("It&#39;s here</div>");
    expect(post.indexOf("<tr><td>Row</td></tr>")).toBeLessThan(post.indexOf("<tr><td>Foot</td></tr>"));
    expect(post.endsWith("</table>\n<img src=\"p\" />\n</body></html>")).toBe(true);
  });

  it("the palette is the one Scott chose", () => {
    expect(STATIONERY_COLORS).toEqual({
      outer: "#0B120E", card: "#121E17", panel: "#18261E", ink: "#F2ECE1", muted: "#C7C1B5", gold: "#C8A96E", goldBright: "#D4AF6A", line: "#2E3A31",
    });
  });
});
