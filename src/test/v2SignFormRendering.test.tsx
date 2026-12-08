// The sign form as a client sees it: short notice shows only pay in full, v2
// shows the optional day-of fields, and the original template shows neither.
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import SignAgreementModal from "@/components/SignAgreementModal";
import { DEFAULT_PROPOSAL, type ProposalData, type Tier } from "@/pages/ProposalTemplate";
import {
  V2_PAYMENT_LINE,
  V2_SHORT_NOTICE_PAYMENT_LINE,
  STANDARD_DEPOSIT_LINE,
} from "../../supabase/functions/_shared/agreement-terms";

let root: Root | undefined;
let container: HTMLDivElement | undefined;

const tier = { name: "Two Hours", tagline: "", items: ["Two hours of close up magic"], price: "$2,000", href: "", cta: "" } as Tier;

const isoInDays = (days: number) => {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days, 12)).toISOString().slice(0, 10);
};

const renderForm = (overrides: Partial<ProposalData>) => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const proposal = { ...DEFAULT_PROPOSAL, first_name: "Avery", last_name: "Sample", ...overrides } as ProposalData;
  const formRoot = root;
  act(() => { formRoot.render(<SignAgreementModal open onClose={() => {}} tier={tier} proposal={proposal} />); });
  const radios = Array.from(container.querySelectorAll<HTMLInputElement>('input[name="payment_choice"]')).map((r) => r.value);
  return { text: container.textContent || "", radios };
};

afterEach(() => {
  act(() => { root?.unmount(); });
  container?.remove();
  root = undefined;
  container = undefined;
});

describe("v2 sign form", () => {
  it("short notice (event in 3 days): only pay in full, and the agreement says due in full", () => {
    const { text, radios } = renderForm({ template_v2: true, event_date: isoInDays(3) });
    expect(radios).toEqual(["full"]);
    expect(text).toContain("Pay in full ($2,000) now.");
    expect(text).not.toContain("Pay the 50% deposit");
    expect(text).toContain(V2_SHORT_NOTICE_PAYMENT_LINE);
    expect(text).not.toContain(V2_PAYMENT_LINE);
  });

  it("exactly 7 days out is short notice, 8 days is not", () => {
    expect(renderForm({ template_v2: true, event_date: isoInDays(7) }).radios).toEqual(["full"]);
    act(() => { root?.unmount(); });
    container?.remove();
    expect(renderForm({ template_v2: true, event_date: isoInDays(8) }).radios).toEqual(["deposit", "full"]);
  });

  it("normal notice and an unreadable date keep both options and the normal v2 line", () => {
    for (const event_date of [isoInDays(60), "sometime in spring", ""]) {
      const { text, radios } = renderForm({ template_v2: true, event_date });
      expect(radios).toEqual(["deposit", "full"]);
      expect(text).toContain("Pay the 50% deposit ($1,000) now, balance due the day before the show.");
      expect(text).toContain(V2_PAYMENT_LINE);
      expect(text).not.toContain(V2_SHORT_NOTICE_PAYMENT_LINE);
      act(() => { root?.unmount(); });
      container?.remove();
    }
  });

  it("shows the optional day-of fields and the note, none of them required", () => {
    const { text } = renderForm({ template_v2: true, event_date: isoInDays(60) });
    for (const label of ["Day-of details (optional)", "Venue access or load-in time, if there is one", "On-site contact name", "On-site contact phone", "Parking or load-in notes"]) {
      expect(text).toContain(label);
    }
    expect(text).toContain("If you don't know yet, no problem. We'll confirm these two weeks before the show.");
    const fieldset = Array.from(container?.querySelectorAll("fieldset") ?? []).find((f) => f.textContent?.includes("Day-of details"));
    if (!fieldset) throw new Error("Missing optional day-of fields");
    expect(fieldset.querySelectorAll("input, textarea")).toHaveLength(4);
    expect(fieldset.querySelectorAll("[required]")).toHaveLength(0);
  });

  it("the original template form is unchanged, even days before the event", () => {
    for (const template_v2 of [false, null, undefined]) {
      const { text, radios } = renderForm({ template_v2, event_date: isoInDays(2) });
      expect(radios).toEqual([]);
      expect(text).not.toContain("Day-of details");
      expect(text).not.toContain("How would you like to pay?");
      expect(text).toContain(STANDARD_DEPOSIT_LINE);
      expect(text).not.toContain(V2_SHORT_NOTICE_PAYMENT_LINE);
      act(() => { root?.unmount(); });
      container?.remove();
    }
  });
});
