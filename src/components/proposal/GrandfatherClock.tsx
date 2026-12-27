import { useEffect, useRef, useState, type ReactNode } from "react";

// The hour-by-hour itinerary card built as an ornate antique grandfather clock.
// The hood carries a large brass Roman-numeral dial whose hands are driven by
// scroll progress, turning to each hour of the evening (6:30, 7:30, 8:45,
// 9:30). The trunk is the tall glass case: a gleaming brass pendulum swings
// behind the schedule as the guest scrolls, kept faint enough that every word
// stays crisp. A moulded plinth closes the case at the bottom. Decorative only.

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

  // ---------- Clock face geometry ----------
  const ticks: ReactNode[] = [];
  for (let k = 0; k < 60; k++) {
    const a = k * 6;
    const major = k % 5 === 0;
    const o = polar(200, 200, a, 150);
    const inn = polar(200, 200, a, major ? 139 : 144);
    ticks.push(
      <line key={k} x1={o.x} y1={o.y} x2={inn.x} y2={inn.y} stroke="#2a1d0b" strokeWidth={major ? 2.2 : 1} opacity={major ? 0.85 : 0.55} />,
    );
  }

  const finial = (x: number, baseY: number, h: number) => (
    <g key={x}>
      <rect x={x - 9} y={baseY - 8} width="18" height="8" rx="1.5" fill="url(#wr-gc-brass)" stroke="#5a4218" strokeWidth="0.7" />
      <path
        d={`M ${x - 6} ${baseY - 8} C ${x - 7} ${baseY - 20}, ${x - 12} ${baseY - 24}, ${x - 9} ${baseY - 36} C ${x - 7} ${baseY - 44}, ${x - 3} ${baseY - 46}, ${x} ${baseY - 50} C ${x + 3} ${baseY - 46}, ${x + 7} ${baseY - 44}, ${x + 9} ${baseY - 36} C ${x + 12} ${baseY - 24}, ${x + 7} ${baseY - 20}, ${x + 6} ${baseY - 8} Z`}
        fill="url(#wr-gc-brass)"
        stroke="#5a4218"
        strokeWidth="0.8"
      />
      <path d={`M ${x} ${baseY - 50} L ${x} ${baseY - h} `} stroke="#6e5224" strokeWidth="2" />
      <circle cx={x} cy={baseY - h - 4} r="5" fill="url(#wr-gc-brass)" stroke="#5a4218" strokeWidth="0.7" />
      <path d={`M ${x} ${baseY - h - 9} l 0 -9`} stroke="#8a672c" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );

  return (
    <div ref={rootRef} data-grandfather-clock data-clock-active={items[active]?.time ?? ""} className="wr-gc relative mx-auto w-full max-w-[46rem]">
      {/* ======================= HOOD ======================= */}
      <div data-clock-hood aria-hidden="true" className="wr-gc-hood sticky top-0 z-20 select-none pointer-events-none">
        <svg viewBox="0 0 800 560" className="block w-full h-auto overflow-visible">
          <defs>
            <linearGradient id="wr-gc-brass" gradientUnits="userSpaceOnUse" x1="60" y1="40" x2="740" y2="540">
              <stop offset="0" stopColor="#f8e9b8" />
              <stop offset="0.2" stopColor="#dcbd77" />
              <stop offset="0.45" stopColor="#a8833f" />
              <stop offset="0.68" stopColor="#ecd494" />
              <stop offset="1" stopColor="#7a5924" />
            </linearGradient>
            <linearGradient id="wr-gc-brass-v" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#7a5924" />
              <stop offset="0.25" stopColor="#e6cb88" />
              <stop offset="0.5" stopColor="#b08c45" />
              <stop offset="0.78" stopColor="#f3e0aa" />
              <stop offset="1" stopColor="#7a5924" />
            </linearGradient>
            <linearGradient id="wr-gc-wood" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#1d110a" />
              <stop offset="0.12" stopColor="#3b2415" />
              <stop offset="0.35" stopColor="#4d3019" />
              <stop offset="0.6" stopColor="#3a2313" />
              <stop offset="0.88" stopColor="#2a190d" />
              <stop offset="1" stopColor="#170d07" />
            </linearGradient>
            <radialGradient id="wr-gc-dial" cx="0.42" cy="0.34" r="0.8">
              <stop offset="0" stopColor="#fbf3dc" />
              <stop offset="0.7" stopColor="#f1e3bd" />
              <stop offset="1" stopColor="#dcc48d" />
            </radialGradient>
            <linearGradient id="wr-gc-hand" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#2b1d0a" />
              <stop offset="0.5" stopColor="#5a4218" />
              <stop offset="1" stopColor="#1f1508" />
            </linearGradient>
            <filter id="wr-gc-shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#020805" floodOpacity="0.55" />
            </filter>
          </defs>

          <g filter="url(#wr-gc-shadow)">
            {/* Finials: left, centre, right */}
            {finial(118, 150, 62)}
            {finial(400, 62, 44)}
            {finial(682, 150, 62)}

            {/* Swan-neck broken pediment */}
            <path
              d="M 70 214 L 70 176 Q 72 150 104 150 L 150 150 C 214 150, 236 84, 330 70 C 360 66, 372 62, 382 56 L 382 92 C 330 100, 300 118, 262 150 L 236 176 L 70 176 Z"
              fill="url(#wr-gc-wood)"
              stroke="#120a05"
              strokeWidth="1.2"
            />
            <path
              d="M 730 214 L 730 176 Q 728 150 696 150 L 650 150 C 586 150, 564 84, 470 70 C 440 66, 428 62, 418 56 L 418 92 C 470 100, 500 118, 538 150 L 564 176 L 730 176 Z"
              fill="url(#wr-gc-wood)"
              stroke="#120a05"
              strokeWidth="1.2"
            />
            {/* Brass capping along the swan necks */}
            <path d="M 72 150 L 150 150 C 214 150, 236 84, 330 70 C 356 66, 370 63, 381 57" fill="none" stroke="url(#wr-gc-brass)" strokeWidth="7" strokeLinecap="round" />
            <path d="M 728 150 L 650 150 C 586 150, 564 84, 470 70 C 444 66, 430 63, 419 57" fill="none" stroke="url(#wr-gc-brass)" strokeWidth="7" strokeLinecap="round" />
            <path d="M 74 156 L 150 156 C 212 156, 238 92, 330 77" fill="none" stroke="#f8e9b8" strokeWidth="1" opacity="0.55" />
            <path d="M 726 156 L 650 156 C 588 156, 562 92, 470 77" fill="none" stroke="#f8e9b8" strokeWidth="1" opacity="0.55" />
            {/* Scroll volutes at the inner ends of the swan necks */}
            {[382, 418].map((x, k) => (
              <g key={x}>
                <circle cx={k === 0 ? x - 8 : x + 8} cy={84} r="11" fill="url(#wr-gc-brass)" stroke="#5a4218" strokeWidth="0.8" />
                <circle cx={k === 0 ? x - 8 : x + 8} cy={84} r="5" fill="#3a2313" stroke="#e6cb88" strokeWidth="0.8" />
              </g>
            ))}
            {/* Central cartouche between the swan necks */}
            <path d="M 400 92 C 386 104, 372 112, 372 128 C 372 144, 386 152, 400 160 C 414 152, 428 144, 428 128 C 428 112, 414 104, 400 92 Z" fill="url(#wr-gc-brass)" stroke="#5a4218" strokeWidth="0.8" />
            <path d="M 400 102 C 391 111, 383 117, 383 128 C 383 138, 392 144, 400 150 C 408 144, 417 138, 417 128 C 417 117, 409 111, 400 102 Z" fill="#2c1c10" stroke="#f1dca2" strokeWidth="0.6" />
            <circle cx="400" cy="127" r="3.2" fill="#e6cb88" />

            {/* Hood body */}
            <path d="M 56 176 L 744 176 L 744 520 L 56 520 Z" fill="url(#wr-gc-wood)" />
            {/* Cornice */}
            <rect x="40" y="170" width="720" height="16" rx="2" fill="url(#wr-gc-brass-v)" stroke="#4a3412" strokeWidth="0.8" />
            <rect x="30" y="186" width="740" height="12" rx="2" fill="url(#wr-gc-wood)" stroke="#120a05" strokeWidth="0.8" />
            <rect x="46" y="198" width="708" height="5" fill="url(#wr-gc-brass-v)" opacity="0.9" />

            {/* Arched glazed hood door */}
            <path d="M 196 470 L 196 330 A 204 204 0 0 1 604 330 L 604 470 Z" fill="url(#wr-gc-brass)" stroke="#4a3412" strokeWidth="1.2" />
            <path d="M 210 470 L 210 332 A 190 190 0 0 1 590 332 L 590 470 Z" fill="#120c07" />

            {/* Side pilasters with brass capitals and bases */}
            {[92, 676].map((x) => (
              <g key={x}>
                <rect x={x} y="214" width="32" height="262" fill="url(#wr-gc-brass-v)" stroke="#4a3412" strokeWidth="0.8" />
                <line x1={x + 10} y1="226" x2={x + 10} y2="464" stroke="#5a4218" strokeWidth="0.8" opacity="0.6" />
                <line x1={x + 16} y1="226" x2={x + 16} y2="464" stroke="#fff1c6" strokeWidth="0.8" opacity="0.5" />
                <line x1={x + 22} y1="226" x2={x + 22} y2="464" stroke="#5a4218" strokeWidth="0.8" opacity="0.6" />
                <rect x={x - 8} y="204" width="48" height="14" rx="1.5" fill="url(#wr-gc-brass)" stroke="#4a3412" strokeWidth="0.8" />
                <rect x={x - 8} y="472" width="48" height="14" rx="1.5" fill="url(#wr-gc-brass)" stroke="#4a3412" strokeWidth="0.8" />
              </g>
            ))}

            {/* Engraved brass corner scrolls in the hood spandrels */}
            {[
              { x: 150, y: 236, sx: 1 },
              { x: 650, y: 236, sx: -1 },
            ].map((c) => (
              <g key={c.x} transform={`translate(${c.x} ${c.y}) scale(${c.sx} 1)`} stroke="#d9b972" strokeWidth="1.6" fill="none" opacity="0.8" strokeLinecap="round">
                <path d="M 0 0 C 18 4, 30 18, 26 34 C 23 46, 10 48, 6 38 C 3 30, 12 24, 18 30" />
                <path d="M 0 0 C 4 18, 0 34, -12 44" />
                <path d="M 8 12 C 22 10, 36 0, 40 -12" />
                <circle cx="40" cy="-14" r="2.2" fill="#d9b972" />
              </g>
            ))}

            {/* ================= Clock face ================= */}
            <circle cx="200" cy="330" r="0" />
            <g transform="translate(200 140)">
              <circle cx="200" cy="200" r="184" fill="url(#wr-gc-brass)" stroke="#4a3412" strokeWidth="1.2" />
              <circle cx="200" cy="200" r="172" fill="none" stroke="#5a4218" strokeWidth="1" opacity="0.6" />
              <circle cx="200" cy="200" r="166" fill="url(#wr-gc-dial)" stroke="#6e5224" strokeWidth="1.4" />
              <circle cx="200" cy="200" r="156" fill="none" stroke="#8a672c" strokeWidth="0.8" opacity="0.7" />
              {ticks}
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
                    fill="#241806"
                    letterSpacing="1"
                  >
                    {r}
                  </text>
                );
              })}
              {/* Inner engraved ring and maker's mark */}
              <circle cx="200" cy="200" r="92" fill="none" stroke="#8a672c" strokeWidth="0.7" opacity="0.55" />
              <circle cx="200" cy="200" r="88" fill="none" stroke="#8a672c" strokeWidth="0.4" opacity="0.4" />
              <text x="200" y="160" textAnchor="middle" fontFamily="'Montserrat', sans-serif" fontSize="9.5" letterSpacing="3.4" fill="#5a4218" opacity="0.85">
                WHITE RABBIT
              </text>
              <text x="200" y="252" textAnchor="middle" fontFamily="'Ogg', Georgia, serif" fontStyle="italic" fontSize="13" fill="#5a4218" opacity="0.8">
                Los Angeles
              </text>
              {/* Winding holes */}
              <circle cx="166" cy="206" r="2.6" fill="#3a2a10" />
              <circle cx="234" cy="206" r="2.6" fill="#3a2a10" />

              {/* Hour hand */}
              <g ref={hourRef}>
                <path d="M 195 212 L 196.5 128 C 196.5 118, 190 112, 190 102 C 190 92, 196 88, 200 80 C 204 88, 210 92, 210 102 C 210 112, 203.5 118, 203.5 128 L 205 212 Z" fill="url(#wr-gc-hand)" stroke="#0f0a04" strokeWidth="0.6" />
                <circle cx="200" cy="102" r="4.2" fill="url(#wr-gc-dial)" stroke="#1f1508" strokeWidth="1" />
              </g>
              {/* Minute hand */}
              <g ref={minuteRef}>
                <path d="M 196.5 214 L 198 104 C 198 96, 194 92, 194 84 C 194 76, 198 72, 200 62 C 202 72, 206 76, 206 84 C 206 92, 202 96, 202 104 L 203.5 214 Z" fill="url(#wr-gc-hand)" stroke="#0f0a04" strokeWidth="0.6" />
                <circle cx="200" cy="85" r="3.6" fill="url(#wr-gc-dial)" stroke="#1f1508" strokeWidth="1" />
                <path d="M 198.6 214 L 200 244 L 201.4 214 Z" fill="#1f1508" />
              </g>
              <circle cx="200" cy="200" r="9" fill="url(#wr-gc-brass)" stroke="#1f1508" strokeWidth="0.8" />
              <circle cx="200" cy="200" r="3.4" fill="#1f1508" />

              {/* Glass reflection across the dial */}
              <path d="M 60 120 A 166 166 0 0 1 300 52 L 250 200 Z" fill="#ffffff" opacity="0.07" />
            </g>

            {/* Lower hood rail, joining the trunk */}
            <rect x="40" y="486" width="720" height="10" fill="url(#wr-gc-brass-v)" opacity="0.95" />
            <rect x="24" y="496" width="752" height="26" rx="2" fill="url(#wr-gc-wood)" stroke="#120a05" strokeWidth="1" />
            <rect x="24" y="520" width="752" height="8" fill="url(#wr-gc-brass-v)" />
            <rect x="44" y="528" width="712" height="22" fill="url(#wr-gc-wood)" />
            <rect x="44" y="546" width="712" height="6" fill="url(#wr-gc-brass-v)" opacity="0.9" />
          </g>
        </svg>
        {/* Century Library swan scrolls, set in brass on the hood frieze */}
      </div>

      {/* ======================= TRUNK / GLASS CASE ======================= */}
      <div ref={trunkRef} className="wr-gc-trunk relative">
        <span aria-hidden="true" className="wr-gc-post wr-gc-post-l" />
        <span aria-hidden="true" className="wr-gc-post wr-gc-post-r" />
        <div className="wr-gc-glass proposal-paper relative text-forest-dark">
          {/* Pendulum, swinging behind the schedule */}
          <div aria-hidden="true" className="wr-gc-pendulum pointer-events-none absolute inset-0 overflow-hidden">
            <svg viewBox="0 0 400 1000" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full">
              <defs>
                <linearGradient id="wr-gc-rod" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#7a5924" />
                  <stop offset="0.35" stopColor="#f3e0aa" />
                  <stop offset="0.6" stopColor="#b08c45" />
                  <stop offset="1" stopColor="#7a5924" />
                </linearGradient>
                <radialGradient id="wr-gc-bob" cx="0.38" cy="0.32" r="0.75">
                  <stop offset="0" stopColor="#f6e2a6" />
                  <stop offset="0.35" stopColor="#d4ad5c" />
                  <stop offset="0.7" stopColor="#9a7432" />
                  <stop offset="1" stopColor="#5e431a" />
                </radialGradient>
              </defs>
              {/* suspension */}
              <rect x="186" y="0" width="28" height="10" rx="2" fill="#a8833f" />
              <g ref={(el) => { pendRefs.current[0] = el; }}>
                  <rect x="196" y="8" width="8" height="560" fill="url(#wr-gc-rod)" />
                  <rect x="185" y="500" width="30" height="44" rx="3" fill="url(#wr-gc-rod)" stroke="#6e4f1e" strokeWidth="0.8" />
                  <circle cx="200" cy="640" r="92" fill="url(#wr-gc-bob)" stroke="#5a4218" strokeWidth="2" />
                  <circle cx="200" cy="640" r="78" fill="none" stroke="#6e4f1e" strokeWidth="1.4" opacity="0.7" />
                  <circle cx="200" cy="640" r="71" fill="none" stroke="#fff1c6" strokeWidth="0.9" opacity="0.7" />
                  <circle cx="200" cy="640" r="38" fill="none" stroke="#6e4f1e" strokeWidth="1" opacity="0.55" />
                  <circle cx="200" cy="640" r="7" fill="#6e4f1e" opacity="0.7" />
                  <path d="M 200 602 L 208 640 L 200 678 L 192 640 Z" fill="none" stroke="#6e4f1e" strokeWidth="1" opacity="0.6" />
                  <path d="M 162 640 L 200 632 L 238 640 L 200 648 Z" fill="none" stroke="#6e4f1e" strokeWidth="1" opacity="0.6" />
              </g>
            </svg>
          </div>
          {/* Glass sheen */}
          <span aria-hidden="true" className="wr-gc-sheen pointer-events-none absolute inset-0" />
          {/* Engraved double rule of the glass door */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-[10px] border border-gold/60" />
          <span aria-hidden="true" className="pointer-events-none absolute inset-[15px] border border-gold/30" />
          <div className="relative z-10">{children}</div>
        </div>
      </div>

      {/* ======================= BASE / PLINTH ======================= */}
      <div aria-hidden="true" className="wr-gc-base relative select-none pointer-events-none">
        <svg viewBox="0 0 800 150" className="block w-full h-auto overflow-visible">
          <rect x="44" y="0" width="712" height="14" fill="url(#wr-gc-brass-v)" />
          <path d="M 30 14 L 770 14 L 770 34 L 30 34 Z" fill="url(#wr-gc-wood)" stroke="#120a05" strokeWidth="1" />
          <rect x="30" y="34" width="740" height="6" fill="url(#wr-gc-brass-v)" />
          <path d="M 48 40 L 752 40 L 752 104 L 48 104 Z" fill="url(#wr-gc-wood)" stroke="#120a05" strokeWidth="1" />
          {/* Engraved panel moulding */}
          <rect x="78" y="52" width="644" height="40" fill="none" stroke="#c9a45c" strokeWidth="1.2" opacity="0.75" />
          <rect x="84" y="57" width="632" height="30" fill="none" stroke="#c9a45c" strokeWidth="0.6" opacity="0.5" />
          <g stroke="#d9b972" strokeWidth="1.2" fill="none" opacity="0.75">
            <path d="M 400 72 C 380 60, 350 60, 330 72 C 350 84, 380 84, 400 72 Z" />
            <path d="M 400 72 C 420 60, 450 60, 470 72 C 450 84, 420 84, 400 72 Z" />
            <circle cx="400" cy="72" r="3" fill="#d9b972" />
            <path d="M 322 72 L 200 72 M 478 72 L 600 72" />
            <path d="M 200 66 L 190 72 L 200 78 Z M 600 66 L 610 72 L 600 78 Z" fill="#d9b972" />
          </g>
          <path d="M 18 104 L 782 104 L 782 124 L 18 124 Z" fill="url(#wr-gc-wood)" stroke="#120a05" strokeWidth="1" />
          <rect x="18" y="122" width="764" height="7" fill="url(#wr-gc-brass-v)" />
          {/* Feet */}
          {[64, 736].map((x) => (
            <g key={x}>
              <path d={`M ${x - 26} 129 L ${x + 26} 129 L ${x + 22} 142 Q ${x + 20} 148 ${x + 12} 148 L ${x - 12} 148 Q ${x - 20} 148 ${x - 22} 142 Z`} fill="url(#wr-gc-brass)" stroke="#4a3412" strokeWidth="0.8" />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};

export default GrandfatherClock;
