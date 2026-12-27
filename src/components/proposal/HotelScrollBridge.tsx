import PalmArt from "@/components/proposal/PalmArt";
import bgFountain from "@/assets/proposal-ledger/bg-fountain-gold.webp";
import bgCartouche from "@/assets/proposal-ledger/bg-cartouche-gold.webp";
import swanScroll from "@/assets/proposal-ledger/swan-scroll.png";
import nouveauLeft from "@/assets/proposal-ledger/bg-nouveau-left-gold.webp";
import nouveauRight from "@/assets/proposal-ledger/bg-nouveau-right-gold.webp";
import wine from "@/assets/proposal-ledger/bg-wine-gold.webp";
import acanthus from "@/assets/proposal-ledger/bg-acanthus-flourish-gold.webp";

// The walk through the hotel, told only with ornament. No scene pictures.
// Grounds: outdoor gardens, delicate palms and a quiet fountain.
// Lobby and lounge: inside the hotel, fine filigree and salon ornaments.
// Private room: richer interior damask, just before the closing stationery.

export type HotelStage = "grounds" | "lobby" | "lounge" | "parlor";

const STAGES = {
  grounds: { numeral: "I", label: "The Grounds" },
  lobby: { numeral: "II", label: "The Lobby" },
  lounge: { numeral: "III", label: "The Lounge" },
  parlor: { numeral: "IV", label: "The Private Room" },
} as const;

interface HotelScrollBridgeProps {
  stage: HotelStage;
  into?: "green" | "cream";
}

const ChapterMark = ({ numeral, label }: { numeral: string; label: string }) => (
  <div className="absolute inset-x-0 top-6 md:top-9 flex items-center justify-center gap-3 md:gap-4">
    <span aria-hidden="true" className="relative w-10 md:w-16 h-px bg-gradient-to-r from-transparent to-gold/60">
      <span className="absolute left-3 md:left-6 -top-[2px] w-px h-[5px] bg-gold/50" />
    </span>
    <span aria-hidden="true" className="w-1 h-1 rotate-45 border border-gold/70" />
    <span className="font-sans text-[9px] md:text-[10px] tracking-[0.42em] uppercase text-gold/90 whitespace-nowrap pl-[0.42em]">
      {numeral}<span className="mx-2 text-gold/60">&#183;</span>{label}
    </span>
    <span aria-hidden="true" className="w-1 h-1 rotate-45 border border-gold/70" />
    <span aria-hidden="true" className="relative w-10 md:w-16 h-px bg-gradient-to-l from-transparent to-gold/60">
      <span className="absolute right-3 md:right-6 -top-[2px] w-px h-[5px] bg-gold/50" />
    </span>
  </div>
);

const GroundsMotif = () => (
  <>
    <PalmArt variant="cascading" tone="gold" className="absolute -left-[18%] md:-left-[4%] lg:left-[2%] -bottom-[18%] h-[15rem] md:h-[22rem] opacity-[0.34]" />
    <PalmArt variant="date" tone="gold" mirrored className="absolute -right-[16%] md:-right-[3%] lg:right-[3%] -bottom-[16%] h-[14rem] md:h-[21rem] opacity-[0.32]" />
    <img src={bgFountain} alt="" aria-hidden="true" loading="lazy" decoding="async" className="pointer-events-none select-none absolute left-1/2 bottom-[8%] -translate-x-1/2 h-[46%] md:h-[52%] w-auto opacity-[0.28]" />
  </>
);

const FiligreeCorners = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-5 md:inset-8 text-gold">
    <img src={nouveauLeft} alt="" className="absolute top-0 left-0 w-[4.5rem] md:w-[7.5rem] h-auto opacity-40" />
    <img src={nouveauRight} alt="" className="absolute top-0 right-0 w-[4.5rem] md:w-[7.5rem] h-auto opacity-40" />
    <img src={nouveauLeft} alt="" className="absolute bottom-0 left-0 w-[4.5rem] md:w-[7.5rem] h-auto opacity-30" style={{ transform: "scaleY(-1)" }} />
    <img src={nouveauRight} alt="" className="absolute bottom-0 right-0 w-[4.5rem] md:w-[7.5rem] h-auto opacity-30" style={{ transform: "scaleY(-1)" }} />
    <span className="absolute top-[2px] left-[4.6rem] right-[4.6rem] md:left-[7.6rem] md:right-[7.6rem] h-px bg-gold/35" />
    <span className="absolute bottom-[2px] left-[4.6rem] right-[4.6rem] md:left-[7.6rem] md:right-[7.6rem] h-px bg-gold/25" />
    <span className="absolute left-[2px] top-[4.2rem] bottom-[4.2rem] md:top-[6.4rem] md:bottom-[6.4rem] w-px bg-gold/30" />
    <span className="absolute right-[2px] top-[4.2rem] bottom-[4.2rem] md:top-[6.4rem] md:bottom-[6.4rem] w-px bg-gold/30" />
  </div>
);

const LobbyMotif = () => (
  <>
    <FiligreeCorners />
    <img src={bgCartouche} alt="" aria-hidden="true" loading="lazy" decoding="async" className="pointer-events-none select-none absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 h-[58%] md:h-[64%] w-auto opacity-[0.26]" />
  </>
);

const LoungeMotif = () => (
  <>
    <FiligreeCorners />
    <img src={swanScroll} alt="" aria-hidden="true" loading="lazy" decoding="async" className="pointer-events-none select-none absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 w-[13rem] md:w-[22rem] h-auto opacity-[0.55]" />
    <img src={acanthus} alt="" aria-hidden="true" loading="lazy" decoding="async" className="pointer-events-none select-none absolute left-1/2 bottom-[10%] -translate-x-1/2 w-[9rem] md:w-[14rem] h-auto opacity-[0.28]" />
  </>
);

const ParlorMotif = () => (
  <>
    <span aria-hidden="true" className="pointer-events-none absolute inset-6 md:inset-10 border border-gold/25" />
    <span aria-hidden="true" className="pointer-events-none absolute inset-[30px] md:inset-[48px] border border-gold/15" />
    <img src={wine} alt="" aria-hidden="true" loading="lazy" decoding="async" className="pointer-events-none select-none absolute -left-[6%] md:left-[3%] top-1/2 -translate-y-1/2 h-[72%] w-auto opacity-[0.20]" />
    <img src={wine} alt="" aria-hidden="true" loading="lazy" decoding="async" className="pointer-events-none select-none absolute -right-[6%] md:right-[3%] top-1/2 -translate-y-1/2 h-[72%] w-auto opacity-[0.20]" style={{ transform: "translateY(-50%) scaleX(-1)" }} />
    <img src={swanScroll} alt="" aria-hidden="true" loading="lazy" decoding="async" className="pointer-events-none select-none absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[12rem] md:w-[20rem] h-auto opacity-[0.62]" />
  </>
);

const HotelScrollBridge = ({ stage, into = "green" }: HotelScrollBridgeProps) => {
  const s = STAGES[stage];
  return (
    <div
      data-hotel-stage={stage}
      className="relative overflow-hidden h-[280px] md:h-[400px]"
      style={{
        background:
          "linear-gradient(to bottom, hsl(var(--forest-dark)) 0%, #142a22 32%, #142a22 68%, hsl(var(--forest-dark)) 100%)",
      }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {stage === "grounds" && <GroundsMotif />}
        {stage === "lobby" && <LobbyMotif />}
        {stage === "lounge" && <LoungeMotif />}
        {stage === "parlor" && <ParlorMotif />}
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
      <ChapterMark numeral={s.numeral} label={s.label} />
    </div>
  );
};

export default HotelScrollBridge;
