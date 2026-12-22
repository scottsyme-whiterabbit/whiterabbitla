import type { CSSProperties } from "react";
import bgAcanthusFlourish from "@/assets/proposal-ledger/bg-acanthus-flourish-gold.webp";
import bgCartouche from "@/assets/proposal-ledger/bg-cartouche-gold.webp";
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

// Century Library engravings for the lower rooms of the proposal, in the same
// overlapping Renaissance collage as the numbered rooms above: Elizabethan
// damask panels furthest back, heraldic pieces and scrollwork laid over them,
// all burnished gold at low opacity. Kept apart from GreenBackdropArt so the
// upper rooms stay exactly as they are. Decorative only, cropped at the edges.

const ART = {
  acanthus: { src: bgAcanthusFlourish, w: 760, h: 202 },
  cartouche: { src: bgCartouche, w: 513, h: 700 },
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

const FEATHER =
  "radial-gradient(ellipse 72% 68% at 50% 50%, black 38%, rgba(0,0,0,0.55) 66%, transparent 100%)";

const Art = ({ art, className = "", mirrored = false, feather = false }: { art: ArtKey; className?: string; mirrored?: boolean; feather?: boolean }) => {
  const a = ART[art];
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

export type LowerRoom = "company" | "guestbook" | "housekeeping" | "evenings" | "reserve" | "closing" | "setup" | "next" | "handled";

const LowerBackdropArt = ({ room }: { room: LowerRoom }) => (
  <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden proposal-backdrop-fade">
    {room === "company" && (
      <>
        <Art art="damaskUrn" feather className="hidden md:block -left-[5rem] top-[-10%] w-[24rem] lg:w-[30rem] opacity-[0.08]" />
        <Art art="damaskTulip" feather mirrored className="hidden md:block -right-[5rem] top-[-12%] w-[22rem] lg:w-[28rem] opacity-[0.08]" />
        <Art art="damaskScroll" feather className="hidden md:block -left-[4rem] -bottom-[14rem] w-[24rem] lg:w-[28rem] opacity-[0.07]" />
        <Art art="damaskScroll" feather mirrored className="hidden md:block -right-[4rem] -bottom-[14rem] w-[24rem] lg:w-[28rem] opacity-[0.07]" />
        <Art art="nouveauLeft" className="hidden md:block -left-[4rem] -top-[3rem] w-[22rem] lg:w-[26rem] opacity-[0.12]" />
        <Art art="nouveauRight" className="hidden md:block -right-[4rem] -top-[3rem] w-[22rem] lg:w-[26rem] opacity-[0.12]" />
        <Art art="renGriffin" className="hidden md:block -left-[1.5rem] top-[36%] w-[15rem] lg:w-[18rem] opacity-[0.13]" />
        <Art art="renDragon" mirrored className="hidden md:block -right-[1.5rem] top-[36%] w-[14rem] lg:w-[17rem] opacity-[0.13]" />
        <Art art="renCartouche" className="hidden md:block left-[2%] -bottom-[3rem] w-[14rem] lg:w-[17rem] opacity-[0.13]" />
        <Art art="renCartouche" mirrored className="hidden md:block right-[2%] -bottom-[3rem] w-[14rem] lg:w-[17rem] opacity-[0.13]" />
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[22rem] opacity-[0.07]" />
        <Art art="nouveauLeft" className="md:hidden -left-[5rem] -top-[2rem] w-[11rem] opacity-[0.12]" />
        <Art art="nouveauRight" className="md:hidden -right-[5rem] -top-[2rem] w-[11rem] opacity-[0.12]" />
        <Art art="renGriffin" className="md:hidden -left-[1.25rem] -bottom-[1.5rem] w-[9rem] opacity-[0.13]" />
        <Art art="renDragon" mirrored className="md:hidden -right-[1.25rem] -bottom-[1.5rem] w-[8.5rem] opacity-[0.13]" />
      </>
    )}
    {room === "guestbook" && (
      <>
        <Art art="damaskTulip" feather className="hidden md:block -left-[5rem] top-[4%] w-[22rem] lg:w-[27rem] opacity-[0.14]" />
        <Art art="damaskUrn" feather mirrored className="hidden md:block -right-[5rem] top-[4%] w-[24rem] lg:w-[29rem] opacity-[0.14]" />
        <Art art="damaskScroll" feather className="hidden md:block -left-[3rem] -bottom-[16rem] w-[24rem] opacity-[0.14]" />
        <Art art="damaskScroll" feather mirrored className="hidden md:block -right-[3rem] -bottom-[16rem] w-[24rem] opacity-[0.14]" />
        <Art art="acanthus" className="hidden md:block left-1/2 -translate-x-1/2 top-2 w-[20rem] opacity-[0.18]" />
        <Art art="renKnight" className="hidden md:block left-[0.5%] lg:left-[2.5%] top-[30%] w-[11rem] lg:w-[13rem] opacity-[0.21]" />
        <Art art="renMonk" mirrored className="hidden md:block right-[0.5%] lg:right-[2.5%] top-[30%] w-[11.5rem] lg:w-[13.5rem] opacity-[0.21]" />
        <Art art="wine" className="hidden md:block -left-[4rem] -bottom-[4rem] w-[20rem] lg:w-[23rem] opacity-[0.18]" />
        <Art art="wine" mirrored className="hidden md:block -right-[4rem] -bottom-[4rem] w-[20rem] lg:w-[23rem] opacity-[0.18]" />
        {/* Mobile: acanthus and tapestry frame the heading, damask down the sides between the cards, wreaths and dragon and griffin frame the reviews button. */}
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[24rem] opacity-[0.15]" />
        <Art art="bayeuxCourt" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[3rem] w-[32rem] opacity-[0.12]" />
        <Art art="acanthus" className="md:hidden left-1/2 -translate-x-1/2 top-1 w-[13rem] opacity-[0.20]" />
        <Art art="damaskTulip" feather className="md:hidden -left-[5rem] top-[40%] w-[13rem] opacity-[0.14]" />
        <Art art="damaskUrn" feather mirrored className="md:hidden -right-[5rem] top-[40%] w-[14rem] opacity-[0.14]" />
        <Art art="wine" className="md:hidden -left-[1.75rem] -bottom-[1.5rem] w-[10rem] opacity-[0.19]" />
        <Art art="wine" mirrored className="md:hidden -right-[1.75rem] -bottom-[1.5rem] w-[10rem] opacity-[0.19]" />
        <Art art="renDragon" className="md:hidden -left-[0.75rem] -bottom-[1rem] w-[7.5rem] opacity-[0.21]" />
        <Art art="renGriffin" mirrored className="md:hidden -right-[0.75rem] -bottom-[1rem] w-[8rem] opacity-[0.21]" />
      </>
    )}
    {room === "housekeeping" && (
      <>
        <Art art="damaskUrn" feather className="hidden md:block -left-[5rem] top-[-6%] w-[24rem] lg:w-[28rem] opacity-[0.08]" />
        <Art art="damaskTulip" feather mirrored className="hidden md:block -right-[5rem] top-[-6%] w-[22rem] lg:w-[26rem] opacity-[0.08]" />
        <Art art="renCartouche" className="hidden md:block left-[1%] lg:left-[4%] top-[22%] w-[15rem] lg:w-[18rem] opacity-[0.13]" />
        <Art art="renCartouche" mirrored className="hidden md:block right-[1%] lg:right-[4%] top-[22%] w-[15rem] lg:w-[18rem] opacity-[0.13]" />
        <Art art="nouveauLeft" className="hidden md:block -left-[4rem] -bottom-[3rem] w-[20rem] lg:w-[24rem] opacity-[0.11]" />
        <Art art="nouveauRight" className="hidden md:block -right-[4rem] -bottom-[3rem] w-[20rem] lg:w-[24rem] opacity-[0.11]" />
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[22rem] opacity-[0.07]" />
        <Art art="nouveauLeft" className="md:hidden -left-[5rem] -bottom-[2rem] w-[10rem] opacity-[0.12]" />
        <Art art="nouveauRight" className="md:hidden -right-[5rem] -bottom-[2rem] w-[10rem] opacity-[0.12]" />
      </>
    )}
    {room === "evenings" && (
      <>
        <Art art="damaskScroll" feather className="hidden md:block -left-[4rem] top-[6%] w-[24rem] lg:w-[28rem] opacity-[0.07]" />
        <Art art="damaskScroll" feather mirrored className="hidden md:block -right-[4rem] top-[6%] w-[24rem] lg:w-[28rem] opacity-[0.07]" />
        <Art art="bayeuxCourt" feather className="hidden md:block -left-[9rem] -bottom-[4rem] w-[34rem] lg:w-[40rem] opacity-[0.11]" />
        <Art art="bayeuxOath" feather className="hidden md:block -right-[9rem] -bottom-[4rem] w-[34rem] lg:w-[40rem] opacity-[0.11]" />
        <Art art="renDragon" className="hidden md:block left-[1%] lg:left-[4%] top-[4%] w-[14rem] lg:w-[17rem] opacity-[0.13]" />
        <Art art="renGriffin" mirrored className="hidden md:block right-[1%] lg:right-[4%] top-[4%] w-[15rem] lg:w-[18rem] opacity-[0.13]" />
        <Art art="damaskTulip" feather className="md:hidden -left-[3rem] -top-[4rem] w-[13rem] opacity-[0.07]" />
        <Art art="damaskUrn" feather mirrored className="md:hidden -right-[3rem] -top-[4rem] w-[13rem] opacity-[0.07]" />
        <Art art="renDragon" className="md:hidden -left-[1rem] -bottom-[0.5rem] w-[8.5rem] opacity-[0.13]" />
        <Art art="renGriffin" mirrored className="md:hidden -right-[1rem] -bottom-[0.5rem] w-[9rem] opacity-[0.13]" />
      </>
    )}
    {room === "reserve" && (
      <>
        <Art art="damaskUrn" feather className="hidden md:block -left-[5rem] top-[-8%] w-[24rem] lg:w-[30rem] opacity-[0.08]" />
        <Art art="damaskTulip" feather mirrored className="hidden md:block -right-[5rem] top-[-8%] w-[22rem] lg:w-[28rem] opacity-[0.08]" />
        <Art art="damaskScroll" feather className="hidden md:block -left-[3rem] top-[40%] w-[22rem] lg:w-[26rem] opacity-[0.07]" />
        <Art art="damaskScroll" feather mirrored className="hidden md:block -right-[3rem] top-[40%] w-[22rem] lg:w-[26rem] opacity-[0.07]" />
        <Art art="nouveauLeft" className="hidden md:block -left-[4rem] -top-[3rem] w-[22rem] lg:w-[26rem] opacity-[0.12]" />
        <Art art="nouveauRight" className="hidden md:block -right-[4rem] -top-[3rem] w-[22rem] lg:w-[26rem] opacity-[0.12]" />
        <Art art="renCartouche" className="hidden md:block left-[2%] lg:left-[6%] top-[30%] w-[15rem] lg:w-[19rem] opacity-[0.13]" />
        <Art art="renCartouche" mirrored className="hidden md:block right-[2%] lg:right-[6%] top-[30%] w-[15rem] lg:w-[19rem] opacity-[0.13]" />
        <Art art="renGriffin" className="hidden md:block -left-[1.5rem] -bottom-[3rem] w-[16rem] lg:w-[19rem] opacity-[0.13]" />
        <Art art="renDragon" mirrored className="hidden md:block -right-[1.5rem] -bottom-[3rem] w-[15rem] lg:w-[18rem] opacity-[0.13]" />
        <Art art="acanthus" className="hidden md:block left-1/2 -translate-x-1/2 -bottom-[1rem] w-[20rem] opacity-[0.09]" />
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[22rem] opacity-[0.07]" />
        <Art art="nouveauLeft" className="md:hidden -left-[5.5rem] -top-[2rem] w-[11rem] opacity-[0.12]" />
        <Art art="nouveauRight" className="md:hidden -right-[5.5rem] -top-[2rem] w-[11rem] opacity-[0.12]" />
        <Art art="renGriffin" className="md:hidden -left-[1.25rem] -bottom-[1.5rem] w-[9.5rem] opacity-[0.13]" />
        <Art art="renDragon" mirrored className="md:hidden -right-[1.25rem] -bottom-[1.5rem] w-[9rem] opacity-[0.13]" />
      </>
    )}
    {room === "closing" && (
      <>
        <Art art="damaskTulip" feather className="hidden md:block -left-[5rem] top-[-6%] w-[22rem] lg:w-[27rem] opacity-[0.08]" />
        <Art art="damaskUrn" feather mirrored className="hidden md:block -right-[5rem] top-[-6%] w-[24rem] lg:w-[29rem] opacity-[0.08]" />
        <Art art="renCartouche" className="hidden md:block left-[2%] lg:left-[6%] top-[24%] w-[15rem] lg:w-[19rem] opacity-[0.14]" />
        <Art art="renCartouche" mirrored className="hidden md:block right-[2%] lg:right-[6%] top-[24%] w-[15rem] lg:w-[19rem] opacity-[0.14]" />
        <Art art="renGriffin" className="hidden md:block -left-[1.5rem] -bottom-[3.5rem] w-[16rem] lg:w-[19rem] opacity-[0.13]" />
        <Art art="renGriffin" mirrored className="hidden md:block -right-[1.5rem] -bottom-[3.5rem] w-[16rem] lg:w-[19rem] opacity-[0.13]" />
        <Art art="acanthus" className="hidden md:block left-1/2 -translate-x-1/2 -bottom-[0.5rem] w-[20rem] opacity-[0.10]" />
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[22rem] opacity-[0.07]" />
        <Art art="renGriffin" className="md:hidden -left-[1.25rem] -bottom-[1.5rem] w-[9.5rem] opacity-[0.13]" />
        <Art art="renGriffin" mirrored className="md:hidden -right-[1.25rem] -bottom-[1.5rem] w-[9.5rem] opacity-[0.13]" />
      </>
    )}
    {room === "setup" && (
      <>
        {/* Desktop: damask panels and Art Nouveau corners up top, cartouches below, heraldic dragon and griffin flanking the stage and table. */}
        <Art art="damaskUrn" feather className="hidden md:block -left-[5rem] top-[-10%] w-[22rem] lg:w-[27rem] opacity-[0.15]" />
        <Art art="damaskTulip" feather mirrored className="hidden md:block -right-[5rem] top-[-10%] w-[20rem] lg:w-[25rem] opacity-[0.15]" />
        <Art art="nouveauLeft" className="hidden md:block -left-[4rem] -top-[2rem] w-[20rem] lg:w-[24rem] opacity-[0.20]" />
        <Art art="nouveauRight" className="hidden md:block -right-[4rem] -top-[2rem] w-[20rem] lg:w-[24rem] opacity-[0.20]" />
        <Art art="renDragon" className="hidden md:block left-[2%] lg:left-[5%] top-[30%] w-[13rem] lg:w-[16rem] opacity-[0.20]" />
        <Art art="renGriffin" mirrored className="hidden md:block right-[2%] lg:right-[5%] top-[30%] w-[14rem] lg:w-[17rem] opacity-[0.20]" />
        <Art art="renCartouche" className="hidden md:block -left-[2rem] -bottom-[4rem] w-[15rem] lg:w-[18rem] opacity-[0.21]" />
        <Art art="renCartouche" mirrored className="hidden md:block -right-[2rem] -bottom-[4rem] w-[15rem] lg:w-[18rem] opacity-[0.21]" />
        <Art art="acanthus" className="hidden md:block left-1/2 -translate-x-1/2 -bottom-[0.75rem] w-[20rem] opacity-[0.17]" />
        {/* Mobile: damask and tapestry across the top band, corner scrollwork and cartouches drawn in from the edges, dragon and griffin framing the bottom. */}
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[5rem] w-[24rem] opacity-[0.15]" />
        <Art art="bayeuxCourt" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[3.5rem] w-[32rem] opacity-[0.13]" />
        <Art art="nouveauLeft" className="md:hidden -left-[2.5rem] -top-[1.5rem] w-[10rem] opacity-[0.21]" />
        <Art art="nouveauRight" className="md:hidden -right-[2.5rem] -top-[1.5rem] w-[10rem] opacity-[0.21]" />
        <Art art="damaskTulip" feather className="md:hidden -left-[4rem] top-[44%] w-[13rem] opacity-[0.14]" />
        <Art art="damaskUrn" feather mirrored className="md:hidden -right-[4rem] top-[44%] w-[14rem] opacity-[0.14]" />
        <Art art="renCartouche" className="md:hidden -left-[1.25rem] -bottom-[2.5rem] w-[8.5rem] opacity-[0.21]" />
        <Art art="renCartouche" mirrored className="md:hidden -right-[1.25rem] -bottom-[2.5rem] w-[8.5rem] opacity-[0.21]" />
        <Art art="bayeuxOath" feather className="md:hidden left-1/2 -translate-x-1/2 -bottom-[4rem] w-[32rem] opacity-[0.12]" />
        <Art art="acanthus" className="md:hidden left-1/2 -translate-x-1/2 -bottom-[0.5rem] w-[13rem] opacity-[0.19]" />
      </>
    )}
    {room === "next" && (
      <>
        <Art art="damaskTulip" feather className="hidden md:block -left-[5rem] top-[-8%] w-[22rem] lg:w-[27rem] opacity-[0.08]" />
        <Art art="damaskUrn" feather mirrored className="hidden md:block -right-[5rem] top-[-8%] w-[24rem] lg:w-[29rem] opacity-[0.08]" />
        <Art art="damaskScroll" feather className="hidden md:block -left-[4rem] -bottom-[14rem] w-[24rem] lg:w-[28rem] opacity-[0.07]" />
        <Art art="damaskScroll" feather mirrored className="hidden md:block -right-[4rem] -bottom-[14rem] w-[24rem] lg:w-[28rem] opacity-[0.07]" />
        <Art art="renDragon" className="hidden md:block -left-[1.5rem] top-[30%] w-[14rem] lg:w-[17rem] opacity-[0.13]" />
        <Art art="renGriffin" mirrored className="hidden md:block -right-[1.5rem] top-[30%] w-[15rem] lg:w-[18rem] opacity-[0.13]" />
        <Art art="nouveauLeft" className="hidden md:block -left-[4rem] -bottom-[3rem] w-[20rem] lg:w-[24rem] opacity-[0.11]" />
        <Art art="nouveauRight" className="hidden md:block -right-[4rem] -bottom-[3rem] w-[20rem] lg:w-[24rem] opacity-[0.11]" />
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[22rem] opacity-[0.07]" />
        <Art art="renDragon" className="md:hidden -left-[1.5rem] -bottom-[1rem] w-[8.5rem] opacity-[0.13]" />
        <Art art="renGriffin" mirrored className="md:hidden -right-[1.5rem] -bottom-[1rem] w-[9rem] opacity-[0.13]" />
      </>
    )}
    {room === "handled" && (
      <>
        <Art art="damaskUrn" feather className="hidden md:block -left-[5rem] top-[-6%] w-[24rem] lg:w-[29rem] opacity-[0.15]" />
        <Art art="damaskTulip" feather mirrored className="hidden md:block -right-[5rem] top-[-6%] w-[22rem] lg:w-[27rem] opacity-[0.15]" />
        <Art art="damaskScroll" feather className="hidden md:block -left-[3rem] -bottom-[16rem] w-[24rem] opacity-[0.14]" />
        <Art art="damaskScroll" feather mirrored className="hidden md:block -right-[3rem] -bottom-[16rem] w-[24rem] opacity-[0.14]" />
        <Art art="renKnight" className="hidden md:block left-[1%] lg:left-[4%] top-[26%] w-[11rem] lg:w-[13rem] opacity-[0.21]" />
        <Art art="renMonk" mirrored className="hidden md:block right-[1%] lg:right-[4%] top-[26%] w-[11.5rem] lg:w-[13.5rem] opacity-[0.21]" />
        <Art art="wine" className="hidden md:block -left-[4rem] -bottom-[4rem] w-[19rem] lg:w-[22rem] opacity-[0.18]" />
        <Art art="wine" mirrored className="hidden md:block -right-[4rem] -bottom-[4rem] w-[19rem] lg:w-[22rem] opacity-[0.18]" />
        <Art art="acanthus" className="hidden md:block left-1/2 -translate-x-1/2 -bottom-[0.5rem] w-[20rem] opacity-[0.17]" />
        {/* Mobile: damask and tapestry across the top, damask panels down the sides, knight and monk over wreaths in the lower corners. */}
        <Art art="damaskScroll" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[4rem] w-[24rem] opacity-[0.15]" />
        <Art art="bayeuxCourt" feather className="md:hidden left-1/2 -translate-x-1/2 -top-[3rem] w-[32rem] opacity-[0.13]" />
        <Art art="damaskTulip" feather className="md:hidden -left-[4.5rem] top-[38%] w-[13rem] opacity-[0.14]" />
        <Art art="damaskUrn" feather mirrored className="md:hidden -right-[4.5rem] top-[38%] w-[14rem] opacity-[0.14]" />
        <Art art="wine" className="md:hidden -left-[1.75rem] -bottom-[1.5rem] w-[10rem] opacity-[0.19]" />
        <Art art="wine" mirrored className="md:hidden -right-[1.75rem] -bottom-[1.5rem] w-[10rem] opacity-[0.19]" />
        <Art art="renKnight" className="md:hidden -left-[0.5rem] -bottom-[1rem] w-[6.5rem] opacity-[0.21]" />
        <Art art="renMonk" mirrored className="md:hidden -right-[0.5rem] -bottom-[1rem] w-[7rem] opacity-[0.21]" />
        <Art art="acanthus" className="md:hidden left-1/2 -translate-x-1/2 -bottom-[0.25rem] w-[12rem] opacity-[0.18]" />
      </>
    )}
  </div>
);

export default LowerBackdropArt;
