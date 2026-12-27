import { useEffect, useRef, useState, type ReactNode } from "react";

// A fine-line antique-gold engraved elevator dial, drawn as an open Century
// Library sketch directly on the dark forest green: a double hairline arch
// with delicate engraved ticks, crisp Roman floor numerals with their offering
// names, a slender engraved needle that sweeps from floor to floor with the
// scroll, and a quiet engraved baseline carrying the active accommodation in
// tracked small caps. No metallic fill, no shadow, no lamps. Decorative only.

export interface ElevatorStation {
  /** Large engraved mark on the dial: an hour ("6:30 PM") or a floor ("I"). */
  time: string;
  desc?: string;
  /** Optional small engraved lines beneath the mark, e.g. a package name. */
  lines?: string[];
  /** Text shown in the baseline readout; defaults to the mark. */
  readout?: string;
}

interface HotelElevatorDialProps {
  items: ElevatorStation[];
  /** Engraved caption above the baseline readout. */
  caption?: string;
  /** Packages mode: progress follows the scroll through the offering section. */
  mode?: "itinerary" | "offering";
}

const CX = 320;
const CY = 318;
const SPREAD = 70; // degrees either side of centre for the floor stations

const GOLD = "#C9A962";
const GOLD_LIGHT = "#D9C084";
const SERIF = "'Ogg', 'Cormorant Garamond', Georgia, serif";
const SANS = "'Montserrat', sans-serif";

const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
};

const arcPath = (from: number, to: number, r: number) => {
  const a = polar(from, r);
  const b = polar(to, r);
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
};

const splitTime = (t: string) => {
  const m = t.trim().match(/^(\S+)\s*(.*)$/);
  return { clock: m?.[1] ?? t, suffix: (m?.[2] ?? "").toUpperCase() };
};

const f = (v: number) => v.toFixed(2);

