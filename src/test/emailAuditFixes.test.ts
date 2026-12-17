import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  decideStop, loadStopFacts, shouldStopEmailing, isEngagementStop, markColdRowReplied,
  type StopFacts,
} from "../../supabase/functions/_shared/stop-guard-core";
import {
  commercialFooterHtml, commercialFooterText, ensureCommercialFooter,
} from "../../supabase/functions/_shared/email-footer";
import * as flags from "../../supabase/functions/_shared/feature-flags";
import { buildTemplate, TIER_ORDER } from "../../supabase/functions/castle-invite-send/templates";

const EM_DASH = "\u2014";
const read = (fn: string) => readFileSync(`supabase/functions/${fn}`, "utf8");
const SINCE = "2026-12-01T18:00:00Z";
const clean = (o: Partial<StopFacts> = {}): StopFacts => ({
  email: "pat@example.com", coldStatuses: [], blockReason: null, inbound: [], callBookedAt: [],
  signedAgreement: false, acceptedProposal: false, dealStages: [], ...o,
});
const reply = (o = {}) => ({ from_email: "pat@example.com", subject: "Re: your note", sent_at: "2026-12-05T18:00:00Z", ...o });

describe("stop guard decision", () => {
  it("a clean contact is clear to send in every context", () => {
    for (const context of ["cold", "nurture", "seasonal", "inquiry", "proposal"] as const) {
      expect(decideStop(clean(), { context })).toEqual({ stop: false, reason: "clear" });
    }
  });
  it("a reply stops, an auto-reply does not, and since is respected", () => {
    expect(decideStop(clean({ inbound: [reply()] }), { context: "cold" })).toEqual({ stop: true, reason: "replied" });
    expect(decideStop(clean({ inbound: [reply()] }), { context: "proposal", since: SINCE }).reason).toBe("replied");
    expect(decideStop(clean({ inbound: [reply({ sent_at: "2026-11-20T00:00:00Z" })] }), { context: "inquiry", since: SINCE }).stop).toBe(false);
    expect(decideStop(clean({ inbound: [reply({ subject: "Automatic reply: out of office" })] }), { context: "cold" }).stop).toBe(false);
  });
  it("a booked call stops, unless it was before since", () => {
    expect(decideStop(clean({ callBookedAt: ["2026-12-03T00:00:00Z"] }), { context: "cold" })).toEqual({ stop: true, reason: "call_booked" });
    expect(decideStop(clean({ callBookedAt: ["2026-12-03T00:00:00Z"] }), { context: "inquiry", since: SINCE }).reason).toBe("call_booked");
    expect(decideStop(clean({ callBookedAt: ["2026-11-03T00:00:00Z"] }), { context: "inquiry", since: SINCE }).stop).toBe(false);
    // A call with no known time counts: never send when unsure.
    expect(decideStop(clean({ callBookedAt: [null] }), { context: "inquiry", since: SINCE }).stop).toBe(true);
  });
  it("a signed agreement or an accepted proposal stops every context", () => {
    for (const context of ["cold", "nurture", "seasonal", "inquiry", "proposal"] as const) {
      expect(decideStop(clean({ signedAgreement: true }), { context })).toEqual({ stop: true, reason: "signed_agreement" });
      expect(decideStop(clean({ acceptedProposal: true }), { context })).toEqual({ stop: true, reason: "proposal_accepted" });
    }
  });
  it("an open deal stops cold, nurture and seasonal, but not its own proposal's follow-ups", () => {
    for (const context of ["cold", "nurture", "seasonal"] as const) {
      expect(decideStop(clean({ dealStages: ["proposal_sent"] }), { context })).toEqual({ stop: true, reason: "deal:proposal_sent" });
      expect(decideStop(clean({ dealStages: ["new"] }), { context }).stop).toBe(true);
      expect(decideStop(clean({ dealStages: ["lost"] }), { context }).stop).toBe(false);
    }
    for (const stage of ["new", "contacted", "proposal_sent", "negotiating", "on_hold", "lost"]) {
      expect(decideStop(clean({ dealStages: [stage] }), { context: "proposal" }).stop).toBe(false);
    }
  });
  it("a booked or completed deal stops proposal follow-ups", () => {
    expect(decideStop(clean({ dealStages: ["proposal_sent", "booked"] }), { context: "proposal" })).toEqual({ stop: true, reason: "deal:booked" });
    expect(decideStop(clean({ dealStages: ["completed"] }), { context: "proposal" }).reason).toBe("deal:completed");
  });
  it("an inquiry's own fresh deal does not stop its follow-ups, a deal further along does", () => {
    expect(decideStop(clean({ dealStages: ["new"] }), { context: "inquiry" }).stop).toBe(false);
    expect(decideStop(clean({ dealStages: ["contacted"] }), { context: "inquiry" }).stop).toBe(false);
    expect(decideStop(clean({ dealStages: ["new", "proposal_sent"] }), { context: "inquiry" }).reason).toBe("deal:proposal_sent");
    expect(decideStop(clean({ dealStages: ["booked"] }), { context: "inquiry" }).stop).toBe(true);
  });
  it("unsubscribed, suppressed and hard bounced addresses stop everywhere", () => {
    for (const context of ["cold", "inquiry", "proposal"] as const) {
      expect(decideStop(clean({ blockReason: "unsubscribed" }), { context })).toEqual({ stop: true, reason: "blocked:unsubscribed" });
      expect(decideStop(clean({ blockReason: "suppressed" }), { context })).toEqual({ stop: true, reason: "blocked:suppressed" });
      expect(decideStop(clean({ blockReason: "hard_bounced" }), { context })).toEqual({ stop: true, reason: "blocked:hard_bounced" });
    }
  });
  it("the cold row status stops, in any letter case", () => {
    for (const status of ["replied", "unsubscribed", "bounced", "suppressed", "scrubbed_zerobounce"]) {
      expect(decideStop(clean({ coldStatuses: [` ${status.toUpperCase()} `] }), { context: "cold" })).toEqual({ stop: true, reason: `cold_status:${status}` });
    }
    expect(decideStop(clean({ coldStatuses: ["active", "paused", "completed"] }), { context: "cold" }).stop).toBe(false);
    // A cold contact who replied and then got a proposal still gets its check-ins.
    expect(decideStop(clean({ coldStatuses: ["replied"] }), { context: "proposal" }).stop).toBe(false);
    expect(decideStop(clean({ coldStatuses: ["unsubscribed"] }), { context: "proposal" }).stop).toBe(true);
  });
  it("missing data, a bad address or a failed lookup always stops with guard_error", () => {
    const stops = [
      decideStop(null, { context: "cold" }),
      decideStop(undefined, { context: "proposal" }),
      decideStop(clean({ error: "lookup_failed:timeout" }), { context: "cold" }),
      decideStop(clean({ email: "" }), { context: "cold" }),
      decideStop(clean({ email: "not-an-email" }), { context: "inquiry" }),
      decideStop(clean({ blockReason: "gate_unavailable" }), { context: "cold" }),
      decideStop(clean({ blockReason: "invalid_address" }), { context: "cold" }),
      decideStop({ ...clean(), dealStages: undefined } as unknown as StopFacts, { context: "cold" }),
      decideStop(clean(), { context: "cold", since: "not a date" }),
      decideStop(clean(), { context: "other" } as never),
    ];
    for (const s of stops) {
      expect(s.stop).toBe(true);
      expect(s.reason).toMatch(/^guard_error:/);
    }
  });
  it("only real engagement marks a cold row replied", () => {
    for (const r of ["replied", "call_booked", "signed_agreement", "proposal_accepted", "deal:proposal_sent"]) expect(isEngagementStop(r)).toBe(true);
    for (const r of ["guard_error:lookup_failed", "blocked:unsubscribed", "cold_status:bounced", "clear"]) expect(isEngagementStop(r)).toBe(false);
  });
});

