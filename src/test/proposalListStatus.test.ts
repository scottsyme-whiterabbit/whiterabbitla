import { describe, it, expect } from "vitest";
import { proposalListStatus as s, formatListEventDate } from "@/lib/proposalListStatus";

const T = "2026-06-15";
const sent = { sent_at: "2026-06-01T10:00:00Z" };

describe("proposalListStatus priority", () => {
  it("Draft when unsent", () => expect(s({}, T)).toBe("Draft"));
  it("Sent when sent and unviewed", () => expect(s({ ...sent, view_count: 0 }, T)).toBe("Sent"));
  it("Viewed beats Sent", () => expect(s({ ...sent, view_count: 2 }, T)).toBe("Viewed"));
  it("Hold expired beats Viewed", () => expect(s({ ...sent, view_count: 2, hold_until: "2026-06-14" }, T)).toBe("Hold expired"));
  it("hold today is not expired", () => expect(s({ ...sent, hold_until: T }, T)).toBe("Sent"));
  it("unsent with old hold stays Draft", () => expect(s({ hold_until: "2026-01-01" }, T)).toBe("Draft"));
  it("Lost beats Hold expired", () => expect(s({ ...sent, hold_until: "2026-06-01", deal_stage: "lost" }, T)).toBe("Lost"));
  it("Signed beats Lost", () => expect(s({ ...sent, signed_at: "x", deal_stage: "lost" }, T)).toBe("Signed"));
  it("Signed beats Hold expired", () => expect(s({ ...sent, signed_at: "x", hold_until: "2026-06-01" }, T)).toBe("Signed"));
  it("Deposit paid beats Signed", () => expect(s({ ...sent, signed_at: "x", invoice_status: "deposit_paid" }, T)).toBe("Deposit paid"));
  it("Paid beats Signed", () => expect(s({ ...sent, signed_at: "x", invoice_status: "paid" }, T)).toBe("Paid"));
  it("Paid beats Lost and expired hold", () => expect(s({ ...sent, invoice_status: "paid", deal_stage: "lost", hold_until: "2026-01-01" }, T)).toBe("Paid"));
});

describe("formatListEventDate", () => {
  it("formats YYYY-MM-DD", () => expect(formatListEventDate("2026-12-15")).toBe("Tue, Dec 15, 2026"));
  it("returns null for empty or junk", () => {
    expect(formatListEventDate("")).toBeNull();
    expect(formatListEventDate("june")).toBeNull();
  });
});
