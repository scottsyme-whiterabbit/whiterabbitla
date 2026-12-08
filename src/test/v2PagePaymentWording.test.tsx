import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_PROPOSAL, ProposalView } from "@/pages/ProposalTemplate";
import { V2_SHORT_NOTICE_PAGE_PAYMENT } from "../../supabase/functions/_shared/agreement-terms";

const pagePaymentLines = (template_v2: boolean | null | undefined, event_date: string) => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    <ProposalView data={{ ...DEFAULT_PROPOSAL, template_v2, event_date }} />,
  );
  const confirmationSection = Array.from(page.querySelectorAll("section")).find(
    (section) => section.querySelector("h2")?.textContent === "Confirming Your Reservation",
  );
  const nextSection = Array.from(page.querySelectorAll("section")).find(
    (section) => section.querySelector("p")?.textContent === "What Happens Next",
  );
  const paymentTitle = nextSection?.querySelectorAll("h3")[2];
  if (!confirmationSection || !paymentTitle) throw new Error("Missing proposal payment sections");
  return {
    confirmation: confirmationSection.querySelector("div.space-y-4 > p")?.textContent,
    stepTitle: paymentTitle.textContent,
    step: paymentTitle.nextElementSibling?.textContent,
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-08T20:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("pre-signing proposal payment wording", () => {
  it.each(["2026-12-11", "2026-12-15", "2026-12-08", "2026-12-07"])(
    "v2 short notice %s uses shared full-payment wording without deposit or balance",
    (date) => {
      const lines = pagePaymentLines(true, date);
      expect(lines).toEqual(V2_SHORT_NOTICE_PAGE_PAYMENT);
      expect(lines.confirmation).toBe("Paying in full holds your date and locks the booking.");
      expect(lines.step).toBe("Payment is due in full when you reserve the date.");
      for (const line of Object.values(lines)) {
        expect(line).not.toMatch(/deposit|balance|[\u2013\u2014]/i);
      }
    },
  );

  it("v2 at eight days keeps the existing normal-notice lines", () => {
    expect(pagePaymentLines(true, "2026-12-16")).toEqual({
      confirmation: "A 50% deposit holds your date and locks the booking. The remaining 50% is due the day before the show.",
      stepTitle: "Deposit holds the date",
      step: "The balance is due the day before the show.",
    });
  });

  it.each([false, null, undefined])("old template %s keeps its original lines even at short notice", (version) => {
    expect(pagePaymentLines(version, "2026-12-11")).toEqual({
      confirmation: "A 50% deposit holds your date and locks the booking. The remaining 50% is due before the performance.",
      stepTitle: "Deposit holds the date",
      step: "The balance is due before the performance.",
    });
  });

  it.each(["sometime in spring", "", "20216-12-11"])("unreadable v2 date %s keeps normal-notice lines", (date) => {
    expect(pagePaymentLines(true, date)).toEqual(pagePaymentLines(true, "2026-12-16"));
  });
});