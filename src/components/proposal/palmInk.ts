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
 * One feather frond. `lean` is its starting direction in degrees from straight
 * up (negative to the left). The rib climbs, opens outward, and only its tip
 * arches over by `arch` degrees. Fine separate leaflets sweep forward along it.
 */
function frond(c: Pt, lean: number, len: number, arch: number, leaf: number, w: () => number): string[] {
  const side = lean >= 0 ? 1 : -1;
  const steps = 22;
  const pts: { p: Pt; h: number }[] = [];
  let p = { ...c };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const h = rad(lean + side * arch * Math.pow(t, 1.7));
    pts.push({ p: { ...p }, h });
    p = { x: p.x + Math.sin(h) * (len / steps), y: p.y - Math.cos(h) * (len / steps) };
  }
  const out = ["M" + pts.map(({ p }) => `${r(p.x)} ${r(p.y)}`).join("L")];

  for (let i = 3; i <= steps; i += 2) {
    const t = i / steps;
    const { p: at, h } = pts[i];
    const size = leaf * (0.4 + 0.6 * Math.sin(Math.PI * Math.pow(t, 0.85))) * (1 + w() * 0.16);
    for (const s of [-1, 1]) {
      // Swept forward off the rib, with the lower row hanging a touch more.
      const a = h + s * rad(32 + w() * 7);
      const e = { x: at.x + Math.sin(a) * size, y: at.y - Math.cos(a) * size + size * 0.2 };
      const q = { x: at.x + Math.sin(a) * size * 0.55, y: at.y - Math.cos(a) * size * 0.55 - size * 0.02 };
      out.push(`M${r(at.x)} ${r(at.y)}Q${r(q.x)} ${r(q.y)} ${r(e.x)} ${r(e.y)}`);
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
    [-80, 46, 40], [-56, 60, 56], [-32, 68, 62], [-10, 60, 44],
    [12, 62, 48], [34, 68, 62], [58, 58, 54], [82, 44, 38],
  ];
  for (const [a, len, arch] of crown) {
    paths.push(...frond(top, a + w() * 6, len * scale * (1 + w() * 0.1), arch, 13 * scale, w));
  }
  return paths.join("");
}

export const PALM_VIEWBOX = "0 0 170 262";

export const PALM_INK = [
  palm({ x: 62, y: 254 }, 180, 16, 1, 7),
  palm({ x: 116, y: 254 }, 112, -10, 0.7, 31),
  // A few delicate ground strokes and grass tufts.
  "M24 254.5Q70 252.5 148 254.5M40 258L74 257.4M92 258.2L130 257.6",
  "M54 254Q52 247 48 244M57 254Q57 246 60 242M68 254Q70 249 74 248",
  "M110 254Q108 249 105 247M121 254Q123 249 127 248",
].join("");
