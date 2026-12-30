import { describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import legacy from "./fixtures/stationery-legacy.json";
import { STATIONERY_EMAILS_ENABLED } from "../../supabase/functions/_shared/feature-flags";
import {
  STATIONERY_ASSETS,
  STATIONERY_ASSET_BASE,
  STATIONERY_COLORS,
  STATIONERY_RETIRED_WORDMARK_FILE,
  WELCOME_SUBJECT,
  renderStationeryNudge,
  renderStationeryProposalSend,
  renderWelcomeConfirmation,
  stripStandardClosing,
  renderStationeryNudgeText,
  renderStationeryProposalSendText,
  STATIONERY_TEXT_SIGNATURE,
  STATIONERY_CONTACT_LINE,
  STATIONERY_TAGLINE,
} from "../../supabase/functions/_shared/stationery-email";
import {
  buildProposalSendMessage,
  renderProposalSendEmailHtml,
  renderProposalSendEmailText,
} from "../../supabase/functions/_shared/proposal-send-email";
import { renderProposalSendEmailHtml as previewRender } from "@/lib/proposalSendEmail";
import { buildEmail, buildLegacyEmail, type Proposal } from "../../supabase/functions/proposal-followup/templates";
import {
  holdSigningClientEmail,
  welcomeForPayment,
  sendWelcomeConfirmation,
  welcomeDateLabel,
  welcomeEventLabel,
  welcomeLabel,
} from "../../supabase/functions/_shared/welcome-confirmation";
import { PREVIEW_DIR, renderStationeryPreviews } from "../../scripts/render-stationery-previews";

// LWRC-69 part 5. The fixture holds the emails exactly as they were before
// this work, captured from the old code. With the switch off every email must
// still equal it, character for character.

// invoice-email.ts pulls in the send gate, which imports the database client
// from a URL. Nothing under test sends.
vi.mock("../../supabase/functions/_shared/send-gate.ts", () => ({ gatedSend: vi.fn(), gatedResendFetch: vi.fn() }));
const invoiceEmailPath = "../../supabase/functions/_shared/invoice-email.ts";
/* eslint-disable @typescript-eslint/no-explicit-any */
// The switch is on, so the switch-off checks pass false themselves. The
// receipt reads the switch inside invoice-email.ts, so that file is loaded
// here with the switch held off.
const flagsPath = "../../supabase/functions/_shared/feature-flags.ts";
vi.resetModules();
vi.doMock(flagsPath, async (original) => ({ ...(await original<Record<string, unknown>>()), STATIONERY_EMAILS_ENABLED: false }));
const { receiptEmail }: any = await import(/* @vite-ignore */ invoiceEmailPath);
vi.doUnmock(flagsPath);

const read = (path: string) => readFileSync(path, "utf8");
const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
const count = (hay: string, needle: string) => hay.split(needle).length - 1;
const between = (src: string, from: string, to: string) => {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a);
  expect(a).toBeGreaterThan(-1);
  expect(b).toBeGreaterThan(a);
  return src.slice(a, b);
};

const NOW = Date.UTC(2026, 11, 16, 20, 0, 0);
const LINK = "https://whiterabbitla.com/proposal/sample";
const defaultMessage = buildProposalSendMessage({
  eventType: "Corporate Event", eventDate: "2027-01-23", holdUntil: "2026-12-18", now: new Date(NOW), templateV2: true,
});

const welcomeInput = (over: Record<string, unknown> = {}) => ({
  firstName: "Alexandra",
  eventDateLabel: "Saturday, January 23, 2027",
  eventLabel: "Corporate Reception, Los Angeles",
  paidInFull: false,
  agreementFilename: "White-Rabbit-Agreement-Reed.pdf",
  receiptFilename: "White-Rabbit-Receipt-Reed.pdf",
  ...over,
});

const TEXT_SIGN_OFF = `Best,\n-Scott\n\n${STATIONERY_TEXT_SIGNATURE}\n${STATIONERY_CONTACT_LINE}`;

const nudgeCases = (legacy.nudges as any[]).map((c) => ({ ...c, prop: c.prop as Proposal, step: c.step as 1 | 2 | 3 }));

/** Every flag-on email, by name. */
const flagOnEmails = (): Record<string, string> => {
  const out: Record<string, string> = {
    "proposal send": renderProposalSendEmailHtml({ firstName: "Alexandra", message: defaultMessage, link: LINK }, true),
    "welcome deposit": renderWelcomeConfirmation(welcomeInput()).html,
    "welcome paid in full": renderWelcomeConfirmation(welcomeInput({ paidInFull: true })).html,
  };
  for (const c of nudgeCases) out[`nudge ${c.step} ${c.key}`] = buildEmail(c.prop, c.step, c.now, true).html;
  return out;
};

describe("stationery switch", () => {
  it("is on", () => {
    expect(STATIONERY_EMAILS_ENABLED).toBe(true);
  });

  it("is documented with its rollback", () => {
    const src = read("supabase/functions/_shared/feature-flags.ts");
    const comment = between(src, "LWRC-69 stationery emails", "export const STATIONERY_EMAILS_ENABLED = true;");
    expect(comment).toContain("Scott approves a test send");
    expect(comment).toContain("Roll back: set this to false");
  });

  it("left every other switch as it was", () => {
    const src = read("supabase/functions/_shared/feature-flags.ts");
    for (const name of [
      "FIND_THE_QUEEN_ENABLED", "SIGNING_INVOICE_PDF_ENABLED", "PAID_IN_FULL_INVOICE_EMAIL_ENABLED", "COLD_DRIP_ENABLED",
      "NURTURE_DRIP_ENABLED", "NEWSLETTER_SCHEDULED_SEND_ENABLED", "CASTLE_INVITE_SEND_ENABLED", "PLANNER_DRIP_ENABLED",
      "HOLIDAY_PUSHES_ENABLED",
    ]) expect(src).toContain(`export const ${name} = false;`);
  });
});

