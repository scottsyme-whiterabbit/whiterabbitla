import palmTropicalForest from "@/assets/proposal-ledger/palm-tropical-forest.webp";
import palmCascadingForest from "@/assets/proposal-ledger/palm-cascading-forest.webp";
import palmTropicalGold from "@/assets/proposal-ledger/palm-tropical-gold.webp";
import palmCascadingGold from "@/assets/proposal-ledger/palm-cascading-gold.webp";
import palmFeatheryGold from "@/assets/proposal-ledger/palm-feathery-gold.webp";
import palmDateGold from "@/assets/proposal-ledger/palm-date-gold.webp";
import palmFeatherySage from "@/assets/proposal-ledger/palm-feathery-sage.webp";
import palmDateSage from "@/assets/proposal-ledger/palm-date-sage.webp";

// Century Library copperplate botanical palm engravings, resized and tinted for
// the proposal's ivory cotton paper (antique forest green) and dark green room
// margins (burnished gold). Decorative only. Place inside an overflow-hidden
// container so trunks and outer fronds crop cleanly at the sheet edge.

const PALMS = {
  tropical: {
    forest: { src: palmTropicalForest, w: 510, h: 620 },
    gold: { src: palmTropicalGold, w: 510, h: 620 },
  },
  cascading: {
    forest: { src: palmCascadingForest, w: 475, h: 640 },
    gold: { src: palmCascadingGold, w: 475, h: 640 },
  },
  feathery: {
    forest: { src: palmFeatherySage, w: 416, h: 620 },
    gold: { src: palmFeatheryGold, w: 416, h: 620 },
    sage: { src: palmFeatherySage, w: 416, h: 620 },
  },
  date: {
    forest: { src: palmDateSage, w: 405, h: 620 },
    gold: { src: palmDateGold, w: 405, h: 620 },
    sage: { src: palmDateSage, w: 405, h: 620 },
  },
} as const;

interface PalmArtProps {
  variant?: keyof typeof PALMS;
  tone?: "forest" | "gold" | "sage";
  className?: string;
  /** Flip horizontally, for the opposite edge. */
  mirrored?: boolean;
}

const PalmArt = ({
  variant = "tropical",
  tone = "forest",
  className = "",
  mirrored = false,
}: PalmArtProps) => {
  const set = PALMS[variant] as Record<string, { src: string; w: number; h: number }>;
  const art = set[tone] ?? set.forest;
  return (
    <span
      aria-hidden="true"
      className={"inline-block pointer-events-none select-none " + className}
      style={mirrored ? { transform: "scaleX(-1)" } : undefined}
    >
      <img
        src={art.src}
        width={art.w}
        height={art.h}
        alt=""
        loading="lazy"
        decoding="async"
        className="block h-full w-auto max-w-none"
      />
    </span>
  );
};

export default PalmArt;
