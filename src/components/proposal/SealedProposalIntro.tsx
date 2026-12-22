import { useEffect, useRef, useState } from "react";
import threeStars from "@/assets/three-stars-gold.png";
import cornerLeft from "@/assets/proposal-ledger/bg-nouveau-left-gold.webp";
import cornerRight from "@/assets/proposal-ledger/bg-nouveau-right-gold.webp";
import cartouche from "@/assets/proposal-ledger/bg-cartouche-gold.webp";
import urnIvy from "@/assets/proposal-ledger/urn-ivy.png";

// Frontend-only opening for the client proposal page. It makes no network
// calls and logs nothing: the only thing it stores is a per-session marker.

// The opening plays in strict order so nothing shows through anything else:
// the seal and wording leave, then the envelope, then a beat, then the curtains.
const SEAL_MS = 450;
const ENVELOPE_MS = 400;
const HOLD_MS = 250;
const CURTAIN_MS = 1400;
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

// A slightly irregular wax edge: a circle whose radius wanders a little.
const WAX_EDGE = (() => {
  const wobble = [0, 2.2, -1.4, 1.1, 3, -0.8, 1.8, -2, 0.6, 2.6, -1.2, 1.5, -0.4, 2.9, -1.8, 0.9, 2, -1, 1.4, -2.2, 2.4, 0.2, -1.5, 1.9];
  const pts = wobble.map((w, i) => {
    const a = (i / wobble.length) * Math.PI * 2;
    const rr = 44 + w;
    return [50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr];
  });
  let d = "";
  pts.forEach((p, i) => {
    const n = pts[(i + 1) % pts.length];
    const mx = (p[0] + n[0]) / 2, my = (p[1] + n[1]) / 2;
    d += i === 0 ? `M${mx.toFixed(1)} ${my.toFixed(1)}` : "";
    const nn = pts[(i + 2) % pts.length];
    d += `Q${n[0].toFixed(1)} ${n[1].toFixed(1)} ${((n[0] + nn[0]) / 2).toFixed(1)} ${((n[1] + nn[1]) / 2).toFixed(1)}`;
  });
  return `${d}Z`;
})();

const starsMask = {
  WebkitMaskImage: `url(${threeStars})`,
  maskImage: `url(${threeStars})`,
  WebkitMaskSize: "contain",
  maskSize: "contain",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
  WebkitMaskPosition: "center",
  maskPosition: "center",
} as const;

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

const WaxSeal = () => (
  <div className="relative w-[124px] h-[124px] md:w-[148px] md:h-[148px] drop-shadow-[0_10px_14px_rgba(0,0,0,0.45)]">
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id="wr-wax" cx="38%" cy="32%" r="78%">
          <stop offset="0%" style={{ stopColor: "color-mix(in srgb, hsl(var(--gold)) 72%, white)" }} />
          <stop offset="45%" style={{ stopColor: "hsl(var(--gold))" }} />
          <stop offset="100%" style={{ stopColor: "color-mix(in srgb, hsl(var(--gold)) 58%, black)" }} />
        </radialGradient>
        <radialGradient id="wr-wax-well" cx="50%" cy="46%" r="60%">
          <stop offset="0%" style={{ stopColor: "color-mix(in srgb, hsl(var(--gold)) 92%, white)" }} />
          <stop offset="100%" style={{ stopColor: "color-mix(in srgb, hsl(var(--gold)) 74%, black)" }} />
        </radialGradient>
      </defs>
      <path d={WAX_EDGE} fill="url(#wr-wax)" />
      {/* The pressed well, with a lit lower lip and a shaded upper lip. */}
      <circle cx="50" cy="50" r="33" fill="url(#wr-wax-well)" />
      <circle cx="50" cy="50" r="33" fill="none" strokeWidth="1.2" style={{ stroke: "color-mix(in srgb, hsl(var(--gold)) 50%, black)" }} opacity="0.55" />
      <circle cx="50" cy="50.9" r="33.6" fill="none" strokeWidth="0.7" style={{ stroke: "color-mix(in srgb, hsl(var(--gold)) 55%, white)" }} opacity="0.7" />
      <circle cx="50" cy="50" r="29.5" fill="none" strokeWidth="0.4" style={{ stroke: "color-mix(in srgb, hsl(var(--gold)) 55%, black)" }} opacity="0.5" />
    </svg>
    {/* Three stars pressed into the wax: a light edge below, the dark impression above. */}
    <span aria-hidden="true" className="absolute inset-[30%] translate-y-[1.5px]" style={{ ...starsMask, background: "color-mix(in srgb, hsl(var(--gold)) 55%, white)" }} />
    <span aria-hidden="true" className="absolute inset-[30%]" style={{ ...starsMask, background: "color-mix(in srgb, hsl(var(--gold)) 48%, black)" }} />
  </div>
);