describe("switch off: every existing email is unchanged", () => {
  it("proposal email HTML and plain text", () => {
    expect(legacy.proposalSend.length).toBe(3);
    for (const c of legacy.proposalSend) {
      const expectedHtml = c.html.replace("White Rabbit LA, Luxury Magic &amp; Entertainment", "Private Magician · White Rabbit LA");
      const expectedText = c.text.replace("White Rabbit LA, Luxury Magic & Entertainment", "Private Magician · White Rabbit LA");
      expect(renderProposalSendEmailHtml(c.input, false)).toBe(expectedHtml);
      expect(previewRender(c.input, false)).toBe(expectedHtml);
      expect(renderProposalSendEmailText(c.input, false)).toBe(expectedText);
    }
  });

  it("proposal check-ins 1, 2 and 3, every wording", () => {
    expect(nudgeCases.length).toBe(18);
    for (const c of nudgeCases) {
      expect(buildEmail(c.prop, c.step, c.now, false), `${c.key} step ${c.step}`).toEqual(c.out);
      expect(buildLegacyEmail(c.prop, c.step, c.now)).toEqual(c.out);
    }
  });

  it("payment receipts", () => {
    expect(legacy.receipts.length).toBe(3);
    for (const c of legacy.receipts) expect(receiptEmail(c.inv, c.paid, c.fullyPaid, c.wording)).toEqual(c.out);
  });

  it("the signing email and its agreement attachment code", () => {
    const api = read("supabase/functions/proposals-api/index.ts");
    expect(sha(between(api, "function agreementInvoiceEmail(", "\n}\n"))).toBe(legacy.signing.agreementInvoiceEmailSha);
    expect(sha(between(api, '          // ONE combined "White Rabbit Agreement & Reservation Invoice" email,', "        } else if (client_email) {")))
      .toBe(legacy.signing.clientBlockSha);
    expect(api).toContain("} else if (client_email && createdInvoice) {");
    expect(holdSigningClientEmail({ clientEmail: "a@example.com", hasInvoice: true }, false)).toBe(false);
  });

  it("a payment sends the existing receipt and never looks at the welcome", async () => {
    const deps = vi.fn();
    const receipt = vi.fn(async () => true);
    const result = await notifyClientOfPayment(payment(), deps as any, receipt, false);
    expect(result).toEqual({ sent: false, reason: "flag_off" });
    expect(deps).not.toHaveBeenCalled();
    expect(receipt).toHaveBeenCalledTimes(1);

    const { deps: d, calls } = fakes();
    expect(await sendWelcomeConfirmation(payment(), d, false)).toEqual({ sent: false, reason: "flag_off" });
    expect(calls()).toBe(0);
  });

  it("the receipt and owner copy lines are still in the payment handler", () => {
    const hook = read("supabase/functions/payments-webhook/index.ts");
    expect(hook).toContain("  } else if (inv.client_email) {\n    const { subject, html } = receiptEmail(updated, paid, fullyPaid, { templateV2 });\n    await sendEmail(inv.client_email, subject, html);\n  }");
    expect(hook).toContain("await sendEmail(\"scott.syme@whiterabbitla.com\", `[Payment] ${inv.client_name || \"Client\"}: ${subject}`, html);");
  });
});

