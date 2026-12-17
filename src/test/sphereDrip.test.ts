import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as flags from "../../supabase/functions/_shared/feature-flags";
import {
  SPHERE_CADENCE_DAYS, SPHERE_CAMPAIGN_ID, SPHERE_DAILY_CAP, SPHERE_WAVE1_HOLD_EMAILS, SPHERE_WAVE1_SOURCES,
  isWave1SphereCandidate, pacificDayStartIso, renderSphereEmail, sphereSendWindow, sphereStepDue,
} from "../../supabase/functions/_shared/sphere-drip-core";
import { renderStationeryShell } from "../../supabase/functions/_shared/stationery-email";
import { decideStop, type StopFacts } from "../../supabase/functions/_shared/stop-guard-core";

const NOW = new Date("2027-02-10T18:00:00Z"); // a Wednesday morning in Los Angeles
const STEPS = [0, 1, 2, 3] as const;
const mail = (step: 0 | 1 | 2 | 3, firstName: string | null = "Dana Whitfield") =>
  renderSphereEmail(step, { firstName, email: "dana@example.com", now: NOW });

describe("sphere drip switch", () => {
  it("is off, and every other switch is untouched", () => {
    expect(flags.SPHERE_DRIP_ENABLED).toBe(false);
    expect({
      STATIONERY_EMAILS_ENABLED: flags.STATIONERY_EMAILS_ENABLED,
      FIND_THE_QUEEN_ENABLED: flags.FIND_THE_QUEEN_ENABLED,
      SIGNING_INVOICE_PDF_ENABLED: flags.SIGNING_INVOICE_PDF_ENABLED,
      PAID_IN_FULL_INVOICE_EMAIL_ENABLED: flags.PAID_IN_FULL_INVOICE_EMAIL_ENABLED,
      COLD_DRIP_ENABLED: flags.COLD_DRIP_ENABLED,
      NURTURE_DRIP_ENABLED: flags.NURTURE_DRIP_ENABLED,
      NEWSLETTER_SCHEDULED_SEND_ENABLED: flags.NEWSLETTER_SCHEDULED_SEND_ENABLED,
      CASTLE_INVITE_SEND_ENABLED: flags.CASTLE_INVITE_SEND_ENABLED,
      PLANNER_DRIP_ENABLED: flags.PLANNER_DRIP_ENABLED,
      HOLIDAY_PUSHES_ENABLED: flags.HOLIDAY_PUSHES_ENABLED,
    }).toEqual({
      STATIONERY_EMAILS_ENABLED: true,
      FIND_THE_QUEEN_ENABLED: false,
      SIGNING_INVOICE_PDF_ENABLED: false,
      PAID_IN_FULL_INVOICE_EMAIL_ENABLED: false,
      COLD_DRIP_ENABLED: false,
      NURTURE_DRIP_ENABLED: false,
      NEWSLETTER_SCHEDULED_SEND_ENABLED: false,
      CASTLE_INVITE_SEND_ENABLED: false,
      PLANNER_DRIP_ENABLED: false,
      HOLIDAY_PUSHES_ENABLED: false,
    });
    expect(flags.emailDisabledBody("SPHERE_DRIP_ENABLED")).toEqual({ sent: 0, disabled: "SPHERE_DRIP_ENABLED" });
  });

  it("the function checks the switch before a live send, and keeps the test send to Scott", () => {
    const src = readFileSync("supabase/functions/sphere-drip/index.ts", "utf8");
    expect(src).toContain('if (!dryRun && !SPHERE_DRIP_ENABLED) return json(emailDisabledBody("SPHERE_DRIP_ENABLED"));');
    expect(src.indexOf("!SPHERE_DRIP_ENABLED")).toBeLessThan(src.indexOf("createClient(Deno.env"));
    expect(src).toContain("if (to !== SPHERE_TEST_EMAIL) return json(");
    expect(src).toContain('"Idempotency-Key": `sphere-${contact.id}-step-${step}`');
    expect(readFileSync("supabase/config.toml", "utf8")).toContain("[functions.sphere-drip]\nverify_jwt = false");
  });
});

describe("sphere drip settings", () => {
  it("match the approved plan", () => {
    expect(SPHERE_CAMPAIGN_ID).toBe("sphere-v1");
    expect([...SPHERE_CADENCE_DAYS]).toEqual([0, 14, 35, 60]);
    expect(SPHERE_DAILY_CAP).toBe(50);
    expect([...SPHERE_WAVE1_SOURCES]).toEqual(["csv", "square_import", "pipeline", "past_client", "quiz"]);
    expect([...SPHERE_WAVE1_HOLD_EMAILS]).toEqual(["nicole.castaneda@laac.net"]);
  });
});

