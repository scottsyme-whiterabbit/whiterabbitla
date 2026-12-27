import damaskTone from "@/assets/proposal-ledger/damask-forest-tone-v4.webp";

// Deep forest-green tone-on-tone damask, matched to the White Rabbit poster,
// with a crisp thin double antique-gold hairline frame inset from the edges.
// Used for the section breaks and the Your Setup section so the proposal moves
// consistently between warm cream stationery and rich green damask panels.
// Decorative only.

export const damaskPanelStyle = {
  backgroundColor: "#10201a",
  backgroundImage: `url(${damaskTone})`,
  backgroundRepeat: "repeat",
  backgroundSize: "440px 440px",
  backgroundPosition: "center top",
} as const;

export const DamaskFrame = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-3 md:inset-6 z-[1]">
    <span className="absolute inset-0 border border-gold/60" />
    <span className="absolute inset-[5px] md:inset-[7px] border border-gold/35" />
    {/* A slow warm candlelight glint travelling along the double hairline. */}
    <span className="wr-glint wr-glint-outer" />
    <span className="wr-glint wr-glint-inner" />
  </div>
);

// Soft damask title band, the same treatment as behind "What Happens Next" and
// "Consider It Handled": a feathered oval of tone-on-tone damask sitting only
// behind a dark-green section header, fading back to clean forest green below.
export const DamaskTitleBand = ({ className = "" }: { className?: string }) => (
  <span
    aria-hidden="true"
    data-damask-title-band
    className={"pointer-events-none absolute left-1/2 -translate-x-1/2 w-screen h-[15rem] md:h-[19rem] bg-center bg-repeat " + className}
    style={{
      backgroundImage: `url(${damaskTone})`,
      backgroundSize: "auto 16rem",
      opacity: 0.9,
      maskImage: "radial-gradient(ellipse 46% 58% at 50% 44%, black 0%, rgba(0,0,0,0.6) 48%, transparent 100%)",
      WebkitMaskImage: "radial-gradient(ellipse 46% 58% at 50% 44%, black 0%, rgba(0,0,0,0.6) 48%, transparent 100%)",
    }}
  />
);
