import type { CSSProperties } from "react";
import bgAcanthusFlourish from "@/assets/proposal-ledger/bg-acanthus-flourish-gold.webp";
import bgCartouche from "@/assets/proposal-ledger/bg-cartouche-gold.webp";
import bgFountain from "@/assets/proposal-ledger/bg-fountain-gold.webp";
import bgVilla from "@/assets/proposal-ledger/bg-villa-gold.webp";
import bgNouveauLeft from "@/assets/proposal-ledger/bg-nouveau-left-gold.webp";
import bgNouveauRight from "@/assets/proposal-ledger/bg-nouveau-right-gold.webp";
import bgWine from "@/assets/proposal-ledger/bg-wine-gold.webp";
import renCartouche from "@/assets/proposal-ledger/ren-cartouche-gold.webp";
import renGriffin from "@/assets/proposal-ledger/ren-griffin-gold.webp";
import renDragon from "@/assets/proposal-ledger/ren-dragon-gold.webp";
import renKnight from "@/assets/proposal-ledger/ren-knight-gold.webp";
import renMonk from "@/assets/proposal-ledger/ren-monk-gold.webp";
import renDamaskUrn from "@/assets/proposal-ledger/ren-damask-urn-gold.webp";
import renDamaskTulip from "@/assets/proposal-ledger/ren-damask-tulip-gold.webp";
import renDamaskScroll from "@/assets/proposal-ledger/ren-damask-scroll-gold.webp";
import renBayeuxCourt from "@/assets/proposal-ledger/ren-bayeux-court-gold.webp";
import renBayeuxOath from "@/assets/proposal-ledger/ren-bayeux-oath-gold.webp";

const ART = {
  acanthus: { src: bgAcanthusFlourish, w: 760, h: 202 },
  cartouche: { src: bgCartouche, w: 513, h: 700 },
  fountain: { src: bgFountain, w: 369, h: 760 },
  villa: { src: bgVilla, w: 900, h: 691 },
  nouveauLeft: { src: bgNouveauLeft, w: 640, h: 595 },
  nouveauRight: { src: bgNouveauRight, w: 640, h: 554 },
  wine: { src: bgWine, w: 724, h: 800 },
  renCartouche: { src: renCartouche, w: 640, h: 589 },
  renGriffin: { src: renGriffin, w: 454, h: 560 },
  renDragon: { src: renDragon, w: 422, h: 560 },
  renKnight: { src: renKnight, w: 342, h: 560 },
  renMonk: { src: renMonk, w: 376, h: 560 },
  damaskUrn: { src: renDamaskUrn, w: 302, h: 620 },
  damaskTulip: { src: renDamaskTulip, w: 270, h: 620 },
  damaskScroll: { src: renDamaskScroll, w: 433, h: 520 },
  bayeuxCourt: { src: renBayeuxCourt, w: 800, h: 515 },
  bayeuxOath: { src: renBayeuxOath, w: 800, h: 521 },
} as const;

type ArtKey = keyof typeof ART;

interface ArtProps {
  art: ArtKey;
  className?: string;
  /** Mirror horizontally only (never vertically), for symmetrical pairs. */
  mirrored?: boolean;
  /** Softly dissolve the panel edges so background damask recedes into the green. */
  feather?: boolean;
}

const FEATHER =
  "radial-gradient(ellipse 72% 68% at 50% 50%, black 38%, rgba(0,0,0,0.55) 66%, transparent 100%)";

const Art = ({ art, className = "", mirrored = false, feather = false }: ArtProps) => {
  const a = ART[art];
  // Mirroring lives on the inner image so it never overrides positioning transforms
  // (such as -translate-y-1/2) on the wrapper. Horizontal only, never vertical.
  const imgStyle: CSSProperties = {
    ...(mirrored ? { transform: "scaleX(-1)" } : {}),
    ...(feather ? { maskImage: FEATHER, WebkitMaskImage: FEATHER } : {}),
  };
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
        style={mirrored || feather ? imgStyle : undefined}
      />
    </span>
  );
};

/**
 * Understated Century Library engravings, tinted burnished gold, layered as an
 * overlapping Renaissance collage into the dark forest-green backdrop around a
 * section's ivory card. Elizabethan damask panels sit furthest back (about 7%),
 * with heraldic, tapestry and earlier estate engravings laid over them
 * (11 to 14%) so each numbered room reads as a curated museum collage.
 * Every piece is kept right-side up. Purely decorative; sits behind the card
 * and is cropped at the section edges.
 */
