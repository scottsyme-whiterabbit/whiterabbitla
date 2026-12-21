import type { ReactNode } from "react";

interface PaperCardProps {
  children: ReactNode;
  className?: string;
  /** A slightly stronger gold rule, for the recommended package. */
  emphasis?: boolean;
  /** Fine gold corner ticks set just inside the double rule. */
  cornerMarks?: boolean;
}

/**
 * An ivory cotton paper sheet with a faint cardstock tooth: double gold
 * hairline rule set in from the edge, a whisper of letterpress at the edges
 * and a soft shadow, so it reads as stationery resting on the page.
 * Artwork placed absolutely inside sits behind content wrapped in `relative`.
 */
const PaperCard = ({ children, className = "", emphasis = false, cornerMarks = false }: PaperCardProps) => (
  <div
    className={`relative proposal-paper text-forest-dark ${className}`}
  >
    <span aria-hidden="true" className={`pointer-events-none absolute inset-[7px] border ${emphasis ? "border-gold" : "border-gold/60"}`} />
    <span aria-hidden="true" className={`pointer-events-none absolute inset-[11px] border ${emphasis ? "border-gold/60" : "border-gold/30"}`} />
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
