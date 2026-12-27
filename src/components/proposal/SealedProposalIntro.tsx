import { useEffect, useRef, useState } from "react";
import InkWriteIn from "@/components/proposal/InkWriteIn";
import waxSealGreen from "@/assets/proposal-ledger/wr-wax-seal-forest-green.png";
import cornerLeft from "@/assets/proposal-ledger/bg-nouveau-left-gold.webp";
import cornerRight from "@/assets/proposal-ledger/bg-nouveau-right-gold.webp";
import cartouche from "@/assets/proposal-ledger/bg-cartouche-gold.webp";
import urnIvy from "@/assets/proposal-ledger/urn-ivy.png";
import liningVilla from "@/assets/proposal-ledger/bg-villa-gold.webp";
import liningFountain from "@/assets/proposal-ledger/bg-fountain-gold.webp";
import damaskTile from "@/assets/proposal-ledger/tapestry-damask-tile.webp";

// Frontend-only opening for the client proposal page. It makes no network
// calls and logs nothing: the only thing it stores is a per-session marker.

// The opening plays in strict order so nothing shows through anything else:
// the seal and wording lift away, the top flap swings open on its hinge to show
// the lined inside and the invitation card, the card rises out while the
// envelope pocket eases down, then a beat, then the curtains part.
const SEAL_MS = 520;
const FLAP_MS = 950;
const POCKET_MS = 900;
const HOLD_MS = 320;
const CURTAIN_MS = 1650;
const FLAP_EASE = "cubic-bezier(0.32,0.72,0,1)";
// The envelope is one sheet drawn twice: once cut to the top flap, once to the pocket.
const FLAP_CLIP = "polygon(0 0, 100% 0, 50% 46%)";
const POCKET_CLIP = "polygon(0 0, 50% 46%, 100% 0, 100% 100%, 0 100%)";
const storageKey = (slug: string) => `wr-proposal-opened:${slug}`;

/** True when this browser session has already opened the envelope for a slug. */
export function hasOpenedProposal(slug: string): boolean {
  try {
    return window.sessionStorage.getItem(storageKey(slug)) === "1";
  } catch {
    return false;
  }
}