const GreenBackdropArt = ({ room }: { room: "letter" | "evening" | "itinerary" }) => (
  <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden proposal-backdrop-fade">
    {room === "letter" && (
      <>
        {/* Back layer: Elizabethan damask panels running down the green side margins. */}
        <Art art="damaskUrn" feather className="hidden md:block -left-[5rem] top-[-6%] w-[24rem] lg:w-[30rem] opacity-[0.08]" />
        <Art art="damaskTulip" feather mirrored className="hidden md:block -right-[5rem] top-[-8%] w-[22rem] lg:w-[28rem] opacity-[0.08]" />
        <Art art="damaskUrn" feather className="hidden md:block -left-[4rem] -bottom-[30rem] w-[26rem] opacity-[0.08]" />
        <Art art="damaskTulip" feather mirrored className="hidden md:block -right-[4rem] -bottom-[30rem] w-[24rem] opacity-[0.08]" />
        {/* Front layer: Baroque heraldic cartouches, heraldic griffins and Victorian acanthus scrollwork. */}
        <Art art="acanthus" className="left-1/2 -translate-x-1/2 top-3 md:top-6 w-[15rem] md:w-[24rem] opacity-[0.12]" />
        <Art art="renCartouche" className="hidden md:block left-[1%] lg:left-[3.5%] top-[3%] w-[15rem] lg:w-[19rem] opacity-[0.14]" />
        <Art art="renCartouche" mirrored className="hidden md:block right-[1%] lg:right-[3.5%] top-[3%] w-[15rem] lg:w-[19rem] opacity-[0.14]" />
        <Art art="renGriffin" className="hidden md:block -left-[1.5rem] -bottom-[3.5rem] w-[16rem] lg:w-[20rem] opacity-[0.14]" />
        <Art art="renGriffin" mirrored className="hidden md:block -right-[1.5rem] -bottom-[3.5rem] w-[16rem] lg:w-[20rem] opacity-[0.14]" />
        <Art art="acanthus" className="hidden md:block left-[9%] bottom-[-0.5%] w-[17rem] opacity-[0.11]" />
        <Art art="acanthus" mirrored className="hidden md:block right-[9%] bottom-[-0.5%] w-[17rem] opacity-[0.11]" />
        <Art art="cartouche" className="hidden lg:block left-[17%] top-[40%] w-[9rem] opacity-[0.08]" />
        <Art art="cartouche" mirrored className="hidden lg:block right-[17%] top-[40%] w-[9rem] opacity-[0.08]" />
        {/* Mobile: damask behind the top and bottom green bands, cartouche above, griffins in the lower corners. */}
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[22rem] opacity-[0.07]" />
        <Art art="damaskUrn" feather className="md:hidden -left-[3rem] -bottom-[6rem] w-[13rem] opacity-[0.07]" />
        <Art art="damaskTulip" feather mirrored className="md:hidden -right-[3rem] -bottom-[6rem] w-[12rem] opacity-[0.07]" />
        <Art art="renCartouche" className="md:hidden left-1/2 -translate-x-1/2 -top-[1.75rem] w-[11rem] opacity-[0.14]" />
        <Art art="renGriffin" className="md:hidden -left-[1.25rem] -bottom-[1.5rem] w-[10rem] opacity-[0.14]" />
        <Art art="renGriffin" mirrored className="md:hidden -right-[1.25rem] -bottom-[1.5rem] w-[10rem] opacity-[0.14]" />
      </>
    )}
    {room === "evening" && (
      <>
        {/* Bayeux tapestry court and oath scenes layered over the Italianate villa, courtyard fountain and heraldic figures. */}
        <Art art="bayeuxCourt" feather className="hidden md:block -left-[9rem] lg:-left-[6rem] top-[2%] w-[36rem] lg:w-[44rem] opacity-[0.12]" />
        <Art art="villa" className="hidden md:block -left-[5rem] lg:-left-[3rem] top-[30%] w-[30rem] lg:w-[38rem] opacity-[0.13]" />
        <Art art="renMonk" className="hidden md:block left-[1%] lg:left-[3%] -bottom-[2rem] w-[12rem] lg:w-[14.5rem] opacity-[0.14]" />
        <Art art="bayeuxOath" feather className="hidden md:block -right-[10rem] lg:-right-[7rem] top-[4%] w-[36rem] lg:w-[44rem] opacity-[0.12]" />
        <Art art="fountain" className="hidden md:block right-[5%] lg:right-[8%] top-[34%] w-[8.5rem] lg:w-[10rem] opacity-[0.12]" />
        <Art art="renKnight" mirrored className="hidden md:block right-[1%] lg:right-[3%] -bottom-[2rem] w-[11.5rem] lg:w-[14rem] opacity-[0.14]" />
        <Art art="acanthus" className="hidden md:block left-1/2 -translate-x-1/2 -bottom-[1rem] w-[20rem] opacity-[0.09]" />
        {/* Mobile: tapestry and villa layered in the top green band, knight, fountain and monk across the lower band. */}
        <Art art="bayeuxCourt" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4.5rem] w-[34rem] opacity-[0.12]" />
        <Art art="villa" className="md:hidden left-1/2 -translate-x-1/2 -top-[2.5rem] w-[30rem] opacity-[0.13]" />
        <Art art="bayeuxOath" feather className="md:hidden left-1/2 -translate-x-1/2 -bottom-[5rem] w-[34rem] opacity-[0.12]" />
        <Art art="renMonk" className="md:hidden -left-[0.75rem] -bottom-[1.25rem] w-[7.5rem] opacity-[0.14]" />
        <Art art="fountain" className="md:hidden left-1/2 -translate-x-1/2 -bottom-[2.25rem] w-[5.5rem] opacity-[0.13]" />
        <Art art="renKnight" mirrored className="md:hidden -right-[0.75rem] -bottom-[1.25rem] w-[7.5rem] opacity-[0.14]" />
      </>
    )}
    {room === "itinerary" && (
      <>
        {/* Back layer: Elizabethan damask and scrollwork panels down both green sides. */}
        <Art art="damaskTulip" feather className="hidden md:block -left-[4rem] top-[2%] w-[22rem] lg:w-[27rem] opacity-[0.08]" />
        <Art art="damaskUrn" feather mirrored className="hidden md:block -right-[4rem] top-[2%] w-[24rem] lg:w-[29rem] opacity-[0.08]" />
        <Art art="damaskScroll" feather className="hidden md:block -left-[3rem] top-[42%] w-[22rem] lg:w-[26rem] opacity-[0.07]" />
        <Art art="damaskScroll" feather mirrored className="hidden md:block -right-[3rem] top-[42%] w-[22rem] lg:w-[26rem] opacity-[0.07]" />
        {/* Front layer: heraldic dragon, griffin and cartouche over the Art Nouveau corners and champagne wreaths. */}
        <Art art="nouveauLeft" className="hidden md:block md:-left-[4rem] -top-[2rem] md:-top-[3rem] w-[12rem] md:w-[24rem] lg:w-[28rem] opacity-[0.12]" />
        <Art art="nouveauRight" className="hidden md:block md:-right-[4rem] -top-[2rem] md:-top-[3rem] w-[12rem] md:w-[24rem] lg:w-[28rem] opacity-[0.12]" />
        <Art art="renDragon" className="hidden md:block left-[0.5%] lg:left-[2.5%] top-[34%] w-[16rem] lg:w-[20rem] opacity-[0.14]" />
        <Art art="renGriffin" mirrored className="hidden md:block right-[0.5%] lg:right-[2.5%] top-[34%] w-[16rem] lg:w-[20rem] opacity-[0.14]" />
        <Art art="wine" className="hidden md:block -left-[4rem] -bottom-[5rem] md:w-[22rem] lg:w-[25rem] opacity-[0.11]" />
        <Art art="wine" mirrored className="hidden md:block -right-[4rem] -bottom-[5rem] md:w-[22rem] lg:w-[25rem] opacity-[0.11]" />
        <Art art="renCartouche" className="hidden md:block left-[3%] lg:left-[5%] -bottom-[1rem] w-[13rem] lg:w-[16rem] opacity-[0.14]" />
        <Art art="renCartouche" mirrored className="hidden md:block right-[3%] lg:right-[5%] -bottom-[1rem] w-[13rem] lg:w-[16rem] opacity-[0.14]" />
        {/* Mobile: damask behind the lower band, wreaths, dragon and griffin framing the lower corners. */}
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[20rem] opacity-[0.07]" />
        <Art art="renCartouche" className="md:hidden left-1/2 -translate-x-1/2 -top-[1.75rem] w-[10rem] opacity-[0.14]" />
        <Art art="damaskTulip" feather className="md:hidden -left-[3rem] -bottom-[6rem] w-[12rem] opacity-[0.07]" />
        <Art art="damaskUrn" feather mirrored className="md:hidden -right-[3rem] -bottom-[6rem] w-[13rem] opacity-[0.07]" />
        <Art art="wine" className="md:hidden left-[9%] -bottom-[1.25rem] w-[8.5rem] opacity-[0.12]" />
        <Art art="wine" mirrored className="md:hidden right-[9%] -bottom-[1.25rem] w-[8.5rem] opacity-[0.12]" />
        <Art art="renDragon" className="md:hidden -left-[1rem] -bottom-[0.5rem] w-[9rem] opacity-[0.14]" />
        <Art art="renGriffin" mirrored className="md:hidden -right-[1rem] -bottom-[0.5rem] w-[9rem] opacity-[0.14]" />
        <Art art="nouveauLeft" className="md:hidden -left-[5.5rem] top-[34%] w-[11rem] opacity-[0.13]" />
        <Art art="nouveauRight" className="md:hidden -right-[5.5rem] top-[34%] w-[11rem] opacity-[0.13]" />
      </>
    )}
  </div>
);

export default GreenBackdropArt;
