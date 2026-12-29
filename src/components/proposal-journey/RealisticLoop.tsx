import { useEffect, useRef, useState } from "react";

const REALISTIC_BASE = "/images/proposal-journey/realistic";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return reduced;
}

/**
 * Looping 35mm film plate.
 * The matching still is always painted underneath, so it is the instant,
 * Low Power Mode, failed-autoplay, and reduced-motion fallback.
 */
export const RealisticLoop = ({
  video,
  still,
  eager = false,
  className = "",
  objectPosition = "center",
}: {
  video?: string;
  still: string;
  eager?: boolean;
  className?: string;
  objectPosition?: string;
}) => {
  const reduced = usePrefersReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const showVideo = Boolean(video) && !reduced;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !showVideo) return;
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    const tryPlay = () => {
      const attempt = el.play();
      if (attempt && typeof attempt.then === "function") {
        attempt.then(() => setPlaying(true)).catch(() => setPlaying(false));
      }
    };
    tryPlay();
    const onPlaying = () => setPlaying(true);
    el.addEventListener("playing", onPlaying);
    return () => el.removeEventListener("playing", onPlaying);
  }, [showVideo, video]);

  return (
    <div className={`hj-film ${className}`} aria-hidden="true">
      <img
        src={`${REALISTIC_BASE}/${still}`}
        alt=""
        width={1280}
        height={720}
        loading={eager ? "eager" : "lazy"}
        decoding={eager ? "sync" : "async"}
        draggable={false}
        className="hj-film-still"
        style={{ objectPosition }}
      />
      {showVideo && (
        <video
          ref={videoRef}
          className="hj-film-video"
          autoPlay
          muted
          loop
          playsInline
          poster={`${REALISTIC_BASE}/${still}`}
          preload={eager ? "auto" : "metadata"}
          disablePictureInPicture
          tabIndex={-1}
          style={{ objectPosition, opacity: playing ? 1 : 0 }}
        >
          <source src={`${REALISTIC_BASE}/${video}`} type="video/mp4" />
        </video>
      )}
    </div>
  );
};

export const EntranceHero = ({ children }: { children: React.ReactNode }) => (
  <div className="hj-entrance">
    <RealisticLoop
      video="01-entrance-loop.mp4"
      still="01-entrance-still.jpg"
      eager
      className="hj-entrance-media"
    />
    <div className="hj-entrance-scrim" aria-hidden="true" />
    <div className="hj-entrance-copy">{children}</div>
  </div>
);

export const FilmFoot = ({
  video,
  still,
  className = "",
  portrait = false,
}: {
  video?: string;
  still: string;
  className?: string;
  portrait?: boolean;
}) => (
  <div className={`hj-film-foot ${className}`}>
    {portrait ? (
      <>
        <img src={`${REALISTIC_BASE}/${still}`} alt="" aria-hidden="true" loading="lazy" decoding="async" className="hj-film-foot-ambient" />
        <div className="hj-film-foot-portrait">
          <RealisticLoop video={video} still={still} />
        </div>
      </>
    ) : (
      <RealisticLoop video={video} still={still} />
    )}
  </div>
);

const Hairline = () => (
  <svg className="hj-stationery-flourish" viewBox="0 0 120 18" fill="none" aria-hidden="true">
    <path d="M2 9h38" stroke="currentColor" strokeWidth="0.7" />
    <path d="M80 9h38" stroke="currentColor" strokeWidth="0.7" />
    <path d="M46 9c4-6 8-6 12 0-4 6-8 6-12 0Z" stroke="currentColor" strokeWidth="0.7" />
    <path d="M62 9c4-6 8-6 12 0-4 6-8 6-12 0Z" stroke="currentColor" strokeWidth="0.7" />
    <circle cx="60" cy="9" r="1.3" fill="currentColor" />
  </svg>
);

export const StationeryCorners = () => (
  <div className="hj-stationery-corners" aria-hidden="true">
    <span className="hj-stationery-corner hj-stationery-corner--tl" />
    <span className="hj-stationery-corner hj-stationery-corner--tr" />
    <span className="hj-stationery-corner hj-stationery-corner--bl" />
    <span className="hj-stationery-corner hj-stationery-corner--br" />
  </div>
);

export const StationeryAccent = ({ kind }: { kind: "bell" | "keys" | "seal" }) => (
  <div className="hj-stationery-accent" aria-hidden="true">
    <Hairline />
    {kind === "bell" && (
      <svg className="hj-stationery-mark" viewBox="0 0 64 48" fill="none">
        <path d="M32 8v4" stroke="currentColor" strokeWidth="1" />
        <path d="M18 30c0-10 6-16 14-16s14 6 14 16" stroke="currentColor" strokeWidth="1.1" />
        <path d="M14 32h36" stroke="currentColor" strokeWidth="1.1" />
        <path d="M22 36h20" stroke="currentColor" strokeWidth="0.8" />
        <circle cx="32" cy="7" r="2" stroke="currentColor" strokeWidth="0.9" />
        <path d="M30 38c0 2 4 2 4 0" stroke="currentColor" strokeWidth="0.8" />
      </svg>
    )}
    {kind === "keys" && (
      <svg className="hj-stationery-mark" viewBox="0 0 72 48" fill="none">
        <g stroke="currentColor" strokeWidth="1.05" strokeLinecap="round">
          <path d="M18 34 46 12" />
          <path d="M54 34 26 12" />
          <circle cx="16" cy="36" r="5.2" />
          <circle cx="56" cy="36" r="5.2" />
          <path d="M44 14.5h5" />
          <path d="M23 14.5h5" />
          <path d="M42 18.5h4" />
          <path d="M26 18.5h4" />
        </g>
      </svg>
    )}
    {kind === "seal" && (
      <svg className="hj-stationery-mark" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="11" stroke="currentColor" strokeWidth="0.9" />
        <circle cx="24" cy="24" r="7.5" stroke="currentColor" strokeWidth="0.6" />
        <path d="M24 18.5 26.2 23l4.8.4-3.6 3.2 1.1 4.7L24 28.8l-4.5 2.5 1.1-4.7-3.6-3.2 4.8-.4Z" stroke="currentColor" strokeWidth="0.7" />
      </svg>
    )}
    <Hairline />
  </div>
);
