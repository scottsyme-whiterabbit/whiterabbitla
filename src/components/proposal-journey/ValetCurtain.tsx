import { useCallback, useEffect, useRef, useState } from "react";
import wrWordmarkCutout from "@/assets/proposal-ledger/wr-wordmark-cutout.png";
import { prefersReducedMotion } from "@/components/proposal/SealedProposalIntro";

interface ValetCurtainProps {
  /** Programmatically open the curtain (e.g., when sticky Reserve is tapped while closed). */
  forceOpen?: boolean;
  onOpened: () => void;
}

/**
 * Shared swagged emerald velvet valance & gold braided trim SVG used by
 * Room 01 (Valet Curtain), Room 02 (Valet Arch), and Room 14 (Send-off)
 * so all curtains match identically.
 */
export const EmeraldValanceSVG = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox="0 0 800 130"
    preserveAspectRatio="none"
    aria-hidden="true"
    className={`pointer-events-none select-none w-full ${className}`}
  >
    <defs>
      <linearGradient id="hj-valance-velvet" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#071b11" />
        <stop offset="55%" stopColor="#123926" />
        <stop offset="100%" stopColor="#081f13" />
      </linearGradient>
      <linearGradient id="hj-braid-gold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#8b6527" />
        <stop offset="25%" stopColor="#dfbe7a" />
        <stop offset="50%" stopColor="#9e7632" />
        <stop offset="75%" stopColor="#e3c483" />
        <stop offset="100%" stopColor="#8b6527" />
      </linearGradient>
    </defs>
    {/* Deep shadow behind swag */}
    <path d="M0,0 L800,0 L800,48 Q640,122 400,98 Q160,122 0,48 Z" fill="rgba(0,0,0,0.52)" />
    {/* Main emerald velvet swagged valance */}
    <path d="M0,0 L800,0 L800,38 Q650,110 400,86 Q150,110 0,38 Z" fill="url(#hj-valance-velvet)" />
    {/* Subtle velvet fold highlights */}
    <path d="M60,0 Q230,84 400,66 Q570,84 740,0" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
    <path d="M140,0 Q270,66 400,52 Q530,66 660,0" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="5" />
    {/* Gold braided trim along bottom edge */}
    <path
      d="M0,38 Q150,110 400,86 Q650,110 800,38"
      fill="none"
      stroke="url(#hj-braid-gold)"
      strokeWidth="5"
      strokeDasharray="6 3"
      strokeLinecap="round"
    />
    <path
      d="M0,38 Q150,110 400,86 Q650,110 800,38"
      fill="none"
      stroke="#c79e54"
      strokeWidth="1.5"
    />
  </svg>
);

/**
 * Shared side drapery panels used by Room 02 (Valet Arch) and Room 14 (Send-off).
 * Optionally narrows inward subtly on Send-off without ever covering content or blocking clicks.
 */
export const EmeraldSideCurtains = ({
  narrowAmount = 0,
  showGlow = true,
}: {
  /** 0 = fully parted framing sides; 0..1 = gently drawn inward (max ~4.5% per side) */
  narrowAmount?: number;
  showGlow?: boolean;
}) => {
  const shiftPct = Math.max(0, Math.min(1, narrowAmount)) * 4.5;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-10">
      {showGlow && (
        <div
          className="absolute inset-x-0 top-0 h-56"
          style={{
            background:
              "radial-gradient(ellipse 46% 60% at 50% 0%, rgba(232, 169, 78, 0.34) 0%, rgba(210, 145, 58, 0.12) 48%, transparent 78%)",
          }}
        />
      )}
      {/* Left draped emerald velvet curtain */}
      <div
        className="absolute top-0 bottom-0 left-0 w-[13%] sm:w-[16%] lg:w-[18%]"
        style={{
          transform: `translateX(${shiftPct}%)`,
          transition: "transform 1300ms cubic-bezier(0.22, 1, 0.36, 1)",
          background:
            "repeating-linear-gradient(96deg, #05140c 0px, #0e3220 18px, #16442d 32px, #092216 48px, #041009 64px)",
          borderRight: "3px solid #b68d43",
          boxShadow: "12px 0 38px rgba(0,0,0,0.62), inset -12px 0 24px rgba(0,0,0,0.55)",
        }}
      />
      {/* Right draped emerald velvet curtain */}
      <div
        className="absolute top-0 bottom-0 right-0 w-[13%] sm:w-[16%] lg:w-[18%]"
        style={{
          transform: `translateX(-${shiftPct}%)`,
          transition: "transform 1300ms cubic-bezier(0.22, 1, 0.36, 1)",
          background:
            "repeating-linear-gradient(84deg, #041009 0px, #092216 18px, #16442d 32px, #0e3220 48px, #05140c 64px)",
          borderLeft: "3px solid #b68d43",
          boxShadow: "-12px 0 38px rgba(0,0,0,0.62), inset 12px 0 24px rgba(0,0,0,0.55)",
        }}
      />
      {/* Matching swagged valance at top */}
      <div className="absolute top-0 inset-x-0">
        <EmeraldValanceSVG className="h-20 sm:h-28 lg:h-32" />
      </div>
    </div>
  );
};

