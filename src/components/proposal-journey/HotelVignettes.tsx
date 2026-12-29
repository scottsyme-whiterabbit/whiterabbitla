import React from "react";

/* ============================================================================
   Flat, chalky-matte gouache-style SVG vignettes + isolated animated layers
   for White Rabbit LA's Hotel Journey proposal redesign.
   Every animated element sits on its own layer and respects prefers-reduced-motion
   and [data-inview="false"] pausing via hotel-journey.css.
   ============================================================================ */

/* ---------- Room 02: Valet Arch Swaying Trees (no key on arch) ---------- */
export const ValetLaurelTrees = () => (
  <>
    {/* Left cypress / laurel tree — sways gently from bottom-left */}
    <svg
      viewBox="0 0 120 260"
      aria-hidden="true"
      className="hj-anim-tree-left pointer-events-none select-none absolute bottom-0 left-[6%] sm:left-[12%] w-16 sm:w-24 lg:w-28 h-auto z-10"
    >
      <g fill="#2b4528" stroke="#1b3019" strokeWidth="1">
        <path d="M54 260 Q50 180 56 46" fill="none" stroke="#3a2f22" strokeWidth="3.5" />
        <ellipse cx="40" cy="218" rx="18" ry="8" transform="rotate(-28 40 218)" />
        <ellipse cx="68" cy="208" rx="18" ry="8" transform="rotate(25 68 208)" />
        <ellipse cx="38" cy="182" rx="17" ry="7.5" transform="rotate(-30 38 182)" fill="#365531" />
        <ellipse cx="69" cy="172" rx="17" ry="7.5" transform="rotate(28 69 172)" fill="#365531" />
        <ellipse cx="41" cy="146" rx="16" ry="7" transform="rotate(-32 41 146)" />
        <ellipse cx="66" cy="136" rx="15" ry="7" transform="rotate(30 66 136)" />
        <ellipse cx="44" cy="112" rx="14" ry="6.5" transform="rotate(-30 44 112)" fill="#3e5f37" />
        <ellipse cx="65" cy="102" rx="13" ry="6" transform="rotate(28 65 102)" fill="#3e5f37" />
        <ellipse cx="47" cy="78" rx="11" ry="5.5" transform="rotate(-26 47 78)" />
        <ellipse cx="63" cy="70" rx="10" ry="5" transform="rotate(25 63 70)" />
        <ellipse cx="56" cy="46" rx="6" ry="12" fill="#46693e" />
      </g>
    </svg>
    {/* Right cypress / laurel tree — sways gently from bottom-right */}
    <svg
      viewBox="0 0 120 260"
      aria-hidden="true"
      className="hj-anim-tree-right pointer-events-none select-none absolute bottom-0 right-[6%] sm:right-[12%] w-16 sm:w-24 lg:w-28 h-auto z-10"
    >
      <g fill="#2b4528" stroke="#1b3019" strokeWidth="1">
        <path d="M66 260 Q70 180 64 46" fill="none" stroke="#3a2f22" strokeWidth="3.5" />
        <ellipse cx="80" cy="218" rx="18" ry="8" transform="rotate(28 80 218)" />
        <ellipse cx="52" cy="208" rx="18" ry="8" transform="rotate(-25 52 208)" />
        <ellipse cx="82" cy="182" rx="17" ry="7.5" transform="rotate(30 82 182)" fill="#365531" />
        <ellipse cx="51" cy="172" rx="17" ry="7.5" transform="rotate(-28 51 172)" fill="#365531" />
        <ellipse cx="79" cy="146" rx="16" ry="7" transform="rotate(32 79 146)" />
        <ellipse cx="54" cy="136" rx="15" ry="7" transform="rotate(-30 54 136)" />
        <ellipse cx="76" cy="112" rx="14" ry="6.5" transform="rotate(30 76 112)" fill="#3e5f37" />
        <ellipse cx="55" cy="102" rx="13" ry="6" transform="rotate(-28 55 102)" fill="#3e5f37" />
        <ellipse cx="73" cy="78" rx="11" ry="5.5" transform="rotate(26 73 78)" />
        <ellipse cx="57" cy="70" rx="10" ry="5" transform="rotate(-25 57 70)" />
        <ellipse cx="64" cy="46" rx="6" ry="12" fill="#46693e" />
      </g>
    </svg>
  </>
);

