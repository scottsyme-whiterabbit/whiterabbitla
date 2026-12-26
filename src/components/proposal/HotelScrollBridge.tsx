import type { CSSProperties } from "react";
import stageGrounds from "@/assets/proposal-ledger/hotel-stage-grounds.webp";
import stageLobby from "@/assets/proposal-ledger/hotel-stage-lobby.webp";
import stageLounge from "@/assets/proposal-ledger/hotel-stage-lounge.webp";
import stageParlor from "@/assets/proposal-ledger/hotel-stage-parlor.webp";
import bgFountain from "@/assets/proposal-ledger/bg-fountain-gold.webp";
import bgWine from "@/assets/proposal-ledger/bg-wine-gold.webp";
import bgCartouche from "@/assets/proposal-ledger/bg-cartouche-gold.webp";

// The walk through the hotel as the guest scrolls: the grounds, the lobby, the
// lounge, then the private room. Each stage is a wide engraved vignette whose
// edges dissolve on every side into the dark green ground, so it never shows a
// hard cut line against the sections above and below it.

const STAGES = {
  grounds: { src: stageGrounds, numeral: "I", label: "The Grounds", position: "50% 58%", accent: bgFountain },
  lobby: { src: stageLobby, numeral: "II", label: "The Lobby", position: "50% 46%", accent: null },
  lounge: { src: stageLounge, numeral: "III", label: "The Lounge", position: "50% 50%", accent: bgWine },
  parlor: { src: stageParlor, numeral: "IV", label: "The Private Room", position: "50% 54%", accent: bgCartouche },
} as const;

export type HotelStage = keyof typeof STAGES;

const VIGNETTE_MASK =
  "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 17%, #000 36%, #000 62%, rgba(0,0,0,0.45) 83%, transparent 100%), " +
  "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) 12%, #000 28%, #000 72%, rgba(0,0,0,0.5) 88%, transparent 100%)";

const vignetteStyle = (position: string): CSSProperties => ({
  objectPosition: position,
  maskImage: VIGNETTE_MASK,
  WebkitMaskImage: VIGNETTE_MASK,
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
});

interface HotelScrollBridgeProps {
  stage: HotelStage;
  /** The colour of the section that follows. The lower edge feathers into it. */
  into?: "green" | "cream";
}

const HotelScrollBridge = ({ stage, into = "green" }: HotelScrollBridgeProps) => {
  const s = STAGES[stage];
  return (
    <div
      data-hotel-stage={stage}
      className="relative overflow-hidden h-[250px] md:h-[380px]"
      style={{
        background:
          "linear-gradient(to bottom, hsl(var(--forest-dark)) 0%, #142a22 32%, #142a22 68%, hsl(var(--forest-dark)) 100%)",
      }}
    >
      {s.accent && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block proposal-backdrop-fade">
          <img src={s.accent} alt="" loading="lazy" decoding="async" className="absolute left-[3%] top-1/2 -translate-y-1/2 h-[78%] w-auto opacity-[0.1]" />
          <img src={s.accent} alt="" loading="lazy" decoding="async" className="absolute right-[3%] top-1/2 -translate-y-1/2 h-[78%] w-auto opacity-[0.1]" style={{ transform: "translateY(-50%) scaleX(-1)" }} />
        </div>
      )}
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[1100px]">
        <img
          src={s.src}
          alt=""
          width={1600}
          height={900}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
          style={vignetteStyle(s.position)}
        />
      </div>
      {into === "cream" && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[46%]"
          style={{
            background:
              "linear-gradient(to bottom, hsl(var(--cream) / 0) 0%, hsl(var(--cream) / 0.14) 38%, hsl(var(--cream) / 0.55) 72%, hsl(var(--cream)) 100%)",
          }}
        />
      )}
      {/* Chapter mark: fine gold hairlines with end ticks around a tracked micro label. */}
      <div className="absolute inset-x-0 top-5 md:top-8 flex items-center justify-center gap-3 md:gap-4">
        <span aria-hidden="true" className="relative w-10 md:w-16 h-px bg-gradient-to-r from-transparent to-gold/60">
          <span className="absolute left-3 md:left-6 -top-[2px] w-px h-[5px] bg-gold/50" />
        </span>
        <span aria-hidden="true" className="w-1 h-1 rotate-45 border border-gold/70" />
        <span className="font-sans text-[9px] md:text-[10px] tracking-[0.42em] uppercase text-gold/90 whitespace-nowrap pl-[0.42em]">
          {s.numeral}<span className="mx-2 text-gold/60">&#183;</span>{s.label}
        </span>
        <span aria-hidden="true" className="w-1 h-1 rotate-45 border border-gold/70" />
        <span aria-hidden="true" className="relative w-10 md:w-16 h-px bg-gradient-to-l from-transparent to-gold/60">
          <span className="absolute right-3 md:right-6 -top-[2px] w-px h-[5px] bg-gold/50" />
        </span>
      </div>
    </div>
  );
};

export default HotelScrollBridge;
