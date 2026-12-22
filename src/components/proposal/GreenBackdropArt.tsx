import bgAcanthusFlourish from "@/assets/proposal-ledger/bg-acanthus-flourish-gold.webp";
import bgCartouche from "@/assets/proposal-ledger/bg-cartouche-gold.webp";
import bgFountain from "@/assets/proposal-ledger/bg-fountain-gold.webp";
import bgVilla from "@/assets/proposal-ledger/bg-villa-gold.webp";
import bgNouveauLeft from "@/assets/proposal-ledger/bg-nouveau-left-gold.webp";
import bgNouveauRight from "@/assets/proposal-ledger/bg-nouveau-right-gold.webp";
import bgWine from "@/assets/proposal-ledger/bg-wine-gold.webp";

const ART = {
  acanthus: { src: bgAcanthusFlourish, w: 760, h: 202 },
  cartouche: { src: bgCartouche, w: 513, h: 700 },
  fountain: { src: bgFountain, w: 369, h: 760 },
  villa: { src: bgVilla, w: 900, h: 691 },
  nouveauLeft: { src: bgNouveauLeft, w: 640, h: 595 },
  nouveauRight: { src: bgNouveauRight, w: 640, h: 554 },
  wine: { src: bgWine, w: 724, h: 800 },
} as const;

type ArtKey = keyof typeof ART;

interface ArtProps {
  art: ArtKey;
  className?: string;
  /** Mirror horizontally only (never vertically), for symmetrical pairs. */
  mirrored?: boolean;
}

const Art = ({ art, className = "", mirrored = false }: ArtProps) => {
  const a = ART[art];
  // Mirroring lives on the inner image so it never overrides positioning transforms
  // (such as -translate-y-1/2) on the wrapper. Horizontal only, never vertical.
  return (
    <span className={"absolute block " + className}>
      <img
        src={a.src}
        width={a.w}
        height={a.h}
        alt=""
        loading="lazy"
        decoding="async"
        className="block h-auto w-full max-w-none"
        style={mirrored ? { transform: "scaleX(-1)" } : undefined}
      />
    </span>
  );
};

/**
 * Understated Century Library engravings, tinted burnished gold, washed into the
 * dark forest-green backdrop around a section's ivory card. Each numbered room
 * gets its own motif so the green bands read as distinct rooms of an old
 * Hollywood estate. Purely decorative; sits behind the card and is cropped at
 * the section edges.
 */
const GreenBackdropArt = ({ room }: { room: "letter" | "evening" | "itinerary" }) => (
  <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
    {room === "letter" && (
      <>
        {/* Victorian acanthus scrollwork across the top green edge, with a mirrored pair in the lower corners. */}
        <Art art="acanthus" className="left-1/2 -translate-x-1/2 top-3 md:top-6 w-[15rem] md:w-[24rem] opacity-[0.12]" />
        <Art art="acanthus" className="hidden md:block -left-[3rem] bottom-5 w-[20rem] opacity-[0.09]" />
        <Art art="acanthus" mirrored className="hidden md:block -right-[3rem] bottom-5 w-[20rem] opacity-[0.09]" />
        {/* Floral Victorian cartouches framing the left and right green margins. */}
        <Art art="cartouche" className="hidden md:block left-[3%] lg:left-[6%] top-1/2 -translate-y-1/2 w-[13rem] lg:w-[16rem] opacity-[0.11]" />
        <Art art="cartouche" mirrored className="hidden md:block right-[3%] lg:right-[6%] top-1/2 -translate-y-1/2 w-[13rem] lg:w-[16rem] opacity-[0.11]" />
        {/* Mobile: small cartouches tucked into the lower green corners. */}
        <Art art="cartouche" className="md:hidden -left-[1.5rem] -bottom-[2.5rem] w-[7rem] opacity-[0.13]" />
        <Art art="cartouche" mirrored className="md:hidden -right-[1.5rem] -bottom-[2.5rem] w-[7rem] opacity-[0.13]" />
      </>
    )}
    {room === "evening" && (
      <>
        {/* Italianate villa and courtyard fountain receding softly into the green on either side of the card. */}
        <Art art="villa" className="hidden md:block -left-[5rem] lg:-left-[3rem] top-[16%] w-[30rem] lg:w-[38rem] opacity-[0.11]" />
        <Art art="fountain" className="hidden md:block right-[4%] lg:right-[7%] top-1/2 -translate-y-1/2 w-[8.5rem] lg:w-[10rem] opacity-[0.12]" />
        {/* Mobile: villa rising softly behind the top of the card, fountain in the lower green band. */}
        <Art art="villa" className="md:hidden left-1/2 -translate-x-1/2 -top-[3.25rem] w-[30rem] opacity-[0.13]" />
        <Art art="fountain" className="md:hidden left-1/2 -translate-x-1/2 -bottom-[2.75rem] w-[6.5rem] opacity-[0.13]" />
      </>
    )}
    {room === "itinerary" && (
      <>
        {/* Art Nouveau floral scrollwork corners framing the upper green edges. */}
        <Art art="nouveauLeft" className="hidden md:block md:-left-[4rem] -top-[2rem] md:-top-[3rem] w-[12rem] md:w-[24rem] lg:w-[28rem] opacity-[0.12]" />
        <Art art="nouveauRight" className="hidden md:block md:-right-[4rem] -top-[2rem] md:-top-[3rem] w-[12rem] md:w-[24rem] lg:w-[28rem] opacity-[0.12]" />
        {/* Champagne and grapevine wreath vignettes in the lower green corners. */}
        <Art art="wine" className="hidden md:block -left-[4rem] -bottom-[5rem] md:w-[22rem] lg:w-[25rem] opacity-[0.11]" />
        <Art art="wine" mirrored className="hidden md:block -right-[4rem] -bottom-[5rem] md:w-[22rem] lg:w-[25rem] opacity-[0.11]" />
        {/* Mobile: a mirrored pair of wreaths resting in the lower green band, with the Art Nouveau corners framing the upper sides. */}
        <Art art="wine" className="md:hidden left-[6%] -bottom-[2.25rem] w-[8.5rem] opacity-[0.13]" />
        <Art art="wine" mirrored className="md:hidden right-[6%] -bottom-[2.25rem] w-[8.5rem] opacity-[0.13]" />
        <Art art="nouveauLeft" className="md:hidden -left-[5.5rem] top-[34%] w-[11rem] opacity-[0.13]" />
        <Art art="nouveauRight" className="md:hidden -right-[5.5rem] top-[34%] w-[11rem] opacity-[0.13]" />
      </>
    )}
  </div>
);

export default GreenBackdropArt;
