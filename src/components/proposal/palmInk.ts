// Original pen-and-ink California palm line art, generated in code for the
// proposal's paper pieces: a tall slender palm with one companion. The fronds
// rise from the crown and fan up and out, with only the tips arching over.

const r = (n: number) => Math.round(n * 10) / 10;
const rad = (deg: number) => (deg * Math.PI) / 180;

type Pt = { x: number; y: number };

/** Small repeatable wobble, so the hand-drawn irregularity never changes between renders. */
function wobbler(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647 - 0.5;
  };
}

const bez = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt => {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
};

/**
 * One feather frond, as in a botanical engraving: a single long rib that
 * leaves the crown going up and out (`lean` is degrees from straight up,
 * negative to the left) and arcs over like a fountain by `arch` degrees, most
 * of it near the tip. Short fine leaflets follow the rib on both sides,
 * angled forward toward the tip and shortening as they reach it.
 */
function frond(c: Pt, lean: number, len: number, arch: number, leaf: number, w: () => number): string[] {
  const side = lean >= 0 ? 1 : -1;
  const steps = 40;
  const pts: { p: Pt; h: number }[] = [];
  let p = { ...c };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const h = rad(lean + side * arch * Math.pow(t, 1.5));
    pts.push({ p: { ...p }, h });
    p = { x: p.x + Math.sin(h) * (len / steps), y: p.y - Math.cos(h) * (len / steps) };
  }
  const out = ["M" + pts.map(({ p }) => `${r(p.x)} ${r(p.y)}`).join("L")];

  for (let i = 5; i <= steps; i++) {
    const t = i / steps;
    const { p: at, h } = pts[i];
    const size = leaf * Math.min(1, (t - 0.08) / 0.16) * (1 - 0.72 * t) * (1 + w() * 0.12);
    for (const s of [-1, 1]) {
      const a = h + s * rad(40 + w() * 5);
      // A touch of weight so the strokes hang rather than bristle.
      const e = { x: at.x + Math.sin(a) * size, y: at.y - Math.cos(a) * size + size * 0.22 };
      out.push(`M${r(at.x)} ${r(at.y)}L${r(e.x)} ${r(e.y)}`);
    }
  }
  return out;
}

/** A tall, slender, slightly curved trunk with sparse ring marks and an open, rising crown. */
function palm(base: Pt, height: number, lean: number, scale: number, seed: number): string {
  const w = wobbler(seed);
  const top = { x: base.x + lean, y: base.y - height };
  const c1 = { x: base.x - lean * 0.25, y: base.y - height * 0.4 };
  const c2 = { x: base.x + lean * 0.45, y: base.y - height * 0.78 };
  const at = (t: number) => bez(base, c1, c2, top, t);
  const half = (t: number) => (1.0 + 1.2 * Math.pow(1 - t, 6) + 0.3 * Math.pow(t, 8)) * scale;
  const paths: string[] = [];

  for (const side of [-1, 1]) {
    let d = "";
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const p = at(t);
      d += `${i === 0 ? "M" : "L"}${r(p.x + half(t) * side)} ${r(p.y)}`;
    }
    paths.push(d);
  }

  // Sparse ring marks, most of them only part of the way across.
  const rings = Math.round(height / (7 * scale));
  for (let i = 1; i < rings; i++) {
    const t = i / rings;
    const p = at(t);
    const hw = half(t);
    const from = i % 2 === 0 ? -hw : -hw * 0.2;
    const to = i % 2 === 0 ? hw * 0.3 : hw;
    paths.push(`M${r(p.x + from)} ${r(p.y)}Q${r(p.x + (from + to) / 2)} ${r(p.y + 0.9 * scale)} ${r(p.x + to)} ${r(p.y + w() * 0.4)}`);
  }

  // The crown: [lean from vertical, length, how far the tip arches over].
  const crown: [number, number, number][] = [
    [-66, 62, 78], [-44, 76, 84], [-24, 82, 70], [-7, 70, 40],
    [9, 74, 46], [27, 82, 74], [47, 74, 86], [68, 60, 76],
  ];
  for (const [a, len, arch] of crown) {
    paths.push(...frond(top, a + w() * 5, len * scale * (1 + w() * 0.08), arch, 9 * scale, w));
  }
  return paths.join("");
}

export const PALM_VIEWBOX = "0 0 190 284";

export const PALM_INK = [
  palm({ x: 72, y: 276 }, 186, 16, 1, 7),
  palm({ x: 132, y: 276 }, 104, -9, 0.62, 31),
  // A few delicate ground strokes and grass tufts.
  "M30 276.5Q80 274.5 164 276.5M48 280L84 279.4M104 280.2L146 279.6",
  "M64 276Q62 269 58 266M67 276Q67 268 70 264M78 276Q80 271 84 270",
  "M126 276Q124 271 121 269M137 276Q139 271 143 270",
].join("");
