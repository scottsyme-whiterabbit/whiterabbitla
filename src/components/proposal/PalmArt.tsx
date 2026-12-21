import { PALM_INK, PALM_VIEWBOX } from "./palmInk";

// Original pen-and-ink California palms for the proposal's paper pieces.
// Decorative only. Place inside a card with overflow hidden so the trunks and
// outer fronds are cropped cleanly at the card edge.

interface PalmArtProps {
  className?: string;
  /** Flip horizontally, for the right-hand edge. */
  mirrored?: boolean;
}

const PalmArt = ({ className = "", mirrored = false }: PalmArtProps) => (
  <svg
    viewBox={PALM_VIEWBOX}
    aria-hidden="true"
    focusable="false"
    fill="none"
    stroke="currentColor"
    strokeWidth={0.85}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={"pointer-events-none select-none " + className}
    style={mirrored ? { transform: "scaleX(-1)" } : undefined}
  >
    <path d={PALM_INK} />
  </svg>
);

export default PalmArt;
