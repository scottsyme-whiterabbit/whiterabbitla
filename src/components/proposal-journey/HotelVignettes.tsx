import React from "react";

const LAYER_BASE = "/images/proposal-journey/layers";

/**
 * Reusable painted production layer renderer:
 * Serves optimized WebP with automatic PNG fallback, lazy-loaded below the fold.
 */
export const PaintedLayer = ({
  path,
  alt = "",
  eager = false,
  className = "",
  style,
}: {
  /** Relative layer path without extension, e.g. "03-lobby/base-vignette" */
  path: string;
  alt?: string;
  eager?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) => (
  <picture className="contents">
    <source srcSet={`${LAYER_BASE}/${path}.webp`} type="image/webp" />
    <img
      src={`${LAYER_BASE}/${path}.png`}
      alt={alt}
      aria-hidden={alt === "" ? true : undefined}
      loading={eager ? "eager" : "lazy"}
      decoding={eager ? "sync" : "async"}
      draggable={false}
      className={`select-none pointer-events-none ${className}`}
      style={style}
    />
  </picture>
);

/* ============================================================================
   Room 02 — Valet Arch: Painted Garden Arch + Swaying Laurel Trees + Curtains
   ============================================================================ */
export const ValetArchHeroFrame = ({ children }: { children: React.ReactNode }) => (
  <div className="relative w-full hj-wall-stone flex items-center justify-center overflow-hidden lg:py-6">
    {/* Subtle warm-to-emerald ambient edge vignette on wide desktop limestone bleed */}
    <div
      aria-hidden="true"
      className="hidden lg:block pointer-events-none absolute inset-0 z-10"
      style={{
        background:
          "radial-gradient(ellipse 58% 72% at 50% 50%, transparent 45%, rgba(10, 26, 17, 0.58) 100%)",
      }}
    />

    {/* Central 9:16 painted limestone garden arch stage (matches 02-valet-arch.jpg on both mobile & desktop) */}
    <div className="relative z-20 w-full max-w-[540px] lg:max-w-[560px] aspect-[9/16] mx-auto overflow-hidden lg:shadow-[0_28px_90px_rgba(0,0,0,0.58)]">
      {/* z:10 — Carved limestone garden arch & blank parchment panel */}
      <PaintedLayer
        path="02-valet-arch/base-arch"
        eager
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* z:15 — Live HTML Hero Invitation Text centered inside carved arch opening (x:26%..74%, y:38%..80%) */}
      <div
        className="absolute z-[15] flex flex-col items-center justify-center text-center px-3 sm:px-5"
        style={{
          left: "21%",
          right: "21%",
          top: "33%",
          bottom: "20%",
        }}
      >
        {children}
      </div>

      {/* z:20 — Swaying painted laurel trees */}
      <PaintedLayer
        path="02-valet-arch/tree-left"
        eager
        className="hj-anim-tree-left absolute z-20 h-auto"
        style={{ left: "2.8%", top: "55.9%", width: "28.9%" }}
      />
      <PaintedLayer
        path="02-valet-arch/tree-right"
        eager
        className="hj-anim-tree-right absolute z-20 h-auto"
        style={{ left: "68.3%", top: "54.7%", width: "28.9%" }}
      />

      {/* z:30 — Parted emerald velvet curtains & swagged valance framing the arch */}
      <PaintedLayer
        path="02-valet-arch/curtain-left"
        eager
        className="absolute z-30 top-0 left-0 h-full object-cover object-right"
        style={{ width: "29.9%" }}
      />
      <PaintedLayer
        path="02-valet-arch/curtain-right"
        eager
        className="absolute z-30 top-0 right-0 h-full object-cover object-left"
        style={{ width: "29.9%" }}
      />
      <PaintedLayer
        path="02-valet-arch/curtain-valance"
        eager
        className="absolute z-[35] top-0 left-0 w-full h-auto"
      />
    </div>
  </div>
);

/* ============================================================================
   Room 03 — The Lobby: Concierge Desk + Swaying Key Tassel
   ============================================================================ */