const HotelElevatorDial = ({ items, caption = "THE EVENING", mode = "itinerary" }: HotelElevatorDialProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const labelRefs = useRef<(SVGGElement | null)[]>([]);
  const readoutRef = useRef<SVGTextElement>(null);
  const [active, setActive] = useState(0);

  const n = Math.max(1, items.length);
  const angleFor = (i: number) => (n === 1 ? 0 : -SPREAD + (2 * SPREAD * i) / (n - 1));

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const section = (root.closest(mode === "offering" ? "[data-offering]" : "[data-itinerary-card]") as HTMLElement | null) ?? root;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    let target = 0;
    let current = 0;
    let raf: number | null = null;
    let lastActive = -1;

    const measure = () => {
      const beats = Array.from(section.querySelectorAll<HTMLElement>("[data-itinerary-beat]"));
      const vh = window.innerHeight;
      if (mode === "offering") {
        // Packages sit side by side on desktop, so the needle follows the
        // scroll through the whole section: it starts on the first floor as
        // the dial comes into view and reaches the last floor as the package
        // cards come to rest beneath it.
        const cards = Array.from(section.querySelectorAll<HTMLElement>("[data-offering-grid] > *"));
        const secTop = section.getBoundingClientRect().top + window.scrollY;
        const start = secTop - vh * 0.3;
        const lastCard = cards.length ? cards[cards.length - 1].getBoundingClientRect() : section.getBoundingClientRect();
        const end = lastCard.bottom + window.scrollY - vh + 40;
        const t = Math.max(0, Math.min(1, (window.scrollY - start) / Math.max(1, end - start)));
        target = t * Math.max(0, items.length - 1);
        kick();
        return;
      }
      const crown = root.closest(".wr-elevator-crown") as HTMLElement | null;
      const crownH = crown ? crown.getBoundingClientRect().height : 0;
      const cardTop = section.getBoundingClientRect().top + window.scrollY;
      const start = cardTop - vh * 0.35;
      const last = beats.length ? beats[beats.length - 1].getBoundingClientRect() : null;
      const end = last ? last.top + window.scrollY - crownH - (vh - crownH) * 0.38 : start + 1;
      const t = Math.max(0, Math.min(1, (window.scrollY - start) / Math.max(1, end - start)));
      target = t * Math.max(0, beats.length - 1);
      kick();
    };

    const render = () => {
      const p = Math.max(0, Math.min(n - 1, current));
      const i = Math.min(n - 2, Math.floor(p));
      const a0 = angleFor(Math.max(0, i));
      const a1 = angleFor(Math.min(n - 1, Math.max(0, i) + 1));
      const angle = n === 1 ? 0 : a0 + (a1 - a0) * (p - Math.max(0, i));
      needleRef.current?.setAttribute("transform", `rotate(${angle.toFixed(3)} ${CX} ${CY})`);
      root.dataset.elevatorProgress = p.toFixed(3);

      const nearest = Math.round(p);
      if (nearest !== lastActive) {
        lastActive = nearest;
        setActive(nearest);
        labelRefs.current.forEach((el, k) => el && (el.style.opacity = k === nearest ? "1" : "0.66"));
        if (readoutRef.current) readoutRef.current.textContent = (items[nearest]?.readout ?? items[nearest]?.time ?? "").toUpperCase();
      }
    };

    const tick = () => {
      const ease = reduced ? 1 : 0.14;
      current += (target - current) * ease;
      if (Math.abs(target - current) < 0.0008) current = target;
      render();
      raf = current === target ? null : requestAnimationFrame(tick);
    };

    const kick = () => {
      if (raf === null) raf = requestAnimationFrame(tick);
    };

    measure();
    current = target;
    render();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    ro.observe(section);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      ro.disconnect();
      if (raf !== null) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, mode]);

  // Delicate engraved ticks between the two hairline arcs, every 3 degrees,
  // with a slightly longer stroke every 15 degrees.
  const ticks: ReactNode[] = [];
  for (let a = -87; a <= 87.01; a += 3) {
    const major = Math.round(a) % 15 === 0;
    const o = polar(a, 283);
    const inn = polar(a, major ? 270 : 275);
    ticks.push(
      <line key={a} x1={f(o.x)} y1={f(o.y)} x2={f(inn.x)} y2={f(inn.y)} strokeWidth={major ? 1.1 : 0.7} opacity={major ? 0.85 : 0.55} />,
    );
  }

  const left = CX - 292;
  const right = CX + 292;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-elevator-header
      data-elevator-style="engraved-sketch"
      data-elevator-active={items[active]?.time ?? ""}
      className="wr-elevator wr-elevator-sketch relative mx-auto w-full max-w-[21rem] sm:max-w-[25rem] md:max-w-[30rem] select-none pointer-events-none"
    >
      <svg viewBox="0 0 640 432" className="block w-full h-auto overflow-visible" fill="none">
        <g fill="none" stroke={GOLD} strokeLinecap="round" strokeLinejoin="round">
          {/* Crest: a small engraved cartouche with fine scroll flourishes at the crown of the arch */}
          <g strokeWidth="1">
            <path d={`M ${CX} 2 C ${CX - 7} 8, ${CX - 9} 12, ${CX - 9} 16 C ${CX - 9} 20, ${CX - 5} 24, ${CX} 28 C ${CX + 5} 24, ${CX + 9} 20, ${CX + 9} 16 C ${CX + 9} 12, ${CX + 7} 8, ${CX} 2 Z`} />
            <circle cx={CX} cy="15" r="1.8" fill={GOLD_LIGHT} stroke="none" />
            <path d={`M ${CX - 14} 17 C ${CX - 30} 8, ${CX - 46} 10, ${CX - 54} 18 C ${CX - 60} 24, ${CX - 54} 30, ${CX - 48} 26 C ${CX - 44} 23, ${CX - 48} 18, ${CX - 52} 21`} />
            <path d={`M ${CX + 14} 17 C ${CX + 30} 8, ${CX + 46} 10, ${CX + 54} 18 C ${CX + 60} 24, ${CX + 54} 30, ${CX + 48} 26 C ${CX + 44} 23, ${CX + 48} 18, ${CX + 52} 21`} />
            <path d={`M ${CX - 58} 14 C ${CX - 70} 12, ${CX - 80} 18, ${CX - 86} 26`} strokeWidth="0.7" opacity="0.7" />
            <path d={`M ${CX + 58} 14 C ${CX + 70} 12, ${CX + 80} 18, ${CX + 86} 26`} strokeWidth="0.7" opacity="0.7" />
          </g>

          {/* Double hairline semicircular arch */}
          <path d={arcPath(-90, 90, 292)} strokeWidth="1.3" />
          <path d={arcPath(-90, 90, 284)} strokeWidth="0.7" opacity="0.7" />
          {/* Inner hairline beneath the ticks */}
          <path d={arcPath(-88, 88, 264)} strokeWidth="0.6" opacity="0.5" />

          <g stroke={GOLD}>{ticks}</g>

          {/* Short engraved feet where the arch meets the baseline */}
          <path d={`M ${left} ${CY} L ${left} ${CY + 12} M ${left + 8} ${CY} L ${left + 8} ${CY + 12}`} strokeWidth="1" />
          <path d={`M ${right} ${CY} L ${right} ${CY + 12} M ${right - 8} ${CY} L ${right - 8} ${CY + 12}`} strokeWidth="1" />

          {/* Corner scroll flourishes at the feet of the arch */}
          {[
            { x: left + 22, sx: 1 },
            { x: right - 22, sx: -1 },
          ].map((c) => (
            <g key={c.x} transform={`translate(${c.x} ${CY - 14}) scale(${c.sx} 1)`} strokeWidth="0.9" opacity="0.9">
              <path d="M 0 0 C 12 2, 20 10, 17 20 C 15 27, 6 28, 4 22 C 2 17, 8 13, 12 17" />
              <path d="M 0 0 C 3 11, 0 20, -8 26" strokeWidth="0.7" opacity="0.75" />
              <path d="M 6 7 C 15 5, 24 -1, 27 -9" strokeWidth="0.7" opacity="0.75" />
            </g>
          ))}
        </g>

        {/* Floor stations: a fine marker tick, the Roman numeral and the offering name */}
        {items.map((it, k) => {
          const a = angleFor(k);
          const tickO = polar(a, 262);
          const tickI = polar(a, 248);
          const lab = polar(a, 206);
          const { clock, suffix } = splitTime(it.time);
          const lines = it.lines ?? (suffix ? [suffix] : []);
          return (
            <g key={k}>
              <line x1={f(tickO.x)} y1={f(tickO.y)} x2={f(tickI.x)} y2={f(tickI.y)} stroke={GOLD_LIGHT} strokeWidth="1.4" strokeLinecap="round" />
              <g ref={(el) => { labelRefs.current[k] = el; }} style={{ opacity: k === 0 ? 1 : 0.66, transition: "opacity 400ms" }}>
                <text
                  x={f(lab.x)}
                  y={f(lab.y + 6)}
                  textAnchor="middle"
                  fontFamily={SERIF}
                  fontSize="40"
                  letterSpacing="1.5"
                  fill={GOLD_LIGHT}
                >
                  {clock}
                </text>
                {lines.map((ln, j) => (
                  <text
                    key={j}
                    x={f(lab.x)}
                    y={f(lab.y + 30 + j * 16)}
                    textAnchor="middle"
                    fontFamily={SANS}
                    fontSize="12.5"
                    letterSpacing="2.4"
                    fill={GOLD}
                  >
                    {ln.toUpperCase()}
                  </text>
                ))}
              </g>
            </g>
          );
        })}

        {/* Fine-line engraved needle: a slender outlined pointer with a small open counterweight */}
        <g ref={needleRef} transform={`rotate(${angleFor(0)} ${CX} ${CY})`} fill="none" stroke={GOLD_LIGHT} strokeLinejoin="round" strokeLinecap="round">
          <path
            d={`M ${CX - 3.2} ${CY - 12} L ${CX - 1} ${CY - 150} L ${CX} ${CY - 166} L ${CX + 1} ${CY - 150} L ${CX + 3.2} ${CY - 12} Z`}
            strokeWidth="1.2"
          />
          <path d={`M ${CX} ${CY - 156} L ${CX} ${CY - 30}`} strokeWidth="0.5" opacity="0.6" />
          <path d={`M ${CX - 2.4} ${CY + 10} L ${CX} ${CY + 30} L ${CX + 2.4} ${CY + 10} Z`} strokeWidth="1" />
        </g>
        {/* Engraved hub */}
        <circle cx={CX} cy={CY} r="9" fill="none" stroke={GOLD_LIGHT} strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="4.5" fill="none" stroke={GOLD} strokeWidth="0.7" opacity="0.8" />
        <circle cx={CX} cy={CY} r="1.4" fill={GOLD_LIGHT} />

        {/* Engraved baseline: double hairline with a small centre diamond */}
        <g fill="none" stroke={GOLD} strokeLinecap="round">
          <path d={`M ${left - 14} ${CY + 12} L ${CX - 14} ${CY + 12} M ${CX + 14} ${CY + 12} L ${right + 14} ${CY + 12}`} strokeWidth="1.1" />
          <path d={`M ${left + 4} ${CY + 18} L ${CX - 22} ${CY + 18} M ${CX + 22} ${CY + 18} L ${right - 4} ${CY + 18}`} strokeWidth="0.6" opacity="0.6" />
          <path d={`M ${CX} ${CY + 8} L ${CX + 6} ${CY + 15} L ${CX} ${CY + 22} L ${CX - 6} ${CY + 15} Z`} strokeWidth="0.9" />
          <path d={`M ${left - 14} ${CY + 12} C ${left - 24} ${CY + 12}, ${left - 28} ${CY + 6}, ${left - 24} ${CY + 2}`} strokeWidth="0.7" opacity="0.75" />
          <path d={`M ${right + 14} ${CY + 12} C ${right + 24} ${CY + 12}, ${right + 28} ${CY + 6}, ${right + 24} ${CY + 2}`} strokeWidth="0.7" opacity="0.75" />
        </g>

        {/* Caption and active accommodation, tracked small caps */}
        <text
          x={CX}
          y={CY + 50}
          textAnchor="middle"
          fontFamily={SANS}
          fontSize="11"
          letterSpacing="4.6"
          fill={GOLD}
          opacity="0.85"
        >
          {caption}
        </text>
        <text
          ref={readoutRef}
          x={CX}
          y={CY + 84}
          textAnchor="middle"
          fontFamily={SERIF}
          fontSize="25"
          letterSpacing="3.2"
          fill={GOLD_LIGHT}
          style={{ fontVariant: "small-caps" }}
        >
          {(items[0]?.readout ?? items[0]?.time ?? "").toUpperCase()}
        </text>
      </svg>
    </div>
  );
};