/* ---------- Room 03: The Lobby Concierge Desk (bell, book, antique key w/ swaying tassel) ---------- */
export const LobbyDeskVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 420 210" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Left & right potted palms */}
    <g fill="#2e4d30" stroke="#1d331f" strokeWidth="1">
      <path d="M46 156 Q22 120 12 96 Q34 114 52 146 Z" />
      <path d="M50 152 Q36 108 38 78 Q50 106 58 144 Z" fill="#3a5d3b" />
      <path d="M56 154 Q66 112 80 94 Q68 124 60 152 Z" />
      <path d="M36 154 L64 154 L59 194 L41 194 Z" fill="#8b5537" stroke="#5d3621" />

      <path d="M374 156 Q398 120 408 96 Q386 114 368 146 Z" />
      <path d="M370 152 Q384 108 382 78 Q370 106 362 144 Z" fill="#3a5d3b" />
      <path d="M364 154 Q354 112 340 94 Q352 124 360 152 Z" />
      <path d="M356 154 L384 154 L379 194 L361 194 Z" fill="#8b5537" stroke="#5d3621" />
    </g>

    {/* Curved walnut concierge desk */}
    <path d="M72 132 L348 132 L342 198 Q210 208 78 198 Z" fill="#3b2416" stroke="#24140b" strokeWidth="1.5" />
    {/* Brass panel trim */}
    <rect x="92" y="146" width="96" height="40" rx="2" fill="#2f1c11" stroke="#b8914b" strokeWidth="1.2" />
    <rect x="232" y="146" width="96" height="40" rx="2" fill="#2f1c11" stroke="#b8914b" strokeWidth="1.2" />
    <rect x="198" y="144" width="24" height="44" rx="2" fill="#462b1b" stroke="#c6a15b" strokeWidth="1.2" />
    {/* Marble tabletop */}
    <ellipse cx="210" cy="130" rx="146" ry="18" fill="#e5d9c4" stroke="#b8a58b" strokeWidth="1.5" />
    <ellipse cx="210" cy="128" rx="142" ry="14" fill="#efe6d6" />

    {/* Leather guest ledger book (left side of desk) */}
    <g>
      <polygon points="104,124 166,114 198,124 136,134" fill="#5b281c" stroke="#36160e" strokeWidth="1.2" />
      <polygon points="104,124 136,134 136,140 104,130" fill="#efe4ce" stroke="#9d8b70" strokeWidth="0.9" />
      <polygon points="136,134 198,124 198,130 136,140" fill="#451d14" />
    </g>

    {/* Antique brass key resting on book + separately swaying tassel hanging over desk edge */}
    <g>
      <circle cx="144" cy="122" r="5" fill="none" stroke="#c8a052" strokeWidth="2.2" />
      <line x1="149" y1="122" x2="176" y2="122" stroke="#c8a052" strokeWidth="2.2" />
      <path d="M169 122 V128 M174 122 V127" stroke="#c8a052" strokeWidth="2" />
      {/* Isolated swaying key tassel */}
      <g className="hj-anim-sway" style={{ transformOrigin: "176px 124px" }}>
        <line x1="176" y1="124" x2="176" y2="144" stroke="#b98f42" strokeWidth="1.8" />
        <ellipse cx="176" cy="147" rx="4.5" ry="3.5" fill="#9c722c" />
        <path d="M171 149 L181 149 L186 177 Q176 181 166 177 Z" fill="#a87c35" stroke="#78561e" strokeWidth="0.9" />
      </g>
    </g>

    {/* Brass concierge desk bell (center-right) */}
    <g>
      <ellipse cx="268" cy="131" rx="22" ry="6" fill="#7a5822" />
      <path d="M250 129 C250 112 286 112 286 129 Z" fill="#c9a152" stroke="#8a6526" strokeWidth="1.2" />
      <rect x="265" y="109" width="6" height="5" rx="1.5" fill="#e2c380" />
      <circle cx="268" cy="108" r="3" fill="#c9a152" />
    </g>
  </svg>
);

