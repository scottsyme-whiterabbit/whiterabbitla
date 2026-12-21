// Original pen-and-ink fan palm line art, drawn in code for the proposal's
// paper pieces. Decorative only.

const r = (n: number) => Math.round(n * 10) / 10;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** One fan leaf: a curved stalk from the crown, ending in a spray of fine blades. */
function frond(cx: number, cy: number, angle: number, stalk: number, blade: number): string[] {
  const a = rad(angle);
  // Gravity: stalks pointing sideways sag more than ones pointing up.
  const sag = Math.abs(Math.cos(a)) * stalk * 0.32;
  const ex = cx + Math.cos(a) * stalk;
  const ey = cy + Math.sin(a) * stalk + sag;
  const mx = cx + Math.cos(a) * stalk * 0.55;
  const my = cy + Math.sin(a) * stalk * 0.55 - stalk * 0.06;
  const out = [`M${r(cx)} ${r(cy)}Q${r(mx)} ${r(my)} ${r(ex)} ${r(ey)}`];
  const heading = Math.atan2(ey - my, ex - mx);
  const blades = 9;
  for (let i = 0; i < blades; i++) {
    const t = i / (blades - 1) - 0.5; // -0.5 .. 0.5
    const ba = heading + t * rad(118);
    const len = blade * (1 - Math.abs(t) * 0.55);
    const tx = ex + Math.cos(ba) * len;
    const ty = ey + Math.sin(ba) * len + len * 0.22; // tips droop
    const qx = ex + Math.cos(ba) * len * 0.6;
    const qy = ey + Math.sin(ba) * len * 0.6;
    out.push(`M${r(ex)} ${r(ey)}Q${r(qx)} ${r(qy)} ${r(tx)} ${r(ty)}`);
  }
  return out;
}

/** A slender, slightly leaning trunk with ring marks, topped by a fan crown. */
function palm(baseX: number, baseY: number, height: number, lean: number, scale: number): string {
  const topX = baseX + lean;
  const topY = baseY - height;
  const c1x = baseX + lean * 0.05, c1y = baseY - height * 0.4;
  const c2x = baseX + lean * 0.55, c2y = baseY - height * 0.75;
  const at = (t: number) => {
    const u = 1 - t;
    return {
      x: u * u * u * baseX + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * topX,
      y: u * u * u * baseY + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * topY,
    };
  };
  const paths: string[] = [];
  // Two trunk edges, tapering toward the crown.
  for (const side of [-1, 1]) {
    let d = "";
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const p = at(t);
      const w = (2.6 - t * 1.3) * scale * side;
      d += `${i === 0 ? "M" : "L"}${r(p.x + w)} ${r(p.y)}`;
    }
    paths.push(d);
  }
  // Ring marks up the trunk.
  for (let i = 1; i < 26; i++) {
    const t = i / 26;
    const p = at(t);
    const w = (2.6 - t * 1.3) * scale;
    paths.push(`M${r(p.x - w)} ${r(p.y)}Q${r(p.x)} ${r(p.y + 1.3)} ${r(p.x + w)} ${r(p.y - 0.4)}`);
  }
  // Crown: upright and spreading leaves, then a short hanging skirt.
  const angles = [-168, -146, -124, -104, -86, -66, -44, -22, -4, 172];
  angles.forEach((a, i) => {
    const stalk = (15 + (i % 3) * 3) * scale;
    paths.push(...frond(topX, topY, a, stalk, 15 * scale));
  });
  for (const a of [62, 82, 100, 120]) {
    const len = 12 * scale;
    paths.push(`M${r(topX)} ${r(topY)}Q${r(topX + Math.cos(rad(a)) * len * 0.8)} ${r(topY + len * 0.4)} ${r(topX + Math.cos(rad(a)) * len)} ${r(topY + len)}`);
  }
  return paths.join("");
}

const INK = [
  palm(44, 196, 150, 14, 1),
  palm(78, 196, 96, -8, 0.72),
  // A few ground strokes.
  "M14 196Q46 193 104 196M26 199.5L52 199M64 199.5L92 199",
  "M36 196Q33 188 28 185M38 196Q38 187 41 183M84 196Q86 190 91 188M72 196Q70 191 66 190",
].join("");

interface PalmArtProps {
  className?: string;
  /** Flip horizontally, for the right-hand corner. */
  mirrored?: boolean;
}

const PalmArt = ({ className = "", mirrored = false }: PalmArtProps) => (
  <svg
    viewBox="0 0 120 204"
    aria-hidden="true"
    focusable="false"
    fill="none"
    stroke="currentColor"
    strokeWidth={0.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`pointer-events-none select-none ${className}`}
    style={mirrored ? { transform: "scaleX(-1)" } : undefined}
  >
    <path d={INK} />
  </svg>
);

export default PalmArt;
