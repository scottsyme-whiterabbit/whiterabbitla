import { useCallback, useEffect, useRef, useState } from "react";

const VIDEO = "/images/proposal-journey/realistic/wr-silver-cloche-reveal.mp4";
const STILL = "/images/proposal-journey/realistic/wr-silver-cloche-reveal-exact-logo.jpg";

export const ClocheIntro = ({ onEnter, forceOpen = false }: { onEnter: () => void; forceOpen?: boolean }) => {
  const [leaving, setLeaving] = useState(false);
  const triggered = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;

  const enter = useCallback(() => {
    if (triggered.current) return;
    triggered.current = true;
    setLeaving(true);
    videoRef.current?.pause();
    onEnterRef.current();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let blockedTimer: number | undefined;

    const fallback = window.setTimeout(enter, 4200);
    const onMotion = () => { if (motion.matches) enter(); };
    motion.addEventListener("change", onMotion);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        enter();
      } else if (e.key === "Tab" && !triggered.current) {
        e.preventDefault();
        dialogRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey, true);

    enterRef.current?.focus({ preventScroll: true });
    if (motion.matches) {
      enter();
    } else if (video) {
      video.muted = true;
      video.defaultMuted = true;
      const attempt = video.play();
      if (attempt) {
        attempt.catch(() => {
          if (!disposed && !triggered.current) blockedTimer = window.setTimeout(enter, 700);
        });
      }
    }

    return () => {
      disposed = true;
      window.clearTimeout(fallback);
      window.clearTimeout(blockedTimer);
      motion.removeEventListener("change", onMotion);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [enter]);

  useEffect(() => {
    if (forceOpen) enter();
  }, [forceOpen, enter]);

  const [removed, setRemoved] = useState(false);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setRemoved(true), 500);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  if (removed) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="hj-cloche"
      data-leaving={leaving ? "true" : "false"}
      role="dialog"
      aria-modal="true"
      aria-hidden={leaving || undefined}
      aria-label="Opening invitation"
      onClick={enter}
    >
      <img className="hj-cloche-ambient" src={STILL} alt="" aria-hidden="true" draggable={false} />
      <div className="hj-cloche-shade" aria-hidden="true" />
      <div className="hj-cloche-frame">
        <img className="hj-cloche-media" src={STILL} alt="" aria-hidden="true" width={834} height={1112} draggable={false} />
        <video
          ref={videoRef}
          className="hj-cloche-media"
          autoPlay
          muted
          playsInline
          preload="auto"
          poster={STILL}
          width={834}
          height={1112}
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
          src={VIDEO}
          onTimeUpdate={(e) => { if (e.currentTarget.currentTime >= 3.1) enter(); }}
          onEnded={enter}
          onError={enter}
        />
      </div>
      <button ref={enterRef} type="button" className="hj-cloche-enter" tabIndex={leaving ? -1 : 0}>
        Skip intro <span aria-hidden="true">/</span> Enter
      </button>
    </div>
  );
};