export const LobbyDeskVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[440px] ${className}`}
    style={{ aspectRatio: "1014 / 780" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="03-lobby/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
    <PaintedLayer
      path="03-lobby/key-tassel"
      className="hj-anim-sway absolute z-20 h-auto"
      style={{
        left: "31.2%",
        top: "46.8%",
        width: "9.4%",
        transformOrigin: "55% 6%",
        animationDuration: "4200ms",
      }}
    />
  </div>
);

/* ============================================================================
   Room 04 — The Bar: Painted Gouache Timeline Icons + Bar Vignette w/ Lamp Glow
   ============================================================================ */
export type TimelineIconKind = "watch" | "champagne" | "coupe" | "bell" | "candelabra";

const TIMELINE_ICON_PATHS: Record<TimelineIconKind, string> = {
  watch: "04-bar/icon-pocket-watch",
  champagne: "04-bar/icon-champagne-bucket",
  coupe: "04-bar/icon-coupe",
  bell: "04-bar/icon-desk-bell",
  candelabra: "04-bar/icon-candelabra",
};

const TIMELINE_ORDER: TimelineIconKind[] = ["watch", "coupe", "candelabra", "champagne", "bell"];

export const TimelineIcon = ({
  index,
  kind,
}: {
  index?: number;
  kind?: TimelineIconKind;
}) => {
  const resolved: TimelineIconKind =
    kind ?? TIMELINE_ORDER[((index ?? 0) % TIMELINE_ORDER.length + TIMELINE_ORDER.length) % TIMELINE_ORDER.length];
  return (
    <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center" aria-hidden="true">
      <PaintedLayer
        path={TIMELINE_ICON_PATHS[resolved]}
        className="max-w-full max-h-full w-auto h-auto object-contain"
      />
    </div>
  );
};

export const BarVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[440px] ${className}`}
    style={{ aspectRatio: "956 / 684" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="04-bar/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
    <PaintedLayer
      path="04-bar/lamp-glow"
      className="hj-anim-glow absolute z-20 h-auto mix-blend-screen"
      style={{
        left: "18%",
        top: "14.5%",
        width: "24%",
        animationDuration: "3800ms",
      }}
    />
  </div>
);

/* ============================================================================
   Room 05 — The Gallery: Beverly Hills Hotel Tropical Greenery & Balustrade
   ============================================================================ */
export const GalleryGreeneryVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[480px] ${className}`}
    style={{ aspectRatio: "992 / 768" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="05-gallery/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
  </div>
);

/* ============================================================================
   Room 06 — The Ballroom: Painted Chandelier w/ Flicker + Champagne Table w/ Smoke
   ============================================================================ */
export const BallroomChandelier = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-[62%] max-w-[330px] -mb-14 sm:-mb-16 z-20 pointer-events-none ${className}`}
    style={{ aspectRatio: "825 / 804" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="06-ballroom/chandelier-base"
      className="relative z-20 w-full h-full object-contain"
    />
    <PaintedLayer
      path="06-ballroom/chandelier-glow"
      className="hj-anim-flicker absolute inset-0 z-[25] w-full h-full object-contain mix-blend-screen"
    />
  </div>
);

export const BallroomTableVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`hj-ballroom-table relative mx-auto w-full max-w-[400px] mt-10 ${className}`}
    style={{ aspectRatio: "780 / 532" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="06-ballroom/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
    <PaintedLayer
      path="06-ballroom/lamp-glow"
      className="hj-anim-glow absolute z-[15] h-auto mix-blend-screen"
      style={{
        left: "14%",
        top: "28%",
        width: "26%",
        animationDuration: "3600ms",
      }}
    />
    {[0, 1].map((layer) => (
      <PaintedLayer
        key={layer}
        path="06-ballroom/cigar-smoke"
        className={`hj-anim-smoke hj-cigar-smoke absolute z-[18] block h-auto${layer === 1 ? " hj-cigar-smoke--secondary" : ""}`}
        style={{
          left: "40.82%",
          top: "-24.44%",
          width: "20%",
        }}
      />
    ))}
  </div>
);

/* ============================================================================
   Room 07 — The Lounge: Painted WR Monogram + Velvet Club Chair w/ Lamp Glow
   ============================================================================ */
export const LoungeMonogramCrest = () => (
  <div className="mx-auto mb-3 w-12 sm:w-14 flex items-center justify-center" aria-hidden="true">
    <PaintedLayer
      path="07-lounge-reviews/card-monogram-wr"
      className="w-full h-auto object-contain"
    />
  </div>
);

export const LoungeChairVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[390px] ${className}`}
    style={{ aspectRatio: "804 / 616" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="07-lounge-reviews/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
    <PaintedLayer
      path="07-lounge-reviews/lamp-glow"
      className="hj-anim-glow absolute z-20 h-auto mix-blend-screen"
      style={{
        left: "2%",
        top: "-2%",
        width: "44%",
        animationDuration: "4000ms",
      }}
    />
  </div>
);

/* ============================================================================
   Room 08 — The Suites: Gold Bellhop Luggage Trolley
   ============================================================================ */
export const SuitesTrolleyVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[380px] ${className}`}
    style={{ aspectRatio: "910 / 1012" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="08-suites-packages/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
  </div>
);

/* ============================================================================
   Room 09 — Your Setup: Painted Brushed-Gold Frames around Real Setup Photos
   ============================================================================ */
export const SetupArchFrame = ({
  photoSrc,
  photoAlt,
}: {
  photoSrc: string;
  photoAlt: string;
}) => (
  <div
    className="relative mx-auto w-full max-w-[320px] sm:max-w-[350px]"
    style={{ aspectRatio: "812 / 1328" }}
  >
    {/* Real setup-table.webp positioned behind the painted arched frame */}
    <div
      className="absolute z-10 overflow-hidden bg-[#18120c]"
      style={{
        left: "3%",
        right: "3%",
        top: "1.8%",
        bottom: "2.2%",
        borderRadius: "50% 50% 4px 4px / 30% 30% 4px 4px",
      }}
    >
      <img
        src={photoSrc}
        alt={photoAlt}
        loading="lazy"
        className="w-full h-full object-cover"
      />
    </div>
    {/* Painted brushed-gold arched molding frame */}
    <PaintedLayer
      path="09-your-setup/arch-frame-table"
      className="absolute inset-0 z-20 w-full h-full object-fill"
    />
  </div>
);

export const SetupRectFrame = ({
  photoSrc,
  photoAlt,
}: {
  photoSrc: string;
  photoAlt: string;
}) => (
  <div
    className="relative mx-auto w-full max-w-[420px]"
    style={{ aspectRatio: "902 / 640" }}
  >
    {/* Real setup-stage.webp positioned behind the painted rectangular frame */}
    <div
      className="absolute z-10 overflow-hidden bg-[#18120c]"
      style={{
        left: "2.8%",
        right: "2.8%",
        top: "3.8%",
        bottom: "3.8%",
      }}
    >
      <img
        src={photoSrc}
        alt={photoAlt}
        loading="lazy"
        className="w-full h-full object-cover"
      />
    </div>
    {/* Painted brushed-gold rectangular molding frame */}
    <PaintedLayer
      path="09-your-setup/rect-frame-stage"
      className="absolute inset-0 z-20 w-full h-full object-fill"
    />
  </div>
);

/* ============================================================================
   Room 10 — The Concierge: Baroque Corner Ornaments + Leather Blotter w/ Tassel
   ============================================================================ */
export const ConciergeCornerOrnaments = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
    <PaintedLayer
      path="10-concierge/corner-ornament"
      className="absolute top-1.5 left-1.5 w-[72px] sm:w-[96px] h-auto"
    />
    <PaintedLayer
      path="10-concierge/corner-ornament"
      className="absolute top-1.5 right-1.5 w-[72px] sm:w-[96px] h-auto"
      style={{ transform: "scaleX(-1)" }}
    />
    <PaintedLayer
      path="10-concierge/corner-ornament"
      className="absolute bottom-1.5 left-1.5 w-[72px] sm:w-[96px] h-auto"
      style={{ transform: "scaleY(-1)" }}
    />
    <PaintedLayer
      path="10-concierge/corner-ornament"
      className="absolute bottom-1.5 right-1.5 w-[72px] sm:w-[96px] h-auto"
      style={{ transform: "scale(-1, -1)" }}
    />
  </div>
);