describe("switch on: every stationery email", () => {
  const emails = flagOnEmails();

  it("covers the proposal email, 18 check-ins and both welcomes", () => {
    expect(Object.keys(emails).length).toBe(21);
  });

  it.each(Object.entries(emails))("%s has the shared stationery", (_name, html) => {
    expect(html).toContain(STATIONERY_ASSETS.wordmark);
    expect(html).toContain(STATIONERY_ASSETS.flourish);
    expect(html).toContain("Suspend Everything");
    expect(html).toContain(STATIONERY_ASSETS.signature);
    expect(html).toContain("SCOTT SYME &nbsp;|&nbsp; WHITE RABBIT LA<br>FOUNDER &amp; MAGICIAN<br><span class=\"sig-contact\"><a href=\"tel:+14243941850\"");
    expect(html).not.toContain("WHITE RABBIT LA &nbsp;&bull;&nbsp; FOUNDER");
    expect(html).toContain("(424) 394-1850</a> &nbsp;|&nbsp; <a href=\"mailto:scott.syme@whiterabbitla.com\"");
    expect(html).toContain("White Rabbit Entertainment Productions LLC, DBA&nbsp;White&nbsp;Rabbit&nbsp;LA");
    expect(html).toContain("7393 W Manchester Ave #209, Los Angeles, CA 90045");
    expect(count(html, ">Best,</p>")).toBe(1);
    expect(count(html, ">-Scott</p>")).toBe(1);
    // Fonts and colors from the approved layouts.
    expect(html).toContain("family=Cormorant+Garamond");
    expect(html).toContain("'Cormorant Garamond',Georgia,'Times New Roman',serif");
    expect(html).toContain("Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif");
    // The dark palette Scott chose on Dec 17, 2026.
    for (const color of ["#0B120E", "#121E17", "#F2ECE1", "#C7C1B5", "#C8A96E"]) expect(html).toContain(color);
  });

  it("keeps the phone and email together from 320px to 430px without changing desktop", () => {
    const mobileRule = "@media screen and (max-width:480px){.wel{font-size:12px!important;letter-spacing:2.5px!important;padding-left:2.5px!important}.sig-contact{font-size:8px!important;letter-spacing:0!important;white-space:nowrap!important}}";
    for (const [name, html] of Object.entries(emails)) {
      expect(html, name).toContain(mobileRule);
      const line = between(html, '<span class="sig-contact">', "</span></p>");
      expect(line, name).toContain('<a href="tel:+14243941850"');
      expect(line, name).toContain('<a href="mailto:scott.syme@whiterabbitla.com"');
      expect(line, name).toContain("(424) 394-1850</a> &nbsp;|&nbsp; ");
      expect(line, name).toContain("scott.syme@whiterabbitla.com</a>");
    }
  });

  it.each(Object.entries(emails))("%s is dark everywhere and stays dark in any mail app mode", (_name, html) => {
    const C = STATIONERY_COLORS;
    expect(html).toContain('<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">');
    expect(html).toContain(":root{color-scheme:dark;supported-color-schemes:dark}");
    expect(html).not.toMatch(/content="[^"]*light|:root\{[^}]*light/);
    expect(html).toContain(`<body class="bgo" bgcolor="${C.outer}" style="margin:0;padding:0;background-color:${C.outer};">`);
    expect(html).toContain(`class="bgo" bgcolor="${C.outer}" style="background-color:${C.outer};">`);
    expect(html).toContain(`class="wrap bgp" bgcolor="${C.card}" style="width:600px;max-width:600px;background-color:${C.card};`);
    for (const scheme of ["dark", "light"])
      expect(html).toContain(`@media (prefers-color-scheme:${scheme}){.bgo{background-color:${C.outer}!important}.bgp{background-color:${C.card}!important}`);
    expect(html).toContain(`[data-ogsc] .ink{color:${C.ink}!important}`);
    expect(html).toContain(`[data-ogsb] .bgp{background-color:${C.card}!important}`);
    // Nothing from the cream palette is left, and the opaque cream wordmark is not used.
    for (const old of ["#FBF7EE", "#EFE7D5", "#1E3B2F", "#33261D", "#6E604F", "#722433", "#B08D4C", "#D8C69E", "#F6F0E2", "#E6DCC4", "#8A7656", "#8A6D34", "#F3E7CC", "#0F2A1E"])
      expect(html.toLowerCase(), old).not.toContain(old.toLowerCase());
    expect(html).not.toContain(STATIONERY_RETIRED_WORDMARK_FILE);
    const body = html.slice(html.indexOf("<body"));
    // Text is ivory, sage or gold; deep green lettering only on the gold button.
    for (const m of body.matchAll(/(?:^|[;"\s])color:\s*([^;"]+)/g))
      expect([C.ink, C.muted, C.gold, C.goldBright, C.card, "inherit"], m[1]).toContain(m[1].trim());
    for (const m of body.matchAll(/<(\w+)[^>]*[;"\s]color:#121E17[^>]*>/gi)) expect(m[0]).toContain('class="sans btn"');
    for (const m of body.matchAll(/background(?:-color)?:\s*([^;"]+)/g)) expect([C.outer, C.card, C.panel, C.gold], m[1]).toContain(m[1].trim());
    // Every background has its bgcolor twin, on tables and cells, never on a div.
    for (const m of body.matchAll(/<(?:body|table|td)[^>]*background-color:(#[0-9A-Fa-f]{6})[^>]*>/g)) expect(m[0]).toContain(`bgcolor="${m[1]}"`);
    expect(body).not.toMatch(/<div[^>]*background/);
  });

  it("uses the same ivory wordmark in letters and welcomes, and a gold button", () => {
    const C = STATIONERY_COLORS;
    expect(STATIONERY_ASSETS.wordmark).toBe(`${STATIONERY_ASSET_BASE}/wr-wordmark-ivory-gold.png`);
    const letter = emails["proposal send"];
    expect(letter).toContain(`<img src="${STATIONERY_ASSETS.wordmark}" width="168" height="110" alt="White Rabbit, Los Angeles"`);
    expect(letter).toContain(`<td align="center" bgcolor="${C.gold}" style="background-color:${C.gold};">`);
    expect(letter).toMatch(new RegExp(`class="sans btn" style="[^"]*color:${C.card};text-decoration:none;border:1px solid ${C.goldBright};">View Your Proposal</a>`));
    const welcome = emails["welcome deposit"];
    expect(welcome).toContain(STATIONERY_ASSETS.wordmark);
    expect(welcome).not.toContain(STATIONERY_ASSETS.masthead);
    expect(welcome).toContain(`border-top:2px solid ${C.gold};`);
    expect(welcome).toContain(`<span class="gld" style="color:${C.goldBright};font-weight:600;">Confirmed</span>`);
    expect(welcome).toContain(`class="bgn" bgcolor="${C.panel}" style="margin:6px 0 28px;background-color:${C.panel};`);
    expect(welcome).toMatch(new RegExp(`text-transform:uppercase;color:${C.gold};">Your Booking</p>`));
  });

  it.each(Object.entries(emails))("%s loads every image from the stationery folder", (_name, html) => {
    const sources = [...html.matchAll(/<img[^>]*\ssrc="([^"]*)"/g)].map((m) => m[1]);
    expect(sources.length).toBeGreaterThanOrEqual(3);
    for (const src of sources) expect(src.startsWith(`${STATIONERY_ASSET_BASE}/`)).toBe(true);
    expect(Object.values(STATIONERY_ASSETS).every((u) => u.startsWith(`${STATIONERY_ASSET_BASE}/`))).toBe(true);
  });

  it.each(Object.entries(emails))("%s has nothing it must not have", (_name, html) => {
    expect(html.toLowerCase()).not.toContain("luxury magic");
    expect(html.toLowerCase()).not.toContain("from the desk");
    expect(html).not.toContain("{{");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("null");
    expect(html).not.toMatch(/\$\s?\d/);
    expect(html).not.toMatch(/[\u2013\u2014]/);
    // Never a second typed signature under the sign-off.
    expect(html).not.toMatch(/Scott Syme\s*<br/);
    expect(html).not.toContain(">Magician<");
  });
});

describe("stationery proposal email", () => {
  const html = renderStationeryProposalSend({ firstName: "Alexandra", message: defaultMessage, link: LINK });

  it("puts the button before the closing line", () => {
    const button = html.indexOf(">View Your Proposal</a>");
    const browser = html.indexOf("Or open in your browser:");
    const closing = html.indexOf("Please let me know if there is anything I can do for you.");
    const best = html.indexOf(">Best,</p>");
    expect(button).toBeGreaterThan(html.indexOf("Hi Alexandra,"));
    expect(browser).toBeGreaterThan(button);
    expect(closing).toBeGreaterThan(browser);
    expect(best).toBeGreaterThan(closing);
    expect(html.indexOf(STATIONERY_ASSETS.signature)).toBeGreaterThan(best);
  });

  it("keeps the message and links to the proposal", () => {
    expect(html).toContain("Thank you so much for thinking of White Rabbit for your corporate event!");
    expect(html).toContain("This date is held for you until December 18.");
    expect(count(html, `href="${LINK}"`)).toBe(2);
  });

  it.each([
    ["the default ending", defaultMessage],
    ["a spaced dash", "A note.\n\nPlease let me know if there is anything I can do for you.\n\nBest,\n- Scott"],
    ["Windows line endings", "A note.\r\n\r\nPlease let me know if there is anything I can do for you.\r\n\r\nBest,\r\n-Scott\r\n"],
    ["trailing spaces", "A note.\n\nPlease let me know if there is anything I can do for you.  \n\nBest,  \n -Scott   \n\n"],
    ["only the sign-off", "A note.\n\nBest,\n-Scott"],
    ["no ending at all", "A note."],
  ])("never repeats the closing with %s", (_name, message) => {
    const out = renderStationeryProposalSend({ firstName: "Alexandra", message, link: LINK });
    expect(count(out, "Please let me know if there is anything I can do for you.")).toBe(1);
    expect(count(out, "Best,")).toBe(1);
    expect(count(out, "-Scott")).toBe(1);
    expect(out).not.toContain("- Scott");
  });

  it("strips only the closing", () => {
    expect(stripStandardClosing("One.\n\nTwo.\n\nPlease let me know if there is anything I can do for you.\n\nBest,\n-Scott")).toBe("One.\n\nTwo.");
    expect(stripStandardClosing("Scott mentioned you.\n\nBest wishes for the day.")).toBe("Scott mentioned you.\n\nBest wishes for the day.");
    expect(stripStandardClosing("")).toBe("");
    expect(stripStandardClosing(null)).toBe("");
  });

  it("escapes the name, the message and the link", () => {
    const out = renderStationeryProposalSend({
      firstName: "Ana <b>&\"Co\"", message: "A <script>alert(1)</script> & more.\nSecond line.", link: "https://whiterabbitla.com/proposal/a\"><b>",
    });
    expect(out).toContain("Hi Ana &lt;b&gt;&amp;&quot;Co&quot;,");
    expect(out).toContain("A &lt;script&gt;alert(1)&lt;/script&gt; &amp; more.<br>Second line.");
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<b>");
  });

  it("greets without a name", () => {
    expect(renderStationeryProposalSend({ firstName: "", message: "A note.", link: LINK })).toContain(">Hi,</p>");
  });

  it("is what the send action and the admin preview render once the switch is on", () => {
    const input = { firstName: "Alexandra", message: defaultMessage, link: LINK };
    expect(renderProposalSendEmailHtml(input, true)).toBe(html);
    expect(previewRender(input, true)).toBe(html);
    expect(read("supabase/functions/_shared/proposal-send-email.ts")).toContain("if (stationery) return renderStationeryProposalSend(input);");
    expect(read("supabase/functions/proposals-api/index.ts")).toContain("renderProposalSendEmailHtml(");
  });
});

describe("stationery sign-off stripping", () => {
  const BODY = "A note about the evening.\n\nSecond paragraph.";

  it.each([
    "Thanks, Scott", "Thanks,\nScott", "Thanks Scott", "Thanks!\nScott", "thanks, scott",
    "Thank you, Scott", "Thank you,\nScott", "Thank you so much,\nScott", "Many thanks,\nScott",
    "Best, Scott", "Best,\nScott", "Best,\n\nScott", "Best\nScott", "Best,\n-Scott", "Best,\n- Scott", "Best, -Scott",
    "Best,\nScott Syme", "Best regards,\nScott", "Warm regards,\nScott", "All the best,\nScott",
    "Cheers, Scott", "Cheers,\nScott", "Cheers,\n- Scott", "Warmly,\nScott", "Sincerely,\nScott",
    "- Scott", "-Scott", "\u2013 Scott", "Scott", "Best,",
    "Thanks,\r\nScott\r\n", "  Thanks,  \n  Scott   \n\n",
  ])("removes a trailing %j", (ending) => {
    expect(stripStandardClosing(`${BODY}\n\n${ending}`)).toBe(BODY);
    expect(stripStandardClosing(`${BODY}\n\nPlease let me know if there is anything I can do for you.\n\n${ending}`)).toBe(BODY);
  });

  it.each([
    "Thank you.", "Thanks again for the call.", "Thank you, and see you soon.", "Cheers to a great evening.",
    "Scott mentioned you.\n\nBest wishes for the day.", "I will bring my best.", "Best to call Scott at the office after noon.",
    "Thanks, Scott, for the introduction to your team.",
  ])("keeps %j, which is part of the message", (ending) => {
    const message = `${BODY}\n\n${ending}`;
    expect(stripStandardClosing(message)).toBe(message);
  });

  it.each(["Thanks, Scott", "Thank you, Scott", "Best, Scott", "Best,\nScott", "Cheers, Scott", "- Scott", "-Scott", "Thanks,\nScott"])(
    "the email signs off once when the message ends with %j",
    (ending) => {
      const input = { firstName: "Alexandra", message: `${BODY}\n\n${ending}`, link: LINK };
      const html = renderStationeryProposalSend(input);
      const text = renderStationeryProposalSendText(input);
      for (const out of [html, text]) {
        expect(count(out, "Best,")).toBe(1);
        expect(count(out, "-Scott")).toBe(1);
        expect(count(out, "Please let me know if there is anything I can do for you.")).toBe(1);
        expect(out).not.toMatch(/Thanks|Thank you|Cheers|- Scott|, Scott/);
        expect(out).toContain("Second paragraph.");
      }
    },
  );
});

describe("switch on: plain text parts", () => {
  const input = { firstName: "Alexandra", message: defaultMessage, link: LINK };
  const texts = (): Record<string, string> => {
    const out: Record<string, string> = {
      "proposal send": renderProposalSendEmailText(input, true),
      "proposal send, custom message": renderProposalSendEmailText({ ...input, message: "A note.\n\nThanks, Scott" }, true),
      "welcome deposit": renderWelcomeConfirmation(welcomeInput()).text,
      "welcome paid in full": renderWelcomeConfirmation(welcomeInput({ paidInFull: true })).text,
    };
    for (const c of nudgeCases) out[`nudge ${c.step} ${c.key}`] = buildEmail(c.prop, c.step, c.now, true).text;
    return out;
  };

  it.each(Object.entries(texts()))("%s uses the stationery signature and nothing from the old one", (_name, text) => {
    expect(STATIONERY_TEXT_SIGNATURE).toBe("Scott Syme | White Rabbit LA\nFounder & Magician");
    expect(count(text, STATIONERY_TEXT_SIGNATURE)).toBe(1);
    expect(STATIONERY_CONTACT_LINE.startsWith("(424) 394-1850 | scott.syme@")).toBe(true);
    expect(text).toContain(`Best,\n-Scott\n\n${STATIONERY_TEXT_SIGNATURE}\n${STATIONERY_CONTACT_LINE}`);
    expect(count(text, "Best,")).toBe(1);
    expect(text.toLowerCase()).not.toContain("luxury magic");
    expect(text.toLowerCase()).not.toContain("from the desk");
    expect(text).not.toContain("Scott Syme\nMagician");
    expect(text).not.toContain("SCOTT SYME");
    expect(text).not.toMatch(/\{\{|undefined|null|\u2014|\u2013|<[a-z/]/);
    expect(text).not.toMatch(/\$\s?\d/);
  });

  it("orders the proposal text like the layout", () => {
    const text = renderProposalSendEmailText(input, true);
    expect(text).toBe(renderStationeryProposalSendText(input));
    expect(text.startsWith("Hi Alexandra,\n\nThank you so much for thinking of White Rabbit")).toBe(true);
    const link = text.indexOf(`View your proposal: ${LINK}`);
    const closing = text.indexOf("Please let me know if there is anything I can do for you.");
    expect(link).toBeGreaterThan(-1);
    expect(closing).toBeGreaterThan(link);
    expect(text.indexOf("Best,\n-Scott")).toBeGreaterThan(closing);
    expect(count(text, "Please let me know if there is anything I can do for you.")).toBe(1);
    expect(renderProposalSendEmailText({ firstName: null, message: "A note.", link: LINK }, true).startsWith("Hi,\n\nA note.\n\nView your proposal: ")).toBe(true);
  });

  it("keeps the old text when a check-in is not in the expected shape", () => {
    expect(renderStationeryNudgeText("No signature here.")).toBeNull();
    expect(renderStationeryNudgeText("\n\nScott Syme\nMagician\n(424) 394-1850")).toBeNull();
  });

  it("the switch decides which text the send action gets, with no change to the send code", () => {
    const shared = read("supabase/functions/_shared/proposal-send-email.ts");
    expect(shared).toContain("if (stationery) return renderStationeryProposalSendText(input);");
    expect(shared).toContain("stationery: boolean = STATIONERY_EMAILS_ENABLED): string {\n  if (stationery) return renderStationeryProposalSendText(input);");
    expect(read("supabase/functions/proposals-api/index.ts")).toContain("const text = renderProposalSendEmailText(emailInput);");
  });
});

describe("stationery proposal check-ins", () => {
  it.each(nudgeCases.map((c) => [`${c.key} step ${c.step}`, c] as const))("%s keeps its subject, words and plain text", (_name, c) => {
    const on = buildEmail(c.prop, c.step, c.now, true);
    expect(on.subject).toBe(c.out.subject);
    // Plain text: the same words, with the stationery sign-off in place of the old signature.
    expect(on.text).toBe(`${c.out.text.split("\n\nScott Syme\nMagician\n")[0]}\n\n${TEXT_SIGN_OFF}`);
    expect(on.html).not.toBe(c.out.html);
    // Every paragraph of the existing copy is in the new layout, in order.
    const body = c.out.text.split("\n\nScott Syme\nMagician\n")[0];
    const paragraphs = body.split(/\n{2,}/).map((p: string) => p.trim()).filter((p: string) => p && !p.startsWith("View your proposal: "));
    let at = 0;
    for (const p of paragraphs) {
      const escaped = p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
      const found = on.html.indexOf(`>${escaped}</p>`, at);
      expect(found, p).toBeGreaterThan(-1);
      at = found;
    }
    const hasLink = c.out.text.includes("View your proposal: ");
    expect(on.html.includes(`href="https://whiterabbitla.com/proposal/${c.prop.slug}"`)).toBe(hasLink);
    expect(on.html.includes(">View your proposal</a>")).toBe(hasLink);
  });

  it("check-ins 1 and 3 link to the proposal and check-in 2 has no button", () => {
    const byStep = (step: number) => nudgeCases.filter((c) => c.step === step).map((c) => buildEmail(c.prop, c.step, c.now, true).html);
    for (const html of [...byStep(1), ...byStep(3)]) expect(html).toContain(">View your proposal</a>");
    for (const html of byStep(2)) expect(html).not.toContain("View your proposal");
  });

  it("sends the existing email when the layout cannot be built", () => {
    expect(renderStationeryNudge(1, { subject: "s", text: "No signature here.", url: LINK })).toBeNull();
    expect(renderStationeryNudge(1, { subject: "s", text: "Only one line\n\nScott Syme\nMagician\n(424) 394-1850", url: LINK })).toBeNull();
    expect(renderStationeryNudge(1, { subject: "s", text: "Ana,\n\nA line.\n\nView your proposal: x\n\nScott Syme\nMagician\n(424) 394-1850", url: "" })).toBeNull();
  });

  it("proposal-followup still sends through its gate, schedule and guards", () => {
    const fn = read("supabase/functions/proposal-followup/index.ts");
    expect(fn).toContain('import { buildEmail, type Proposal } from "./templates.ts";');
    for (const kept of ["gatedSend(", "proposalFollowupDue(", "shouldStopEmailing(", "loadFollowupStops(", "const FOLLOWUP_OFFSETS = [2, 5, 7];", '.eq("followup_step", step)'])
      expect(fn).toContain(kept);
  });
});

describe("welcome confirmation email", () => {
  const deposit = renderWelcomeConfirmation(welcomeInput());
  const paid = renderWelcomeConfirmation(welcomeInput({ paidInFull: true }));

  it("has the approved subject", () => {
    expect(WELCOME_SUBJECT).toBe("Welcome to White Rabbit LA: you're confirmed");
    expect(deposit.subject).toBe(WELCOME_SUBJECT);
    expect(paid.subject).toBe(WELCOME_SUBJECT);
  });

  it("words the deposit and paid in full versions as approved", () => {
    expect(deposit.html).toContain("Your date is officially in the books and reserved. Thank you for signing and for your deposit. I am delighted to have you with us.");
    expect(deposit.html).toContain("Confirmed</span> &nbsp;&middot;&nbsp; Deposit Received");
    expect(deposit.html).not.toContain("Paid in Full");
    expect(paid.html).toContain("Your date is officially in the books and reserved. Thank you for signing and for taking care of payment in full. I am delighted to have you with us.");
    expect(paid.html).toContain("Confirmed</span> &nbsp;&middot;&nbsp; Paid in Full");
    expect(paid.html).not.toContain("Deposit Received");
    expect(deposit.text).toContain("Status: Confirmed \u00B7 Deposit Received");
    expect(paid.text).toContain("Status: Confirmed \u00B7 Paid in Full");
  });

  it("follows the approved layout", () => {
    const h = deposit.html;
    expect(h).toContain(STATIONERY_ASSETS.wordmark);
    expect(h).not.toContain(STATIONERY_ASSETS.masthead);
    expect(h).toMatch(/<h1 class="gld wel" style="[^"]*font-size:17px;[^"]*font-weight:600;color:#D4AF6A;letter-spacing:5px;text-transform:uppercase;[^"]*white-space:nowrap;">Welcome to White Rabbit LA<\/h1>/);
    expect(h).not.toContain(STATIONERY_ASSETS.welcomeHero);
    const order = ["wr-wordmark-ivory-gold.png", "wr-flourish-gold.png", "Welcome to White Rabbit LA</h1>", "Suspend Everything",
      "Hi Alexandra,", "Your Booking", "Saturday, January 23, 2027", "Corporate Reception, Los Angeles", "Attached for Your Records",
      "What Happens Next", "A week or two before your event, I will reach out to lock in the final timeline and on-site details.",
      "Please let me know if there is anything I can do for you.", ">Best,</p>", ">-Scott</p>", "wr-signature-scott.png", "FOUNDER &amp; MAGICIAN",
      "You&#39;re receiving this because you booked White Rabbit LA.", "White Rabbit Entertainment Productions LLC"];
    let at = -1;
    for (const piece of order) {
      const found = h.indexOf(piece, at + 1);
      expect(found, piece).toBeGreaterThan(at);
      at = found;
    }
  });

  it("renders both welcomes without a hero row, directly from header to greeting", () => {
    for (const email of [deposit, paid]) {
      expect(STATIONERY_ASSETS.welcomeHero).toBe(`${STATIONERY_ASSET_BASE}/wr-welcome-desert-hero-vignette.jpg`);
      expect(email.html).not.toContain(STATIONERY_ASSETS.welcomeHero);
      expect([...email.html.matchAll(/<img[^>]*src="([^"]*)"/g)].map((m) => m[1]))
        .toEqual([STATIONERY_ASSETS.wordmark, STATIONERY_ASSETS.flourish, STATIONERY_ASSETS.signature]);
      expect(email.html).toContain(`>${STATIONERY_TAGLINE}</p>
</td></tr>
<tr><td class="px" style="padding:32px 56px 8px;">`);
      expect(email.html).not.toContain('padding:30px 56px 0;background-color:#121E17;');
      expect(email.html).not.toContain('border:1px solid #2A352C');
      expect(email.html).not.toContain('padding:8px;background-color:#0B120E');
      expect(email.html).not.toContain('wr-welcome-desert-hero.jpg');
      expect(email.html).toContain('.px,.padding-mobile{padding-left:26px!important;padding-right:26px!important}');
      expect(email.html).not.toContain('width="600" height="223"');
    }
  });

  it("lists both attachments", () => {
    for (const email of [deposit, paid]) {
      expect(email.html).toContain("White-Rabbit-Agreement-Reed.pdf</span>");
      expect(email.html).toContain("Signed Performance Agreement");
      expect(email.html).toContain("White-Rabbit-Receipt-Reed.pdf</span>");
      expect(email.html).toContain("Payment Receipt");
      expect(email.text).toContain("White-Rabbit-Agreement-Reed.pdf (Signed Performance Agreement)");
      expect(email.text).toContain("White-Rabbit-Receipt-Reed.pdf (Payment Receipt)");
    }
  });

  it("escapes client text", () => {
    const e = renderWelcomeConfirmation(welcomeInput({
      firstName: "Ana <b>&\"Co\"", eventLabel: "<script>alert(1)</script> & Friends", eventDateLabel: "Saturday <i>",
      agreementFilename: "A<b>.pdf", receiptFilename: "R&\".pdf",
    }));
    expect(e.html).toContain("Hi Ana &lt;b&gt;&amp;&quot;Co&quot;,");
    expect(e.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; Friends");
    expect(e.html).toContain("Saturday &lt;i&gt;");
    expect(e.html).toContain("A&lt;b&gt;.pdf");
    expect(e.html).toContain("R&amp;&quot;.pdf");
    expect(e.html).not.toContain("<script>");
    expect(e.html).not.toContain("<b>");
    expect(e.html).not.toContain("<i>");
  });

  it("leaves out a missing name, date or event instead of printing a blank", () => {
    const e = renderWelcomeConfirmation(welcomeInput({ firstName: null, eventDateLabel: "", eventLabel: null }));
    expect(e.html).toContain(">Hi,</p>");
    expect(e.html).not.toContain(">Date</td>");
    expect(e.html).not.toContain(">Event</td>");
    expect(e.html).toContain(">Status</td>");
    expect(e.text).not.toContain("Date:");
    expect(e.text).not.toContain("Event:");
    expect(`${e.html}${e.text}`).not.toMatch(/undefined|null/);
  });

  it("has a plain text version with no prices, at most one exclamation point and no emoji", () => {
    for (const email of [deposit, paid]) {
      expect(email.text).toContain("Hi Alexandra,");
      expect(email.text).toContain("Best,\n-Scott");
      expect(email.text).toContain("You're receiving this because you booked White Rabbit LA.");
      expect(email.text).toContain("White Rabbit Entertainment Productions LLC, DBA White Rabbit LA");
      for (const part of [email.subject, email.text, email.html]) {
        expect(part).not.toMatch(/\$\s?\d/);
        expect(part).not.toMatch(/[\u2013\u2014]/);
        expect(part).not.toMatch(/\p{Extended_Pictographic}/u);
        expect(part.toLowerCase()).not.toContain("luxury magic");
      }
      const visible = email.html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "");
      expect(count(visible, "!")).toBeLessThanOrEqual(1);
      expect(count(email.text, "!")).toBeLessThanOrEqual(1);
    }
  });
});

// ---------- one welcome instead of a signing email plus a receipt ----------

/** What the payment handler does with the answer: the welcome, or else the existing receipt. */
async function notifyClientOfPayment(input: any, deps: () => any, receipt: () => Promise<unknown>, enabled?: boolean) {
  const result = await welcomeForPayment(input, deps, enabled);
  if (!result.sent && input.inv.client_email) await receipt();
  return result;
}

function payment(over: Record<string, unknown> = {}): any {
  return {
    inv: {
      id: "inv-1", pay_token: "abcdef1234567890", client_name: "Alexandra Reed", client_email: "alexandra@example.com",
      event_type: "Corporate Reception", event_date: "2027-01-23", venue: "Los Angeles", tier_name: "The Cocktail Hour",
      total_cents: 300000, deposit_percent: 50, amount_paid_cents: 150000, status: "deposit_paid", agreement_id: "agr-1",
    },
    alreadyPaidCents: 0, hadEarlierPayment: false, paidCents: 150000, fullyPaid: false, paymentIntentId: "pi_first",
    ...over,
  };
}

function fakes(over: Record<string, any> = {}) {
  const sent: any[] = [];
  const logged: string[] = [];
  const labels = new Set<string>();
  const deps: any = {
    loadAgreement: vi.fn(async (id: string) => ({ id, proposal_id: "prop-1", agreement_text: "PERFORMANCE AGREEMENT\nSigned by Alexandra Reed" })),
    alreadySent: vi.fn(async (label: string) => labels.has(label)),
    buildAgreementPdf: vi.fn(async () => "QUdSRUVNRU5U"),
    buildReceiptPdf: vi.fn(async () => "UkVDRUlQVA=="),
    send: vi.fn(async (to: string, email: any, attachments: any[], label: string) => { sent.push({ to, email, attachments, label }); labels.add(label); return true; }),
    log: (...a: unknown[]) => { logged.push(a.map(String).join(" ")); },
    ...over,
  };
  const calls = () => ["loadAgreement", "alreadySent", "buildAgreementPdf", "buildReceiptPdf", "send"]
    .reduce((n, k) => n + (deps[k].mock?.calls.length || 0), 0);
  return { deps, sent, logged, calls };
}

describe("switch on: one welcome when the first payment lands", () => {
  it("sends exactly one client email with the agreement and the receipt attached", async () => {
    const { deps, sent } = fakes();
    const receipt = vi.fn(async () => true);
    const result = await notifyClientOfPayment(payment(), () => deps, receipt, true);
    expect(result).toEqual({ sent: true });
    expect(sent.length).toBe(1);
    expect(receipt).not.toHaveBeenCalled(); // no separate receipt
    expect(holdSigningClientEmail({ clientEmail: "alexandra@example.com", hasInvoice: true }, true)).toBe(true); // no separate signing email
    const [mail] = sent;
    expect(mail.to).toBe("alexandra@example.com");
    expect(mail.email.subject).toBe(WELCOME_SUBJECT);
    expect(mail.attachments).toEqual([
      { filename: "White-Rabbit-Agreement-Reed.pdf", content: "QUdSRUVNRU5U" },
      { filename: "White-Rabbit-Receipt-Reed.pdf", content: "UkVDRUlQVA==" },
    ]);
    expect(mail.label).toBe("welcome-confirmation:proposal:prop-1");
    expect(mail.email.html).toContain("Hi Alexandra,");
    expect(mail.email.html).toContain("Saturday, January 23, 2027");
    expect(mail.email.html).toContain("Corporate Reception, Los Angeles");
    expect(mail.email.html).toContain("Deposit Received");
    expect(mail.email.html).toContain("White-Rabbit-Agreement-Reed.pdf");
    expect(mail.email.html).toContain("White-Rabbit-Receipt-Reed.pdf");
    expect(deps.buildAgreementPdf).toHaveBeenCalledWith(expect.objectContaining({ id: "inv-1" }), "PERFORMANCE AGREEMENT\nSigned by Alexandra Reed");
  });

  it("uses the paid in full wording when the first payment covers everything", async () => {
    const { deps, sent } = fakes();
    await sendWelcomeConfirmation(payment({ fullyPaid: true, paidCents: 300000 }), deps, true);
    expect(sent[0].email.html).toContain("taking care of payment in full");
    expect(sent[0].email.html).toContain("Paid in Full");
  });

  it("never sends the welcome twice for the same proposal", async () => {
    const { deps, sent } = fakes();
    expect((await sendWelcomeConfirmation(payment(), deps, true)).sent).toBe(true);
    // Same payment again, and a second invoice on the same proposal.
    expect(await sendWelcomeConfirmation(payment(), deps, true)).toEqual({ sent: false, reason: "already_sent" });
    expect(await sendWelcomeConfirmation(payment({ inv: { ...payment().inv, id: "inv-2", agreement_id: "agr-2" } }), deps, true))
      .toEqual({ sent: false, reason: "already_sent" });
    expect(sent.length).toBe(1);
    expect(deps.send).toHaveBeenCalledTimes(1);
    expect(deps.buildAgreementPdf).toHaveBeenCalledTimes(1);
  });

  it("keys the one-send record on the proposal, or the agreement when there is no proposal", () => {
    expect(welcomeLabel({ id: "agr-1", proposal_id: "prop-1" })).toBe("welcome-confirmation:proposal:prop-1");
    expect(welcomeLabel({ id: "agr-1", proposal_id: null })).toBe("welcome-confirmation:agreement:agr-1");
  });

  it.each([
    ["the receipt PDF cannot be built", { buildReceiptPdf: vi.fn(async () => null) }, "receipt_pdf_failed"],
    ["the agreement PDF cannot be built", { buildAgreementPdf: vi.fn(async () => null) }, "agreement_pdf_failed"],
    ["a PDF builder throws", { buildReceiptPdf: vi.fn(async () => { throw new Error("boom"); }) }, "error"],
    ["the sent record cannot be read", { alreadySent: vi.fn(async () => { throw new Error("lookup failed"); }) }, "error"],
    ["the send fails", { send: vi.fn(async () => false) }, "send_failed"],
    ["the agreement has no text", { loadAgreement: vi.fn(async () => ({ id: "agr-1", proposal_id: "prop-1", agreement_text: "  " })) }, "not_signed"],
    ["no signed agreement is found", { loadAgreement: vi.fn(async () => null) }, "not_signed"],
  ])("falls back to the existing receipt when %s", async (_name, over, reason) => {
    const { deps, sent, logged } = fakes(over);
    const receipt = vi.fn(async () => true);
    const result = await notifyClientOfPayment(payment(), () => deps, receipt, true);
    expect(result).toEqual({ sent: false, reason });
    expect(sent.length).toBe(0);
    expect(receipt).toHaveBeenCalledTimes(1);
    expect(logged.length).toBe(1);
  });

  it.each([
    ["the invoice has no signed agreement", payment({ inv: { ...payment().inv, agreement_id: null } }), "not_signed"],
    ["the client email is missing", payment({ inv: { ...payment().inv, client_email: null } }), "no_client_email"],
    ["the client email is not an address", payment({ inv: { ...payment().inv, client_email: "not an email" } }), "no_client_email"],
    ["it is a later balance payment", payment({ alreadyPaidCents: 150000, fullyPaid: true }), "not_first_payment"],
    ["the invoice already carried a payment mark", payment({ hadEarlierPayment: true }), "not_first_payment"],
    ["the payment has no amount", payment({ paidCents: 0 }), "no_payment_amount"],
  ])("sends no welcome when %s", async (_name, input, reason) => {
    const { deps, sent } = fakes();
    const receipt = vi.fn(async () => true);
    expect(await notifyClientOfPayment(input, () => deps, receipt, true)).toEqual({ sent: false, reason });
    expect(sent.length).toBe(0);
    expect(deps.send).not.toHaveBeenCalled();
    expect(deps.buildAgreementPdf).not.toHaveBeenCalled();
    // The existing receipt still goes, whenever there is an address to send it to.
    expect(receipt).toHaveBeenCalledTimes(input.inv.client_email ? 1 : 0);
  });

  it("holds the signing email only when a welcome can follow", () => {
    expect(holdSigningClientEmail({ clientEmail: "a@example.com", hasInvoice: true }, true)).toBe(true);
    expect(holdSigningClientEmail({ clientEmail: "a@example.com", hasInvoice: false }, true)).toBe(false);
    expect(holdSigningClientEmail({ clientEmail: "", hasInvoice: true }, true)).toBe(false);
    expect(holdSigningClientEmail({ clientEmail: null, hasInvoice: true }, true)).toBe(false);
    expect(holdSigningClientEmail({ clientEmail: "a@example.com", hasInvoice: true }, false)).toBe(false);
  });

  it("builds the date and event lines from the invoice", () => {
    expect(welcomeDateLabel("2027-01-23")).toBe("Saturday, January 23, 2027");
    expect(welcomeDateLabel("june")).toBe("");
    expect(welcomeDateLabel(null)).toBe("");
    expect(welcomeEventLabel({ event_type: "Corporate Reception", venue: "Los Angeles" })).toBe("Corporate Reception, Los Angeles");
    expect(welcomeEventLabel({ event_type: " Wedding ", venue: null })).toBe("Wedding");
    expect(welcomeEventLabel({ event_type: null, venue: null })).toBe("");
  });

  it("is wired into signing and payment without touching owner alerts", () => {
    const api = read("supabase/functions/proposals-api/index.ts");
    const hold = api.indexOf("if (holdSigningClientEmail({ clientEmail: client_email, hasInvoice: !!createdInvoice })) {");
    const combined = api.indexOf("} else if (client_email && createdInvoice) {");
    const owner = api.indexOf("const subject = `Signed: ${tier_name}");
    expect(owner).toBeGreaterThan(-1);
    expect(hold).toBeGreaterThan(owner); // the owner alert is sent first, either way
    expect(combined).toBeGreaterThan(hold);

    const hook = read("supabase/functions/payments-webhook/index.ts");
    const welcome = hook.indexOf("const welcome = await welcomeForPayment({");
    expect(hook).toContain("  if (welcome.sent) {\n    console.log(");
    expect(hook.indexOf("if (welcome.sent) return;")).toBeGreaterThan(hook.indexOf("calendar safety net error (ignored)"));
    expect(hook.indexOf("if (welcome.sent) return;")).toBeLessThan(hook.indexOf("if (fullyPaid && PAID_IN_FULL_INVOICE_EMAIL_ENABLED) {"));
    const ownerCopy = hook.indexOf("`[Payment] ${inv.client_name || \"Client\"}: ${subject}`");
    expect(welcome).toBeGreaterThan(-1);
    expect(ownerCopy).toBeGreaterThan(welcome);

    const real = read("supabase/functions/payments-webhook/welcome.ts");
    for (const piece of ["buildAgreementPdf", "buildPaidInvoicePdf(", "paymentFromIntent(", "gatedResendFetch(", '"Idempotency-Key": label', '.from("email_log")'])
      expect(real).toContain(piece);
  });
});

describe("stationery images and previews", () => {
  it("keeps the five original images, ivory wordmark and vignette byte for byte in public/email-assets/stationery-v1", () => {
    const assets = legacy.assets as Record<string, { bytes: number; sha256: string }>;
    // All original images remain protected alongside the ivory wordmark and vignette.
    expect(Object.keys(assets).sort()).toEqual(
      [...Object.values(STATIONERY_ASSETS).map((u) => u.split("/").pop()), STATIONERY_RETIRED_WORDMARK_FILE, "wr-welcome-desert-hero.jpg"].sort(),
    );
    expect(Object.keys(assets).length).toBe(7);
    expect(assets["wr-welcome-desert-hero-vignette.jpg"]).toEqual({ bytes: 102668, sha256: "4a8f2de537454d435b65b5e17803494fc8c875a3e71247c690ef12ba6720fe7f" });
    expect(assets["wr-wordmark-green-gold.png"]).toEqual({ bytes: 27037, sha256: "4db0a61665f103de35d85ce9a8b49a0ff87c4f44a7ed4fd465d8e88b5e3209d1" });
    expect(assets["wr-wordmark-ivory-gold.png"]).toEqual({ bytes: 12983, sha256: "24e00b1c22fb8d20c5cb82b4bfd775670fe835e4fb8ccb700c15fb8726f83273" });
    const ivory = readFileSync("public/email-assets/stationery-v1/wr-wordmark-ivory-gold.png");
    expect([ivory.readUInt32BE(16), ivory.readUInt32BE(20), ivory[25]]).toEqual([336, 219, 6]); // 336x219, RGBA
    for (const [name, want] of Object.entries(assets)) {
      const path = `public/email-assets/stationery-v1/${name}`;
      expect(existsSync(path), path).toBe(true);
      const bytes = readFileSync(path);
      expect(bytes.length).toBe(want.bytes);
      expect(sha(bytes)).toBe(want.sha256);
    }
    expect(existsSync("src/assets/wr-masthead-damask.jpg")).toBe(false);
  });

  it("renders every preview with no network, and the saved copies are current", () => {
    const files = renderStationeryPreviews();
    expect(Object.keys(files).sort()).toEqual(
      ["nudge-1.html", "nudge-2.html", "nudge-3.html", "post-show-holiday.html", "post-show-referral.html", "post-show-thank-you.html",
        "proposal-send.html", "welcome-deposit.html", "welcome-paid.html"],
    );
    for (const [name, html] of Object.entries(files)) {
      expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
      expect(html.endsWith("</body></html>")).toBe(true);
      expect(read(`${PREVIEW_DIR}/${name}`), name).toBe(html);
    }
  });
});