describe("sphere drip emails", () => {
  const SUBJECTS = [
    "Quick note from White Rabbit LA",
    "Word traveled fast at Morgan Stanley",
    "From Rolls-Royce receptions to private tastings",
    "Keeping my number handy",
  ];
  const CTAS = [
    ["See the Experience", "https://whiterabbitla.com/experience"],
    ["Check Date Availability", "https://whiterabbitla.com/book"],
    ["Explore Private & Corporate Shows", "https://whiterabbitla.com/experience"],
    ["Reply or Book a Quick Call", "https://whiterabbitla.com/book"],
  ];

  it.each(STEPS)("step %i follows every copy rule in HTML and text", (step) => {
    const m = mail(step);
    expect(m.subject).toBe(SUBJECTS[step]);
    for (const part of [m.subject, m.preheader, m.html, m.text]) {
      expect(part).not.toContain("\u2014");
      expect(part).not.toContain("\u2013");
      expect(part).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(part).not.toContain("Luxury Magic");
      expect(part).not.toContain("in the corner");
      expect(part).not.toContain("little series");
      expect(part).not.toContain("{{");
    }
    expect(m.html).toContain("Best,<br/>- Scott");
    expect(m.text).toContain("Best,\n- Scott");
    for (const part of [m.html, m.text]) {
      expect(part).toContain("Suspend Everything");
      expect(part).toContain("Please let me know if there is anything I can do for you.");
      expect(part).toContain("(424) 394-1850");
      expect(part).toContain("scott.syme@whiterabbitla.com");
      expect(part).toContain("Hi Dana,");
      expect(part).toContain("White Rabbit Entertainment Productions LLC, DBA White Rabbit LA");
      expect(part).toContain("https://whiterabbitla.com/unsubscribe?email=dana%40example.com");
    }
    expect(m.html).toContain("FOUNDER &amp; MAGICIAN");
    expect(m.html).toContain("SCOTT SYME &nbsp;|&nbsp; WHITE RABBIT LA");
    expect(m.text).toContain("SCOTT SYME | WHITE RABBIT LA\nFOUNDER & MAGICIAN");
    const [label, url] = CTAS[step];
    expect(m.html).toContain(`<a href="${url}" target="_blank" class="sans btn"`);
    expect(m.html).toContain(`>${label.replace("&", "&amp;")}</a>`);
    expect(m.text).toContain(`${label}: ${url}`);
    expect(m.html).toContain(`>${m.preheader}</div>`);
    expect(m.html).not.toContain('class="legal"');
  });

  it("carries the approved wording", () => {
    const [a, b, c, d] = STEPS.map((s) => mail(s));
    expect(a.preheader).toBe("What I have been up to, and a look ahead at Q2 2027.");
    expect(a.text).toContain("I wanted to send a quick note and say hello.");
    expect(a.text).toContain("After spending a year and a half as the resident magician at Arden, I have been focused on bringing that same close-up, high-touch energy directly into private homes, hotels, and company rooms.");
    expect(a.text).toContain("My calendar for Q2 2027 is starting to fill in. If you are planning a dinner party, milestone celebration, cocktail hour, or company evening, I would love to be part of it.");
    expect(a.text).toContain("You can take a quick look at what an evening looks like here, or simply reply to this email with a date you are eyeing.");
    expect(a.html).toContain('<a href="https://whiterabbitla.com/book" target="_blank" class="lnk"');
    expect(a.html).toContain("grab 15 minutes on my calendar</a>");
    expect(a.text).toContain("or grab 15 minutes on my calendar: https://whiterabbitla.com/book");

    expect(b.preheader).toBe("How a downstairs parlor at a Beverly Hills estate became the talk of the evening.");
    expect(b.text).toContain("Within minutes, word traveled through the house that a magician was performing wonders downstairs.");
    expect(b.text).toContain("Other times we pair cocktail hour with a 30 to 45 minute show later in the evening after food service.");
    expect(b.text).toContain("If you have an event coming up in Q2 2027 and want the room to feel electric from the first drink, hit reply and tell me what you are putting together.");

    expect(c.preheader).toBe("Why close-up magic works in rooms that have seen everything.");
    expect(c.text).toContain("People often ask what kinds of rooms White Rabbit actually fits into.");
    expect(c.text).toContain("Hard Cut Vodka, where founder Dolph Lundgren loved the magic. I even spent a week consulting one-on-one with Olivia Rodrigo on her Disney Channel show.");
    expect(c.text).toContain("When something impossible happens six inches from a guest's hands, phones go away, strangers start laughing together, and the host gets all the credit.");
    expect(c.html).toContain("guest&#39;s hands");
    expect(c.text).toContain("If you are hosting clients, friends, or a team in Q2 2027, I would be glad to share a few ideas tailored to your space and guest count.");

    expect(d.preheader).toBe("For your next night, or someone in your circle.");
    expect(d.text).toContain("I will keep this one short.");
    expect(d.text).toContain("my line is always open at (424) 394-1850 if you ever want to bounce an idea around.");
    expect(d.text).toContain("Most of my favorite nights start with an introduction like that.");
    expect(d.text).toContain("Hope our paths cross in a great room soon!");
  });

  it("greets by first name, or 'there' when there is none", () => {
    expect(mail(0, "  Priya  Shah ").text.startsWith("Hi Priya,")).toBe(true);
    for (const blank of [null, "", "   "]) expect(mail(0, blank).text.startsWith("Hi there,")).toBe(true);
    expect(mail(0, "<b>Al</b>").html).toContain("Hi &lt;b&gt;Al&lt;/b&gt;,");
  });

  it("marks test sends in the subject only", () => {
    const t = renderSphereEmail(2, { firstName: "Scott", email: "scott.syme@whiterabbitla.com", now: NOW, testPrefix: true });
    expect(t.subject).toBe("[TEST 3/4] From Rolls-Royce receptions to private tastings");
    expect(t.html).not.toContain("[TEST");
  });

  it("the shell's preview line is optional and changes nothing when left out", () => {
    const base = { bodyHtml: "<p>Hello</p>", ctaUrl: "https://whiterabbitla.com/pay/x", ctaLabel: "Pay" };
    const without = renderStationeryShell(base);
    expect(renderStationeryShell({ ...base, preheader: null })).toBe(without);
    expect(renderStationeryShell({ ...base, preheader: "" })).toBe(without);
    expect(without).toContain('<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;"></div>');
    expect(renderStationeryShell({ ...base, preheader: " A & B " })).toContain("mso-hide:all;\">A &amp; B</div>");
  });
});

