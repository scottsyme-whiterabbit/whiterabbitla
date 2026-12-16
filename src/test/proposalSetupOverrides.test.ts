import { describe, expect, it } from "vitest";
import { ALL_SETUP_PIECES, applySetupOverrides, resolveSetup, setupPiecesForTier } from "@/lib/proposalSetup";
import { publicProposal } from "../../supabase/functions/proposals-api/public-response";

const walkaround = setupPiecesForTier({ name: "Cocktail Hour", items: ["Close-up magic at a cocktail table"] });
const unsigned = (overrides: Record<string, unknown> = {}) =>
  resolveSetup({ tierCount: 3, signed: false, basePieces: ALL_SETUP_PIECES, overrides });
const signed = (overrides: Record<string, unknown> = {}) =>
  resolveSetup({ tierCount: 3, signed: true, basePieces: walkaround, overrides });

describe("Your Setup photo switches", () => {
  it("follows today's behavior when both switches are null or absent", () => {
    for (const o of [{}, { show_curtain: null, show_table: null }, { show_curtain: undefined }]) {
      expect(unsigned(o)).toEqual({ pieces: ALL_SETUP_PIECES, show: true });
      expect(signed(o)).toEqual({ pieces: { table: true, stage: false, lights: false }, show: true });
    }
    // A signed package with no setup pieces still hides the section, and no packages hides it too.
    const none = { table: false, stage: false, lights: false };
    expect(resolveSetup({ tierCount: 3, signed: true, basePieces: none }).show).toBe(false);
    expect(resolveSetup({ tierCount: 0, signed: false, basePieces: ALL_SETUP_PIECES }).show).toBe(false);
  });

  it("false hides the curtain, before and after signing", () => {
    expect(unsigned({ show_curtain: false })).toEqual({ pieces: { table: true, stage: false, lights: true }, show: true });
    expect(signed({ show_curtain: false }).pieces.stage).toBe(false);
  });

  it("true forces a photo on even when the signed package lacks it", () => {
    expect(walkaround.stage).toBe(false);
    expect(signed({ show_curtain: true })).toEqual({ pieces: { table: true, stage: true, lights: false }, show: true });
    expect(applySetupOverrides({ table: false, stage: false, lights: false }, { show_table: true }).table).toBe(true);
  });

  it("hides the whole section when both are switched off", () => {
    expect(unsigned({ show_curtain: false, show_table: false }).show).toBe(false);
    expect(signed({ show_curtain: false, show_table: false }).show).toBe(false);
  });
});

describe("publicProposal setup switches", () => {
  const row = { id: "p1", slug: "ana-test", template_v2: true, castle_invitation: false };

  it("passes true and false through on template v2", () => {
    const out = publicProposal({ ...row, show_curtain: false, show_table: true });
    expect(out.show_curtain).toBe(false);
    expect(out.show_table).toBe(true);
  });

  it("adds no key when the value is null, missing or not a boolean", () => {
    for (const extra of [{}, { show_curtain: null, show_table: null }, { show_curtain: "false", show_table: 1 }]) {
      const out = publicProposal({ ...row, ...extra });
      expect("show_curtain" in out).toBe(false);
      expect("show_table" in out).toBe(false);
      expect(out).toEqual(publicProposal(row));
    }
  });

  it("never adds the keys to older, non v2 proposals", () => {
    const out = publicProposal({ ...row, template_v2: false, show_curtain: false, show_table: true });
    expect("show_curtain" in out).toBe(false);
    expect("show_table" in out).toBe(false);
  });
});
