import { describe, it, expect } from "vitest";
import { filterProposals, proposalMatchesQuery } from "@/lib/proposalListSearch";

const a = { first_name: "Jane", last_name: "Testcase", recipient_email: "jane@example.com", event_type: "Wedding", venue: "Sample Hall", slug: "jane-testcase-x1", event_date: "2026-12-15" };
const b = { first_name: "Bob", last_name: "Mock", recipient_email: "bob@example.org", event_type: "Corporate Event", venue: null, slug: "bob-mock-y2", event_date: "2027-03-04" };
const list = [a, b];

describe("proposal list search", () => {
  it("matches name and full name", () => {
    expect(proposalMatchesQuery(a, "jane")).toBe(true);
    expect(proposalMatchesQuery(a, "Jane Test")).toBe(true);
  });
  it("matches email", () => expect(filterProposals(list, "example.org")).toEqual([b]));
  it("matches event type", () => expect(filterProposals(list, "corporate")).toEqual([b]));
  it("matches venue", () => expect(filterProposals(list, "sample hall")).toEqual([a]));
  it("matches slug", () => expect(filterProposals(list, "y2")).toEqual([b]));
  it("matches raw date and fragments", () => {
    expect(filterProposals(list, "2026-12-15")).toEqual([a]);
    expect(filterProposals(list, "2026-12")).toEqual([a]);
    expect(filterProposals(list, "2027")).toEqual([b]);
  });
  it("matches Dec, December, 12/15", () => {
    expect(filterProposals(list, "Dec")).toEqual([a]);
    expect(filterProposals(list, "december")).toEqual([a]);
    expect(filterProposals(list, "12/15")).toEqual([a]);
  });
  it("empty query returns all in order", () => {
    expect(filterProposals(list, "")).toBe(list);
    expect(filterProposals(list, "   ")).toBe(list);
  });
  it("non-match returns nothing", () => expect(filterProposals(list, "zzzz")).toEqual([]));
});

describe("proposal list search by status", () => {
  const draft = { first_name: "Jane", last_name: "Testcase", slug: "j" };
  const paid = { first_name: "Ann", last_name: "Fake", slug: "a", sent_at: "2026-01-01", signed_at: "2026-01-02", invoice_status: "paid" };
  const dep = { first_name: "Cal", last_name: "Fake", slug: "c", sent_at: "2026-01-01", invoice_status: "deposit_paid" };
  const lost = { first_name: "Dee", last_name: "Fake", slug: "d", sent_at: "2026-01-01", deal_stage: "lost" };
  const rows = [draft, paid, dep, lost];
  it("matches status labels case-insensitively", () => {
    expect(filterProposals(rows, "DRAFT")).toEqual([draft]);
    expect(filterProposals(rows, "deposit paid")).toEqual([dep]);
    expect(filterProposals(rows, "paid")).toEqual([paid, dep]);
    expect(filterProposals(rows, "lost")).toEqual([lost]);
  });
});
