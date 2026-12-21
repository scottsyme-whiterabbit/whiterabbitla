import urnIvy from "@/assets/proposal-ledger/urn-ivy.png";
import acanthusCornucopia from "@/assets/proposal-ledger/acanthus-cornucopia.png";
import swanScroll from "@/assets/proposal-ledger/swan-scroll.png";

// Century Library engravings, rasterized small and tinted to the brand gold,
// used as engraved ornaments on the proposal's paper pieces. Decorative only.

const ART = {
  /** Classical urn framed by ivy scrolls. */
  urn: { src: urnIvy, w: 720, h: 231 },
  /** Acanthus spray flanked by twin cornucopia scrolls. */
  acanthus: { src: acanthusCornucopia, w: 720, h: 209 },
  /** Paired swan scrolls around a central cartouche. */
  swans: { src: swanScroll, w: 720, h: 194 },
} as const;

interface LedgerOrnamentProps {
  variant?: keyof typeof ART;
  className?: string;
  /** Render in cream, for ornaments sitting on forest green. */
  cream?: boolean;
}

const LedgerOrnament = ({ variant = "urn", className = "", cream = false }: LedgerOrnamentProps) => {
  const art = ART[variant];
  return (
    <img
      src={art.src}
      width={art.w}
      height={art.h}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className={"block mx-auto h-auto pointer-events-none select-none " + className}
      style={cream ? { filter: "brightness(0) invert(0.93) sepia(0.25)" } : undefined}
    />
  );
};

export default LedgerOrnament;
