/** Hair and beards: shells over the skull. A style says where hair begins, how thick it lies, how far it falls and which way it is combed. */
import { STUFF, type Head } from './head.ts';
import { combed, form, type Form, type P3 } from './solid.ts';

const bell = (d: number): number => Math.exp(-d * d);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface HairStyle {
  id: string;
  /** Height of the hairline at the middle of the forehead, at its corners and at the temples. */
  line: [middle: number, corner: number, temple: number];
  /** A point of hair in the middle of the forehead. */
  peak: number;
  /** How thick it lies on top, at the sides, at the back. */
  top: number;
  side: number;
  back: number;
  /** How far down it goes: at the nape, and at the sides behind `open` degrees from the front. Head units, chin is 100. */
  nape: number;
  fall: number;
  open: number;
  /** Where it is parted, -40 to 40 from the middle. Null: combed straight back. `down`: straight down, as a bowl or a fringe. */
  part: number | null | 'down';
  /** The top of the skull is bare down to this height. */
  bare?: number;
  /** Bumps in its outline, for curls. */
  curl: number;
  bun?: 'top' | 'nape' | 'side';
  braid?: 'one' | 'two' | 'crown';
  /** Shorn to the skin: what the first form shows is a shadow, and not hair. */
  shorn?: boolean;
  /** A lock that is left standing over the forehead. */
  tuft?: boolean;
  /** Plaits looped up behind the ears, or open locks before them. */
  sides?: 'loops' | 'locks';
  /** The ends of plaits and loops are tied with something. It is a form of cloth among the forms of hair. */
  tied?: boolean;
}

const deg = 180 / Math.PI;