export function markProposalOpened(slug: string): void {
  try {
    window.sessionStorage.setItem(storageKey(slug), "1");
  } catch {
    // Private browsing can refuse storage; the opening simply plays again.
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
}

/** An engraved filigree corner, laid on the cream paper at gold-leaf strength. */
const CornerPiece = ({ src, className }: { src: string; className: string }) => (
  <img
    src={src}
    alt=""
    aria-hidden="true"
    decoding="async"
    className={"pointer-events-none select-none absolute h-auto " + className}
  />
);

/** A fine gold double rule with small corner ticks, echoing the ledger cards inside. */
const OrnateFrame = () => (
  <>
    <span aria-hidden="true" className="absolute inset-3 md:inset-5 border border-gold/70" />
    <span aria-hidden="true" className="absolute inset-[17px] md:inset-[26px] border border-gold/35" />
    <span aria-hidden="true" className="absolute inset-[22px] md:inset-[34px]">
      <span className="absolute top-0 left-0 w-3 h-3 md:w-4 md:h-4 border-t border-l border-gold/70" />
      <span className="absolute top-0 right-0 w-3 h-3 md:w-4 md:h-4 border-t border-r border-gold/70" />
      <span className="absolute bottom-0 left-0 w-3 h-3 md:w-4 md:h-4 border-b border-l border-gold/70" />
      <span className="absolute bottom-0 right-0 w-3 h-3 md:w-4 md:h-4 border-b border-r border-gold/70" />
    </span>
  </>
);

/** Everything printed on the outside of the envelope. */
const EnvelopeSheet = () => (
  <>
    {/* Envelope folds, pressed faintly into the paper. */}
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full text-gold">
      <polygon points="0,0 50,46 100,0" fill="hsl(36 40% 40%)" opacity="0.05" />
      <polygon points="0,0 50,46 0,100" fill="hsl(36 40% 40%)" opacity="0.025" />
      <polygon points="100,0 50,46 100,100" fill="hsl(36 40% 40%)" opacity="0.025" />
      <g fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.42">
        <polyline points="0,0 50,46 100,0" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1="100" x2="43" y2="52.5" vectorEffect="non-scaling-stroke" />
        <line x1="100" y1="100" x2="57" y2="52.5" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>

    {/* Blind-pressed cartouche, a soft tone-on-tone impression in the cotton behind the seal. */}
    <img
      src={cartouche}
      alt=""
      aria-hidden="true"
      decoding="async"
      className="pointer-events-none select-none absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 w-[22rem] md:w-[32rem] h-auto opacity-[0.16]"
      style={{ filter: "sepia(0.6) saturate(0.7) brightness(0.72)" }}
    />

    <OrnateFrame />

    {/* Engraved filigree corners. */}
    <CornerPiece src={cornerLeft} className="left-[22px] top-[22px] md:left-[34px] md:top-[34px] w-[6.5rem] md:w-[12rem] opacity-80" />
    <CornerPiece src={cornerRight} className="right-[22px] top-[22px] md:right-[34px] md:top-[34px] w-[6.5rem] md:w-[12rem] opacity-80" />

    {/* Gold urn-and-ivy crest centred along the lower edge. */}
    <img
      src={urnIvy}
      alt=""
      aria-hidden="true"
      decoding="async"
      className="pointer-events-none select-none absolute left-1/2 -translate-x-1/2 bottom-[6%] md:bottom-[7%] w-[10rem] md:w-[15rem] h-auto opacity-90"
    />
  </>
);

const WaxSeal = () => (
  <div className="relative w-[142px] h-[142px] md:w-[168px] md:h-[168px]">
    {/* Photographed hand-poured deep forest-green wax, pressed onto the cotton paper:
        a tight warm contact shadow where the wax meets the sheet, a soft cast
        shadow falling down and to the right away from the top-left light, and a
        wider ambient shadow that lifts it off the page. */}
    <img
      src={waxSealGreen}
      alt=""
      aria-hidden="true"
      decoding="async"
      draggable={false}
      className="pointer-events-none select-none absolute inset-0 w-full h-full object-contain [filter:drop-shadow(0_1px_1px_rgba(10,24,18,0.48))_drop-shadow(2px_5px_7px_rgba(12,26,18,0.34))_drop-shadow(4px_14px_18px_rgba(8,18,14,0.22))]"
    />
  </div>
);

interface SealedProposalIntroProps {
  name: string;
  /** Called once the curtains have parted, or straight away on Skip. */
  onDone: () => void;
}

type Stage = "sealed" | "lifting" | "opening" | "rising" | "parting";

const SealedProposalIntro = ({ name, onDone }: SealedProposalIntroProps) => {
  const [stage, setStage] = useState<Stage>("sealed");
  const timers = useRef<number[]>([]);
  const openRef = useRef<HTMLButtonElement>(null);

  // Hold the page still behind the envelope.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    openRef.current?.focus({ preventScroll: true });
    const pending = timers.current;
    return () => {
      document.body.style.overflow = previous;
      pending.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const open = () => {
    if (stage !== "sealed") return;
    setStage("lifting");
    const flap = SEAL_MS + 40; // the seal and wording are fully gone before the flap moves
    const rise = flap + FLAP_MS;
    const part = rise + POCKET_MS + HOLD_MS;
    timers.current.push(window.setTimeout(() => setStage("opening"), flap));
    timers.current.push(window.setTimeout(() => setStage("rising"), rise));
    timers.current.push(window.setTimeout(() => setStage("parting"), part));
    timers.current.push(window.setTimeout(onDone, part + CURTAIN_MS + 60));
  };

  const opened = stage !== "sealed";
  const revealed = stage === "opening" || stage === "rising" || stage === "parting";
  const dropped = stage === "rising" || stage === "parting";
  const parting = stage === "parting";
  // The lining, the pocket and the flap ease down and out together.
  const pocketMove = `absolute inset-0 transition-transform ease-[cubic-bezier(0.5,0,0.2,1)] ${dropped ? "translate-y-[106%]" : ""}`;
  const pocketStyle = { transitionDuration: `${POCKET_MS}ms` };
  const curtain = "absolute top-0 bottom-0 w-[51%] proposal-velvet transition-transform ease-[cubic-bezier(0.65,0,0.2,1)]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name ? `A proposal prepared for ${name}` : "Your proposal"}
      className={`fixed inset-0 z-[100] overflow-hidden ${parting ? "pointer-events-none" : ""}`}
      data-testid="sealed-proposal-intro"
      data-stage={stage}
    >
      {/* Heavy antique emerald tapestry drapes with gold bullion fringe, waiting behind the envelope. */}
      {(["left", "right"] as const).map((side) => (
        <div
          key={side}
          aria-hidden="true"
          className={`${curtain} ${side === "left" ? "left-0" : "right-0"} ${parting ? (side === "left" ? "-translate-x-full" : "translate-x-full") : ""}`}
          style={{ transitionDuration: `${CURTAIN_MS}ms` }}
        >
          <span className="proposal-velvet-damask" style={{ backgroundImage: `url(${damaskTile})` }} />
          <span className="proposal-velvet-folds" />
          <span className={`absolute inset-y-0 w-16 ${side === "left" ? "right-0 bg-gradient-to-l" : "left-0 bg-gradient-to-r"} from-black/55 to-transparent`} />
          <span className="proposal-fringe">
            <span className="proposal-fringe-tassels" />
            <span className="proposal-fringe-braid" />
          </span>
        </div>
      ))}

      {/* Inside of the envelope: a forest-green lining with engraved Century Library artwork. */}
      <div aria-hidden="true" className={`${pocketMove} z-10`} style={pocketStyle}>
        <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: "#0e2019", backgroundImage: "radial-gradient(ellipse 70% 46% at 50% 14%, #1d4435 0%, #132c23 55%, #0b1a14 100%)" }}>
          <img src={liningVilla} alt="" decoding="async" className="pointer-events-none select-none absolute left-1/2 top-[3%] -translate-x-1/2 w-[19rem] md:w-[34rem] max-w-none h-auto opacity-[0.34]" style={{ maskImage: "radial-gradient(ellipse 60% 60% at 50% 45%, #000 40%, transparent 100%)", WebkitMaskImage: "radial-gradient(ellipse 60% 60% at 50% 45%, #000 40%, transparent 100%)" }} />
          <img src={liningFountain} alt="" decoding="async" className="pointer-events-none select-none absolute left-[calc(50%-13.5rem)] md:left-[calc(50%-25rem)] top-[1%] w-[4.5rem] md:w-[8rem] h-auto opacity-[0.26]" />
          <img src={liningFountain} alt="" decoding="async" className="pointer-events-none select-none absolute right-[calc(50%-13.5rem)] md:right-[calc(50%-25rem)] top-[1%] w-[4.5rem] md:w-[8rem] h-auto opacity-[0.26]" style={{ transform: "scaleX(-1)" }} />
          <span className="absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-black/50 to-transparent" />
        </div>
      </div>

      {/* The invitation card inside the pocket: woven cotton, letterpress, rising out as the envelope falls away. */}
      <div
        aria-hidden="true"
        data-testid="sealed-proposal-card"
        className="absolute left-1/2 top-1/2 z-20 proposal-paper flex flex-col items-center justify-center text-center px-6 transition-[transform,opacity,filter] ease-[cubic-bezier(0.32,0.72,0,1)]"
        style={{
          width: "min(78vw, 420px, 48vh)",
          aspectRatio: "10 / 13",
          transform: parting
            ? "translate(-50%, -50%) translateY(-5vh) scale(1.02)"
            : dropped
              ? "translate(-50%, -50%) scale(1)"
              : revealed
                ? "translate(-50%, -50%) translateY(7vh) scale(0.96)"
                : "translate(-50%, -50%) translateY(15vh) scale(0.94)",
          opacity: parting ? 0 : 1,
          filter: dropped
            ? "drop-shadow(0 26px 34px rgba(0,0,0,0.5))"
            : "drop-shadow(0 4px 6px rgba(0,0,0,0.3))",
          transitionDuration: parting ? "700ms" : dropped ? `${POCKET_MS}ms` : `${FLAP_MS}ms`,
          transitionDelay: revealed && !dropped ? "260ms" : "0ms",
        }}
      >
        <span className="pointer-events-none absolute inset-[7px] border border-gold/60" />
        <span className="pointer-events-none absolute inset-[11px] border border-gold/30" />
        <img src={urnIvy} alt="" decoding="async" className="pointer-events-none select-none w-[62%] h-auto opacity-90" />
        <span className="font-sans text-[8px] md:text-[10px] tracking-[0.42em] uppercase text-gold mt-5 md:mt-7 pl-[0.42em]">White Rabbit LA</span>
        <span className="flex items-center justify-center gap-3 mt-4 md:mt-5">
          <span className="w-8 h-px bg-gold/50" />
          <span className="w-1 h-1 rotate-45 border border-gold/70" />
          <span className="w-8 h-px bg-gold/50" />
        </span>
        {name && (
          <InkWriteIn
            active={dropped}
            delayMs={520}
            durationMs={1500}
            className="font-serif font-light text-forest-dark text-2xl md:text-4xl leading-tight tracking-tight mt-4 md:mt-6"
          >
            {name}
          </InkWriteIn>
        )}
      </div>

      {/* The envelope pocket: a heavy cream cotton letterpress sheet, the same stock as the
          ledger cards inside, dressed with an engraved gold frame, filigree corners,
          a blind-pressed cartouche behind the seal and a gold crest below. */}
      <div aria-hidden="true" className={`${pocketMove} z-30`} style={{ ...pocketStyle, filter: revealed ? "drop-shadow(0 -6px 10px rgba(0,0,0,0.35))" : undefined }}>
        <div className="absolute inset-0 proposal-paper overflow-hidden" style={{ clipPath: POCKET_CLIP }}>
          <EnvelopeSheet />
        </div>
      </div>

      {/* The top flap, on its own hinge along the top edge. It swings open backward,
          showing its plain cream inner fold as it turns. */}
      <div
        aria-hidden="true"
        className={`${pocketMove} pointer-events-none ${dropped ? "-z-10 opacity-0" : "z-40 opacity-100"}`}
        style={{
          ...pocketStyle,
          perspective: "1600px",
          perspectiveOrigin: "50% 38%",
          transitionProperty: "transform, opacity",
          transitionDuration: dropped ? `${POCKET_MS}ms, 120ms` : `${POCKET_MS}ms`,
        }}
      >
        <div
          data-testid="sealed-proposal-flap"
          className="absolute inset-0 transition-transform"
          style={{
            transformStyle: "preserve-3d",
            transformOrigin: "top center",
            transform: revealed ? "rotateX(-176deg)" : "rotateX(0deg)",
            transitionDuration: `${FLAP_MS}ms`,
            transitionTimingFunction: FLAP_EASE,
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              clipPath: FLAP_CLIP,
              transform: "translateZ(-1px)",
              background: "linear-gradient(to bottom, hsl(40 34% 84%) 0%, hsl(41 40% 90%) 100%)",
            }}
          />
          <div className="absolute inset-0 proposal-paper overflow-hidden" style={{ clipPath: FLAP_CLIP, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
            <EnvelopeSheet />
          </div>
        </div>
      </div>

      <button
        ref={openRef}
        type="button"
        onClick={open}
        aria-label="Open your proposal"
        className={`absolute inset-0 z-50 w-full h-full cursor-pointer focus:outline-none ${revealed ? "invisible" : ""}`}
      >
        <span
          className={`absolute left-1/2 top-[46%] -translate-x-1/2 transition-all ease-out ${opened ? "-translate-y-[130%] opacity-0" : "-translate-y-1/2 opacity-100"}`}
          style={{ transitionDuration: `${SEAL_MS}ms` }}
        >
          <WaxSeal />
        </span>
        <span
          className={`absolute inset-x-8 md:inset-x-16 top-[calc(46%+84px)] md:top-[calc(46%+104px)] flex flex-col items-center text-center transition-opacity ease-out ${opened ? "opacity-0" : "opacity-100"}`}
          style={{ transitionDuration: `${SEAL_MS}ms` }}
        >
          <span className="font-sans text-[10px] md:text-xs tracking-[0.42em] uppercase text-gold">A Proposal Prepared For</span>
          {name && <span className="font-serif font-light text-forest-dark text-4xl md:text-6xl leading-tight tracking-tight mt-4 md:mt-5">{name}</span>}
          <span className={`font-sans text-[10px] md:text-[11px] tracking-[0.4em] uppercase text-forest-dark/60 mt-8 md:mt-10 ${opened ? "" : "animate-[proposal-prompt_2.8s_ease-in-out_infinite]"}`}>Tap to open</span>
        </span>
      </button>

      <button
        type="button"
        onClick={onDone}
        className={`absolute z-[60] top-7 right-8 md:top-10 md:right-12 font-sans text-[10px] md:text-[11px] tracking-[0.35em] uppercase text-forest-dark/55 hover:text-gold transition-opacity ${opened ? "opacity-0" : "opacity-100"} ${revealed ? "invisible" : ""}`}
        style={{ transitionDuration: `${SEAL_MS}ms` }}
      >
        Skip
      </button>
    </div>
  );
};

export default SealedProposalIntro;