interface SealedProposalIntroProps {
  name: string;
  /** Called once the curtains have parted, or straight away on Skip. */
  onDone: () => void;
}

type Stage = "sealed" | "lifting" | "revealing" | "parting";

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
    const reveal = SEAL_MS + 40; // the seal and wording are fully gone before the envelope moves
    const part = reveal + ENVELOPE_MS + HOLD_MS;
    timers.current.push(window.setTimeout(() => setStage("revealing"), reveal));
    timers.current.push(window.setTimeout(() => setStage("parting"), part));
    timers.current.push(window.setTimeout(onDone, part + CURTAIN_MS + 60));
  };

  const opened = stage !== "sealed";
  const revealed = stage === "revealing" || stage === "parting";
  const parting = stage === "parting";
  const curtain = "absolute top-0 bottom-0 w-[51%] proposal-velvet transition-transform ease-[cubic-bezier(0.65,0,0.2,1)]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name ? `A proposal prepared for ${name}` : "Your proposal"}
      className={`fixed inset-0 z-[100] overflow-hidden ${parting ? "pointer-events-none" : ""}`}
      data-testid="sealed-proposal-intro"
    >
      {/* Emerald velvet curtains, waiting behind the envelope. */}
      <div aria-hidden="true" className={`${curtain} left-0 ${parting ? "-translate-x-full" : ""}`} style={{ transitionDuration: `${CURTAIN_MS}ms` }}>
        <span className="absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-black/45 to-transparent" />
      </div>
      <div aria-hidden="true" className={`${curtain} right-0 ${parting ? "translate-x-full" : ""}`} style={{ transitionDuration: `${CURTAIN_MS}ms` }}>
        <span className="absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-black/45 to-transparent" />
      </div>

      {/* The envelope: a heavy cream cotton letterpress sheet, the same stock as the
          ledger cards inside, dressed with an engraved gold frame, filigree corners,
          a blind-pressed cartouche behind the seal and a gold crest above. */}
      <div
        className={`absolute inset-0 proposal-paper overflow-hidden transition-opacity ease-out ${revealed ? "opacity-0" : "opacity-100"}`}
        style={{ transitionDuration: `${ENVELOPE_MS}ms` }}
      >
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
      </div>

      <button
        ref={openRef}
        type="button"
        onClick={open}
        aria-label="Open your proposal"
        className={`absolute inset-0 w-full h-full cursor-pointer focus:outline-none ${revealed ? "invisible" : ""}`}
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
        className={`absolute top-7 right-8 md:top-10 md:right-12 font-sans text-[10px] md:text-[11px] tracking-[0.35em] uppercase text-forest-dark/55 hover:text-gold transition-opacity ${opened ? "opacity-0" : "opacity-100"} ${revealed ? "invisible" : ""}`}
        style={{ transitionDuration: `${SEAL_MS}ms` }}
      >
        Skip
      </button>
    </div>
  );
};

export default SealedProposalIntro;
