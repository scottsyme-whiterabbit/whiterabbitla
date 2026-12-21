import type { ReactNode } from "react";

interface PaperCardProps {
  children: ReactNode;
  className?: string;
  /** A slightly stronger gold rule, for the recommended package. */
  emphasis?: boolean;
  /** Small gold marks at the four corners of the inner rule. */
  cornerMarks?: boolean;
}

/**
 * An ivory cotton paper sheet: double gold hairline rule set in from the edge
 * and a soft shadow, so it reads as stationery resting on the page.
 */
const PaperCard = ({ children, className = "", emphasis = false, cornerMarks = false }: PaperCardProps) => (
  <div
    className={`relative bg-paper text-forest-dark shadow-[0_1px_2px_hsl(var(--forest-dark)/0.10),0_22px_44px_-22px_hsl(var(--forest-dark)/0.45)] ${className}`}
  >
    <span aria-hidden="true" className={`pointer-events-none absolute inset-[7px] border ${emphasis ? "border-gold" : "border-gold/60"}`} />
    <span aria-hidden="true" className={`pointer-events-none absolute inset-[11px] border ${emphasis ? "border-gold/60" : "border-gold/30"}`} />
    {cornerMarks && (
      <span aria-hidden="true" className="pointer-events-none absolute inset-[18px] text-gold/70 text-[9px] leading-none">
        <span className="absolute top-0 left-0">✦</span>
        <span className="absolute top-0 right-0">✦</span>
        <span className="absolute bottom-0 left-0">✦</span>
        <span className="absolute bottom-0 right-0">✦</span>
      </span>
    )}
    {children}
  </div>
);

export default PaperCard;
