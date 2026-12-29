import { useCallback, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/components/proposal/SealedProposalIntro";
import { PaintedLayer } from "./HotelVignettes";

interface ValetCurtainProps {
  /** Programmatically open the curtain (e.g., when sticky Reserve is tapped while closed). */
  forceOpen?: boolean;
  /** Part the curtains directly after the introductory film, without pulling the tassel. */
  autoPart?: boolean;
  onOpened: () => void;
}

/**
 * Room 14 (Send-off) painted emerald velvet side curtains, top valance, and amber spotlight backdrop.
 * Gently narrows inward (~4% per side) when scrolled into view, never covering card text or blocking clicks.
 */
export const SendOffCurtainStage = ({
  narrowAmount = 0,
}: {
  narrowAmount?: number;
}) => {
  const shiftPct = Math.max(0, Math.min(1, narrowAmount)) * 5;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
      {/* Warm amber spotlight backdrop */}
      <PaintedLayer
        path="14-send-off/backdrop-glow"
        className="absolute inset-0 w-full h-full object-cover"
      />
      {/* Left painted emerald curtain */}
      <div
        className="absolute top-0 bottom-0 left-0 w-[26%] sm:w-[28%] lg:w-[24%] max-w-[380px] z-10"
        style={{
          transform: `translateX(${shiftPct}%)`,
          transition: "transform 1800ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <PaintedLayer
          path="14-send-off/curtain-left"
          className="w-full h-full object-cover object-right"
        />
      </div>
      {/* Right painted emerald curtain */}
      <div
        className="absolute top-0 bottom-0 right-0 w-[26%] sm:w-[28%] lg:w-[24%] max-w-[380px] z-10"
        style={{
          transform: `translateX(-${shiftPct}%)`,
          transition: "transform 1800ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <PaintedLayer
          path="14-send-off/curtain-right"
          className="w-full h-full object-cover object-left"
        />
      </div>
      {/* Top painted swagged valance */}
      <div className="absolute top-0 inset-x-0 z-20">
        <PaintedLayer
          path="14-send-off/valance-top"
          className="w-full h-[110px] sm:h-[148px] lg:h-[175px] object-cover object-bottom"
        />
      </div>
    </div>
  );
};

/**
 * Room 01 — Opening painted velvet curtain with bell-pull brass plate & silk tassel.
 * Uses all 6 approved painted production layers from 01-valet-curtain/ (WebP + PNG fallback)
 * while preserving the exact bell-pull drag/tap/keyboard/reduced-motion interaction.
 */
const TASSEL_BEAT_MS = 180;
const CURTAIN_OPENING_TOTAL_MS = 1600;

export const ValetCurtain = ({ forceOpen, autoPart = false, onOpened }: ValetCurtainProps) => {
  const [phase, setPhase] = useState<"closed" | "pulling" | "parting" | "gone">("closed");
  const [dragY, setDragY] = useState(0);
  const draggingRef = useRef(false);
  const startYRef = useRef(0);
  const triggeredRef = useRef(false);

  const triggerOpen = useCallback(() => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;

    const reduced = prefersReducedMotion();
    if (reduced) {
      setPhase("gone");
      onOpened();
      return;
    }

    if (autoPart) {
      setPhase("parting");
      window.setTimeout(() => {
        setPhase("gone");
        onOpened();
      }, CURTAIN_OPENING_TOTAL_MS - TASSEL_BEAT_MS);
      return;
    }

    // Soft bell-pull downward yank + spring release before curtains part
    setPhase("pulling");
    setDragY(34);
    window.setTimeout(() => {
      setDragY(0);
      setPhase("parting");
      window.setTimeout(() => {
        setPhase("gone");
        onOpened();
      }, CURTAIN_OPENING_TOTAL_MS - TASSEL_BEAT_MS);
    }, TASSEL_BEAT_MS);
  }, [onOpened, autoPart]);

  useEffect(() => {
    if (forceOpen && !triggeredRef.current) {
      triggerOpen();
    }
  }, [forceOpen, triggerOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (triggeredRef.current) return;
    draggingRef.current = true;
    startYRef.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current || triggeredRef.current) return;
    const raw = Math.max(0, e.clientY - startYRef.current);
    const damped = Math.min(48, raw * 0.65);
    setDragY(damped);
    if (damped >= 26) {
      draggingRef.current = false;
      triggerOpen();
    }
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    triggerOpen();
  };

  if (phase === "gone") return null;

  return (
    <div
      className="hj-curtain-overlay"
      data-state={phase === "parting" ? "parting" : "closed"}
      role="dialog"
      aria-modal="true"
      aria-label="Opening hotel curtain"
    >
      {/* z:0 — Warm amber backstage glow peeking through the curtain seam */}
      <div className="hj-curtain-backdrop" aria-hidden="true">
        <PaintedLayer
          path="01-valet-curtain/backdrop-glow"
          eager
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      </div>
      <div className="hj-curtain-depth" aria-hidden="true" />

      {/* z:10 — Left & Right Painted Emerald Velvet Curtain Panels */}
      <div className="hj-curtain-panel hj-curtain-panel--left z-10 pointer-events-none" aria-hidden="true">
        <PaintedLayer
          path="01-valet-curtain/curtain-left"
          eager
          className="w-full h-full object-cover object-right"
        />
      </div>
      <div className="hj-curtain-panel hj-curtain-panel--right z-10 pointer-events-none" aria-hidden="true">
        <PaintedLayer
          path="01-valet-curtain/curtain-right"
          eager
          className="w-full h-full object-cover object-left"
        />
      </div>

      {/* z:20 — Top Swagged Painted Velvet Valance */}
      <div className="hj-curtain-valance absolute top-0 inset-x-0 z-20 pointer-events-none">
        <PaintedLayer
          path="01-valet-curtain/valance-top"
          eager
          className="w-full h-[136px] sm:h-[180px] lg:h-[210px] object-cover object-bottom"
        />
      </div>

      {/* z:30 — Interactive Bell-Pull Brass Tag Plate (real White Rabbit wordmark) & Silk Tassel */}
      <div
        className="absolute inset-0 z-30 flex flex-col items-center justify-center px-4"
        style={{
          opacity: phase === "parting" ? 0 : 1,
          transition: "opacity 420ms ease",
        }}
      >
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              triggerOpen();
            }
          }}
          aria-label="Pull tassel to open your proposal"
          className="group relative flex flex-col items-center bg-transparent border-0 p-2 cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e0bf7c] rounded-lg"
          style={{
            touchAction: "none",
            transform: `translateY(${dragY}px)`,
            transition: draggingRef.current
              ? "none"
              : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Painted Tag Plate + Tassel assembly swaying gently like a bell pull */}
          <div
            className="hj-anim-sway relative flex flex-col items-center"
            style={{
              transformOrigin: "50% 0%",
              animationDuration: "4600ms",
            }}
          >
            {/* Official painted brushed-bronze tag plate with composited White Rabbit wordmark + 3 stars */}
            <PaintedLayer
              path="01-valet-curtain/tag-plate"
              eager
              className="relative z-10 w-[132px] sm:w-[158px] lg:w-[178px] h-auto drop-shadow-[0_18px_32px_rgba(0,0,0,0.68)]"
            />
            {/* Hanging painted emerald silk tassel attached to lower ring */}
            <PaintedLayer
              path="01-valet-curtain/tassel"
              eager
              className="hj-anim-sway -mt-[26px] sm:-mt-[32px] lg:-mt-[36px] w-[84px] sm:w-[100px] lg:w-[112px] h-auto drop-shadow-[0_14px_24px_rgba(0,0,0,0.62)]"
              style={{
                transformOrigin: "50% 4%",
                animationDuration: "4600ms",
                animationDelay: "180ms",
              }}
            />
          </div>

          <span className="mt-3 text-[10px] font-medium tracking-[0.34em] uppercase text-[#e7cf98]/85 group-hover:text-[#f6e4b8] transition-colors drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
            Pull to Enter
          </span>
        </button>
      </div>
    </div>
  );
};