describe("sphere drip footer", () => {
  const AD = "This is a promotional message from White Rabbit LA.";
  for (const step of STEPS) {
    it(`email ${step + 1}: website link in gold, own disclosure, unsubscribe link unchanged`, () => {
      const m = mail(step);
      expect(m.html).toContain('(424) 394-1850<br>\n<a href="https://www.whiterabbitla.com" class="lnk" style="color:#D4AF6A;text-decoration:underline;">www.whiterabbitla.com</a><br>\n<a href="https://whiterabbitla.com/unsubscribe?email=dana%40example.com" style="color:#C7C1B5;text-decoration:underline;">Unsubscribe</a><br>\n' + AD);
      expect(m.html).not.toContain("#888");
      const lines = m.text.split("\n");
      expect(lines.slice(-4)).toEqual([
        "(424) 394-1850",
        "https://www.whiterabbitla.com",
        "Unsubscribe: https://whiterabbitla.com/unsubscribe?email=dana%40example.com",
        AD,
      ]);
      for (const part of [m.html, m.text]) {
        expect(part.split(AD)).toHaveLength(2);
        expect(part).not.toContain("your work in events");
        expect(part).not.toContain("You are receiving this");
      }
    });
  }
});

describe("wave 1", () => {
  const row = (over: Record<string, unknown> = {}) =>
    ({ email: "host@example.com", source: "csv", subscribed: true, drip_campaign: "welcome", ...over });

  it("includes subscribed contacts from every approved source", () => {
    expect(isWave1SphereCandidate(row())).toBe(true);
    for (const source of ["square_import", "pipeline", "quiz", "past_client"]) {
      expect(isWave1SphereCandidate(row({ source, drip_campaign: "none" }))).toBe(true);
    }
    expect(isWave1SphereCandidate(row({ drip_campaign: "sphere-v1" }))).toBe(true);
  });

  it("excludes retired residents, the held address, unsubscribed rows and other sources", () => {
    expect(isWave1SphereCandidate(row({ drip_campaign: "resident-retired" }))).toBe(false);
    expect(isWave1SphereCandidate(row({ email: "nicole.castaneda@laac.net" }))).toBe(false);
    expect(isWave1SphereCandidate(row({ email: "  Nicole.Castaneda@LAAC.net " }))).toBe(false);
    expect(isWave1SphereCandidate(row({ subscribed: false }))).toBe(false);
    expect(isWave1SphereCandidate(row({ subscribed: null }))).toBe(false);
    expect(isWave1SphereCandidate(row({ source: "website" }))).toBe(false);
    expect(isWave1SphereCandidate(row({ source: null }))).toBe(false);
    expect(isWave1SphereCandidate(row({ email: "" }))).toBe(false);
  });
});