/* ---------- Room 04: Fine-Line Timeline Icons (including Champagne Bucket!) ---------- */
export const TimelineIcon = ({ index }: { index: number }) => {
  const stroke = {
    fill: "none",
    stroke: "#9a7432",
    strokeWidth: 1.25,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const icons = [
    // 0: Antique pocket watch
    <svg key="watch" viewBox="0 0 56 56" className="w-11 h-11" aria-hidden="true">
      <g {...stroke}>
        <circle cx="28" cy="9" r="3" />
        <rect x="25.5" y="12" width="5" height="3.5" />
        <circle cx="28" cy="32" r="15" />
        <circle cx="28" cy="32" r="12" strokeWidth="0.8" />
        <path d="M28 22 V24 M28 40 V42 M18 32 H20 M36 32 H38" />
        <path d="M28 32 V25.5 M28 32 L33 34.5" />
      </g>
    </svg>,
    // 1: Champagne bucket (explicitly requested in SPEC Room 04!)
    <svg key="bucket" viewBox="0 0 56 56" className="w-11 h-11" aria-hidden="true">
      <g {...stroke}>
        <path d="M16 26 H40 L36.5 46 H19.5 Z" />
        <path d="M16 30 C11 30 11 36 16.8 36" />
        <path d="M40 30 C45 30 45 36 39.2 36" />
        <path d="M19 46 H37 L38.5 49 H17.5 Z" />
        {/* Champagne bottle angled inside ice */}
        <path d="M26 26 L33 11 L37 13 L31 26" />
        <line x1="34" y1="9" x2="38" y2="11" />
        <path d="M18 26 Q23 22 28 25 Q33 22 38 26" strokeWidth="0.9" />
      </g>
    </svg>,
    // 2: Minimalist coupe glass
    <svg key="coupe" viewBox="0 0 56 56" className="w-11 h-11" aria-hidden="true">
      <g {...stroke}>
        <path d="M13 15 H43 C43 24.5 36.5 30.5 28 30.5 C19.5 30.5 13 24.5 13 15 Z" />
        <line x1="28" y1="30.5" x2="28" y2="46" />
        <path d="M19 47 C22.5 45.8 33.5 45.8 37 47" />
      </g>
    </svg>,
    // 3: Concierge hand / desk bell
    <svg key="bell" viewBox="0 0 56 56" className="w-11 h-11" aria-hidden="true">
      <g {...stroke}>
        <path d="M13 40 H43" />
        <path d="M15 40 C15 26 41 26 41 40" />
        <line x1="28" y1="22" x2="28" y2="26" />
        <circle cx="28" cy="20" r="2.2" />
        <path d="M11 43 H45" />
      </g>
    </svg>,
    // 4: Three-arm candelabra
    <svg key="candelabra" viewBox="0 0 56 56" className="w-11 h-11" aria-hidden="true">
      <g {...stroke}>
        <line x1="28" y1="14" x2="28" y2="46" />
        <path d="M16 20 V26 C16 32 28 32 28 32 C28 32 40 32 40 26 V20" />
        <path d="M20 46 H36" />
        <path d="M28 9 C26.5 11.5 29.5 11.5 28 9 Z" />
        <path d="M16 15 C14.5 17.5 17.5 17.5 16 15 Z" />
        <path d="M40 15 C38.5 17.5 41.5 17.5 40 15 Z" />
      </g>
    </svg>,
  ];
  return icons[index % icons.length];
};

/* ---------- Room 04: Curved Walnut Bar & Emerald Velvet Stools ---------- */
export const BarVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 420 190" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Potted palms flanking bar */}
    <g fill="#2e4d30" stroke="#1b301d" strokeWidth="1">
      <path d="M44 134 Q18 98 12 72 Q34 94 48 124 Z" />
      <path d="M50 132 Q42 86 50 58 Q58 88 56 126 Z" fill="#3b5e3c" />
      <path d="M34 134 L62 134 L57 174 L39 174 Z" fill="#8b5537" />
      <path d="M376 134 Q402 98 408 72 Q386 94 372 124 Z" />
      <path d="M370 132 Q378 86 370 58 Q362 88 364 126 Z" fill="#3b5e3c" />
      <path d="M358 134 L386 134 L381 174 L363 174 Z" fill="#8b5537" />
    </g>

    {/* Curved walnut bar body */}
    <path d="M84 96 L336 96 L328 168 Q210 182 92 168 Z" fill="#3a2214" stroke="#24130a" strokeWidth="1.5" />
    <path d="M76 92 Q210 112 344 92 Q344 82 332 80 Q210 98 88 80 Q76 82 76 92 Z" fill="#5e3a21" stroke="#2d190d" strokeWidth="1.3" />
    {/* Brass foot rail */}
    <path d="M96 164 Q210 176 324 164" fill="none" stroke="#c59d52" strokeWidth="3" />

    {/* Glowing brass bar lamp (separate animated glow layer) */}
    <g>
      <circle cx="144" cy="64" r="24" fill="rgba(235, 174, 84, 0.25)" className="hj-anim-glow" />
      <rect x="141" y="72" width="6" height="14" fill="#a88038" />
      <ellipse cx="144" cy="87" rx="11" ry="3.5" fill="#8c6728" />
      <polygon points="131,73 157,73 151,54 137,54" fill="#d99a49" stroke="#8a5a20" strokeWidth="1.2" className="hj-anim-glow" />
    </g>

    {/* Two cocktail glasses on bar top */}
    <g stroke="#8e7a62" strokeWidth="1.2" fill="rgba(232, 224, 210, 0.5)">
      <polygon points="196,68 216,68 206,79" />
      <line x1="206" y1="79" x2="206" y2="91" />
      <line x1="199" y1="91" x2="213" y2="91" />
      <polygon points="246,68 266,68 256,79" />
      <line x1="256" y1="79" x2="256" y2="91" />
      <line x1="249" y1="91" x2="263" y2="91" />
    </g>

    {/* Two emerald velvet bar stools */}
    <g>
      {/* Left stool */}
      <path d="M132 108 Q132 96 154 96 Q176 96 176 108 L174 130 Q154 136 134 130 Z" fill="#17422d" stroke="#0c2418" strokeWidth="1.3" />
      <line x1="140" y1="132" x2="136" y2="178" stroke="#2c1c12" strokeWidth="3.5" />
      <line x1="168" y1="132" x2="172" y2="178" stroke="#2c1c12" strokeWidth="3.5" />
      <line x1="138" y1="160" x2="170" y2="160" stroke="#b58d43" strokeWidth="2" />
      {/* Right stool */}
      <path d="M244 108 Q244 96 266 96 Q288 96 288 108 L286 130 Q266 136 246 130 Z" fill="#17422d" stroke="#0c2418" strokeWidth="1.3" />
      <line x1="252" y1="132" x2="248" y2="178" stroke="#2c1c12" strokeWidth="3.5" />
      <line x1="280" y1="132" x2="284" y2="178" stroke="#2c1c12" strokeWidth="3.5" />
      <line x1="250" y1="160" x2="282" y2="160" stroke="#b58d43" strokeWidth="2" />
    </g>
  </svg>
);

/* ---------- Room 05: Beverly Hills Hotel Greenery & Balustrade ---------- */
export const GalleryGreeneryVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 420 150" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Stone garden balustrade */}
    <rect x="130" y="98" width="160" height="8" rx="2" fill="#d9ccb5" stroke="#9e8f77" strokeWidth="1" />
    <rect x="130" y="134" width="160" height="10" rx="2" fill="#cbbba0" stroke="#9e8f77" strokeWidth="1" />
    {[146, 168, 190, 212, 234, 256, 274].map((x) => (
      <rect key={x} x={x} y="106" width="8" height="28" rx="3" fill="#e1d5bf" stroke="#a6977f" strokeWidth="0.9" />
    ))}
    {/* Left banana leaves + bird of paradise */}
    <g fill="#2b4c2e" stroke="#18301b" strokeWidth="1">
      <path d="M18 148 Q16 74 52 24 Q68 78 66 148 Z" />
      <path d="M44 148 Q72 86 132 54 Q112 104 92 148 Z" fill="#3a603c" />
      <path d="M6 148 Q46 112 118 106 Q88 134 52 148 Z" fill="#234026" />
      {/* Bird of paradise orange blossom */}
      <path d="M84 90 Q100 66 116 58 Q106 80 94 94 Z" fill="#d86c28" stroke="#8a3c12" />
      <path d="M90 92 Q112 76 124 72 Q108 90 96 96 Z" fill="#e8943a" stroke="#8a3c12" />
    </g>
    {/* Right banana leaves + bird of paradise */}
    <g fill="#2b4c2e" stroke="#18301b" strokeWidth="1">
      <path d="M402 148 Q404 74 368 24 Q352 78 354 148 Z" />
      <path d="M376 148 Q348 86 288 54 Q308 104 328 148 Z" fill="#3a603c" />
      <path d="M414 148 Q374 112 302 106 Q332 134 368 148 Z" fill="#234026" />
      <path d="M336 90 Q320 66 304 58 Q314 80 326 94 Z" fill="#d86c28" stroke="#8a3c12" />
      <path d="M330 92 Q308 76 296 72 Q312 90 324 96 Z" fill="#e8943a" stroke="#8a3c12" />
    </g>
  </svg>
);

