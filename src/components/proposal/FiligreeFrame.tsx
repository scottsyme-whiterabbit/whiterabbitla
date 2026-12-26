import type { ReactNode } from "react";

// A delicate engraved frame for blocks sitting on dark forest green: fine gold
// hairline rules, a curling botanical scroll in each corner and a small leaf
// knot at the top centre. Drawn inline, on a transparent ground. Decorative only.

const CORNER = 72;

const Corner = ({ className, flip }: { className: string; flip: string }) => (
  <svg
    viewBox="0 0 72 72"
    width={CORNER}
    height={CORNER}
    fill="none"
    stroke="currentColor"
    strokeWidth="1"
    strokeLinecap="round"
    className={"absolute " + className}
    style={{ transform: flip }}
  >
    <path d="M3.5 72V20C3.5 10.9 10.9 3.5 20 3.5H72" opacity="0.8" />
    <path d="M9.5 72V36M36 9.5H72" opacity="0.4" />
    <path d="M9.5 36c0-10 5-15.500 11-15.500 4.600 0 7.600 3.300 7.600 7 0 3.300-2.400 5.500-5.100 5.500-2.300 0-3.800-1.500-3.800-3.400" opacity="0.85" />
    <path d="M36 9.5c-10 0-15.500 5-15.500 11 0 4.600 3.300 7.600 7 7.600 3.300 0 5.500-2.400 5.500-5.100 0-2.300-1.500-3.800-3.400-3.800" opacity="0.85" />
    <path d="M11 11c6.500 1.200 11.500 4.800 14 10.500-5.700-2.500-9.300-7.500-10.500-14Z" fill="currentColor" stroke="none" opacity="0.45" transform="translate(-1.500 2.500)" />
    <path d="M30 30c5.500 0.800 10 3.800 13 9M30 30c0.800 5.500 3.800 10 9 13" opacity="0.6" />
    <path d="M43 39c2.200-0.600 3.800 0.400 4.200 2.200M39 43c-0.600 2.200 0.400 3.800 2.200 4.200" opacity="0.6" />
    <circle cx="48.500" cy="43.500" r="1" fill="currentColor" stroke="none" opacity="0.7" />
    <circle cx="43.500" cy="48.500" r="1" fill="currentColor" stroke="none" opacity="0.7" />
  </svg>
);

interface FiligreeFrameProps {
  children: ReactNode;
  className?: string;
}

const FiligreeFrame = ({ children, className = "" }: FiligreeFrameProps) => (
  <div className={"relative " + className}>
    <span aria-hidden="true" className="pointer-events-none absolute inset-2 text-gold">
      <Corner className="top-0 left-0" flip="none" />
      <Corner className="top-0 right-0" flip="scaleX(-1)" />
      <Corner className="bottom-0 left-0" flip="scaleY(-1)" />
      <Corner className="bottom-0 right-0" flip="scale(-1,-1)" />
      {/* Outer hairline rules between the corners; the top rule parts around the knot. */}
      <span className="absolute top-[3px] left-[72px] right-[calc(50%+30px)] h-px bg-gold/70" />
      <span className="absolute top-[3px] right-[72px] left-[calc(50%+30px)] h-px bg-gold/70" />
      <span className="absolute bottom-[3px] left-[72px] right-[72px] h-px bg-gold/70" />
      <span className="absolute left-[3px] top-[72px] bottom-[72px] w-px bg-gold/70" />
      <span className="absolute right-[3px] top-[72px] bottom-[72px] w-px bg-gold/70" />
      {/* Inner hairline rules, fainter. */}
      <span className="absolute top-[9px] left-[72px] right-[72px] h-px bg-gold/25" />
      <span className="absolute bottom-[9px] left-[72px] right-[72px] h-px bg-gold/25" />
      <span className="absolute left-[9px] top-[72px] bottom-[72px] w-px bg-gold/25" />
      <span className="absolute right-[9px] top-[72px] bottom-[72px] w-px bg-gold/25" />
      {/* Leaf and scroll knot, centred on the top rule. */}
      <svg
        viewBox="0 0 64 20"
        width="64"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        className="absolute left-1/2 -top-[6.5px] -translate-x-1/2"
      >
        <path d="M32 4.500l4.500 5.500-4.500 5.500-4.500-5.500z" opacity="0.9" />
        <path d="M32 7.800l1.800 2.200-1.800 2.200-1.800-2.200z" fill="currentColor" stroke="none" opacity="0.7" />
        <path d="M27.500 10c-4.500-5.500-11-5.800-14-2.200-2.200 2.700-0.400 6 2.600 6 2 0 3.200-1.400 3-3" opacity="0.85" />
        <path d="M36.500 10c4.500-5.500 11-5.800 14-2.200 2.200 2.700 0.400 6-2.600 6-2 0-3.200-1.400-3-3" opacity="0.85" />
        <path d="M11.500 10H2M52.500 10H62" opacity="0.7" />
      </svg>
    </span>
    <div className="relative">{children}</div>
  </div>
);

export default FiligreeFrame;
