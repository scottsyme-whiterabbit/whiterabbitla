import { useEffect, useRef, useState, type ReactNode } from "react";

// The hour-by-hour itinerary card as cream stationery with a ghosted, fine-line
// antique-brass engraving of a grandfather clock pressed softly into the paper.
// A delicate engraved dial sits at the top of the card, in normal flow (never
// pinned), its hands driven by scroll progress through the evening (6:30, 7:30,
// 8:45, 9:30). The engraved case, waist and plinth are drawn as hairlines down
// the card, and a whisper-light line pendulum swings behind the schedule.
// Decorative only; the evening timeline stays the clear hero.

interface GrandfatherClockProps {
  items: { time: string; desc: string }[];
  children: ReactNode;
}

const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

// Minutes since midnight, so the hands travel forward through the evening.
const minutesOf = (t: string) => {
  const m = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (!m) return 0;
  let h = parseInt(m[1], 10) % 12;
  if ((m[3] ?? "").toUpperCase() === "PM") h += 12;
  return h * 60 + parseInt(m[2] ?? "0", 10);
};

const polar = (cx: number, cy: number, deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};

const GrandfatherClock = ({ items, children }: GrandfatherClockProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const hourRef = useRef<SVGGElement>(null);
  const minuteRef = useRef<SVGGElement>(null);
  const pendRefs = useRef<(SVGGElement | null)[]>([]);
  const trunkRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const mins = items.map((it) => minutesOf(it.time));
    const n = Math.max(1, mins.length);

    let target = 0; // position along the evening, 0 .. n-1
    let current = 0;
    let swingTarget = 0;
    let swing = 0;
    let raf: number | null = null;
    let lastActive = -1;

    const measure = () => {
      const beats = Array.from(root.querySelectorAll<HTMLElement>("[data-itinerary-beat]"));
      const vh = window.innerHeight;
      // Each hour of the evening is reached as its own beat settles into the
      // reading line of the screen, so the hands match the hour being read.
      const focus = window.scrollY + vh * 0.55;
      const centers = beats.map((b) => {
        const r = b.getBoundingClientRect();
        return r.top + window.scrollY + r.height / 2;
      });
      let pos = 0;
      if (centers.length > 1) {
        if (focus <= centers[0]) pos = 0;
        else if (focus >= centers[centers.length - 1]) pos = centers.length - 1;
        else {
          let k = 0;
          while (k < centers.length - 2 && focus > centers[k + 1]) k++;
          pos = k + (focus - centers[k]) / Math.max(1, centers[k + 1] - centers[k]);
        }
      }
      const t = pos;
      target = pos;

      // Pendulum: tied to how far the trunk has travelled through the viewport,
      // so it swings as the guest scrolls and rests when the page rests.
      const trunk = trunkRef.current ?? root;
      const tr = trunk.getBoundingClientRect();
      const travel = (vh - tr.top) / Math.max(1, vh + tr.height);
      swingTarget = Math.sin(travel * Math.PI * 2 * 3.25) * 10;
      kick();
    };

    const render = () => {
      const p = Math.max(0, Math.min(n - 1, current));
      const i = Math.min(Math.max(0, n - 2), Math.floor(p));
      const f = p - i;
      const m0 = mins[i] ?? 0;
      const m1 = mins[Math.min(n - 1, i + 1)] ?? m0;
      const minsNow = m0 + (m1 - m0) * f;
      // Continuous angles: the minute hand makes a full turn each hour.
      const hourAngle = ((minsNow % 720) / 720) * 360;
      const minuteCont = minsNow * 6;
      minuteRef.current?.setAttribute("transform", `rotate(${minuteCont.toFixed(2)} 200 200)`);
      hourRef.current?.setAttribute("transform", `rotate(${hourAngle.toFixed(2)} 200 200)`);
      root.dataset.clockMinutes = minsNow.toFixed(1);

      const nearest = Math.round(p);
      if (nearest !== lastActive) {
        lastActive = nearest;
        setActive(nearest);
      }

      pendRefs.current.forEach((el) => el && el.setAttribute("transform", `rotate(${swing.toFixed(3)} 200 8)`));
      root.dataset.clockSwing = swing.toFixed(2);
    };

    const tick = () => {
      const ease = reduced ? 1 : 0.12;
      current += (target - current) * ease;
      if (Math.abs(target - current) < 0.0006) current = target;
      swing += (swingTarget - swing) * (reduced ? 1 : 0.16);
      if (Math.abs(swingTarget - swing) < 0.01) swing = swingTarget;
      render();
      raf = current === target && swing === swingTarget ? null : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (raf === null) raf = requestAnimationFrame(tick);
    };

    measure();
    current = target;
    swing = swingTarget;
    render();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      ro.disconnect();
      if (raf !== null) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  // ---------- Engraved dial geometry ----------
  const ticks: ReactNode[] = [];
  for (let k = 0; k < 60; k++) {
    const a = k * 6;
    const major = k % 5 === 0;
    const o = polar(200, 200, a, 150);
    const inn = polar(200, 200, a, major ? 138 : 144);
    ticks.push(<line key={k} x1={o.x} y1={o.y} x2={inn.x} y2={inn.y} strokeWidth={major ? 1.6 : 0.8} />);
  }

  // Fine engraved finial: a small turned urn on a stem, drawn as hairlines.
  const finial = (x: number, baseY: number, h: number) => (
    <g key={x}>
      <path d={"M " + (x - 8) + " " + baseY + " L " + (x + 8) + " " + baseY} />
      <path d={"M " + (x - 5) + " " + baseY + " C " + (x - 6) + " " + (baseY - 12) + ", " + (x - 10) + " " + (baseY - 16) + ", " + (x - 7) + " " + (baseY - 26) + " C " + (x - 5) + " " + (baseY - 33) + ", " + (x - 2) + " " + (baseY - 35) + ", " + x + " " + (baseY - 39) + " C " + (x + 2) + " " + (baseY - 35) + ", " + (x + 5) + " " + (baseY - 33) + ", " + (x + 7) + " " + (baseY - 26) + " C " + (x + 10) + " " + (baseY - 16) + ", " + (x + 6) + " " + (baseY - 12) + ", " + (x + 5) + " " + baseY} />
      <path d={"M " + x + " " + (baseY - 39) + " L " + x + " " + (baseY - h)} />
      <circle cx={x} cy={baseY - h - 3.5} r="3.5" />
    </g>
  );

  return (
    <div ref={rootRef} data-grandfather-clock data-clock-style="ghosted-engraving" data-clock-active={items[active]?.time ?? ""} className="wr-gc wr-gc-ghost proposal-paper relative mx-auto w-full max-w-[42rem] text-forest-dark">
      {/* Ghosted engraved case: hairline frame, waist sides and plinth */}
      <div aria-hidden="true" className="wr-gc-engrave pointer-events-none absolute inset-0 select-none">
        <span className="wr-gc-engrave-frame" />
        <span className="wr-gc-engrave-frame wr-gc-engrave-frame-in" />
        {/* Engraved plinth at the foot of the card */}
        <svg viewBox="0 0 600 70" preserveAspectRatio="none" className="absolute bottom-[14px] left-0 h-[52px] w-full">
          <g fill="none" stroke="#7d5c26" strokeWidth="1" vectorEffect="non-scaling-stroke">
            <path d="M 40 8 L 560 8" vectorEffect="non-scaling-stroke" />
            <path d="M 48 14 L 552 14" opacity="0.5" vectorEffect="non-scaling-stroke" />
            <path d="M 34 50 L 566 50" vectorEffect="non-scaling-stroke" />
            <path d="M 52 56 L 92 64 L 132 56 M 468 56 L 508 64 L 548 56" opacity="0.8" vectorEffect="non-scaling-stroke" />
          </g>
          <g fill="none" stroke="#7d5c26" strokeWidth="1" opacity="0.85">
            <path d="M 300 32 C 284 22, 262 22, 246 32 C 262 42, 284 42, 300 32 Z" />
            <path d="M 300 32 C 316 22, 338 22, 354 32 C 338 42, 316 42, 300 32 Z" />
            <circle cx="300" cy="32" r="2.4" />
            <path d="M 238 32 L 150 32 M 362 32 L 450 32" />
          </g>
        </svg>
      </div>

      {/* ======================= ENGRAVED HOOD AND DIAL (in flow, never pinned) ======================= */}
      <div ref={trunkRef} data-clock-hood aria-hidden="true" className="wr-gc-crest relative z-[1] select-none pointer-events-none">
        <svg viewBox="0 0 800 470" className="block w-full h-auto">
          <g fill="none" stroke="#7d5c26" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {finial(150, 128, 50)}
            {finial(400, 50, 34)}
            {finial(650, 128, 50)}

            {/* Swan-neck broken pediment, drawn as fine engraved lines */}
            <path d="M 118 184 L 118 150 Q 120 128 146 128 L 176 128 C 236 128, 256 70, 340 58 C 364 55, 376 52, 386 46" />
            <path d="M 682 184 L 682 150 Q 680 128 654 128 L 624 128 C 564 128, 544 70, 460 58 C 436 55, 424 52, 414 46" />
            <path d="M 124 140 L 176 140 C 232 140, 254 82, 338 69" strokeWidth="0.7" opacity="0.6" />
            <path d="M 676 140 L 624 140 C 568 140, 546 82, 462 69" strokeWidth="0.7" opacity="0.6" />
            <circle cx="380" cy="70" r="8" />
            <circle cx="420" cy="70" r="8" />
            {/* Central cartouche */}
            <path d="M 400 80 C 389 90, 378 97, 378 110 C 378 123, 389 130, 400 138 C 411 130, 422 123, 422 110 C 422 97, 411 90, 400 80 Z" />
            <circle cx="400" cy="109" r="2.6" />

            {/* Cornice */}
            <path d="M 96 150 L 704 150" />
            <path d="M 84 158 L 716 158" />
            <path d="M 84 170 L 716 170" />
            <path d="M 96 177 L 704 177" strokeWidth="0.7" opacity="0.6" />

            {/* Hood sides and slim engraved pilasters */}
            <path d="M 104 177 L 104 440 M 696 177 L 696 440" />
            {[136, 640].map((x) => (
              <g key={x}>
                <path d={"M " + x + " 196 L " + x + " 424 M " + (x + 24) + " 196 L " + (x + 24) + " 424"} />
                <path d={"M " + (x + 12) + " 204 L " + (x + 12) + " 416"} strokeWidth="0.6" opacity="0.55" />
                <path d={"M " + (x - 6) + " 188 L " + (x + 30) + " 188 L " + (x + 30) + " 196 L " + (x - 6) + " 196 Z"} />
                <path d={"M " + (x - 6) + " 424 L " + (x + 30) + " 424 L " + (x + 30) + " 432 L " + (x - 6) + " 432 Z"} />
              </g>
            ))}

            {/* Engraved corner scrolls in the hood spandrels */}
            {[
              { x: 196, y: 206, sx: 1 },
              { x: 604, y: 206, sx: -1 },
            ].map((c) => (
              <g key={c.x} transform={"translate(" + c.x + " " + c.y + ") scale(" + c.sx + " 1)"} strokeWidth="1">
                <path d="M 0 0 C 18 4, 30 18, 26 34 C 23 46, 10 48, 6 38 C 3 30, 12 24, 18 30" />
                <path d="M 0 0 C 4 18, 0 34, -12 44" />
                <path d="M 8 12 C 22 10, 36 0, 40 -12" />
              </g>
            ))}

            {/* Arched hood door outline */}
            <path d="M 236 440 L 236 300 A 164 164 0 0 1 564 300 L 564 440" strokeWidth="1" opacity="0.8" />

            {/* Lower hood rail, where the hood meets the waist */}
            <path d="M 84 440 L 716 440" />
            <path d="M 72 448 L 728 448" />
            <path d="M 72 460 L 728 460" />
          </g>

          {/* ================= Engraved clock face ================= */}
          <g transform="translate(200 104)" className="wr-gc-dial-engraved">
            <g fill="none" stroke="#7d5c26">
              <circle cx="200" cy="200" r="176" strokeWidth="1.6" />
              <circle cx="200" cy="200" r="168" strokeWidth="0.7" opacity="0.7" />
              <circle cx="200" cy="200" r="156" strokeWidth="1" />
              <circle cx="200" cy="200" r="92" strokeWidth="0.6" opacity="0.6" />
            </g>
            <g stroke="#6b4e1e">{ticks}</g>
            {ROMAN.map((r, k) => {
              const p = polar(200, 200, k * 30, 118);
              return (
                <text
                  key={r}
                  x={p.x}
                  y={p.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily="'Ogg', 'Cormorant Garamond', Georgia, serif"
                  fontSize="30"
                  fill="#5e4419"
                  letterSpacing="1"
                >
                  {r}
                </text>
              );
            })}
            <text x="200" y="160" textAnchor="middle" fontFamily="'Montserrat', sans-serif" fontSize="9.5" letterSpacing="3.4" fill="#5e4419" opacity="0.9">
              WHITE RABBIT
            </text>
            <text x="200" y="252" textAnchor="middle" fontFamily="'Ogg', Georgia, serif" fontStyle="italic" fontSize="13" fill="#5e4419" opacity="0.85">
              Los Angeles
            </text>

            {/* Hour hand */}
            <g ref={hourRef}>
              <path d="M 195 212 L 196.5 128 C 196.5 118, 190 112, 190 102 C 190 92, 196 88, 200 80 C 204 88, 210 92, 210 102 C 210 112, 203.5 118, 203.5 128 L 205 212 Z" fill="#4a3412" />
              <circle cx="200" cy="102" r="4.2" fill="none" stroke="#4a3412" strokeWidth="1.2" />
            </g>
            {/* Minute hand */}
            <g ref={minuteRef}>
              <path d="M 196.5 214 L 198 104 C 198 96, 194 92, 194 84 C 194 76, 198 72, 200 62 C 202 72, 206 76, 206 84 C 206 92, 202 96, 202 104 L 203.5 214 Z" fill="#4a3412" />
              <circle cx="200" cy="85" r="3.6" fill="none" stroke="#4a3412" strokeWidth="1.2" />
              <path d="M 198.6 214 L 200 244 L 201.4 214 Z" fill="#4a3412" />
            </g>
            <circle cx="200" cy="200" r="8" fill="none" stroke="#4a3412" strokeWidth="1.6" />
            <circle cx="200" cy="200" r="2.6" fill="#4a3412" />
          </g>
        </svg>
      </div>

      {/* ======================= THE SCHEDULE, INSIDE THE ENGRAVED CASE ======================= */}
      <div className="wr-gc-trunk relative">
        {/* Ghosted waist lines of the engraved case, running down beside the schedule */}
        <div aria-hidden="true" className="wr-gc-engrave pointer-events-none absolute inset-0 select-none">
        <svg viewBox="0 0 600 1000" preserveAspectRatio="none" className="wr-gc-engrave-waist absolute inset-0 h-full w-full">
          <g fill="none" stroke="#7d5c26" strokeWidth="1" vectorEffect="non-scaling-stroke">
            {/* Waist: the long glass trunk of the case, inset from the card edge */}
            <path d="M 62 0 L 62 1000" opacity="0.9" vectorEffect="non-scaling-stroke" />
            <path d="M 70 0 L 70 1000" opacity="0.45" vectorEffect="non-scaling-stroke" />
            <path d="M 538 0 L 538 1000" opacity="0.9" vectorEffect="non-scaling-stroke" />
            <path d="M 530 0 L 530 1000" opacity="0.45" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>
        </div>
        {/* Whisper-light line pendulum, swinging behind the schedule */}
        <div aria-hidden="true" className="wr-gc-pendulum pointer-events-none absolute inset-0 overflow-hidden">
          <svg viewBox="0 0 400 1000" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full">
            <rect x="188" y="0" width="24" height="8" rx="1.5" fill="none" stroke="#7d5c26" strokeWidth="1.2" />
            <g ref={(el) => { pendRefs.current[0] = el; }} fill="none" stroke="#7d5c26" strokeWidth="1.3">
              <path d="M 197 8 L 197 560 M 203 8 L 203 560" />
              <rect x="186" y="504" width="28" height="40" rx="3" />
              <circle cx="200" cy="640" r="90" strokeWidth="1.6" />
              <circle cx="200" cy="640" r="78" strokeWidth="0.8" opacity="0.7" />
              <circle cx="200" cy="640" r="38" strokeWidth="0.7" opacity="0.6" />
              <circle cx="200" cy="640" r="5" />
              <path d="M 200 604 L 207 640 L 200 676 L 193 640 Z" strokeWidth="0.8" opacity="0.7" />
              <path d="M 164 640 L 200 633 L 236 640 L 200 647 Z" strokeWidth="0.8" opacity="0.7" />
            </g>
          </svg>
        </div>
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
};

export default GrandfatherClock;