/* ---------- Room 06: Ballroom Wrought-Iron Chandelier with Softly Flickering Bulbs ---------- */
export const BallroomChandelier = ({ className = "" }: { className?: string }) => {
  const bulbs = [
    { x: 96, y: 112, delay: "0s" },
    { x: 138, y: 122, delay: "0.9s" },
    { x: 186, y: 128, delay: "1.8s" },
    { x: 234, y: 128, delay: "0.4s" },
    { x: 282, y: 122, delay: "1.3s" },
    { x: 324, y: 112, delay: "2.1s" },
  ];
  return (
    <svg viewBox="0 0 420 156" aria-hidden="true" className={`w-full max-w-[380px] lg:max-w-[460px] mx-auto h-auto select-none pointer-events-none ${className}`}>
      {/* Center chain */}
      <line x1="210" y1="0" x2="210" y2="54" stroke="#18120e" strokeWidth="5" strokeDasharray="7 3" />
      {/* Suspension rods */}
      <line x1="210" y1="22" x2="96" y2="76" stroke="#1e1712" strokeWidth="2.5" />
      <line x1="210" y1="22" x2="324" y2="76" stroke="#1e1712" strokeWidth="2.5" />
      <line x1="210" y1="22" x2="160" y2="76" stroke="#1e1712" strokeWidth="2" />
      <line x1="210" y1="22" x2="260" y2="76" stroke="#1e1712" strokeWidth="2" />
      {/* Wrought-iron crown ring */}
      <ellipse cx="210" cy="82" rx="124" ry="22" fill="none" stroke="#14100d" strokeWidth="14" />
      <ellipse cx="210" cy="82" rx="124" ry="22" fill="none" stroke="#3c2f24" strokeWidth="2" strokeDasharray="8 6" />
      {/* Fleur-de-lis crest points */}
      {[110, 150, 190, 230, 270, 310].map((x) => (
        <path key={x} d={`M${x} 62 L${x - 4} 52 L${x} 46 L${x + 4} 52 Z`} fill="#19130f" />
      ))}
      {/* Hanging Edison flame bulbs on isolated animated glow layers */}
      {bulbs.map((b, idx) => (
        <g key={idx} className="hj-anim-glow" style={{ animationDelay: b.delay }}>
          <line x1={b.x} y1={b.y - 26} x2={b.x} y2={b.y - 6} stroke="#1a1410" strokeWidth="2" />
          <circle cx={b.x} cy={b.y + 4} r="18" fill="rgba(244, 186, 86, 0.32)" />
          <ellipse cx={b.x} cy={b.y + 4} rx="5.5" ry="9" fill="#f9d88b" stroke="#c88d32" strokeWidth="1" />
          <ellipse cx={b.x} cy={b.y + 3} rx="2" ry="4.5" fill="#fff7dc" />
        </g>
      ))}
    </svg>
  );
};

