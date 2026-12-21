import palmTropicalForest from "@/assets/proposal-ledger/palm-tropical-forest.webp";
import palmCascadingForest from "@/assets/proposal-ledger/palm-cascading-forest.webp";
import palmTropicalGold from "@/assets/proposal-ledger/palm-tropical-gold.webp";
import palmCascadingGold from "@/assets/proposal-ledger/palm-cascading-gold.webp";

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
} as const;

interface PalmArtProps {
  variant?: keyof typeof PALMS;
  tone?: "forest" | "gold";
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
  const art = PALMS[variant][tone];
  return (
    <img
      src={art.src}
      width={art.w}
      height={art.h}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className={"pointer-events-none select-none max-w-none " + className}
      style={mirrored ? { transform: "scaleX(-1)" } : undefined}
    />
  );
};

export default PalmArt;
