import { describe, expect, it } from "vitest";
import { findSignedTier, setupPiecesForTier } from "@/lib/proposalSetup";

const none = { table: false, stage: false, lights: false };

describe("setupPiecesForTier", () => {
  it("includes only the table for a cocktail table line", () => {
    expect(setupPiecesForTier({ items: ["The cocktail table, dressed in velvet and gold fringe."] }))
      .toEqual({ table: true, stage: false, lights: false });
  });

  it("includes curtains and professional stage lights", () => {
    expect(setupPiecesForTier({ items: [
      "Emerald velvet stage curtains, lit from below with ambient uplighting.",
      "Two professional stage lights, focused for the performance.",
    ] })).toEqual({ table: false, stage: true, lights: true });
  });

  it("excludes curtains and lights when the line says neither is needed", () => {
    expect(setupPiecesForTier({ items: ["No curtains or stage lights needed for this option."] })).toEqual(none);
  });

  it("does not include the venue's stage lights", () => {
    expect(setupPiecesForTier({ items: ["I need nothing from you but your stage lights."] })).toEqual(none);
  });

  it("does not mistake a set table for the cocktail table", () => {
    expect(setupPiecesForTier({ items: [
      "A small set table, dressed with hotel stationery, a service bell, and a tasseled room key.",
    ] })).toEqual(none);
  });

  it("recognizes older drapes and cinematic lighting wording", () => {
    expect(setupPiecesForTier({ items: [
      "Emerald Lobby drapes, cinematic lighting, and full show soundtrack provided by White Rabbit LA",
    ] })).toEqual({ table: false, stage: true, lights: true });
  });

  it("ignores a line ending in Optional", () => {
    expect(setupPiecesForTier({ items: ["Cocktail table, curtains and stage lights (Optional)"] })).toEqual(none);
  });

  it("returns no pieces for a null tier", () => {
    expect(setupPiecesForTier(null)).toEqual(none);
  });

  it("also reads the tier tagline", () => {
    expect(setupPiecesForTier({ tagline: "Cocktail table and stage lights" }))
      .toEqual({ table: true, stage: false, lights: true });
  });

  it("lets explicit setup choices override the wording", () => {
    expect(setupPiecesForTier({ items: ["Cocktail table and curtains"], setup: { lights: true } }))
      .toEqual({ table: false, stage: false, lights: true });
  });
});

describe("findSignedTier", () => {
  const cocktail = { name: "  Cocktail Hour  " };
  const parlor = { name: "The Parlor" };

  it("matches trimmed case-insensitive names", () => {
    expect(findSignedTier([cocktail, parlor], "  cOcKtAiL HoUr ")).toBe(cocktail);
  });

  it("falls back to the only tier when its name differs", () => {
    expect(findSignedTier([cocktail], "Renamed package")).toBe(cocktail);
  });

  it("does not guess when a different name has several tiers", () => {
    expect(findSignedTier([cocktail, parlor], "Renamed package")).toBeNull();
  });

  it("returns null for a missing name or an empty tier list", () => {
    expect(findSignedTier([cocktail], null)).toBeNull();
    expect(findSignedTier([], "Cocktail Hour")).toBeNull();
  });
});