/** A read-only fake database: every table answers with the given rows, or an error. */
function fakeDb(tables: Record<string, unknown[] | { error: string }>) {
  const updates: unknown[] = [];
  const from = (table: string) => {
    const answer = tables[table] ?? [];
    const result = Array.isArray(answer) ? { data: answer, error: null } : { data: null, error: { message: answer.error } };
    const q: any = {
      select: () => q, eq: () => q, ilike: () => q, in: () => q, gt: () => q, gte: () => q, order: () => q, limit: () => q,
      update: (v: unknown) => { updates.push({ table, v }); return q; },
      then: (ok: (r: unknown) => unknown) => Promise.resolve(result).then(ok),
    };
    return q;
  };
  return { from, updates };
}
const noBlock = { blockReason: async () => null };

describe("stop guard lookup", () => {
  it("loads the facts and decides from them", async () => {
    const db = fakeDb({
      deals: [{ id: "d1", stage: "contacted", consultation_event_id: "ev1", last_calendar_sync_at: "2026-12-04T00:00:00Z" }],
    });
    const facts = await loadStopFacts(db, "Pat@Example.com", { context: "cold" }, noBlock);
    expect(facts.error).toBeUndefined();
    expect(facts.dealStages).toEqual(["contacted"]);
    expect(facts.callBookedAt).toEqual(["2026-12-04T00:00:00Z"]);
    expect((await shouldStopEmailing(db, "pat@example.com", { context: "cold" }, noBlock)).reason).toBe("deal:contacted");
    expect((await shouldStopEmailing(fakeDb({}), "pat@example.com", { context: "cold" }, noBlock))).toEqual({ stop: false, reason: "clear" });
    expect(db.updates).toEqual([]);
  });
  it("fails safe: a failed lookup, no database or a bad address never sends", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = fakeDb({ deals: { error: "connection reset" } });
    expect((await shouldStopEmailing(broken, "pat@example.com", { context: "cold" }, noBlock)).reason).toMatch(/^guard_error:lookup_failed/);
    expect((await shouldStopEmailing(null, "pat@example.com", { context: "cold" }, noBlock)).reason).toBe("guard_error:no_database");
    expect((await shouldStopEmailing(fakeDb({}), "", { context: "proposal" }, noBlock)).reason).toBe("guard_error:invalid_email");
    // No send gate check available: cannot prove the address is clear.
    expect((await shouldStopEmailing(fakeDb({}), "pat@example.com", { context: "cold" })).reason).toBe("guard_error:no_block_check");
    const throwing = { blockReason: async () => { throw new Error("gate down"); } };
    expect((await shouldStopEmailing(fakeDb({}), "pat@example.com", { context: "cold" }, throwing)).reason).toMatch(/^guard_error:/);
    quiet.mockRestore();
  });
  it("marks a cold row replied only for real engagement, never for a guard error", async () => {
    const db = fakeDb({});
    expect(await markColdRowReplied(db, "row1", "guard_error:lookup_failed")).toBe(false);
    expect(await markColdRowReplied(db, "row1", "blocked:unsubscribed")).toBe(false);
    expect(db.updates).toEqual([]);
    expect(await markColdRowReplied(db, "row1", "replied")).toBe(true);
    expect(db.updates).toHaveLength(1);
    expect((db.updates[0] as any).v.status).toBe("replied");
  });
});

