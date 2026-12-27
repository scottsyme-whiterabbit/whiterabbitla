import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// Fountain-pen ink write-in. The words are laid down left to right behind a
// soft, slightly slanted nib edge, as if written with a pen, then rest.
// Decorative motion only: the text itself is always in the DOM for readers.
// Reduced motion shows the finished words straight away.

interface InkWriteInProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** When set, the write-in starts as soon as this turns true. Otherwise it starts when the words scroll into view. */
  active?: boolean;
  delayMs?: number;
  durationMs?: number;
}

const InkWriteIn = ({ children, className = "", style, active, delayMs = 0, durationMs = 1700 }: InkWriteInProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [written, setWritten] = useState(false);
  const controlled = active !== undefined;

  useEffect(() => {
    if (!controlled) return;
    if (!active) return;
    const t = window.setTimeout(() => setWritten(true), delayMs);
    return () => window.clearTimeout(t);
  }, [controlled, active, delayMs]);

  useEffect(() => {
    if (controlled) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setWritten(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          window.setTimeout(() => setWritten(true), delayMs);
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [controlled, delayMs]);

  return (
    <span
      ref={ref}
      className={"wr-ink " + (written ? "is-written " : "") + className}
      style={{ ...style, ["--wr-ink-ms" as string]: durationMs + "ms" }}
    >
      {children}
    </span>
  );
};

export default InkWriteIn;
