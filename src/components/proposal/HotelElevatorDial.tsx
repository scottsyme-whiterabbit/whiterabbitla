import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";

// A large, sculptural vintage brass elevator floor dial, set as the header of
// the hour-by-hour itinerary card like the indicator above an old hotel lift.
// Its needle is driven directly by scroll progress through the itinerary, so
// it sweeps across the evening's hours as the guest scrolls, and a pair of
// warm brass up/down indicator lamps glow while the page is moving.
// Decorative only.

export interface ElevatorStation {
  /** Large engraved mark on the dial: an hour ("6:30 PM") or a floor ("I"). */
  time: string;
  desc?: string;
  /** Optional small engraved lines beneath the mark, e.g. a package name. */
  lines?: string[];
  /** Text shown in the base-plate readout; defaults to the mark. */
  readout?: string;
}

interface HotelElevatorDialProps {
  items: ElevatorStation[];
  /** Engraved caption on the base plate. */
  caption?: string;
  /** Packages mode: progress follows the scroll through the offering section. */
  mode?: "itinerary" | "offering";
}

const CX = 320;
const CY = 312;
const R = 250; // engraved scale radius
const SPREAD = 76; // degrees either side of centre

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

const HotelElevatorDial = ({ items, caption = "THE EVENING", mode = "itinerary" }: HotelElevatorDialProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const upRef = useRef<SVGGElement>(null);
  const downRef = useRef<SVGGElement>(null);
  const lampRefs = useRef<(SVGGElement | null)[]>([]);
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
    let lastY = window.scrollY;
    let lastMove = 0;
    let dir = 0; // 1 down, -1 up
    let upGlow = 0;
    let downGlow = 0;
    let lastActive = -1;

    const measure = () => {
      const beats = Array.from(section.querySelectorAll<HTMLElement>("[data-itinerary-beat]"));
      const vh = window.innerHeight;
      if (mode === "offering") {
        // Packages sit side by side on desktop, so the needle follows the
        // scroll through the whole section: it starts on the first floor as
        // the dial pins at the top and reaches the last floor as the package
        // cards come to rest beneath it.
        const cards = Array.from(section.querySelectorAll<HTMLElement>("[data-offering-grid] > *"));
        const crown = root.closest(".wr-offering-crown") as HTMLElement | null;
        const crownH = crown ? crown.getBoundingClientRect().height : 0;
        const secTop = section.getBoundingClientRect().top + window.scrollY;
        const start = secTop - vh * 0.3;
        const lastCard = cards.length ? cards[cards.length - 1].getBoundingClientRect() : section.getBoundingClientRect();
        const end = lastCard.bottom + window.scrollY - vh + 40;
        const t = Math.max(0, Math.min(1, (window.scrollY - start) / Math.max(1, end - start)));
        target = t * Math.max(0, items.length - 1);
        const y = window.scrollY;
        const dy = y - lastY;
        lastY = y;
        if (Math.abs(dy) > 0.5) {
          dir = dy > 0 ? 1 : -1;
          lastMove = performance.now();
        }
        kick();
        return;
      }
      const crown = root.closest(".wr-elevator-crown") as HTMLElement | null;
      const crownH = crown ? crown.getBoundingClientRect().height : 0;
      // The sweep begins as the dial settles at the top of the screen and
      // finishes as the last hour of the evening comes to rest beneath it.
      const cardTop = section.getBoundingClientRect().top + window.scrollY;
      const start = cardTop - vh * 0.35;
      const last = beats.length ? beats[beats.length - 1].getBoundingClientRect() : null;
      const end = last ? last.top + window.scrollY - crownH - (vh - crownH) * 0.38 : start + 1;
      const t = Math.max(0, Math.min(1, (window.scrollY - start) / Math.max(1, end - start)));
      const pos = t * Math.max(0, beats.length - 1);
      target = pos;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (Math.abs(dy) > 0.5) {
        dir = dy > 0 ? 1 : -1;
        lastMove = performance.now();
      }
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
        lampRefs.current.forEach((el, k) => el && (el.style.opacity = k === nearest ? "1" : "0"));
        labelRefs.current.forEach((el, k) => el && (el.style.opacity = k === nearest ? "1" : "0.62"));
        if (readoutRef.current) readoutRef.current.textContent = (items[nearest]?.readout ?? items[nearest]?.time ?? "").toUpperCase();
      }
      // Each hour lamp brightens as the needle passes it.
      lampRefs.current.forEach((el, k) => {
        if (!el) return;
        const d = Math.abs(p - k);
        el.style.opacity = String(Math.max(0, 1 - d * 1.15).toFixed(3));
      });

      upRef.current && (upRef.current.style.opacity = upGlow.toFixed(3));
      downRef.current && (downRef.current.style.opacity = downGlow.toFixed(3));
    };

    const tick = (now: number) => {
      const ease = reduced ? 1 : 0.14;
      current += (target - current) * ease;
      if (Math.abs(target - current) < 0.0008) current = target;

      const moving = now - lastMove < 160;
      const upTarget = moving && dir < 0 ? 1 : 0;
      const downTarget = moving && dir > 0 ? 1 : 0;
      const lampEase = reduced ? 1 : 0.09;
      upGlow += (upTarget - upGlow) * lampEase;
      downGlow += (downTarget - downGlow) * lampEase;
      if (Math.abs(upTarget - upGlow) < 0.01) upGlow = upTarget;
      if (Math.abs(downTarget - downGlow) < 0.01) downGlow = downTarget;

      render();
      const settled =
        current === target && upGlow === upTarget && downGlow === downTarget;
      raf = settled ? null : requestAnimationFrame(tick);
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

  const minorTicks: number[] = [];
  for (let a = -86; a <= 86.01; a += 4) minorTicks.push(a);

  const lamp = (side: "up" | "down", x: number, ref: MutableRefObject<SVGGElement | null>) => (
    <g>
      {/* Brass lamp housing */}
      <circle cx={x} cy={CY + 40} r="21" fill="url(#wr-elev-brass-rim)" />
      <circle cx={x} cy={CY + 40} r="17.5" fill="#1a120a" />
      <circle cx={x} cy={CY + 40} r="16" fill="#2a1d0e" stroke="#6e5224" strokeWidth="0.8" />
      {/* Warm glow */}
      <g ref={ref} style={{ opacity: 0 }}>
        <circle cx={x} cy={CY + 40} r="34" fill="url(#wr-elev-glow)" />
        <circle cx={x} cy={CY + 40} r="16" fill="url(#wr-elev-lit)" />
      </g>
      {/* Arrow */}
      <path
        d={
          side === "up"
            ? `M ${x} ${CY + 31} L ${x + 9} ${CY + 45} L ${x + 3.5} ${CY + 45} L ${x + 3.5} ${CY + 49} L ${x - 3.5} ${CY + 49} L ${x - 3.5} ${CY + 45} L ${x - 9} ${CY + 45} Z`
            : `M ${x} ${CY + 49} L ${x + 9} ${CY + 35} L ${x + 3.5} ${CY + 35} L ${x + 3.5} ${CY + 31} L ${x - 3.5} ${CY + 31} L ${x - 3.5} ${CY + 35} L ${x - 9} ${CY + 35} Z`
        }
        fill="#e9cd8c"
        stroke="#5a4218"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <circle cx={x} cy={CY + 40} r="16" fill="url(#wr-elev-glass)" />
    </g>
  );

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-elevator-header
      data-elevator-active={items[active]?.time ?? ""}
      className="wr-elevator relative mx-auto w-full max-w-[19rem] sm:max-w-[24rem] md:max-w-[29rem] select-none pointer-events-none"
    >
      <svg viewBox="0 0 640 392" className="block w-full h-auto overflow-visible" fill="none">
        <defs>
          <linearGradient id="wr-elev-brass-rim" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="600" y2="380">
            <stop offset="0" stopColor="#f6e6b4" />
            <stop offset="0.22" stopColor="#d9b972" />
            <stop offset="0.48" stopColor="#a8833f" />
            <stop offset="0.7" stopColor="#e8cf8e" />
            <stop offset="1" stopColor="#7d5c26" />
          </linearGradient>
          <linearGradient id="wr-elev-brass-needle" gradientUnits="userSpaceOnUse" x1="300" y1="60" x2="340" y2="320">
            <stop offset="0" stopColor="#fbeec2" />
            <stop offset="0.5" stopColor="#d4b066" />
            <stop offset="1" stopColor="#8a672c" />
          </linearGradient>
          <radialGradient id="wr-elev-face" cx="0.5" cy="0.18" r="0.95">
            <stop offset="0" stopColor="#1d3b2e" />
            <stop offset="0.6" stopColor="#10261d" />
            <stop offset="1" stopColor="#08130e" />
          </radialGradient>
          <radialGradient id="wr-elev-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd98a" stopOpacity="0.85" />
            <stop offset="0.45" stopColor="#f2b95a" stopOpacity="0.35" />
            <stop offset="1" stopColor="#e8a23c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="wr-elev-lit" cx="0.42" cy="0.36" r="0.7">
            <stop offset="0" stopColor="#fff4cf" />
            <stop offset="0.5" stopColor="#f6cf7c" />
            <stop offset="1" stopColor="#d99a3c" />
          </radialGradient>
          <radialGradient id="wr-elev-hourglow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff1c4" stopOpacity="1" />
            <stop offset="0.35" stopColor="#f4c66e" stopOpacity="0.7" />
            <stop offset="1" stopColor="#e8a23c" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="wr-elev-glass" x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wr-elev-plate" gradientUnits="userSpaceOnUse" x1="0" y1={CY} x2="0" y2={CY + 80}>
            <stop offset="0" stopColor="#e2c585" />
            <stop offset="0.12" stopColor="#b8924e" />
            <stop offset="0.55" stopColor="#8d6a30" />
            <stop offset="1" stopColor="#c9a45c" />
          </linearGradient>
          <filter id="wr-elev-shadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#1a120a" floodOpacity="0.28" />
          </filter>
        </defs>

        <g filter="url(#wr-elev-shadow)">
          {/* Outer brass housing: half dome over a base plate */}
          <path
            d={`M ${CX - 300} ${CY + 4} A 300 300 0 0 1 ${CX + 300} ${CY + 4} L ${CX + 300} ${CY + 76} Q ${CX + 300} ${CY + 82} ${CX + 294} ${CY + 82} L ${CX - 294} ${CY + 82} Q ${CX - 300} ${CY + 82} ${CX - 300} ${CY + 76} Z`}
            fill="url(#wr-elev-brass-rim)"
          />
          {/* Stepped inner mouldings */}
          <path d={arcPath(-90, 90, 291)} stroke="#fff3cc" strokeWidth="1.2" opacity="0.55" />
          <path
            d={`M ${CX - 286} ${CY + 4} A 286 286 0 0 1 ${CX + 286} ${CY + 4}`}
            stroke="#5e4419"
            strokeWidth="1.4"
            opacity="0.55"
          />
          {/* Enamel face */}
          <path
            d={`M ${CX - 278} ${CY + 2} A 278 278 0 0 1 ${CX + 278} ${CY + 2} Z`}
            fill="url(#wr-elev-face)"
          />
          <path d={arcPath(-89, 89, 272)} stroke="#c9a35a" strokeWidth="1" opacity="0.55" />
          <path d={arcPath(-89, 89, 266)} stroke="#c9a35a" strokeWidth="0.5" opacity="0.35" />

          {/* Fine engraved minute ticks */}
          {minorTicks.map((a, k) => {
            const major = k % 5 === 0;
            const o = polar(a, R + 22);
            const inn = polar(a, R + (major ? 12 : 17));
            return <line key={a} x1={o.x} y1={o.y} x2={inn.x} y2={inn.y} stroke="#d8b66c" strokeWidth={major ? 1.3 : 0.7} opacity={major ? 0.75 : 0.45} />;
          })}

          {/* Scale arc */}
          <path d={arcPath(-84, 84, R + 4)} stroke="#c9a35a" strokeWidth="0.8" opacity="0.5" />

          {/* Hour stations: lamp, tick and engraved time */}
          {items.map((it, k) => {
            const a = angleFor(k);
            const tickO = polar(a, R + 8);
            const tickI = polar(a, R - 8);
            const lampP = polar(a, R + 2);
            const lab = polar(a, R - 58);
            const { clock, suffix } = splitTime(it.time);
            return (
              <g key={k}>
                <line x1={tickO.x} y1={tickO.y} x2={tickI.x} y2={tickI.y} stroke="#e6c984" strokeWidth="2.2" strokeLinecap="round" />
                {/* Hour lamp, lit as the needle arrives */}
                <g ref={(el) => { lampRefs.current[k] = el; }} style={{ opacity: 0 }}>
                  <circle cx={lampP.x} cy={lampP.y} r="26" fill="url(#wr-elev-hourglow)" />
                </g>
                <g ref={(el) => { labelRefs.current[k] = el; }} style={{ opacity: k === 0 ? 1 : 0.62, transition: "opacity 300ms" }}>
                  <text
                    x={lab.x}
                    y={lab.y + 4}
                    textAnchor="middle"
                    fontFamily="'Ogg', Georgia, serif"
                    fontSize="36"
                    fill="#f1dca2"
                    style={{ paintOrder: "stroke" }}
                  >
                    {clock}
                  </text>
                  {it.lines && it.lines.map((ln, j) => (
                    <text
                      key={j}
                      x={lab.x}
                      y={lab.y + 26 + j * 15}
                      textAnchor="middle"
                      fontFamily="'Montserrat', sans-serif"
                      fontSize="11.5"
                      letterSpacing="2.2"
                      fill="#d4b36c"
                    >
                      {ln.toUpperCase()}
                    </text>
                  ))}
                  {!it.lines && suffix && (
                    <text
                      x={lab.x}
                      y={lab.y + 24}
                      textAnchor="middle"
                      fontFamily="'Montserrat', sans-serif"
                      fontSize="12"
                      letterSpacing="3"
                      fill="#d4b36c"
                    >
                      {suffix}
                    </text>
                  )}
                </g>
              </g>
            );
          })}

          {/* Needle */}
          <g ref={needleRef} transform={`rotate(${angleFor(0)} ${CX} ${CY})`}>
            <path
              d={`M ${CX - 5} ${CY - 4} L ${CX - 1.3} ${CY - (R - 112)} L ${CX} ${CY - (R - 100)} L ${CX + 1.3} ${CY - (R - 112)} L ${CX + 5} ${CY - 4} Z`}
              fill="url(#wr-elev-brass-needle)"
              stroke="#5e4419"
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
            <path d={`M ${CX - 4} ${CY + 4} L ${CX} ${CY + 30} L ${CX + 4} ${CY + 4} Z`} fill="url(#wr-elev-brass-needle)" stroke="#5e4419" strokeWidth="0.6" />
          </g>
          {/* Hub */}
          <circle cx={CX} cy={CY} r="17" fill="url(#wr-elev-brass-rim)" stroke="#5e4419" strokeWidth="0.8" />
          <circle cx={CX} cy={CY} r="11" fill="none" stroke="#6e5224" strokeWidth="0.8" opacity="0.7" />
          <circle cx={CX} cy={CY} r="5.5" fill="#142a20" stroke="#e6c984" strokeWidth="0.8" />
          <path d={`M ${CX - 12} ${CY - 1} h 24 M ${CX - 1} ${CY - 12} v 24`} stroke="#6e5224" strokeWidth="0.9" opacity="0.0" />

          {/* Base plate */}
          <rect x={CX - 296} y={CY + 6} width="592" height="72" fill="url(#wr-elev-plate)" />
          <line x1={CX - 296} y1={CY + 7} x2={CX + 296} y2={CY + 7} stroke="#fff1c6" strokeWidth="1.2" opacity="0.6" />
          <line x1={CX - 296} y1={CY + 12} x2={CX + 296} y2={CY + 12} stroke="#5e4419" strokeWidth="0.7" opacity="0.45" />
          <rect x={CX - 288} y={CY + 17} width="576" height="54" fill="none" stroke="#5e4419" strokeWidth="0.7" opacity="0.45" />

          {/* Up and down indicator lamps */}
          {lamp("up", CX - 236, upRef)}
          {lamp("down", CX + 236, downRef)}

          {/* Engraved centre readout */}
          <text
            x={CX}
            y={CY + 36}
            textAnchor="middle"
            fontFamily="'Montserrat', sans-serif"
            fontSize="11"
            letterSpacing="4.5"
            fill="#3d2c10"
            opacity="0.8"
          >
            {caption}
          </text>
          <text
            ref={readoutRef}
            x={CX}
            y={CY + 62}
            textAnchor="middle"
            fontFamily="'Ogg', Georgia, serif"
            fontSize="22"
            letterSpacing="1.5"
            fill="#2c1f0b"
          >
            {(items[0]?.readout ?? items[0]?.time ?? "").toUpperCase()}
          </text>

          {/* Corner screws */}
          {[CX - 282, CX + 282].map((x) => (
            <g key={x}>
              <circle cx={x} cy={CY + 70} r="3.4" fill="#7a5a26" stroke="#f1dca2" strokeWidth="0.5" opacity="0.9" />
              <line x1={x - 2.2} y1={CY + 70} x2={x + 2.2} y2={CY + 70} stroke="#3d2c10" strokeWidth="0.7" />
            </g>
          ))}
        </g>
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