export function hair(h: Head, st: HairStyle, roll: () => number): Form[] {
  const cols = 72, low = Math.max(st.nape, st.fall), rows = 46 + Math.round(Math.max(0, low - 60) / 5), phase = roll() * 6, phase2 = roll() * 6;
  const crown = h.d.levels[0]![0], widest = h.level(-20);
  /** `even`: without its unevenness, which is never more than 9. */
  const line = (a: number, even = false): number => {
    const d = Math.abs(a) * deg, [mid, corner, temple] = st.line;
    // Nobody's hair begins in one clean line.
    const rough = even || d >= 62 ? 0 : 0.8 * Math.sin(a * 37 + phase) + 0.7 * Math.sin(a * 71 + phase2) + 0.6 * Math.sin(a * 13 - phase);
    if (d < 32) return mix(mid, corner, step(0, 32, d)) + st.peak * bell(d / 9) + rough;
    if (d < 62) return mix(corner, temple, step(32, 62, d)) + rough;
    if (d < 84) return mix(temple, st.fall > 20 ? st.fall : 14, step(66, 80, d));
    if (st.fall > 20 && d >= st.open) return even ? st.fall : st.fall + 5 * Math.sin(a * 9 + phase) + 4 * Math.sin(a * 23 + phase2);
    // Round the ear, then down to the nape.
    return d < 112 ? -8 : mix(-8, st.nape, step(112, 136, d)) + (even ? 0 : 2 * Math.sin(a * 11 + phase));
  };
  const thick = (a: number, y: number): number => {
    const d = Math.abs(a) * deg, up = step(-30, -85, y), edge = Math.min(1, Math.max(0, (line(a) - y) / 13));
    const t = mix(mix(st.side, st.back, step(70, 150, d)), st.top, up) * (0.25 + 0.75 * Math.sqrt(edge));
    const wave = st.curl * (Math.sin(a * 7 + phase + y * 0.09) * 0.6 + Math.sin(y * 0.19 + a * 13 + phase2) * 0.55 + Math.sin(y * 0.33 - a * 5) * 0.35) * edge;
    // Long hair hangs in locks. A bare crown has a thin edge.
    const locks = st.fall > 20 ? 2.6 * Math.sin(a * 21 + phase + y * 0.02) * step(-30, 40, y) : 0;
    if (st.bare !== undefined) return Math.max(1.2, (t + wave) * step(st.bare - 4, st.bare + 26, y));
    return Math.max(1.4, t + wave + locks + (typeof st.part === 'number' ? -2.4 * bell((a * deg - st.part) / 5) * up : 0));
  };
  const shell = form(cols, rows, true, STUFF.hair, 3, (i, j) => {
    const a = ((i / cols) * 2 - 1) * Math.PI, t = j / (rows - 1), y = mix(crown, low + 8, (1 - Math.cos(Math.min(1, t * 1.15) * Math.PI * 0.5)) * 0.35 + t * 0.65), l = h.level(Math.min(y, 100));
    // Below the ears long hair hangs, and does not follow the jaw.
    const hang = step(-10, 34, y) * (st.fall > 20 || Math.abs(a) * deg > 100 ? 1 : 0), narrow = 1 - 0.1 * step(50, 130, y);
    const wide = mix(l[1], Math.max(l[1], widest[1] * narrow), hang), back = mix(l[3], Math.max(l[3], widest[3] * 0.86 * narrow), hang), front = l[2];
    const s = Math.sin(a), c = Math.cos(a), k = thick(a, y);
    // The bare skull, and hair standing out from it at right angles.
    const x = wide * s, z = c > 0 ? Math.max(front * Math.max(0, 1 - Math.abs(s) ** l[4]) ** (1 / l[4]), y > -70 && y < 100 ? h.z(x * 0.999, y) : -99) : back * c;
    const up = y < -10 ? (y + 10) / 8300 : 0, nx = x / 4900, nz = z / 7800, n = Math.hypot(nx, up, nz) || 1;
    return { p: [x + (k * nx) / n, y + (k * up) / n, z + (k * nz) / n], along: [0, 1], u: a, v: y };
  }, (a, y) => (y < line(a, true) - 9.01 || y < line(a)) && (st.bare === undefined || y > st.bare + 26 * bell(a / 0.9) + 2 * Math.sin(a * 13 + phase)));
  const way = (p: P3, k: number): P3 => {
    const a = shell.uv[k * 2]!, y = shell.uv[k * 2 + 1]!, d = a * deg;
    const w = st.curl * 0.5 * Math.sin(y * 0.16 + a * 9 + phase);
    if (st.part === null) return y < -20 ? [p[0] * 0.012 + w * 0.2, -0.35 + 0.012 * Math.abs(d), -1] : [w * 0.25, 1, -0.55];
    if (st.part === 'down') return [p[0] * 0.006 + w * 0.2, 1, 0.1];
    const to = d < st.part ? -1 : 1, high = step(-20, -90, y);
    return [to * mix(0.12, 1, high) + w * 0.25, mix(1, 0.45, high), mix(-0.22, -0.3, high)];
  };
  const forms = [combed(shell, way)];
  const knot = (at: P3, r: P3, turns: number): void => {
    forms.push(form(28, 18, true, STUFF.hair, 4, (i, j) => {
      const a = (i / 28) * 2 * Math.PI, b = (j / 17) * Math.PI, bump = 1 + 0.05 * Math.sin(a * 3 + b * turns);
      return { p: [at[0] - r[0] * Math.sin(b) * Math.cos(a) * bump, at[1] - r[1] * Math.cos(b) * bump, at[2] + r[2] * Math.sin(b) * Math.sin(a) * bump], along: [1, 0.45], u: 0, v: 0 };
    }));
  };
  if (st.bun === 'top') knot([0, crown - 12, -34], [25, 19, 24], 5);
  if (st.bun === 'nape') knot([0, 34, -(widest[3] + 8)], [30, 26, 20], 5);
  if (st.bun === 'side') { knot([-(widest[1] + 6), 8, -30], [16, 24, 24], 4); knot([widest[1] + 6, 8, -30], [16, 24, 24], 4); }
  const rope = (path: (t: number) => P3, r: number, n: number, layer: number): void => {
    // Three strands seen as a row of leaning beads.
    forms.push(form(16, n * 9, true, STUFF.hair, layer, (i, j) => {
      const t = j / (n * 9 - 1), a = (i / 16) * 2 * Math.PI, b = (t * n) % 1, p = path(t), k = r * (0.72 + 0.34 * Math.sin(Math.PI * b)) * (1 - 0.35 * step(0.75, 1, t));
      return { p: [p[0] - k * Math.cos(a), p[1], p[2] + k * 0.8 * Math.sin(a)], along: [0.9 * (Math.floor(t * n) % 2 ? 1 : -1), 1], u: 0, v: t };
    }));
  };
  // A plait that is taken up again: two strands side by side, from behind the ear down along the neck. With a hole in the middle it was an earring.
  const tie = (at: P3, r: number): void => { if (st.tied) forms.push(form(14, 6, true, STUFF.cloth, 7, (i, j) => { const a = (i / 14) * 2 * Math.PI; return { p: [at[0] - r * Math.cos(a), at[1] + 8 * (j / 5 - 0.5), at[2] + r * 0.85 * Math.sin(a)], along: [1, 0], u: 0, v: 0 }; })); };
  if (st.sides === 'loops') for (const s of [-1, 1]) {
    rope((t) => { const q = 2 * t - 1, y = 8 + 76 * (1 - Math.abs(q) ** 1.25); return [s * (widest[1] - 3 - 0.16 * (y - 8) + 6.4 * Math.max(-1, Math.min(1, q * 4.5))), y, -24 + 0.22 * (y - 8) + 3 * q]; }, 7.2, 22, s < 0 ? 5 : 6);
    tie([s * (widest[1] - 6), 32, -18], 14);
  }
  if (st.sides === 'locks') for (const s of [-1, 1]) forms.push(combed(form(12, 22, false, STUFF.hair, 4, (i, j) => { const f = (i / 11) * 2 - 1, t = j / 21, y = mix(-40, 62, t), l = h.level(y), a = s * (1.28 + 0.16 * f * (1 - 0.6 * t)); return { p: [(l[1] + 4.5 - 2.5 * f * f) * Math.sin(a), y, Math.max(h.z(l[1] * Math.sin(a) * 0.99, y), 10) + 4], along: [0, 1], u: a, v: y }; }, (_, y) => y < 58), () => [0, 1, 0]));
  if (st.tuft) forms.push(combed(form(22, 22, false, STUFF.hair, 4, (i, j) => { const f = (i / 21) * 2 - 1, t = j / 21, y = mix(-78, h.d.brow.y + 1, t), x = f * mix(15, 25, t ** 0.8); return { p: [x, y, h.z(x, y) + 0.5 + 5 * step(0, 0.5, t) * Math.sqrt(1 - f * f)], along: [0, 1], u: x, v: y }; }, (x, y) => y > -75 + 0.02 * x * x + 2.5 * Math.sin(x * 1.9 + phase2) && y < h.d.brow.y - 17 + 5 * Math.sin(x * 0.8 + phase) + 5 * Math.sin(x * 2.1 + phase2) - 0.02 * x * x), (p) => [p[0] * 0.012, 1, 0.1]));
  if (st.braid === 'two') for (const s of [-1, 1]) tie([s * (widest[1] + 2 + 6 * Math.sin(2.3)), 130, 54], 10);
  if (st.braid === 'two') for (const s of [-1, 1]) rope((t) => [s * (widest[1] + 2 + 6 * Math.sin(t * 2.6)), 16 + t * 128, mix(-14, 58, step(0.1, 0.8, t))], 11, 9, s < 0 ? 5 : 6);
  if (st.braid === 'one') rope((t) => [-(widest[1] * 0.75) + 12 * t, 34 + t * 118, mix(-46, 60, step(0, 0.7, t))], 14, 8, 5);
  if (st.braid === 'crown') {
    forms.push(form(120, 12, true, STUFF.hair, 4, (i, j) => {
      const a = ((i / 120) * 2 - 1) * Math.PI, b = (j / 11) * 2 * Math.PI, y = -72 - 14 * Math.cos(a), l = h.level(y), n = (a * 5.5) % 1, k = 9 * (0.75 + 0.3 * Math.abs(Math.sin(a * 13)));
      void n;
      const w = l[1] + st.side, d = (Math.cos(a) > 0 ? l[2] : l[3]) + st.back;
      return { p: [(w + k * Math.cos(b)) * Math.sin(a), y - k * Math.sin(b) * -1, (d + k * Math.cos(b)) * Math.cos(a)], along: [1, 0.7 * Math.sign(Math.sin(a * 13))], u: 0, v: 0 };
    }));
  }
  return forms;
}