/* ---------- Room 06: Ballroom Bottom Table (Red Lamp, Cigar w/ Billowing Smoke, Silver Urn Champagne) ---------- */
export const BallroomTableVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 420 175" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Draped linen table edge */}
    <path d="M24 148 Q210 132 396 148 L396 175 L24 175 Z" fill="#dfd2bc" stroke="#b5a387" strokeWidth="1" />

    {/* Red glowing lamp (left) */}
    <g>
      <circle cx="96" cy="96" r="28" fill="rgba(218, 96, 52, 0.24)" className="hj-anim-glow" />
      <rect x="92" y="110" width="8" height="24" fill="#8b6629" />
      <ellipse cx="96" cy="136" rx="16" ry="5" fill="#70511e" />
      <polygon points="76,112 116,112 108,80 84,80" fill="#a83b24" stroke="#681f11" strokeWidth="1.2" className="hj-anim-glow" />
      <line x1="90" y1="81" x2="86" y2="111" stroke="#c9653e" strokeWidth="0.9" opacity="0.6" />
      <line x1="102" y1="81" x2="106" y2="111" stroke="#c9653e" strokeWidth="0.9" opacity="0.6" />
    </g>

    {/* Cigar in brass ashtray + isolated rising smoke layer (kept strictly inside vignette, never over logos) */}
    <g>
      <g className="hj-anim-smoke">
        <path d="M196 112 Q188 94 200 78 Q210 62 196 44" fill="none" stroke="rgba(145, 132, 116, 0.55)" strokeWidth="4" strokeLinecap="round" />
        <path d="M202 108 Q212 90 198 72 Q190 56 204 36" fill="none" stroke="rgba(165, 152, 136, 0.35)" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <ellipse cx="182" cy="140" rx="26" ry="9" fill="#8c6728" stroke="#5c4217" strokeWidth="1.2" />
      <ellipse cx="182" cy="139" rx="20" ry="6" fill="#5e4318" />
      <rect x="172" y="131" width="38" height="7" rx="3" transform="rotate(-14 172 131)" fill="#5c351d" stroke="#361e0f" strokeWidth="1" />
      <circle cx="209" cy="126" r="2.8" fill="#d96b38" className="hj-anim-glow" />
    </g>

    {/* Antique silver urn champagne bucket on pedestal (right) */}
    <g>
      {/* Champagne bottle angled out of ice */}
      <g transform="rotate(20 318 86)">
        <rect x="309" y="50" width="18" height="58" rx="6" fill="#183622" stroke="#0d2114" strokeWidth="1.2" />
        <rect x="313" y="34" width="10" height="22" rx="3" fill="#c79f50" stroke="#8b6926" strokeWidth="1" />
      </g>
      {/* Ice cubes mound */}
      <ellipse cx="304" cy="96" rx="36" ry="10" fill="#dfe4e6" stroke="#9aa3a8" strokeWidth="1" />
      {/* Silver urn body */}
      <path d="M266 96 L342 96 C340 132 326 144 304 144 C282 144 268 132 266 96 Z" fill="#9ea4a6" stroke="#585e61" strokeWidth="1.3" />
      {/* Urn handles */}
      <path d="M267 104 C253 104 253 122 271 124" fill="none" stroke="#6d7375" strokeWidth="3.5" />
      <path d="M341 104 C355 104 355 122 337 124" fill="none" stroke="#6d7375" strokeWidth="3.5" />
      {/* Pedestal base */}
      <rect x="294" y="144" width="20" height="12" fill="#7c8285" />
      <ellipse cx="304" cy="158" rx="28" ry="7" fill="#8b9194" stroke="#555b5e" strokeWidth="1.2" />
    </g>
  </svg>
);

/* ---------- Room 07: The Lounge (Emerald Velvet Club Chair, Glowing Lamp, Whiskey) ---------- */
export const LoungeChairVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 380 220" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Tufted emerald velvet club chair (right) */}
    <g>
      <path d="M168 78 Q170 50 236 50 Q302 50 304 78 L310 158 Q236 168 162 158 Z" fill="#143a27" stroke="#0a2015" strokeWidth="1.5" />
      {/* Armrests */}
      <path d="M150 116 Q150 100 176 100 L182 164 L152 164 Z" fill="#103020" stroke="#091d13" strokeWidth="1.4" />
      <path d="M294 100 Q328 100 328 118 L322 168 L290 168 Z" fill="#18452e" stroke="#091d13" strokeWidth="1.4" />
      {/* Seat cushion */}
      <ellipse cx="242" cy="152" rx="68" ry="18" fill="#1b4d34" stroke="#0c2619" strokeWidth="1.3" />
      {/* Tufting buttons */}
      {[196, 224, 252, 278].map((x) => (
        <circle key={x} cx={x} cy="84" r="2.3" fill="#091d13" />
      ))}
      {[210, 238, 266].map((x) => (
        <circle key={x} cx={x} cy="108" r="2.3" fill="#091d13" />
      ))}
      {/* Chair wooden legs */}
      <rect x="164" y="168" width="9" height="22" fill="#2c190f" />
      <rect x="304" y="168" width="9" height="22" fill="#2c190f" />
    </g>

    {/* Brass side table (left) */}
    <ellipse cx="114" cy="166" rx="68" ry="20" fill="#8b6636" stroke="#533a1b" strokeWidth="1.5" />
    <ellipse cx="114" cy="164" rx="62" ry="16" fill="#9c7542" />

    {/* Fringed brass lamp with isolated warm glow */}
    <g>
      <circle cx="96" cy="84" r="44" fill="rgba(238, 174, 78, 0.28)" className="hj-anim-glow" />
      <rect x="92" y="114" width="8" height="36" fill="#9c7530" />
      <ellipse cx="96" cy="152" rx="18" ry="5.5" fill="#7c5a20" />
      <polygon points="62,114 130,114 114,62 78,62" fill="#c9883e" stroke="#7d4b18" strokeWidth="1.3" className="hj-anim-glow" />
      {/* Tassel fringe */}
      <line x1="63" y1="118" x2="129" y2="118" stroke="#9d6423" strokeWidth="4" strokeDasharray="3 2" />
    </g>

    {/* Cut-crystal whiskey glass */}
    <g>
      <rect x="128" y="124" width="32" height="36" rx="3" fill="rgba(244, 236, 220, 0.45)" stroke="#7a6852" strokeWidth="1.3" />
      <rect x="131" y="138" width="26" height="19" rx="2" fill="#b86c22" opacity="0.88" />
      <line x1="136" y1="128" x2="136" y2="156" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
    </g>
  </svg>
);

