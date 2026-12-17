import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { invoiceDecisions, anticipationEmailDays, ANTICIPATION_FAR, ANTICIPATION_NEAR, isLateAnticipation, simulateInvoice, simulateProposal, simulatePostShow, isShiftHoliday, markDuplicates, classifyEmail, proposalFollowupDue, followupHoldState, v2FollowupHoldLine } from "../../supabase/functions/_shared/email-schedule";
import { sentStatus } from "@/lib/emailTimeline";

const NOW = Date.parse("2026-10-21T20:00:00Z");
const inv = (o: any = {}) => ({ id: "i", status: "deposit_paid", client_email: "c@x.com", event_date: "2026-11-30", balance_reminders_sent: 0, anticipation_sent: 0, ...o });

describe("email schedule rules", () => {
  it("balance reminders fall 7, 2 and 0 days out with the Thanksgiving shift on the 7 day step", () => {
    const out = simulateInvoice(inv(), NOW, 60).filter(e => e.type.startsWith("balance"));
    // Nov 23 (7 out) would be after Thanksgiving Nov 26? 7 out of Nov 30 is Nov 23, no shift.
    expect(out.map(e => [e.type, e.planned_date_pt])).toEqual([["balance_reminder_7d", "2026-11-23"], ["balance_reminder_2d", "2026-11-28"], ["balance_reminder_0d", "2026-11-30"]]);
  });
  it("shifts a step one day early when it would land on a holiday", () => {
    expect(isShiftHoliday("2026-11-26")).toBe(true);
    const out = simulateInvoice(inv({ event_date: "2026-11-28" }), NOW, 60).filter(e => e.type === "balance_reminder_2d");
    expect(out[0].planned_date_pt).toBe("2026-11-25");
  });
  it("paused, paid-in-full and missing-email invoices get no balance reminders", () => {
    expect(simulateInvoice(inv({ client_emails_paused: true }), NOW)).toEqual([]);
    expect(simulateInvoice(inv({ status: "paid", event_date: "2026-11-03", anticipation_sent: 1 }), NOW).map(e => e.type)).toEqual(["see_you_tomorrow"]);
    expect(invoiceDecisions(inv({ client_email: null }), NOW, false)).toEqual([]);
  });
  it("two weeks out sends once in the 8 to 14 day window", () => {
    const out = simulateInvoice(inv({ status: "paid", event_date: "2026-11-15" }), NOW, 30);
    expect(out.map(e => [e.type, e.planned_date_pt])).toEqual([["two_weeks_out", "2026-11-01"], ["see_you_tomorrow", "2026-11-14"]]);
    expect(out[0].label).toBe("Two weeks to go");
  });
  describe("two weeks email catch-up for late bookings", () => {
    // Paid in full on Dec 14 for an event on Dec 19, never had the two weeks email.
    const late = (o: any = {}) => inv({ status: "paid", event_date: "2026-12-19", anticipation_sent: 0, ...o });
    const run = (ymd: string) => Date.parse(`${ymd}T16:00:00Z`);
    const far = (days: number) => [{ kind: "anticipation", bit: ANTICIPATION_FAR, days }];
    const near = (days: number) => [{ kind: "anticipation", bit: ANTICIPATION_NEAR, days }];

    it("5 days out: sends the two weeks email on that run", () => {
      expect(invoiceDecisions(late(), run("2026-12-14"), false)).toEqual(far(5));
      expect(invoiceDecisions(late({ status: "deposit_paid", balance_reminders_sent: 3 }), run("2026-12-14"), false)).toEqual(far(5));
    });
    it("2 days out: still sends the two weeks email", () => {
      expect(invoiceDecisions(late(), run("2026-12-17"), false)).toEqual(far(2));
      expect(invoiceDecisions(late(), run("2026-12-17"), true)).toEqual(far(2));
    });
    it("1 day out or less: never the two weeks email, only See you tomorrow", () => {
      expect(invoiceDecisions(late(), run("2026-12-18"), false)).toEqual(near(1));
      expect(invoiceDecisions(late(), run("2026-12-18"), true)).toEqual(near(1));
      expect(invoiceDecisions(late(), run("2026-12-19"), false).map((d: any) => d.bit)).toEqual([ANTICIPATION_NEAR]); // show day
      expect(invoiceDecisions(late({ anticipation_sent: ANTICIPATION_NEAR }), run("2026-12-18"), false)).toEqual([]);
    });
    it("already sent: never sends the two weeks email twice", () => {
      for (const day of ["2026-12-12", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"]) {
        expect(invoiceDecisions(late({ anticipation_sent: ANTICIPATION_FAR }), run(day), false)).toEqual([]);
      }
    });
    it("keeps the 20 hour spacing", () => {
      expect(invoiceDecisions(late({ last_anticipation_at: "2026-12-14T06:00:00Z" }), run("2026-12-14"), false)).toEqual([]);
    });
    it("normal 8 to 14 day window is unchanged, and 15 days out still waits", () => {
      expect(invoiceDecisions(late(), run("2026-12-04"), false)).toEqual([]); // 15 out
      expect(invoiceDecisions(late(), run("2026-12-05"), false)).toEqual(far(14));
      expect(invoiceDecisions(late(), run("2026-12-11"), false)).toEqual(far(8));
      expect(invoiceDecisions(late(), run("2026-12-12"), false)).toEqual(far(7)); // first run inside the mark
    });
    it("the schedule preview shows the catch-up once, then See you tomorrow a later day", () => {
      const out = simulateInvoice(late(), Date.parse("2026-12-14T20:00:00Z"), 30);
      expect(out.map(e => [e.type, e.planned_date_pt])).toEqual([["two_weeks_out", "2026-12-15"], ["see_you_tomorrow", "2026-12-18"]]);
      expect(out[0].label).toBe("Your evening is almost here");
      // Booked two days before: catch-up, then See you tomorrow on the next run, never both in one run.
      const tight = simulateInvoice(late(), Date.parse("2026-12-16T20:00:00Z"), 30);
      expect(tight.map(e => [e.type, e.planned_date_pt])).toEqual([["two_weeks_out", "2026-12-17"], ["see_you_tomorrow", "2026-12-18"]]);
      expect(tight[0].label).toBe("Your evening is almost here");
      // Booked the day before: only See you tomorrow.
      expect(simulateInvoice(late(), Date.parse("2026-12-17T20:00:00Z"), 30).map(e => e.type)).toEqual(["see_you_tomorrow"]);
    });
    it("the sender picks the email by the bit and marks only 2 to 7 real days as late", () => {
      expect(anticipationEmailDays({ bit: ANTICIPATION_FAR, days: 4 })).toBeGreaterThanOrEqual(7);
      expect(anticipationEmailDays({ bit: ANTICIPATION_FAR, days: 12 })).toBe(12);
      expect(anticipationEmailDays({ bit: ANTICIPATION_NEAR, days: 1 })).toBe(1);
      expect(isLateAnticipation({ bit: ANTICIPATION_FAR, days: 2 })).toBe(true);
      expect(isLateAnticipation({ bit: ANTICIPATION_FAR, days: 7 })).toBe(true);
      expect(isLateAnticipation({ bit: ANTICIPATION_FAR, days: 8 })).toBe(false);
      expect(isLateAnticipation({ bit: ANTICIPATION_NEAR, days: 1 })).toBe(false);
      const src = readFileSync("supabase/functions/invoice-reminders/index.ts", "utf8");
      expect(src).toContain("anticipationEmail(inv, anticipationEmailDays(d)");
      expect(src).toContain("lateBooking: isLateAnticipation(d)");
      expect(src).not.toContain("d.days >= 7");
    });
  });
  it("proposal follow ups go out on day 2, 5 and 7", () => {
    const out = simulateProposal({ recipient_email: "p@x.com", sent_at: "2026-10-21T17:00:00Z", followup_step: 0, last_followup_at: null, hold_until: null, event_end_ms: null }, NOW, 30);
    expect(out.map(e => e.planned_date_pt)).toEqual(["2026-10-23", "2026-10-26", "2026-10-28"]);
    expect(proposalFollowupDue({ recipient_email: "p@x.com", sent_at: "2026-10-01T00:00:00Z", followup_step: 0, last_followup_at: null, hold_until: null, event_end_ms: NOW - 1 }, NOW)).toBeNull();
  });
  it("template v2 follow ups keep day 2, 5 and 7 and never claim a lapsed hold", () => {
    const base = { recipient_email: "p@x.com", sent_at: "2026-10-21T17:00:00Z", followup_step: 0, last_followup_at: null, event_end_ms: null };
    // Two day hold: the last email waits for day 7 rather than firing right after day 5.
    expect(simulateProposal({ ...base, hold_until: "2026-10-23", template_v2: true }, NOW, 30).map(e => e.planned_date_pt)).toEqual(["2026-10-23", "2026-10-26", "2026-10-28"]);
    // A hold Scott extended: the last email waits for the hold's last day.
    expect(simulateProposal({ ...base, hold_until: "2026-11-05", template_v2: true }, NOW, 30).map(e => e.planned_date_pt)).toEqual(["2026-10-23", "2026-10-26", "2026-11-05"]);
    // Every other proposal is untouched by the v2 branch.
    const old = { ...base, hold_until: "2026-10-28" };
    expect(simulateProposal(old, NOW, 30)).toEqual(simulateProposal({ ...old, template_v2: false }, NOW, 30));
    expect(simulateProposal(old, NOW, 30).map(e => e.planned_date_pt)).toEqual(["2026-10-23", "2026-10-26", "2026-10-28"]);

    const noonDec9 = Date.parse("2026-12-09T20:00:00Z");
    expect(followupHoldState("2026-12-10", noonDec9)).toBe("held");
    expect(followupHoldState("2026-12-09", noonDec9)).toBe("ends_today");
    expect(followupHoldState("2026-12-08", noonDec9)).toBe("lapsed");
    expect(followupHoldState(null, noonDec9)).toBe("none");
    // 9 PM in Los Angeles on December 9 is already December 10 in UTC.
    expect(followupHoldState("2026-12-09", Date.parse("2026-12-10T05:00:00Z"))).toBe("ends_today");

    expect(v2FollowupHoldLine("December 9")).toBe("Your date is held until December 9. If you need a little more time, call or email me and I'm happy to extend it.");
    // The three emails moved, unchanged, from index.ts into templates.ts (LWRC-69).
    const fn = readFileSync("supabase/functions/proposal-followup/index.ts", "utf8") + readFileSync("supabase/functions/proposal-followup/templates.ts", "utf8");
    // The hold line is only built while the hold is running, and only for v2.
    expect(fn).toContain('prop.template_v2 === true ? followupHoldState(prop.hold_until, now) : null');
    expect(fn).toContain('v2Hold === "held" || v2Hold === "ends_today"');
    // Original wording is still in place for every other proposal.
    expect(fn).toContain("No rush on it. If anything in there needs adjusting");
    expect(fn).toContain("If you want me to keep holding it, say the word.");
    expect(fn).not.toMatch(/just checking in/i);
  });
  it("post-show thank you and referral follow 1 and 21 days", () => {
    const out = simulatePostShow({ contact_email: "c@x.com", stage: "completed", event_date: "2026-10-20", post_show_step: 0, post_show_started_at: "2026-10-21T16:00:00Z", post_show_last_sent_at: null }, NOW, 40);
    expect(out.map(e => [e.type, e.planned_date_pt])).toEqual([["post_show_thank_you", "2026-10-22"], ["post_show_referral", "2026-11-12"]]);
  });
  it("flags two sends of the same email within ten minutes as a possible duplicate", () => {
    const rows = markDuplicates([{ recipient: "a", email_type: "two_weeks_out", sent_at: "2026-10-20T16:00:10.117Z" }, { recipient: "a", email_type: "two_weeks_out", sent_at: "2026-10-20T16:00:10.801Z" }]);
    expect(rows.every(r => r.possible_duplicate)).toBe(true);
  });
  it("classifies and shows blocked sends", () => {
    expect(classifyEmail("invoice-email", "Two weeks to go")).toBe("two_weeks_out");
    expect(classifyEmail("invoice-email", "Your evening is almost here")).toBe("two_weeks_out");
    expect(sentStatus({ status: "blocked", block_reason: "suppressed", delivery_status: null })).toBe("Blocked: suppressed");
  });
  it("email logging never throws and the cron jobs use the shared rules", () => {
    const gate = readFileSync("supabase/functions/_shared/send-gate.ts", "utf8");
    const logFn = gate.slice(gate.indexOf("export async function logEmail"), gate.indexOf("export type GateResult"));
    expect(logFn).toMatch(/try \{[\s\S]*\} catch/);
    expect(readFileSync("supabase/functions/invoice-reminders/index.ts", "utf8")).toContain("invoiceDecisions(");
    expect(readFileSync("supabase/functions/proposal-followup/index.ts", "utf8")).toContain("proposalFollowupDue(");
    expect(readFileSync("supabase/functions/post-show-sequence/index.ts", "utf8")).toContain("postShowDue(");
    const tl = readFileSync("supabase/functions/newsletter-admin/email-timeline.ts", "utf8");
    expect(tl).not.toMatch(/gatedSend|gatedResendFetch|sendEmail|\.insert\(|\.update\(/);
  });
});