export const ConciergeBlotterVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[390px] ${className}`}
    style={{ aspectRatio: "828 / 494" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="10-concierge/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
    <PaintedLayer
      path="10-concierge/key-tassel"
      className="hj-anim-sway absolute z-20 h-auto"
      style={{
        left: "80.5%",
        top: "58.2%",
        width: "17.5%",
        transformOrigin: "18% 12%",
        animationDuration: "4400ms",
      }}
    />
  </div>
);

/* ============================================================================
   Room 11 — Back of House: Walnut Key Rack + Swaying Door Hanger
   ============================================================================ */
export const BackOfHouseKeyRackVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[460px] mb-5 ${className}`}
    style={{ aspectRatio: "1152 / 663" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="11-back-of-house/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
    <PaintedLayer
      path="11-back-of-house/door-hanger"
      className="hj-anim-sway absolute z-20 h-auto"
      style={{
        left: "18.8%",
        top: "14.5%",
        width: "19.2%",
        transformOrigin: "50% 13%",
        animationDuration: "4800ms",
      }}
    />
  </div>
);

/* ============================================================================
   Room 12 — Housekeeping: Painted Brass Eyelet + Turndown Tray Vignette
   ============================================================================ */
export const HousekeepingBrassEyelet = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute top-3.5 left-1/2 -translate-x-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8"
  >
    <PaintedLayer
      path="12-housekeeping-faq/brass-eyelet"
      className="w-full h-full object-contain"
    />
  </div>
);