/* ---------- Room 08: The Suites Bellhop Trolley Vignette ---------- */
export const SuitesTrolleyVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 380 310" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Burgundy carpet beneath trolley */}
    <polygon points="74,284 294,254 342,276 132,306" fill="#5e1f26" stroke="#3c1116" strokeWidth="1.2" />
    {/* Potted palm (left) */}
    <g fill="#2e4d30" stroke="#1b301d" strokeWidth="1">
      <path d="M56 212 Q16 174 14 140 Q42 162 60 202 Z" />
      <path d="M62 208 Q44 150 56 112 Q68 152 68 198 Z" fill="#3b5f3d" />
      <path d="M68 210 Q90 162 114 144 Q94 176 74 206 Z" />
      <path d="M44 212 L84 212 L77 268 L51 268 Z" fill="#8b5537" stroke="#5c3621" />
    </g>

    {/* Brass trolley arch */}
    <path d="M126 254 L126 84 C126 42 292 42 292 84 L292 254" fill="none" stroke="#c39a4b" strokeWidth="9" strokeLinecap="round" />
    <path d="M126 254 L126 84 C126 42 292 42 292 84 L292 254" fill="none" stroke="#856325" strokeWidth="1.5" />
    <circle cx="209" cy="48" r="8" fill="#c39a4b" stroke="#7d5c21" strokeWidth="1.5" />
    <line x1="168" y1="74" x2="250" y2="74" stroke="#b58d43" strokeWidth="4" />

    {/* Cream White Rabbit steamer trunk (bottom) */}
    <g>
      <rect x="134" y="196" width="150" height="58" rx="4" fill="#efe3cb" stroke="#7e6132" strokeWidth="1.5" />
      <rect x="134" y="196" width="150" height="10" fill="#c39a4b" opacity="0.65" />
      <rect x="160" y="196" width="10" height="58" fill="#c39a4b" opacity="0.55" />
      <rect x="248" y="196" width="10" height="58" fill="#c39a4b" opacity="0.55" />
      <text x="209" y="232" textAnchor="middle" fill="#3a2819" fontFamily="'Homemade Apple', Georgia, serif" fontSize="14">
        White Rabbit
      </text>
    </g>

    {/* Emerald leather suitcase (middle) */}
    <g>
      <rect x="148" y="154" width="122" height="42" rx="4" fill="#17402b" stroke="#0c2317" strokeWidth="1.4" />
      <rect x="174" y="154" width="7" height="42" fill="#b89044" opacity="0.65" />
      <rect x="238" y="154" width="7" height="42" fill="#b89044" opacity="0.65" />
      <path d="M196 154 C196 146 222 146 222 154" fill="none" stroke="#9b732e" strokeWidth="3.5" />
    </g>

    {/* Brown WR hatbox (top) */}
    <g>
      <rect x="164" y="114" width="90" height="40" rx="6" fill="#703d22" stroke="#452311" strokeWidth="1.4" />
      <text x="209" y="140" textAnchor="middle" fill="#d9b468" fontFamily="Ogg, Georgia, serif" fontSize="16" letterSpacing="2">
        WR
      </text>
    </g>

    {/* Black top hat & white magician gloves */}
    <g>
      <ellipse cx="204" cy="112" rx="28" ry="6" fill="#151312" />
      <rect x="184" y="84" width="40" height="28" rx="3" fill="#1d1a18" stroke="#0c0a09" strokeWidth="1.2" />
      <rect x="184" y="104" width="40" height="5" fill="#2e2925" />
      {/* White gloves draped over hatbox */}
      <path d="M222 108 Q242 106 254 120 L248 138 Q236 130 226 122 Z" fill="#f5efe2" stroke="#b9ad97" strokeWidth="1.1" />
    </g>

    {/* Trolley base & brass casters */}
    <rect x="118" y="254" width="182" height="12" rx="5" fill="#1b402d" stroke="#b58d43" strokeWidth="2" />
    <circle cx="144" cy="274" r="10" fill="#3a2f26" stroke="#b58d43" strokeWidth="2.5" />
    <circle cx="274" cy="274" r="10" fill="#3a2f26" stroke="#b58d43" strokeWidth="2.5" />
  </svg>
);

/* ---------- Room 10: The Concierge Blotter, Wax-Sealed Envelope, Fountain Pen & Key ---------- */
export const ConciergeBlotterVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 380 170" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Forest-green leather desk blotter */}
    <g transform="rotate(-7 190 95)">
      <rect x="58" y="34" width="236" height="110" rx="8" fill="#183a28" stroke="#0d2116" strokeWidth="1.6" />
      <rect x="65" y="41" width="222" height="96" rx="5" fill="none" stroke="#9e7b3b" strokeWidth="1" strokeDasharray="4 3" opacity="0.65" />
      {/* Cream envelope with crimson WR wax seal */}
      <rect x="98" y="54" width="144" height="74" rx="2" fill="#f4ebd8" stroke="#b8a586" strokeWidth="1.2" />
      <polyline points="98,54 170,96 242,54" fill="none" stroke="#cbbba0" strokeWidth="1.2" />
      <circle cx="170" cy="92" r="15" fill="#7c201b" stroke="#53120f" strokeWidth="1.5" />
      <text x="170" y="96" textAnchor="middle" fill="#e6c687" fontFamily="Ogg, Georgia, serif" fontSize="10" letterSpacing="1">
        WR
      </text>
    </g>
    {/* Gold fountain pen */}
    <g transform="rotate(30 250 102)">
      <rect x="245" y="48" width="11" height="92" rx="5" fill="#c79e4e" stroke="#7d5c20" strokeWidth="1.2" />
      <polygon points="245,140 256,140 250.5,156" fill="#e0be76" stroke="#7d5c20" strokeWidth="1" />
    </g>
    {/* Antique brass key with burgundy tassel */}
    <g transform="rotate(-14 304 118)">
      <circle cx="294" cy="96" r="11" fill="none" stroke="#c79e4e" strokeWidth="3.5" />
      <line x1="294" y1="107" x2="294" y2="148" stroke="#c79e4e" strokeWidth="4" />
      <path d="M294 136 H305 M294 144 H303" stroke="#c79e4e" strokeWidth="3.5" />
      <path d="M304 102 L326 138 Q316 146 306 140 Z" fill="#6b1f26" stroke="#421015" strokeWidth="1" />
    </g>
  </svg>
);