/** The lock over the forehead ends in single hairs, each of a length of its own. */
export function strands(h: Head, roll: () => number): P3[][] {
  return Array.from({ length: 34 }, () => {
    const x = (roll() * 2 - 1) * 20, y = mix(-62, -44, roll()), to = h.d.brow.y - 1 - 16 * roll() * roll() - 0.012 * x * x, side = x * mix(0.12, 0.42, roll()), bend = (roll() - 0.5) * 4;
    return Array.from({ length: 6 }, (_, i) => { const t = i / 5, a = x + side * t + bend * 4 * t * (1 - t), b = mix(y, to, t); return [a, b, h.z(a, b) + mix(6.5, 3, t)] as P3; });
  });
}

export interface BeardStyle {
  id: string;
  /** Where it begins on the cheek, how thick it lies, how far it goes below the chin. */
  cheek: number;
  thick: number;
  long: number;
  /** How pointed it ends: 0 square, 1 a point. */
  point: number;
  lip: boolean;
  /** Only on the chin: half its width. 0: the whole jaw. */
  only: number;
  curl: number;
  /** It never closes: so many single hairs on the lip and on the chin, and one sees the skin between them. */
  few?: [lip: number, chin: number, jaw: number];
}

/** A beard of single hairs, each a line on the face. */
export function wisps(h: Head, st: BeardStyle, roll: () => number): P3[][] {
  const { mouth, nose, chin } = h.d, [lip, tuft, jaw] = st.few ?? [0, 0, 0], all: P3[][] = [], z = (x: number, y: number): number => (y < 96 ? h.z(x, y) : h.z(x * 0.8, 95) - (y - 96) * 0.35) + 2.2;
  const hairOf = (x: number, y: number, dx: number, dy: number, bend: number): void => { all.push(Array.from({ length: 5 }, (_, i) => { const t = i / 4, a = x + dx * t + bend * t * (1 - t) * 4, b = y + dy * t; return [a, b, z(a, b)]; })); };
  for (const s of [-1, 1]) for (let i = 0; i < lip; i++) { const f = (i + roll()) / lip, x = s * mix(3, mouth.wide * 0.98, f), y = mix(nose.base + 5, mouth.y - mouth.upper - 4, f ** 1.5); hairOf(x, y, s * (2 + 3 * f), Math.min(8, Math.max(3, mouth.y - mouth.upper - y - 1)) + 1.5 * f ** 4, s); }
  for (let i = 0; i < tuft; i++) { const f = (roll() + roll()) - 1, x = f * (st.only || 16), y = mix(chin.y - 8, chin.y + 9, roll()); hairOf(x, y, -x * 0.25 + (roll() - 0.5) * 4, st.long * mix(0.55, 1.1, roll()) * (1 - 0.45 * f * f), (roll() - 0.5) * 3); }
  for (const s of [-1, 1]) for (let i = 0; i < jaw; i++) { const y = mix(st.cheek, 84, (i + roll()) / jaw), w = h.level(y)[1]; hairOf(s * w * mix(0.78, 0.94, roll()), y, -s * 2, 8 + 4 * roll(), 0); }
  return all;
}

