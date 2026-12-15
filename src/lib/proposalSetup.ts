// Which setup pieces (the cocktail table, the emerald stage curtains, the
// stage lights and uplights) a proposal package includes, read from the
// package's own detail lines and tagline. Packages have no ids or setup
// flags, and names vary from proposal to proposal, so the wording Scott
// wrote on each package is the source of truth. Custom packages work the
// same way as the standard ones.

export type SetupPiece = "table" | "stage" | "lights";

export interface SetupPieces {
  table: boolean;
  stage: boolean;
  lights: boolean;
}

export const ALL_SETUP_PIECES: SetupPieces = { table: true, stage: true, lights: true };

export interface SetupTierLike {
  name?: string;
  tagline?: string;
  items?: string[];
  // Reserved for a future explicit choice in the proposal editor. When set,
  // it wins over the wording.
  setup?: Partial<SetupPieces> | null;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

// Lines that say a piece is not part of the package, or belongs to the venue.
const NEGATED =
  /\bno (setup|lights?|curtains?|drapes?)\b|\bnothing from you\b|\byour stage lights?\b|\bnot included\b|\brequires a stage\b|\boptional\b/;

const TABLE =
  /\bcocktail table\b|\bhome[- ]base table\b|\binteraction table\b|\bmy (own )?table\b|\btable setup\b/;
const STAGE = /\b(drapes?|curtains?)\b/;
const LIGHTS =
  /\bstage lights?\b|\bup-?light(s|ing)?\b|\bambient (up)?light(s|ing)?\b|\bcinematic light(s|ing)?\b|\bkey light\b/;

export function setupPiecesForTier(tier: SetupTierLike | null | undefined): SetupPieces {
  if (!tier) return { table: false, stage: false, lights: false };
  const explicit = tier.setup;
  if (explicit && typeof explicit === "object") {
    return { table: explicit.table === true, stage: explicit.stage === true, lights: explicit.lights === true };
  }
  const lines = [...(Array.isArray(tier.items) ? tier.items : []), tier.tagline ?? ""]
    .filter((l): l is string => typeof l === "string")
    .map(norm)
    .filter((l) => l && !NEGATED.test(l));
  return {
    table: lines.some((l) => TABLE.test(l)),
    stage: lines.some((l) => STAGE.test(l)),
    lights: lines.some((l) => LIGHTS.test(l)),
  };
}

export const hasAnySetupPiece = (p: SetupPieces) => p.table || p.stage || p.lights;

/** The signed package, matched by trimmed, case-insensitive name like the reserved card. */
export function findSignedTier<T extends { name: string }>(tiers: T[], tierName: string | null | undefined): T | null {
  const key = norm(tierName ?? "");
  if (!key) return null;
  const exact = tiers.find((t) => norm(t.name ?? "") === key);
  if (exact) return exact;
  // A renamed package on a one-package proposal can only be that package.
  return tiers.length === 1 ? tiers[0] : null;
}
