import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

// Fountain-pen signature draw-on for Scott's handwritten signature image on the
// closing "With Compliments" card. When the signature scrolls into view (once),
// a soft, slightly slanted nib edge sweeps left to right, laying the ink down as
// if written by hand, then the ink settles from a touch warm and light to its
// final forest-green depth. Reduced motion shows the finished signature at once.

interface SignatureRevealProps extends ImgHTMLAttributes<HTMLImageElement> {
  durationMs?: number;
}

const SignatureReveal = ({ durationMs = 1800, className = "", style, ...img }: SignatureRevealProps) => {
  const ref = useRef<HTMLImageElement>(null);
  const [written, setWritten] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      setWritten(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setWritten(true);
          io.disconnect();
        }
      },
      { threshold: 0.6, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <img
      {...img}
      ref={ref}
      className={"wr-signature " + (written ? "is-written " : "") + className}
      style={{ ...style, ["--wr-signature-ms" as string]: durationMs + "ms" }}
      data-signature-reveal={written ? "written" : "waiting"}
    />
  );
};

export default SignatureReveal;