describe("commercial footer", () => {
  const email = "pat+events@example.com";
  const link = "https://whiterabbitla.com/unsubscribe?email=pat%2Bevents%40example.com";
  for (const variant of ["dark", "plain"] as const) {
    it(`${variant}: legal name, address, phone and a visible unsubscribe link`, () => {
      const html = commercialFooterHtml({ email, variant });
      expect(html).toContain("White Rabbit Entertainment Productions LLC, DBA White Rabbit LA");
      expect(html).toContain("7393 W Manchester Ave #209, Los Angeles, CA 90045");
      expect(html).toContain("(424) 394-1850");
      expect(html).toContain(`<a href="${link}"`);
      expect(html).toMatch(/>Unsubscribe<\/a>/);
      expect(html).not.toContain("promotional message");
      expect(html).not.toContain(EM_DASH);
    });
    it(`${variant}: the promotional line appears only when adLine is true`, () => {
      const html = commercialFooterHtml({ email, variant, adLine: true });
      expect(html).toContain("You are receiving this because of your work in events. This is a promotional message from White Rabbit LA.");
      expect(html).not.toContain(EM_DASH);
      expect(commercialFooterHtml({ email, variant, adLine: false })).not.toContain("promotional message");
    });
  }
  it("plain text version carries the same lines", () => {
    const text = commercialFooterText({ email, adLine: true });
    expect(text.split("\n")).toEqual([
      "White Rabbit Entertainment Productions LLC, DBA White Rabbit LA",
      "7393 W Manchester Ave #209, Los Angeles, CA 90045",
      "(424) 394-1850",
      "https://www.whiterabbitla.com",
      `Unsubscribe: ${link}`,
      "You are receiving this because of your work in events. This is a promotional message from White Rabbit LA.",
    ]);
    expect(commercialFooterText({ email })).not.toContain("promotional");
    expect(text).not.toContain(EM_DASH);
  });
  it("the website link sits between the phone line and Unsubscribe, in every version", () => {
    const site = '<a href="https://www.whiterabbitla.com"';
    const plain = commercialFooterHtml({ email, variant: "plain" });
    expect(plain).toContain(`(424) 394-1850<br>\n${site} style="color:#888;text-decoration:underline;">www.whiterabbitla.com</a><br>\n<a href="${link}"`);
    const dark = commercialFooterHtml({ email, variant: "dark" });
    expect(dark).toContain(`(424) 394-1850</a><br/>\n${site} style="color:rgba(245,240,232,0.55); text-decoration:underline;">www.whiterabbitla.com</a><br/>\n<a href="${link}"`);
    for (const html of [plain, dark]) expect(html.match(/www\.whiterabbitla\.com<\/a>/g)).toHaveLength(1);
    const lines = commercialFooterText({ email }).split("\n");
    expect(lines.indexOf("https://www.whiterabbitla.com")).toBe(lines.indexOf("(424) 394-1850") + 1);
    expect(lines.indexOf(`Unsubscribe: ${link}`)).toBe(lines.indexOf("https://www.whiterabbitla.com") + 1);
  });
  it("adText replaces the disclosure only when given, and only with adLine", () => {
    const cold = "You are receiving this because of your work in events. This is a promotional message from White Rabbit LA.";
    const own = "This is a promotional message from White Rabbit LA.";
    for (const variant of ["dark", "plain"] as const) {
      expect(commercialFooterHtml({ email, variant, adLine: true })).toContain(cold);
      const custom = commercialFooterHtml({ email, variant, adLine: true, adText: own });
      expect(custom).toContain(own);
      expect(custom).not.toContain("your work in events");
      expect(commercialFooterHtml({ email, variant, adText: own })).toBe(commercialFooterHtml({ email, variant }));
    }
    expect(commercialFooterText({ email, adLine: true }).split("\n").pop()).toBe(cold);
    expect(commercialFooterText({ email, adLine: true, adText: own }).split("\n").pop()).toBe(own);
    expect(commercialFooterText({ email, adText: own })).toBe(commercialFooterText({ email }));
  });
  it("newsletter HTML gets the footer once, before </body>, and only when it is missing", () => {
    const out = ensureCommercialFooter("<html><body><p>Hi</p></body></html>", email);
    expect(out).toContain("Entertainment Productions LLC");
    expect(out.indexOf("Entertainment Productions")).toBeLessThan(out.indexOf("</body>"));
    expect(ensureCommercialFooter(out, email)).toBe(out);
    expect(ensureCommercialFooter("<p>No body tag</p>", email)).toContain(link);
  });
  it("every sequence email uses the shared footer and keeps no old footer block", () => {
    for (const fn of ["cold-drip", "nurture-drip", "castle-invite-send", "seasonal-campaign-process", "inquiry-nurture", "post-show-sequence", "planner-drip", "resident-drip"]) {
      const src = read(`${fn}/index.ts`);
      expect(src, fn).toContain("commercialFooterHtml(");
      expect(src, fn).not.toContain("7393 W. Manchester");
    }
    expect(read("cold-drip/index.ts").match(/commercialFooterHtml\(\{[^}]*adLine: true/g)).toHaveLength(2);
    for (const fn of ["castle-invite-send", "seasonal-campaign-process"]) {
      expect(read(`${fn}/index.ts`), fn).toMatch(/commercialFooterHtml\(\{[^}]*adLine: true/);
    }
    expect(read("send-newsletter/index.ts").match(/ensureCommercialFooter\(/g)).toHaveLength(2);
  });
});

describe("links in cold, nurture and planner emails", () => {
  it("the cold calendar link is Scott's booking page and the sentence has no em dash", () => {
    const src = read("cold-drip/index.ts");
    expect(src).toContain('const CALENDAR_PUBLIC_URL = "https://calendar.app.google/58WjggPt3RFAcJjq8";');
    expect(src).toContain("Happy to jump on a quick call. Here is my calendar: <a href=\"${tracking}\">${tracking");
    const sentence = src.split("\n").find((l) => l.includes("Here is my calendar"))!;
    expect(sentence).not.toContain(EM_DASH);
    expect(sentence).not.toContain("CALENDAR_PUBLIC_URL");
  });
  it("no dead links remain", () => {
    for (const fn of ["cold-drip", "nurture-drip", "planner-drip"]) {
      const src = read(`${fn}/index.ts`);
      expect(src, fn).not.toContain('/book"');
      expect(src, fn).not.toContain("/event-magician");
      expect(src, fn).not.toContain("/hosts-playbook");
    }
    expect(read("nurture-drip/index.ts")).not.toContain("Host's Playbook");
    expect(read("cold-drip/index.ts")).toContain('"whiterabbitla.com/experience"');
  });
});

describe("email kill switches", () => {
  const names = ["COLD_DRIP_ENABLED", "NURTURE_DRIP_ENABLED", "NEWSLETTER_SCHEDULED_SEND_ENABLED", "CASTLE_INVITE_SEND_ENABLED", "PLANNER_DRIP_ENABLED"] as const;
  it("every new switch defaults to off, and Find the Queen is unchanged", () => {
    for (const name of names) expect(flags[name], name).toBe(false);
    expect(flags.FIND_THE_QUEEN_ENABLED).toBe(false);
  });
  it("a switched-off function answers sent 0 and names its switch", () => {
    expect(flags.emailDisabledBody("COLD_DRIP_ENABLED")).toEqual({ sent: 0, disabled: "COLD_DRIP_ENABLED" });
  });
  it("each function checks its own switch before it opens the database", () => {
    const wired: Record<string, string> = {
      "cold-drip": "COLD_DRIP_ENABLED", "nurture-drip": "NURTURE_DRIP_ENABLED",
      "castle-invite-send": "CASTLE_INVITE_SEND_ENABLED", "send-newsletter": "NEWSLETTER_SCHEDULED_SEND_ENABLED",
    };
    for (const [fn, flag] of Object.entries(wired)) {
      const src = read(`${fn}/index.ts`);
      const at = src.indexOf(`emailDisabledBody("${flag}")`);
      expect(at, fn).toBeGreaterThan(-1);
      expect(at, fn).toBeLessThan(src.indexOf("createClient(", src.indexOf("serve(")));
    }
    const planner = read("planner-drip/index.ts");
    const process = planner.indexOf('if (action === "process") {');
    const off = planner.indexOf('emailDisabledBody("PLANNER_DRIP_ENABLED")');
    expect(off).toBeGreaterThan(process);
    expect(off - process).toBeLessThan(400);
    // The cold dry run is allowed through while the switch is off.
    expect(read("cold-drip/index.ts")).toContain("if (!dryRun && !COLD_DRIP_ENABLED)");
    // Only the scheduled newsletter path is refused.
    expect(read("send-newsletter/index.ts")).toContain("if (isCron && !isAdmin && !NEWSLETTER_SCHEDULED_SEND_ENABLED)");
  });
});

describe("send safety", () => {
  it("the senders' guard is bound to the send gate's blockReason", () => {
    const src = read("_shared/stop-guard.ts");
    expect(src).toContain('import { blockReason } from "./send-gate.ts";');
    expect(src.match(/\{ blockReason \}\)/g)).toHaveLength(2);
  });
  it("the stop guard is wired into all five sequences", () => {
    const contexts: Record<string, string> = {
      "cold-drip": "cold", "nurture-drip": "nurture", "seasonal-campaign-process": "seasonal",
      "inquiry-followup": "inquiry", "proposal-followup": "proposal",
    };
    for (const [fn, context] of Object.entries(contexts)) {
      const src = read(`${fn}/index.ts`);
      expect(src, fn).toContain("shouldStopEmailing(supabase,");
      expect(src, fn).toContain(`context: "${context}"`);
    }
  });
  it("cold drip claims the row before sending and gives the claim back on failure", () => {
    const src = read("cold-drip/index.ts");
    const claim = src.indexOf('.eq("current_step", step)\n          .eq("status", "active")');
    const send = src.indexOf('"Idempotency-Key": `cold-${campaign.id}-step-${step}`');
    const revert = src.indexOf('.eq("current_step", nextStep)');
    expect(claim).toBeGreaterThan(-1);
    expect(send).toBeGreaterThan(claim);
    expect(revert).toBeGreaterThan(send);
  });
  it("the other senders pass a provider idempotency key", () => {
    expect(read("nurture-drip/index.ts")).toContain('"Idempotency-Key": `nurture-${campaign.id}-step-${step}`');
    expect(read("castle-invite-send/index.ts")).toContain('"Idempotency-Key": `castle-${row.id}-castle_invite_la`');
    expect(read("seasonal-campaign-process/index.ts")).toContain('"Idempotency-Key": `seasonal-${c.id}-${key}`');
  });
  it("cron-runner reads its GET key from the environment and holds no key in code", () => {
    const src = read("cron-runner/index.ts");
    expect(src).toContain('Deno.env.get("CRON_RUNNER_KEY")');
    expect(src).toContain("expected.length > 0 && key === expected");
    expect(src).not.toMatch(/key === "[^"]+"/);
    expect(src).not.toContain("wr-cron-");
  });
});

describe("Castle invitation copy", () => {
  for (const tier of TIER_ORDER) {
    it(`${tier}: no season, no price, five guests, no em dash`, () => {
      const t = buildTemplate(tier, "Dana");
      const all = [t.subject, t.preheader, ...t.paragraphs].join("\n");
      expect(all.toLowerCase()).not.toContain("summer");
      expect(all).not.toContain("$");
      expect(all).not.toContain(EM_DASH);
      expect(all).toContain("up to five guests");
      expect(all).not.toContain("up to one guest");
      expect(all).toContain("You and up to five guests come on my pass. No door fee, no required dinner reservation, no pressure to spend a dollar inside. The Castle is members-only, so this is the cleanest way to get in.");
      expect(t.subject.startsWith("Dana, ")).toBe(true);
    });
  }
  it("the newsletter tier subject is the approved one", () => {
    expect(buildTemplate("newsletter", "Dana").subject).toBe("Dana, the Castle on me?");
  });
});