/* ---------- Room 11: Back of House Key Rack & Swaying "SUSPEND EVERYTHING" Door Hanger ---------- */
/* SPEC: Tuck the hanger's tassel strictly INSIDE the card border throughout the full sway! */
export const BackOfHouseKeyRackVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 380 225" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Warm walnut wood backing panel — contained cleanly inside card */}
    <rect x="28" y="18" width="324" height="196" rx="6" fill="#3a2315" stroke="#22130a" strokeWidth="1.4" />
    <rect x="44" y="26" width="292" height="24" rx="3" fill="#52331f" stroke="#2c1a0e" strokeWidth="1.3" />

    {/* Four brass key hooks */}
    {[104, 174, 232, 288].map((x) => (
      <g key={x}>
        <circle cx={x} cy="38" r="4.5" fill="#c79f50" stroke="#785820" strokeWidth="1" />
        <line x1={x} y1="42" x2={x} y2="52" stroke="#c79f50" strokeWidth="2.5" />
      </g>
    ))}

    {/* Swaying "SUSPEND EVERYTHING" hotel door hanger — tassel tucked strictly inside y <= 206 */}
    <g className="hj-anim-sway" style={{ transformOrigin: "104px 44px" }}>
      <rect x="68" y="42" width="72" height="122" rx="30" fill="#f3e9d6" stroke="#b59e7a" strokeWidth="1.4" />
      <circle cx="104" cy="64" r="14" fill="#3a2315" stroke="#b59e7a" strokeWidth="1.4" />
      <text x="104" y="106" textAnchor="middle" fill="#3a2416" fontFamily="Ogg, Georgia, serif" fontSize="11.5" letterSpacing="1.2">
        SUSPEND
      </text>
      <text x="104" y="121" textAnchor="middle" fill="#3a2416" fontFamily="Ogg, Georgia, serif" fontSize="9.5" letterSpacing="0.8">
        EVERYTHING
      </text>
      <text x="104" y="142" textAnchor="middle" fill="#7c6346" fontFamily="'Homemade Apple', Georgia, serif" fontSize="8">
        White Rabbit
      </text>
      {/* Short burgundy tassel safely tucked inside the card border */}
      <circle cx="104" cy="156" r="2.8" fill="#5c1b22" />
      <path d="M99 162 L109 162 L114 202 Q104 207 94 202 Z" fill="#6b1f26" stroke="#421015" strokeWidth="1" />
    </g>

    {/* Hanging brass keys & burgundy tassels on hooks 2, 3, 4 */}
    {[174, 232, 288].map((x, idx) => (
      <g key={x}>
        <circle cx={x} cy="56" r="9" fill="none" stroke="#c79f50" strokeWidth="2.8" />
        {/* Burgundy tassel */}
        <path d={`M${x - 7} 66 L${x + 5} 66 L${x + 11} 128 Q${x - 1} 133 ${x - 13} 128 Z`} fill="#6b1f26" stroke="#3f1015" strokeWidth="1" />
        {/* Brass room key (on hooks 3 and 4) */}
        {idx >= 1 && (
          <g>
            <line x1={x + 6} y1="64" x2={x + 14} y2="146" stroke="#c79f50" strokeWidth="4" />
            <path d={`M${x + 13} 134 H${x + 24} M${x + 14} 142 H${x + 22}`} stroke="#c79f50" strokeWidth="3.2" />
          </g>
        )}
      </g>
    ))}
  </svg>
);

/* ---------- Room 12: Housekeeping Turndown Service (WR Towel, Chocolate on Silver Tray, Note Card) ---------- */
export const HousekeepingTurndownVignette = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 380 156" aria-hidden="true" className={`w-full h-auto select-none pointer-events-none ${className}`}>
    {/* Folded ivory linen towel with WR monogram */}
    <g transform="rotate(-10 138 88)">
      <rect x="64" y="42" width="136" height="84" rx="10" fill="#efe6d6" stroke="#c5b69b" strokeWidth="1.4" />
      <rect x="74" y="52" width="116" height="64" rx="6" fill="#f7f0e2" stroke="#d8cbb4" strokeWidth="1" />
      <text x="132" y="92" textAnchor="middle" fill="#9c7a3e" fontFamily="Ogg, Georgia, serif" fontSize="22" letterSpacing="2">
        WR
      </text>
    </g>
    {/* Silver tray with gold-wrapped turndown chocolate */}
    <ellipse cx="264" cy="96" rx="48" ry="18" fill="#a8adaf" stroke="#666d70" strokeWidth="1.4" />
    <ellipse cx="264" cy="95" rx="38" ry="13" fill="#c7ccce" stroke="#7d8487" strokeWidth="0.9" />
    <circle cx="264" cy="84" r="14" fill="#c7983e" stroke="#855f1d" strokeWidth="1.2" />
    <path d="M254 80 Q264 72 274 80 M256 88 Q264 82 272 88" fill="none" stroke="#f0d38c" strokeWidth="1.2" />
    {/* Small WR note card */}
    <g transform="rotate(8 286 126)">
      <rect x="258" y="106" width="54" height="36" rx="2" fill="#f5ecdb" stroke="#baa98c" strokeWidth="1.1" />
      <text x="285" y="129" textAnchor="middle" fill="#8b692c" fontFamily="Ogg, Georgia, serif" fontSize="13">
        WR
      </text>
    </g>
  </svg>
);