export default HotelElevatorDial;

// Sticky wrapper for the dial header. It marks itself while pinned so a soft
// paper fade appears beneath it as the itinerary slides under.
export const ElevatorCrown = ({ children, variant = "paper" }: { children: ReactNode; variant?: "paper" | "offering" }) => {
  const ref = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const mark = sentinel.current;
    if (!el || !mark) return;
    let raf: number | null = null;
    const check = () => {
      raf = null;
      const stuck = mark.getBoundingClientRect().top < el.getBoundingClientRect().top - 0.5;
      el.classList.toggle("is-stuck", stuck);
    };
    const onScroll = () => { if (raf === null) raf = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <>
      <div ref={sentinel} aria-hidden="true" className="h-0" />
      {variant === "offering" ? (
        // Not pinned: the accommodations dial sits once at the top and scrolls away.
        <div className="wr-offering-crown">
          {children}
        </div>
      ) : (
        <div ref={ref} className="wr-elevator-crown proposal-paper sticky top-0 z-20 -mx-6 sm:-mx-8 md:-mx-16 px-6 sm:px-8 md:px-16 pt-7 md:pt-9 pb-5 md:pb-6">
          {children}
          <span aria-hidden="true" className="wr-crown-side wr-crown-side-l" />
          <span aria-hidden="true" className="wr-crown-side wr-crown-side-r" />
          <span aria-hidden="true" className="wr-crown-fade" />
        </div>
      )}
    </>
  );
};