export const HousekeepingTurndownVignette = ({ className = "" }: { className?: string }) => (
  <div
    className={`relative mx-auto w-full max-w-[360px] ${className}`}
    style={{ aspectRatio: "748 / 484" }}
    aria-hidden="true"
  >
    <PaintedLayer
      path="12-housekeeping-faq/base-vignette"
      className="relative z-10 w-full h-full object-contain"
    />
  </div>
);

/* ============================================================================
   Room 13 — The Game Room: Casino Table + Perspective-Spinning Roulette + Dice
   ============================================================================ */
export const GameRoomCasinoVignette = ({
  tumbled,
  entered,
  className = "",
}: {
  tumbled?: boolean;
  entered?: boolean;
  className?: string;
}) => {
  const isTumbled = Boolean(tumbled ?? entered);
  return (
    <div
      className={`hj-game-vignette relative mx-auto w-full max-w-[460px] mt-4 ${className}`}
      style={{ aspectRatio: "1152 / 778" }}
      aria-hidden="true"
    >
      <PaintedLayer
        path="13-game-room-reservation/base-vignette"
        className="relative z-10 block w-full h-full object-contain"
      />

      {/* Manifest spec: parent scaleY(0.56) positioned inside empty walnut bowl rim; child spins 0->360deg */}
      <div
        className="hj-roulette-perspective absolute z-20 pointer-events-none"
        style={{
          left: "3.993%",
          top: "-6.427%",
          width: "54.167%",
          aspectRatio: "1 / 1",
          transform: "scaleY(0.56)",
          transformOrigin: "50% 50%",
        }}
      >
        <PaintedLayer
          path="13-game-room-reservation/roulette-wheel"
          className="hj-anim-roulette hj-roulette-image block w-full h-full object-contain"
        />
      </div>

      {/* Painted dice — tumble once when scrolled into view */}
      <PaintedLayer
        path="13-game-room-reservation/die-1"
        className={`absolute z-30 h-auto ${isTumbled ? "hj-anim-dice-1" : "opacity-0"}`}
        style={{ left: "62%", top: "-6.5%", width: "12.2%" }}
      />
      <PaintedLayer
        path="13-game-room-reservation/die-2"
        className={`absolute z-30 h-auto ${isTumbled ? "hj-anim-dice-2" : "opacity-0"}`}
        style={{ left: "70.5%", top: "4%", width: "12.8%" }}
      />
    </div>
  );
};
