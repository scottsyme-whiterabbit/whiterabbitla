import bgVilla from "@/assets/proposal-ledger/bg-villa-gold.webp";
import bgFountain from "@/assets/proposal-ledger/bg-fountain-gold.webp";
import bgAcanthus from "@/assets/proposal-ledger/bg-acanthus-flourish-gold.webp";
import bgNouveauLeft from "@/assets/proposal-ledger/bg-nouveau-left-gold.webp";
import bgNouveauRight from "@/assets/proposal-ledger/bg-nouveau-right-gold.webp";
import damaskScroll from "@/assets/proposal-ledger/ren-damask-scroll-gold.webp";

/**
 * A wide engraved Century Library frieze on the dark forest green ground:
 * a Renaissance villa and mirrored villa at the sides, acanthus sprays and
 * cartouches between, and a fountain centred, all in burnished gold at low
 * opacity. Soft edge fades on every side and a fine gold rule above and below
 * keep the grand ballroom mood unbroken between the dark green rooms.
 * Decorative only.
 */

const SIDE_FADE =
  "linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%)";
const EDGE_FADE =
  "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)";
const PIECE_FEATHER =
  "radial-gradient(ellipse 70% 66% at 50% 50%, black 45%, rgba(0,0,0,0.6) 72%, transparent 100%)";

const piece = { maskImage: PIECE_FEATHER, WebkitMaskImage: PIECE_FEATHER };

const Rule = ({ className }: { className: string }) => (
  <span
    aria-hidden="true"
    className={"absolute left-1/2 -translate-x-1/2 h-px w-[78%] max-w-4xl " + className}
    style={{
      background:
        "linear-gradient(to right, transparent 0%, hsl(var(--gold) / 0.55) 30%, hsl(var(--gold) / 0.55) 70%, transparent 100%)",
    }}
  />
);

const CenturyFrieze = () => (
  <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
    <div
      className="absolute inset-0"
      style={{
        maskImage: SIDE_FADE,
        WebkitMaskImage: SIDE_FADE,
      }}
    >
      <div
        className="absolute inset-0"
        style={{ maskImage: EDGE_FADE, WebkitMaskImage: EDGE_FADE }}
      >
        {/* Damask panels furthest back */}
        <img src={damaskScroll} alt="" loading="lazy" decoding="async" className="hidden md:block absolute left-[24%] top-1/2 -translate-y-1/2 w-[18rem] lg:w-[22rem] opacity-[0.07]" style={piece} />
        <img src={damaskScroll} alt="" loading="lazy" decoding="async" className="hidden md:block absolute right-[24%] top-1/2 -translate-y-1/2 w-[18rem] lg:w-[22rem] opacity-[0.07] -scale-x-100" style={{ ...piece, transform: "translateY(-50%) scaleX(-1)" }} />

        {/* Outer corner scrollwork */}
        <img src={bgNouveauLeft} alt="" loading="lazy" decoding="async" className="absolute -left-[3rem] md:-left-[2rem] top-1/2 -translate-y-1/2 w-[9rem] md:w-[15rem] lg:w-[18rem] opacity-[0.16]" />
        <img src={bgNouveauRight} alt="" loading="lazy" decoding="async" className="absolute -right-[3rem] md:-right-[2rem] top-1/2 -translate-y-1/2 w-[9rem] md:w-[15rem] lg:w-[18rem] opacity-[0.16]" />

        {/* Villas */}
        <img src={bgVilla} alt="" loading="lazy" decoding="async" className="hidden md:block absolute left-[7%] lg:left-[9%] top-1/2 -translate-y-1/2 w-[15rem] lg:w-[19rem] opacity-[0.26]" style={piece} />
        <img src={bgVilla} alt="" loading="lazy" decoding="async" className="hidden md:block absolute right-[7%] lg:right-[9%] top-1/2 w-[15rem] lg:w-[19rem] opacity-[0.26]" style={{ ...piece, transform: "translateY(-50%) scaleX(-1)" }} />

        {/* Acanthus sprays between villa and centre */}
        <img src={bgAcanthus} alt="" loading="lazy" decoding="async" className="hidden md:block absolute left-[27%] lg:left-[28%] top-1/2 -translate-y-1/2 w-[12rem] lg:w-[15rem] opacity-[0.24]" />
        <img src={bgAcanthus} alt="" loading="lazy" decoding="async" className="hidden md:block absolute right-[27%] lg:right-[28%] top-1/2 -translate-y-1/2 w-[12rem] lg:w-[15rem] opacity-[0.24]" style={{ transform: "translateY(-50%) scaleX(-1)" }} />

        {/* Mobile: acanthus sprays flank the fountain */}
        <img src={bgAcanthus} alt="" loading="lazy" decoding="async" className="md:hidden absolute left-[4%] top-1/2 -translate-y-1/2 w-[7.5rem] opacity-[0.24]" />
        <img src={bgAcanthus} alt="" loading="lazy" decoding="async" className="md:hidden absolute right-[4%] top-1/2 -translate-y-1/2 w-[7.5rem] opacity-[0.24]" style={{ transform: "translateY(-50%) scaleX(-1)" }} />

        {/* Centre fountain */}
        <img src={bgFountain} alt="" loading="lazy" decoding="async" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[86%] w-auto opacity-[0.32]" style={piece} />
      </div>
    </div>
    <Rule className="top-5 md:top-7" />
    <Rule className="bottom-5 md:bottom-7" />
    <span className="absolute left-1/2 top-5 md:top-7 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rotate-45 border border-gold/70 bg-forest-dark" />
    <span className="absolute left-1/2 bottom-5 md:bottom-7 -translate-x-1/2 translate-y-1/2 w-1.5 h-1.5 rotate-45 border border-gold/70 bg-forest-dark" />
  </div>
);

export default CenturyFrieze;
