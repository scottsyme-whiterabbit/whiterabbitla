// Original pen-and-ink feather palm line art, generated in code for the
// proposal's paper pieces: a tall and a shorter palm on a few ground strokes.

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

const bezTan = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt => {
  const u = 1 - t;
  const x = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
  const y = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
  const m = Math.hypot(x, y) || 1;
  return { x: x / m, y: y / m };
};

interface FrondOptions {
  /** Leaflet length at its longest. */
  leaf: number;
  /** A dried frond: hangs by the trunk with fewer, shorter leaflets. */
  dry?: boolean;
}

/**
 * One feather frond: a rib that arches out of the crown and droops at the tip,
 * carrying a row of fine separate leaflets down each side.
 */
function frond(c: Pt, angle: number, len: number, w: () => number, { leaf, dry = false }: FrondOptions): string[] {
  const a = rad(angle);
  const dx = Math.cos(a), dy = Math.sin(a);
  const sideways = Math.abs(dx);
  const droop = dry ? 0.5 : 0.04 + 0.56 * sideways;
  const p0 = c;
  const p1 = { x: c.x + dx * len * 0.42, y: c.y + dy * len * 0.5 - len * (dry ? 0 : 0.2) };
  const p2 = { x: c.x + dx * len * (dry ? 0.75 : 0.86), y: c.y + dy * len * 0.66 - len * (dry ? -0.2 : 0.12) };
  // Upright ribs keep climbing and lean over to one side instead of folding back on themselves.
  const up = dry ? 0 : 1 - sideways;
  const over = (dx >= 0 ? 1 : -1) * len * 0.3 * up;
  const p3 = { x: c.x + dx * len * (dry ? 0.8 : 1) + over, y: c.y + dy * len * (0.55 + 0.3 * up) + len * droop };
  const out = [`M${r(p0.x)} ${r(p0.y)}C${r(p1.x)} ${r(p1.y)} ${r(p2.x)} ${r(p2.y)} ${r(p3.x)} ${r(p3.y)}`];

  const count = Math.round(len / (dry ? 3.8 : 2.5));
  for (let i = 1; i <= count; i++) {
    const t = 0.1 + (0.9 * i) / count;
    const p = bez(p0, p1, p2, p3, t);
    const tan = bezTan(p0, p1, p2, p3, t);
    const nor = { x: -tan.y, y: tan.x };
    // Leaflets fan out herringbone where the rib climbs and hang where it levels off.
    const pull = dry ? 1.6 : 0.2 + 0.95 * Math.abs(tan.x);
    const size = leaf * (dry ? 0.5 : 0.62 + 0.38 * sideways) * (0.3 + 0.7 * Math.sin(Math.PI * Math.pow(t, 1.25)));
    for (const side of [-1, 1]) {
      const l = size * (1 + w() * 0.22);
      let vx = tan.x * 0.4 + nor.x * side * 0.5;
      let vy = tan.y * 0.4 + nor.y * side * 0.5 + pull;
      const m = Math.hypot(vx, vy) || 1;
      vx /= m; vy /= m;
      // Leave the rib sideways, then let the tip fall.
      const q = { x: p.x + (nor.x * side * 0.55 + tan.x * 0.35) * l * 0.5, y: p.y + (nor.y * side * 0.55 + tan.y * 0.35) * l * 0.5 + l * 0.08 };
      const e = { x: p.x + vx * l, y: p.y + vy * l };
      out.push(`M${r(p.x)} ${r(p.y)}Q${r(q.x)} ${r(q.y)} ${r(e.x)} ${r(e.y)}`);
    }
  }
  return out;
}

/** A tall slender trunk with fine ring marks, a feather crown and a couple of dried fronds beneath it. */
function palm(base: Pt, height: number, lean: number, scale: number, seed: number): string {
  const w = wobbler(seed);
  const top = { x: base.x + lean, y: base.y - height };
  const c1 = { x: base.x + lean * 0.02, y: base.y - height * 0.38 };
  const c2 = { x: base.x + lean * 0.5, y: base.y - height * 0.74 };
  const at = (t: number) => bez(base, c1, c2, top, t);
  // Slight flare at the foot, slender through the middle, a little fuller under the crown.
  const half = (t: number) => (1.55 + 1.5 * Math.pow(1 - t, 5) + 0.55 * Math.pow(t, 6)) * scale;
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

  // Ring texture: fine, slightly bowed marks, some of them only part of the way across.
  const rings = Math.round(height / (2.5 * scale));
  for (let i = 1; i < rings; i++) {
    const t = i / rings;
    const p = at(t);
    const hw = half(t);
    const tilt = w() * 0.9;
    if (i % 3 === 0) {
      const from = w() > 0 ? -hw : -hw * 0.1;
      paths.push(`M${r(p.x + from)} ${r(p.y)}Q${r(p.x + from + hw * 0.5)} ${r(p.y + 0.8)} ${r(p.x + from + hw * 1.1)} ${r(p.y + tilt * 0.4)}`);
    } else {
      paths.push(`M${r(p.x - hw)} ${r(p.y)}Q${r(p.x)} ${r(p.y + 1.1 * scale)} ${r(p.x + hw)} ${r(p.y + tilt * 0.5)}`);
    }
  }

  // Old leaf bases crossing just under the crown.
  for (let i = 0; i < 5; i++) {
    const p = at(0.93 + i * 0.016);
    const hw = half(0.95) * 1.25;
    paths.push(`M${r(p.x - hw)} ${r(p.y + 1.6 * scale)}L${r(p.x + hw * 0.3)} ${r(p.y - 1.4 * scale)}M${r(p.x + hw)} ${r(p.y + 1.6 * scale)}L${r(p.x - hw * 0.3)} ${r(p.y - 1.4 * scale)}`);
  }

  // Dried fronds hanging beside the trunk.
  for (const [angle, len] of [[112, 30], [70, 26], [96, 20]] as const) {
    paths.push(...frond(top, angle + w() * 6, len * scale, w, { leaf: 9 * scale, dry: true }));
  }

  // The living crown: arching feather fronds all the way round.
  const crown: [number, number][] = [
    [-190, 46], [-165, 55], [-140, 51], [-113, 47], [-77, 41],
    [-58, 49], [-35, 53], [-12, 55], [10, 44],
  ];
  for (const [angle, len] of crown) {
    paths.push(...frond(top, angle + w() * 7, len * scale * (1 + w() * 0.1), w, { leaf: 11 * scale }));
  }
  return paths.join("");
}

export const PALM_VIEWBOX = "0 0 150 222";

export const PALM_INK = [
  palm({ x: 58, y: 212 }, 152, 12, 1, 7),
  palm({ x: 108, y: 212 }, 96, -9, 0.74, 31),
  // A few delicate ground strokes and grass tufts.
  "M20 212.5Q62 210.5 134 212.5M32 216L66 215.4M80 216.2L122 215.6M46 219.2L70 218.8",
  "M48 212Q46 204 41 201M50 212Q50 203 53 199M52 212Q55 206 60 205M66 212Q68 207 72 206",
  "M100 212Q98 206 94 204M102 212Q102 205 105 202M116 212Q118 207 122 206M114 212Q113 207 110 206",
].join("");