/* ---------- Room 13: The Game Room Casino Table (Spinning Perspective Roulette Wheel + Tumble-Once Dice) ---------- */
export const GameRoomCasinoVignette = ({
  tumbled,
  className = "",
}: {
  tumbled: boolean;
  className?: string;
}) => (
  <div className={`relative w-full max-w-[420px] mx-auto select-none pointer-events-none ${className}`} aria-hidden="true">
    <svg viewBox="0 0 420 250" className="w-full h-auto block">
      {/* Walnut rail & emerald casino felt */}
      <path d="M20 74 Q145 36 398 92 L404 236 L16 236 Z" fill="#472816" stroke="#24130a" strokeWidth="2" />
      <path d="M28 84 Q148 48 390 100 L394 226 L24 226 Z" fill="#123a27" stroke="#0a2417" strokeWidth="1.5" />
      {/* Gold felt table line */}
      <path d="M40 198 L382 198" stroke="rgba(198, 161, 91, 0.35)" strokeWidth="1.5" />

      {/* Antique walnut roulette outer bowl (perspective ellipse) */}
      <ellipse cx="148" cy="148" rx="108" ry="56" fill="#4a2a16" stroke="#26140a" strokeWidth="2.5" />
      <ellipse cx="148" cy="144" rx="94" ry="46" fill="#633a1e" stroke="#b68d43" strokeWidth="1.6" />
      <ellipse cx="148" cy="144" rx="82" ry="39" fill="#1d1714" />

      {/* Chip stack (right of wheel) */}
      <g>
        {[0, 6, 12, 18, 24, 30].map((dy) => (
          <ellipse key={dy} cx="294" cy={168 - dy} rx="18" ry="7" fill={dy % 12 === 0 ? "#e6d8bd" : "#b88f44"} stroke="#6d5222" strokeWidth="1" />
        ))}
      </g>

      {/* Brass RESERVED table sign */}
      <g transform="rotate(-8 318 202)">
        <polygon points="248,186 368,180 374,220 254,226" fill="#b38a3f" stroke="#6c4f1d" strokeWidth="1.5" />
        <polygon points="253,190 364,185 369,215 258,221" fill="none" stroke="#e4c583" strokeWidth="0.9" opacity="0.7" />
        <text x="311" y="209" textAnchor="middle" fill="#23160b" fontFamily="Ogg, Georgia, serif" fontSize="17" letterSpacing="2">
          RESERVED
        </text>
      </g>

      {/* Two ivory dice — tumble once on first view, then settle */}
      <g className="hj-dice-1" data-tumbled={tumbled ? "true" : "false"}>
        <rect x="272" y="42" width="28" height="28" rx="4" transform="rotate(-14 286 56)" fill="#f3e8d2" stroke="#9e8b6e" strokeWidth="1.3" />
        <circle cx="280" cy="50" r="2" fill="#6b1f1c" />
        <circle cx="291" cy="50" r="2" fill="#6b1f1c" />
        <circle cx="286" cy="56" r="2" fill="#6b1f1c" />
        <circle cx="280" cy="62" r="2" fill="#6b1f1c" />
        <circle cx="291" cy="62" r="2" fill="#6b1f1c" />
      </g>
      <g className="hj-dice-2" data-tumbled={tumbled ? "true" : "false"}>
        <rect x="304" y="76" width="28" height="28" rx="4" transform="rotate(12 318 90)" fill="#f3e8d2" stroke="#9e8b6e" strokeWidth="1.3" />
        <circle cx="312" cy="84" r="2" fill="#6b1f1c" />
        <circle cx="324" cy="84" r="2" fill="#6b1f1c" />
        <circle cx="312" cy="96" r="2" fill="#6b1f1c" />
        <circle cx="324" cy="96" r="2" fill="#6b1f1c" />
      </g>
    </svg>

    {/* Isolated circular roulette wheel rotating smoothly inside matching perspective parent */}
    <div
      style={{
        position: "absolute",
        left: "16.1%",
        top: "25.6%",
        width: "38.2%",
        aspectRatio: "1 / 1",
        transform: "scaleY(0.475)",
        transformOrigin: "center center",
      }}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full hj-anim-roulette">
        {Array.from({ length: 18 }).map((_, i) => {
          const a1 = (i * 20 * Math.PI) / 180;
          const a2 = ((i + 1) * 20 * Math.PI) / 180;
          const x1 = 60 + 56 * Math.cos(a1);
          const y1 = 60 + 56 * Math.sin(a1);
          const x2 = 60 + 56 * Math.cos(a2);
          const y2 = 60 + 56 * Math.sin(a2);
          const fill = i === 0 ? "#185234" : i % 2 === 0 ? "#7c1f1a" : "#181513";
          return (
            <path
              key={i}
              d={`M60,60 L${x1.toFixed(1)},${y1.toFixed(1)} A56,56 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`}
              fill={fill}
              stroke="#c6a15b"
              strokeWidth="0.9"
            />
          );
        })}
        <circle cx="60" cy="60" r="32" fill="#4f2f18" stroke="#c6a15b" strokeWidth="1.5" />
        {/* Brass turret cross */}
        <line x1="36" y1="60" x2="84" y2="60" stroke="#e0bf7c" strokeWidth="4" strokeLinecap="round" />
        <line x1="60" y1="36" x2="60" y2="84" stroke="#e0bf7c" strokeWidth="4" strokeLinecap="round" />
        <circle cx="60" cy="60" r="9" fill="#c6a15b" stroke="#78561e" strokeWidth="2" />
      </svg>
    </div>
  </div>
);