export const ValetCurtain = ({ forceOpen, onOpened }: ValetCurtainProps) => {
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
      window.setTimeout(() => onOpened(), 260);
      return;
    }

    // Soft bell-pull down + spring release before curtains part
    setPhase("pulling");
    setDragY(34);
    window.setTimeout(() => {
      setDragY(0);
      setPhase("parting");
      window.setTimeout(() => {
        setPhase("gone");
        onOpened();
      }, 1350);
    }, 300);
  }, [onOpened]);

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
    // Soft spring resistance up to 48px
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
    // Tap or short pull still opens cleanly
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
      {/* Warm amber lobby glow peeking through center seam */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 18% 72% at 50% 48%, rgba(235, 166, 68, 0.72) 0%, rgba(196, 118, 34, 0.32) 38%, rgba(6, 19, 12, 0.98) 76%)",
        }}
      />

      {/* Left & Right Emerald Velvet Curtain Panels */}
      <div className="hj-curtain-panel hj-curtain-panel--left" aria-hidden="true" />
      <div className="hj-curtain-panel hj-curtain-panel--right" aria-hidden="true" />

      {/* Top Swagged Valance (matches Room 02 & Room 14 identically) */}
      <div className="absolute top-0 inset-x-0 z-10 pointer-events-none">
        <EmeraldValanceSVG className="h-24 sm:h-32 lg:h-36" />
      </div>

      {/* Center Hanging Brass Plate & Silk Tassel Bell-Pull */}
      <div
        className="absolute inset-0 z-20 flex flex-col items-center justify-center px-4"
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
          className="group relative flex flex-col items-center bg-transparent border-0 p-3 cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e0bf7c] rounded-lg"
          style={{
            touchAction: "none",
            transform: `translateY(${dragY}px)`,
            transition: draggingRef.current
              ? "none"
              : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Swaying assembly */}
          <div className="hj-anim-sway flex flex-col items-center">
            {/* Brass chain / cord */}
            <svg width="24" height="68" viewBox="0 0 24 68" aria-hidden="true" className="-mb-1">
              <defs>
                <linearGradient id="hj-chain-brass" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#7a5822" />
                  <stop offset="50%" stopColor="#e5c57f" />
                  <stop offset="100%" stopColor="#7a5822" />
                </linearGradient>
              </defs>
              <line x1="12" y1="0" x2="12" y2="54" stroke="url(#hj-chain-brass)" strokeWidth="3.5" strokeDasharray="6 3" />
              <circle cx="12" cy="59" r="6" fill="none" stroke="url(#hj-chain-brass)" strokeWidth="3" />
            </svg>

            {/* Octagonal engraved bronze hotel plate with official White Rabbit script logo + 3 stars */}
            <div
              className="relative flex items-center justify-center px-7 py-5"
              style={{
                width: "212px",
                minHeight: "126px",
                background:
                  "linear-gradient(155deg, #c29b4d 0%, #997330 48%, #77551f 100%)",
                clipPath:
                  "polygon(18px 0%, calc(100% - 18px) 0%, 100% 18px, 100% calc(100% - 18px), calc(100% - 18px) 100%, 18px 100%, 0% calc(100% - 18px), 0% 18px)",
                boxShadow:
                  "0 18px 42px rgba(0,0,0,0.68), inset 0 1px 1px rgba(255,240,195,0.55), inset 0 -2px 6px rgba(45,28,8,0.6)",
              }}
            >
              {/* Inner engraved hairline border */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[6px]"
                style={{
                  border: "1px solid rgba(46, 30, 10, 0.45)",
                  clipPath:
                    "polygon(14px 0%, calc(100% - 14px) 0%, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0% calc(100% - 14px), 0% 14px)",
                }}
              />
              <img
                src={wrWordmarkCutout}
                alt="White Rabbit Los Angeles"
                className="w-[144px] h-auto select-none pointer-events-none"
                style={{
                  filter:
                    "brightness(0) saturate(100%) invert(14%) sepia(32%) saturate(780%) hue-rotate(15deg) brightness(85%) contrast(98%) drop-shadow(0 1px 0 rgba(255, 236, 185, 0.35))",
                }}
              />
            </div>

            {/* Deep emerald silk tassel hanging beneath plate */}
            <svg width="86" height="118" viewBox="0 0 86 118" aria-hidden="true" className="-mt-1">
              <defs>
                <linearGradient id="hj-tassel-emerald" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#071910" />
                  <stop offset="32%" stopColor="#16422c" />
                  <stop offset="55%" stopColor="#0f3120" />
                  <stop offset="100%" stopColor="#05130b" />
                </linearGradient>
              </defs>
              {/* Brass eyelet ring */}
              <circle cx="43" cy="8" r="5" fill="none" stroke="#c89f52" strokeWidth="2.5" />
              {/* Knot collar */}
              <ellipse cx="43" cy="21" rx="11" ry="8" fill="#133a26" stroke="#081c11" strokeWidth="1" />
              <rect x="31" y="27" width="24" height="6" rx="3" fill="#a88138" />
              {/* Silk fringe body */}
              <path
                d="M32,33 L54,33 L68,108 Q43,115 18,108 Z"
                fill="url(#hj-tassel-emerald)"
              />
              {/* Fine vertical silk threads */}
              <g stroke="rgba(224, 191, 124, 0.16)" strokeWidth="1">
                <line x1="36" y1="34" x2="26" y2="107" />
                <line x1="40" y1="34" x2="34" y2="109" />
                <line x1="43" y1="34" x2="43" y2="110" />
                <line x1="46" y1="34" x2="52" y2="109" />
                <line x1="50" y1="34" x2="60" y2="107" />
              </g>
            </svg>
          </div>

          <span
            className="mt-3 font-sans text-[10px] tracking-[0.34em] uppercase"
            style={{ color: "rgba(232, 206, 150, 0.78)" }}
          >
            Pull to Enter
          </span>
        </button>
      </div>
    </div>
  );
};