/** Where a closed beard begins on the cheek one sees single hairs, and the skin between them. */
export function stubble(h: Head, st: BeardStyle, roll: () => number): P3[][] {
  return [-1, 1].flatMap((s) => Array.from({ length: 30 }, () => { const t = roll(), w = h.level(mix(4, 46, t))[1], x = s * w * mix(0.97, 0.62, t), y = mix(8, st.cheek + 4, t) - 6 + 9 * roll(), dx = -s * 1.5 * roll(), dy = 5 + 5 * roll(); return [0, 0.5, 1].map((k) => { const a = x + dx * k, b = y + dy * k; return [a, b, h.z(Math.max(-w, Math.min(w, a)), b) + 2.4] as P3; }); }));
}

export function beard(h: Head, st: BeardStyle, roll: () => number): Form[] {
  const { mouth, nose, chin } = h.d, end = 101 + st.long, phase = roll() * 6, cols = 60, rows = 50, from = Math.min(st.cheek, nose.base, st.only > 0 ? 99 : 0) - 8;
  const jaw = h.level(90), under0 = h.level(58)[1];
  /** Single hairs stand higher than the rest, each of a height of its own. */
  const ragged = (x: number): number => { const q = Math.sin(x * 2.1 + phase * 5) + 0.7 * Math.sin(x * 4.7 + phase * 3) + 0.5 * Math.sin(x * 9.1 - phase); return q > 0 ? q * q : 0; };
  const keep = (x: number, y: number): boolean => {
    const ax = Math.abs(x);
    // On the lip it is thickest under the nose and runs out in two ends beside the mouth.
    // However small the mouth is, a moustache is never a small square.
    const reach = Math.max(mouth.wide + 8, 31);
    if (st.lip && ax < reach) {
      const t = ax / reach, edge = h.lips(Math.max(-1, Math.min(1, x / mouth.wide))).top;
      if (y > mix(nose.base + 4, mouth.y + 1, t ** 2.2) && y < edge + 2 + 3.5 * t ** 4) return true;
    }
    if (st.id === 'lip-only') return false;
    if (st.only > 0 && ax > st.only * (1.1 - 0.35 * step(mouth.y, chin.y, y))) return false;
    const l = h.level(Math.min(y, 99));
    // Behind the jaw it ends before the ear does.
    if (ax > l[1] * 1.06 + 0.8 * Math.sin(y * 1.7 + phase) || y > 54 + (end - 54) * Math.sqrt(Math.max(0, 1 - Math.min(1, ax / (under0 * 1.08)) ** 2.4)) + 1.5 * ragged(x)) return false;
    // Down the cheek in a curve: high at the ear, low towards the mouth.
    const low = mix(mouth.y - 3, st.cheek, step(mouth.wide * 0.9, l[1] * 0.98, ax)), line = st.only > 0 ? low : mix(low, -8, step(l[1] * 0.84, l[1] * 0.985, ax));
    const under = h.lips(Math.max(-1, Math.min(1, x / mouth.wide)));
    if (ax < mouth.wide + 3 && y > under.top - 1.6 && y < under.bottom + 3.2 + 2 * bell(x / 9)) return false;
    if (ax < mouth.wide + 4 && y < under.bottom + 2) return st.lip && st.only === 0 && ax > mouth.wide - 1 && y > mouth.y - 4;
    // It thins out: one sees the cheek between its highest hairs.
    return y > line + 5 - 3.4 * ragged(x);
  };
  const shell = form(cols, rows, false, STUFF.beard, 7, (i, j) => {
    const a = ((i / (cols - 1)) * 2 - 1) * 1.86, y = mix(from, end, j / (rows - 1)), below = step(84, end + 1, y), l = h.level(Math.min(y, 90));
    const hang = Math.pow(Math.max(0, 1 - below ** (st.point > 0.5 ? 1.25 : 3.2)), st.point > 0.5 ? 0.9 : 0.55);
    const edge = 0.3 + 0.7 * step(st.cheek - 4, st.cheek + 24, y), wave = st.curl * (Math.sin(a * 9 + y * 0.12 + phase) + 0.6 * Math.sin(y * 0.3 - a * 6));
    const k = Math.max(1.2, st.thick * edge + wave), wide = y < 84 ? l[1] : Math.max(1, mix(Math.max(jaw[1], chin.wide + 14), l[1], 0.2) * hang);
    const q = Math.sin(a), behind = Math.abs(a) > Math.PI / 2, x = (wide + k * (y < 84 ? 1 : hang)) * q;
    // It lies on whatever cheek is under it, a high one too.
    const z = y < 84 ? (behind ? l[3] * 0.7 * Math.cos(a) + 3 : Math.max(h.z(wide * Math.sin(a), y), h.z(Math.max(-l[1], Math.min(l[1], x)), y)) + k * Math.max(0.5, Math.cos(a))) : (jaw[2] + 4 + k - 8 * below) * Math.cos(a) * (0.6 + 0.4 * hang) + 6;
    // Behind the widest place `u` goes on growing, or the two sides of the jaw would be one.
    return { p: [x, y, z], along: [0, 1], u: behind ? 2 * wide * Math.sign(a) - x : x, v: y };
  }, keep);
  return [combed(shell, (p, k) => {
    const x = shell.uv[k * 2]!, y = shell.uv[k * 2 + 1]!, w = st.curl * 0.35 * Math.sin(y * 0.22 + x * 0.16 + phase);
    if (y < mouth.y && Math.abs(x) < mouth.wide + 9) return [Math.sign(x) * 0.9 + w, 0.75, 0];
    return [-p[0] * 0.006 * (y > 80 ? 1 : 0.4) + w, 1, 0.12];
  })];
}
