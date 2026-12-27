import type { ReactNode } from "react";

interface PaperCardProps {
  children: ReactNode;
  className?: string;
  /**
 * A heavy ivory cotton letterpress sheet from an old hotel ledger: a fine woven
 * cotton thread and gentle fibre tooth, a crisp engraved double gold rule set in
 * from the edge with fine gold corner ticks, a faint pressed band and warm edge
 * highlight, and a soft natural elevation shadow against the dark forest green.
 */
  emphasis?: boolean;
  /** Fine gold corner ticks set just inside the double rule. */
  cornerMarks?: boolean;
  /** Let a sticky child pin to the viewport (overflow visible instead of hidden). */
  allowSticky?: boolean;
}

/**
 * An ivory cotton paper sheet from an old hotel ledger: a faint cardstock
 * tooth, a crisp engraved double gold rule set in from the edge with fine
 * gold corner ticks, a whisper of letterpress at the edges and a soft shadow.
 * Artwork placed absolutely inside sits behind content wrapped in a relative
 * layer and is cropped cleanly at the sheet edge.
 */
const PaperCard = ({ children, className = "", emphasis = false, cornerMarks = true, allowSticky = false }: PaperCardProps) => (
  <div
    className={(allowSticky ? "relative overflow-visible " : "relative overflow-hidden ") + "proposal-paper text-forest-dark " + className}
  >
    <span aria-hidden="true" className={"pointer-events-none absolute inset-[7px] border " + (emphasis ? "border-gold" : "border-gold/60")} />
    <span aria-hidden="true" className={"pointer-events-none absolute inset-[11px] border " + (emphasis ? "border-gold/60" : "border-gold/30")} />
    {cornerMarks && (
      <span aria-hidden="true" className="pointer-events-none absolute inset-[17px]">
        <span className="absolute top-0 left-0 w-3 h-3 border-t border-l border-gold/70" />
        <span className="absolute top-0 right-0 w-3 h-3 border-t border-r border-gold/70" />
        <span className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-gold/70" />
        <span className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-gold/70" />
      </span>
    )}
    {children}
  </div>
);

export default PaperCard;