describe("cadence", () => {
  const started = "2027-02-10T17:05:00Z"; // 9:05 AM in Los Angeles
  const at = (days: number) => Date.parse("2027-02-10T17:00:00Z") + days * 864e5; // 9:00 AM, five minutes earlier in the day
  const row = (drip_step: number) => ({ drip_campaign: "sphere-v1", drip_step, drip_started_at: started });

  it("starts anyone new at the first email", () => {
    expect(sphereStepDue({ drip_campaign: "welcome", drip_step: 3, drip_started_at: null }, at(0))).toBe(0);
  });

  it("sends the later emails on days 14, 35 and 60, by Los Angeles calendar day", () => {
    expect(sphereStepDue(row(1), at(13))).toBeNull();
    expect(sphereStepDue(row(1), at(14))).toBe(1);
    expect(sphereStepDue(row(2), at(34))).toBeNull();
    expect(sphereStepDue(row(2), at(35))).toBe(2);
    expect(sphereStepDue(row(3), at(59))).toBeNull();
    expect(sphereStepDue(row(3), at(60))).toBe(3);
  });

  it("stops after four emails and never sends on an unreadable start date", () => {
    expect(sphereStepDue(row(4), at(400))).toBeNull();
    expect(sphereStepDue({ drip_campaign: "sphere-v1", drip_step: 1, drip_started_at: null }, at(400))).toBeNull();
  });

  it("only opens Tuesday to Thursday in Los Angeles, never on a holiday", () => {
    expect(sphereSendWindow(Date.parse("2027-02-09T18:00:00Z")).open).toBe(true); // Tue
    expect(sphereSendWindow(Date.parse("2027-02-11T18:00:00Z")).open).toBe(true); // Thu
    expect(sphereSendWindow(Date.parse("2027-02-08T18:00:00Z")).open).toBe(false); // Mon
    expect(sphereSendWindow(Date.parse("2027-02-12T18:00:00Z")).open).toBe(false); // Fri
    expect(sphereSendWindow(Date.parse("2027-11-25T18:00:00Z"))).toEqual({ open: false, reason: "holiday" }); // Thanksgiving
  });

  it("counts the daily cap from midnight in Los Angeles, in winter and summer", () => {
    expect(pacificDayStartIso(Date.parse("2027-02-10T18:00:00Z"))).toBe("2027-02-10T08:00:00.000Z");
    expect(pacificDayStartIso(Date.parse("2027-07-14T18:00:00Z"))).toBe("2027-07-14T07:00:00.000Z");
  });
});

describe("stop guard for the sphere drip (nurture context)", () => {
  const facts = (over: Partial<StopFacts> = {}): StopFacts => ({
    email: "host@example.com", coldStatuses: [], blockReason: null, inbound: [], callBookedAt: [],
    signedAgreement: false, acceptedProposal: false, dealStages: [], ...over,
  });
  const decide = (over: Partial<StopFacts> = {}) => decideStop(facts(over), { context: "nurture" });

  it("lets a clear contact through", () => {
    expect(decide()).toEqual({ stop: false, reason: "clear" });
    expect(decide({ dealStages: ["lost"] }).stop).toBe(false);
  });

  it("stops suppressed, unsubscribed, replied and live-deal contacts", () => {
    expect(decide({ blockReason: "suppressed" })).toEqual({ stop: true, reason: "blocked:suppressed" });
    expect(decide({ blockReason: "unsubscribed" })).toEqual({ stop: true, reason: "blocked:unsubscribed" });
    expect(decide({ coldStatuses: ["unsubscribed"] })).toEqual({ stop: true, reason: "cold_status:unsubscribed" });
    expect(decide({ coldStatuses: ["replied"] })).toEqual({ stop: true, reason: "cold_status:replied" });
    expect(decide({ inbound: [{ from_email: "host@example.com", subject: "Re: hello", sent_at: "2027-01-05T00:00:00Z" }] }))
      .toEqual({ stop: true, reason: "replied" });
    expect(decide({ dealStages: ["proposal_sent"] })).toEqual({ stop: true, reason: "deal:proposal_sent" });
    expect(decide({ dealStages: ["booked"] })).toEqual({ stop: true, reason: "deal:booked" });
  });

  it("never sends when the lookup failed", () => {
    expect(decide({ error: "lookup_failed:x" }).stop).toBe(true);
    expect(decideStop(null, { context: "nurture" }).stop).toBe(true);
  });
});
