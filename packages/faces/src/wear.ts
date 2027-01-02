/** The body and what is worn on it. A garment is a shell round the shoulders with folds in it. */
import { fade, palette, shade } from '@holds/cloth';
import { mixed, tube, type Knot } from './hands.ts';
import { STUFF, type Level } from './head.ts';
import { form, type Form, type P3 } from './solid.ts';

const bell = (d: number): number => Math.exp(-d * d);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** What a form is sewn with. `dyes` run from dark to light, and `pick` says which of several is used where. */
export interface Cloth {
  dyes: string[][];
  pick?: (u: number, v: number) => number;
  /** Thread at its edge: against the table, and against what lies behind. */
  rim: string;
  dark: string;
  long: number;
  /** Width of a thread and distance to the next, as shares of the thread of the face. */
  w: number;
  gap: number;
  /** Added to the light that falls on it, and how much light counts. */
  lift: number;
  depth: number;
}
export interface Part { form: Form; cloth: Cloth }
export interface Seam { points: P3[]; w: number | ((t: number) => number); thread: string }
export interface Worn { parts: Part[]; seams: Seam[] }

export const ladder = (hex: string, spread = 1): string[] => [-150, -95, -55, -20, 10, 45, 80].map((k) => shade(hex, Math.max(-100, Math.min(100, k * spread))));
export const woven = (hexes: string[], more: Partial<Cloth> = {}): Cloth => ({
  dyes: hexes.map((h) => ladder(h)), rim: shade(hexes[0]!, 55), dark: shade(hexes[0]!, -100), long: 15, w: 1.25, gap: 1.2, lift: 0, depth: 1, ...more,
});

/** Clothes go on to here, well below the edge of any table. */
const FOOT = 296;
const SHOULDERS: Level[] = [
  [98, 38, 24, 42, 2], [110, 50, 28, 48, 2], [119, 72, 33, 52, 2.1], [129, 94, 40, 56, 2.2], [144, 104, 48, 58, 2.3], [172, 101, 57, 58, 2.4], [215, 92, 60, 56, 2.4], [270, 88, 60, 54, 2.4],
];
/** With the arms in it, for whatever is worn over both. */
const ROUND_ARMS: Level[] = [
  [98, 38, 24, 42, 2], [110, 50, 28, 48, 2], [119, 74, 33, 52, 2.1], [129, 101, 40, 56, 2.2], [144, 120, 48, 58, 2.3], [172, 128, 57, 58, 2.4], [215, 131, 62, 56, 2.4], [270, 133, 64, 54, 2.4],
];
/** `drop`: how far the shoulders hang, clothes and all. `neck`: a collar has to go round it. */
export interface Build { wide: number; slope: number; full: number; drop: number; neck?: number }

export function shoulders(b: Build, arms = false): (y: number) => Level {
  const levels = arms ? ROUND_ARMS : SHOULDERS;
  return (y) => {
    const n = levels.length - 1;
    let i = 0;
    while (i < n - 1 && levels[i + 1]![0] < y) i++;
    const p = levels[i]!, q = levels[i + 1]!, t = Math.min(1.2, Math.max(0, (y - p[0]) / (q[0] - p[0]))), s = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
    const l = p.map((v, k) => mix(v, q[k]!, s)) as Level, out = step(108, 134, y);
    return [y, Math.max(l[1] * mix(1, b.wide, out) - b.slope * bell((y - 126) / 11), y < 128 ? (b.neck ?? 0) + 0.55 * Math.max(0, y - 100) : 0), l[2] * b.full, l[3], l[4]];
  };
}

export interface ShellOptions { from: number; to: number; off: number; stuff: number; layer: number; folds?: (a: number, y: number) => number; keep?: Form['keep']; along?: [number, number]; cols?: number }
export function shell(at: (y: number) => Level, o: ShellOptions): Form {
  const cols = o.cols ?? 68, rows = 32, waves = Array.from({ length: cols }, (_, i) => { const a = ((i / cols) * 2 - 1) * Math.PI; return [a, Math.sin(a), Math.cos(a)] as const; });
  let row = -1, y = 0, l = at(100), rise = 0;
  return form(cols, rows, true, o.stuff, o.layer, (i, j) => {
    if (j !== row) { row = j; y = mix(o.from, o.to, j / (rows - 1)); l = at(y); rise = 0.35 * (1 - step(118, 150, y)); }
    const [a, s, c] = waves[i]!;
    // Nobody sees the back below the collar.
    if (c < -0.45 && y > 140) return null;
    const k = o.off + (o.folds?.(a, y) ?? 0), sq = l[4], d = c > 0 ? l[2] : l[3];
    const r = (Math.abs(s) ** sq + Math.abs(c) ** sq) ** (-1 / sq), x = (l[1] + k) * s * r;
    return { p: [x, y - k * rise, (d + k) * c * r - 18], along: o.along ?? [0, 1], u: c > 0 ? x : Math.sign(s) * 400, v: y };
  }, o.keep);
}

export type Garment = 'tunic' | 'coat' | 'mantle' | 'cape' | 'layers' | 'apron';
/** What years have done to a garment. `patches`: whatever colour was at hand. `stripes`: along the edge of a mantle, one for each wall. `turned`: the coat has another face inside, and it is turned out at collar and cuffs. */
export interface Cut { patches?: string[]; stripes?: number; turned?: boolean; /** A ruler's thread at the neck, for whoever holds a post from them. */ trim?: string; /** A hood lies over the collar. */ under?: boolean }

/** The skin of neck and chest. */
export function chest(at: (y: number) => Level): Form {
  return shell(at, { from: 98, to: 190, off: -1.5, stuff: STUFF.neck, layer: 5, cols: 48, folds: (_, y) => -5 * step(114, 132, y) });
}

export function dress(kind: Garment, at: (y: number) => Level, over: (y: number) => Level, dyes: string[], roll: () => number, cut: Cut = {}): Worn {
  const worn: Worn = { parts: [], seams: [] }, ph = roll() * 6, [one, two, three] = [dyes[0]!, dyes[1] ?? dyes[0]!, dyes[2] ?? palette.bone];
  /** The hem at the neck: two fine rows, or two broad ones that are seen across a hall. */
  const hemmed = (o: number, plain: string): Pick<Seam, 'w' | 'thread'> => (cut.trim ? { w: 1.9, thread: shade(cut.trim, o ? -12 : 12) } : { w: 1, thread: plain });
  // Round a broad neck cloth begins higher up, and under a hood where the felt is thick.
  const collar = cut.under ? 112 : at(100)[1] > 54 ? 90 : 100;
  // Cloth hangs from the shoulders in a few long folds, not in many small ones.
  const soft = (a: number, y: number): number => (0.9 * Math.sin(a * 11 + ph + y * 0.02) + 3.4 * Math.sin(a * 5.5 - ph + y * 0.012) ** 3) * step(122, 165, y);
  const tunic = (neck: number, dye: string, layer = 8): void => {
    const hem = (x: number): number => 113 + neck * Math.sqrt(Math.max(0, 1 - (x / 47) ** 2));
    worn.parts.push({ form: shell(at, { from: collar, to: FOOT, off: 2, stuff: STUFF.cloth, layer, folds: soft, keep: (u, v) => Math.abs(u) > 300 || Math.abs(u) > 47 || v > hem(u) }), cloth: woven([dye]) });
    for (const o of [0, 3.2]) worn.seams.push({ points: Array.from({ length: 31 }, (_, i) => { const x = -46 + (92 * i) / 30, y = hem(x) + 1.5 + o; return onShell(at, x, y, 3); }), ...hemmed(o, o ? shade(two, -20) : shade(two, 40)) });
    if (layer !== 8 || kind === 'coat' || kind === 'layers') return;
    // Two lengths of cloth, joined on the shoulder and pulled into folds under the arms, and a slit at the neck that a cord closes.
    const dark = shade(dye, -80), slit = hem(0) + (ph > 3 && kind === 'tunic' ? 30 : 0);
    for (const s of [-1, 1]) {
      worn.seams.push({ points: Array.from({ length: 14 }, (_, i) => { const x = s * mix(48, at(125)[1] - 6, i / 13); return onShell(at, x, mix(108, 122, (i / 13) ** 1.4), 3); }), w: 0.9, thread: dark });
      for (const [x0, y0, x1, y1] of [[70, 158, 40, 186], [76, 174, 52, 214]] as const) worn.seams.push({ points: Array.from({ length: 14 }, (_, i) => { const t = i / 13; return onShell(at, s * mix(x0, x1, t) * Math.min(1, at(160)[1] / 104), mix(y0, y1, t) + 5 * Math.sin(t * Math.PI), 4); }), w: 0.9, thread: dark });
    }
    if (slit > hem(0)) {
      for (const s of [-1, 1]) worn.seams.push({ points: Array.from({ length: 12 }, (_, i) => onShell(at, s * 2.4 * (1 - i / 11), mix(hem(0) + 2, slit, i / 11), 3.6)), w: 1.3, thread: s < 0 ? shade(two, 30) : dark });
      for (const s of [-1, 1]) worn.seams.push({ points: Array.from({ length: 12 }, (_, i) => { const t = i / 11; return onShell(at, s * (2 + 6 * t) + 1.5 * Math.sin(t * 5), hem(0) + 5 + 24 * t, 5.5); }), w: 1.2, thread: shade(two, 40) });
    }
  };
  if (kind === 'tunic' || kind === 'apron') {
    tunic(14, one);
    if (kind === 'apron') {
      const bib = (x: number, y: number): boolean => Math.abs(x) < 47 + (y - 165) * 0.12 && y > 165;
      worn.parts.push({ form: shell(at, { from: 150, to: FOOT, off: 5, stuff: STUFF.cloth, layer: 9, folds: (a, y) => soft(a, y) + 0.8 * Math.sin(a * 16 + ph) * step(170, 200, y), keep: bib }), cloth: woven([three]) });
      for (const s of [-1, 1]) worn.seams.push({ points: Array.from({ length: 20 }, (_, i) => onShell(at, s * mix(45, 58, i / 19), mix(166, 116, i / 19), 5)), w: 2.6, thread: shade(three, -10) });
    }
  }
  if (kind === 'coat') {
    tunic(11, cut.turned ? shade(palette.clay, -30) : two, 8);
    // Crossed in front, right over left, as we see it.
    const lapel = (y: number): number => mix(-38, 30, step(112, 196, y));
    const under = (y: number): number => mix(38, -34, step(112, 190, y));
    // How wide the other face is turned out.
    const out = (y: number): number => mix(24, 12, step(110, 185, y));
    // A patch is as wide as whatever was left over, and never straight. The first ones sit where arms and hands leave them to be seen.
    const patches = (cut.patches ?? []).map((dye, i) => ({ dye, x: i < 4 ? (i % 2 ? -1 : 1) * mix(34, 82, roll()) : mix(-88, 88, roll()), y: i < 4 ? mix(132, 186, roll()) : mix(170, 240, roll()), w: mix(10, 21, roll()), h: mix(11, 24, roll()), lean: mix(-0.3, 0.3, roll()) }));
    const within = (p: (typeof patches)[number], u: number, v: number): boolean => { const x = u - p.x, y = v - p.y; return Math.abs(x + y * p.lean) < p.w && Math.abs(y - x * p.lean) < p.h; };
    const c = woven([one, ...patches.map((p) => p.dye)], { w: 1.35, gap: 1.25, pick: (u, v) => { for (let i = patches.length; i > 0; i--) if (within(patches[i - 1]!, u, v)) return i; return 0; } });
    const faced = (edge: (u: number, v: number) => boolean): Cloth => ({ ...c, dyes: [ladder(one), ladder(two), ...patches.map((p) => ladder(p.dye))], pick: (u, v) => { if (cut.turned && edge(u, v)) return 1; const i = c.pick!(u, v); return i && i + 1; } });
    const over = faced((u, v) => u < lapel(v) && u > lapel(v) - out(v)), below = faced((u, v) => u > under(v) && u < under(v) + out(v));
    worn.parts.push({ form: shell(at, { from: collar, to: FOOT, off: 5, stuff: STUFF.cloth, layer: 9, folds: soft, keep: (u, v) => Math.abs(u) > 300 || (u > under(v) && u > -60) || u > 40 }), cloth: below });
    worn.parts.push({ form: shell(at, { from: collar, to: FOOT, off: 8, stuff: STUFF.cloth, layer: 10, folds: soft, keep: (u, v) => u < lapel(v) && u > -300 || (u <= -300) }), cloth: over });
    // Sewn on with stitches that are meant to hold and not to please.
    for (const p of patches) for (let k = 0; k < 4; k++) { const [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].slice(k, k + 2) as [[number, number], [number, number]]; for (let i = 0; i < 3; i++) { const at2 = (t: number): P3 => { const x = p.w * mix(a[0], b[0], t), y = p.h * mix(a[1], b[1], t); return onShell(at, p.x + x - y * p.lean, p.y + y + x * p.lean, 11); }; const s = at2((i + 0.15) / 3), e = at2((i + 0.7) / 3); if (Math.abs(s[0]) < Math.min(100, 0.92 * at(s[1])[1])) worn.seams.push({ points: [s, mixed(s, e, 0.5), e], w: 0.9, thread: shade(one, -90) }); } }
    for (const o of [1.5, 5.5]) {
      worn.seams.push({ points: Array.from({ length: 34 }, (_, i) => { const y = mix(108, 262, i / 33); return onShell(at, lapel(y) - o, y, 9.5); }), w: 1.3, thread: o > 2 ? two : shade(three, 10) });
      worn.seams.push({ points: Array.from({ length: 20 }, (_, i) => { const y = mix(108, 160, i / 19); return onShell(at, under(y) + o, y, 6.5); }), w: 1.3, thread: o > 2 ? two : shade(three, 10) });
    }
  }
  if (kind === 'mantle') {
    tunic(13, two);
    // Over one shoulder and across the chest.
    const edge = (y: number): number => mix(66, -128, step(104, 236, y)), fold = (x: number, y: number): number => (x - edge(y)) * 0.62;
    const f = (a: number, y: number): number => 2.6 * Math.sin((Math.sin(a) * 100 - edge(y)) * 0.13 + ph);
    const stripes = woven([one, three], { pick: (u, v) => { const k = fold(u, v); return Math.abs(u) < 300 && k > 7 && k < 1 + 9 * (cut.stripes ?? 1) && (k - 7) % 9 < 5 ? 1 : 0; } });
    worn.parts.push({ form: shell(over, { from: collar, to: FOOT, off: 9, stuff: STUFF.cloak, layer: 10, folds: f, along: [-0.95, 0.6], keep: (u, v) => (Math.abs(u) > 300 ? u > 0 : u > edge(v)) }), cloth: stripes });
    worn.seams.push({ points: Array.from({ length: 34 }, (_, i) => { const y = mix(106, 214, i / 33); return onShell(over, edge(y) + 1.5, y, 14); }), w: 1.9, thread: shade(three, 20) });
  }
  if (kind === 'cape' || kind === 'layers') {
    tunic(12, kind === 'cape' ? two : one);
    if (kind === 'layers') {
      const v = (y: number): number => 12 + 26 * step(200, 118, y);
      // One coat over the other, each with a collar of its own.
      for (const [k, dye] of [[0, shade(three, -55)], [14, two]] as const) worn.parts.push({ form: shell(at, { from: Math.max(102, collar), to: FOOT, off: 7.5 + k * 0.2, stuff: STUFF.cloth, layer: 9 + k / 14, folds: soft, keep: (u, y) => Math.abs(u) > v(y) + k }), cloth: woven([dye], { w: 1.5, gap: 1.35 }) });
      for (const s of [-1, 1]) for (const o of [2, 16, 21]) worn.seams.push({ points: Array.from({ length: 28 }, (_, i) => { const y = mix(110, 262, i / 27); return onShell(at, s * (v(y) + o), y, o > 3 ? 11 : 8); }), w: o > 20 ? 1.1 : 2, thread: o > 20 ? shade(one, 30) : shade(three, o > 3 ? 20 : -10) });
    }
    else {
      // Oiled wool to the elbows, in two rows, the upper one shorter.
      for (const [low, off, layer] of [[212, 7, 9], [160, 12, 10]] as const) {
        const hem = (u: number): number => low - 10 * (1 - Math.min(1, Math.abs(u) / 120)) + 3 * Math.sin(u * 0.09 + ph);
        worn.parts.push({ form: shell(over, { from: Math.max(102, collar), to: 226, off, stuff: STUFF.cloak, layer, folds: (a, y) => 1.8 * Math.sin(a * 13 + ph) * step(118, 160, y), keep: (u, y) => y < (Math.abs(u) > 300 ? low : hem(u)) }), cloth: woven([layer === 9 ? shade(one, -25) : one], { w: 1.4, gap: 1.25 }) });
        worn.seams.push({ points: Array.from({ length: 50 }, (_, i) => { const far = over(low - 8)[1] + off - 1, x = mix(-far, far, i / 49); return onShell(over, x, hem(x) - 2, off + 2); }), w: 1.4, thread: shade(three, -20) });
      }
    }
  }
  return worn;
}

/** Two directions across a piece of an arm, and the one along it. */
function across(from: P3, to: P3): [P3, P3, P3] {
  const l = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) || 1, way: P3 = [(to[0] - from[0]) / l, (to[1] - from[1]) / l, (to[2] - from[2]) / l], flat = Math.hypot(way[1], way[0]) || 1;
  const a: P3 = Math.abs(way[2]) > 0.95 ? [1, 0, 0] : [-way[1] / flat, way[0] / flat, 0];
  return [a, [way[1] * a[2] - way[2] * a[1], way[2] * a[0] - way[0] * a[2], way[0] * a[1] - way[1] * a[0]], way];
}
/** An arm in its sleeve, from the shoulder over the elbow to the wrist. Bare, the sleeve is pushed up and lies in a roll below the elbow. */
export function arm(line: readonly [P3, P3, P3], o: { size: number; bare: boolean; skin: Cloth; cloth: Cloth; trim?: string; /** The other face of the coat, turned back over the wrist. */ turned?: string; layer: number; roll: () => number; /** The hand is in the other sleeve, so the cuff goes on to where it meets the other cuff. */ shut?: boolean; /** A cloak falls over the arm to a little below the elbow. */ over?: { dye: string; hem: string } }): Worn {
  const [top, elbow, wrist] = line, k = o.size, ph = o.roll() * 6, worn: Worn = { parts: [], seams: [] };
  const fold = (a: number, t: number): number => (1.3 * Math.sin(a * 4 + ph + t * 9) + 1.5 * Math.sin(t * 34 + a * 2 + ph) * bell((t - 0.52) / 0.16)) * k;
  // Cut straight, in one line with the shoulder. It is widest at the elbow, where cloth gathers.
  const upper: Knot[] = [{ p: [top[0] * 0.74, top[1] - 13 * k, top[2]], r: 17 * k }, { p: [top[0] * 0.9, top[1] + 6, top[2]], r: 24 * k }, { p: mixed(top, elbow, 0.45), r: 25.5 * k }, { p: mixed(top, elbow, 0.85), r: 25.5 * k }];
  if (o.over) {
    const end = mixed(elbow, wrist, 0.34), [ea, eb] = across(elbow, wrist), rim = (r: number, w: number): P3 => [0, 1, 2].map((n) => end[n]! + r * k * (ea[n]! * Math.cos(w) + eb[n]! * Math.sin(w))) as P3, front = Math.atan2(eb[2], ea[2]);
    worn.parts.push({ form: tube([{ ...upper[0]!, r: 24 * k }, { ...upper[1]!, r: 30 * k }, { ...upper[2]!, r: 31 * k }, { ...upper[3]!, r: 31 * k }, { p: elbow, r: 32 * k }, { p: end, r: 32 * k }], { cols: 26, rows: 26, stuff: STUFF.cloak, layer: o.layer + 3, fold: (a, t) => 0.6 * fold(a, t), ends: [true, false] }), cloth: woven([o.over.dye], { w: 1.4, gap: 1.3 }) });
    worn.seams.push({ points: Array.from({ length: 25 }, (_, i) => rim(33, front + (i / 12 - 1) * 1.5)), w: 1.9, thread: o.over.hem });
  }
  if (o.bare) {
    const end = mixed(elbow, wrist, 0.2);
    worn.parts.push({ form: tube([{ p: elbow, r: 17 * k }, { p: mixed(elbow, wrist, 0.35), r: 18.5 * k }, { p: mixed(elbow, wrist, 0.7), r: 15.5 * k }, { p: wrist, r: 13 * k }], { cols: 28, rows: 22, stuff: STUFF.hand, layer: o.layer, flat: 0.9 }), cloth: o.skin });
    worn.parts.push({ form: tube([...upper, { p: elbow, r: 25 * k }, { p: end, r: 25 * k }], { cols: 26, rows: 24, stuff: STUFF.cloth, layer: o.layer + 1, fold, ends: [true, false] }), cloth: o.cloth });
    worn.parts.push({ form: tube([{ p: mixed(elbow, wrist, 0.1), r: 27 * k }, { p: mixed(elbow, wrist, 0.2), r: 28.5 * k }, { p: mixed(elbow, wrist, 0.3), r: 25 * k }], { cols: 34, rows: 10, stuff: STUFF.cloth, layer: o.layer + 2, along: [1, 0.2], fold: (a, t) => 1.2 * Math.sin(a * 3 + ph + t * 8), ends: [true, true] }), cloth: o.cloth });
    return worn;
  }
  if (!o.shut) worn.parts.push({ form: tube([{ p: mixed(elbow, wrist, 0.6), r: 14 * k }, { p: wrist, r: 13 * k }], { cols: 22, rows: 10, stuff: STUFF.hand, layer: o.layer, flat: 0.9 }), cloth: o.skin });
  const cuff = mixed(elbow, wrist, o.shut ? 1.2 : 0.9), [a, b, way] = across(elbow, wrist);
  worn.parts.push({ form: tube([...upper, { p: elbow, r: 24 * k }, { p: mixed(elbow, wrist, 0.45), r: 20.5 * k }, { p: cuff, r: 17 * k }], { cols: 26, rows: 32, stuff: STUFF.cloth, layer: o.layer + 1, fold, ends: [true, false] }), cloth: o.cloth });
  if (o.turned) worn.parts.push({ form: tube([{ p: mixed(elbow, cuff, 0.67), r: 20.5 * k }, { p: mixed(elbow, cuff, 0.84), r: 20.5 * k }, { p: cuff, r: 18.5 * k }], { cols: 26, rows: 10, stuff: STUFF.cloth, layer: o.layer + 4, along: [1, 0.1] }), cloth: woven([o.turned]) });
  // The hem of the sleeve, seen where it is not hidden.
  // Whoever looks into the sleeve sees the dark.
  const ring = (d: number, r: number, w: number): P3 => [0, 1, 2].map((n) => cuff[n]! - way[n]! * d * k + r * k * (a[n]! * Math.cos(w) + b[n]! * Math.sin(w))) as P3;
  if (!o.shut) worn.parts.push({ form: form(24, 2, true, STUFF.cloth, o.layer + 2, (i, j) => ({ p: ring(2.5, j ? 16.6 : 0.1, (i / 24) * 2 * Math.PI), along: [1, 0], u: 0, v: 0 })), cloth: { ...o.cloth, dyes: [o.cloth.dyes[0]!.map(() => o.cloth.dark)], dark: o.cloth.dark, rim: o.cloth.dark } });
  const front = Math.atan2(b[2], a[2]);
  // Bare cuffs have a hem in their own dye. In a ruler's thread it is broad enough to be seen across a hall.
  for (const d of o.trim ? [1.5, 6, 10.5] : [2]) worn.seams.push({ points: Array.from({ length: 25 }, (_, i) => ring(d, 17.6 + d * 0.12, front + (i / 12 - 1) * 1.62)), w: o.trim ? 1.7 : 1.1, thread: o.trim ? shade(o.trim, d > 5 && d < 7 ? 15 : -12) : o.cloth.rim });
  return worn;
}

/** A mourning thread: undyed, tied round the arm by somebody else, and never cut. It goes wherever the arm goes. */
export function mourning([top, elbow]: readonly [P3, P3, P3], k: number, out: number, low = 0): Seam[] {
  const [a, b] = across(top, elbow), near = b[2] < 0 ? -1 : 1;
  const on = (t: number, w: number, r = out): P3 => { const p = mixed(top, elbow, t); return [0, 1, 2].map((n) => p[n]! + r * k * (a[n]! * Math.sin(w) + near * b[n]! * Math.cos(w))) as P3; };
  const seam = (n: number, f: (t: number) => P3, w: number): Seam => ({ points: Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, thread: palette.cream });
  return [...[0.42, 0.48].map((t) => seam(18, (u) => on(t + low, (u * 2 - 1) * 1.5), 1.6)), ...([[-0.12, 0.42], [0.1, 0.34]] as const).map(([w, long]) => seam(10, (u) => on(0.48 + low + long * u, w * (1 + 1.6 * u), out + 2), 1.4))];
}

/** A cloak over both shoulders, held by a pin. Whoever wears one was given it, or it is winter. */
export function cloak(at: (y: number) => Level, dye: string, hem: string, roll: () => number, from = 101): Worn {
  const ph = roll() * 6, open = (y: number): [number, number] => [mix(-4, -62, step(128, 250, y)), mix(6, 46, step(128, 250, y))];
  const f = (a: number, y: number): number => (2.8 * Math.sin(a * 10 + ph + y * 0.012) + 1.4 * Math.sin(a * 21 + ph)) * step(118, 170, y);
  const keep = (u: number, v: number): boolean => { if (Math.abs(u) > 300) return true; const [l, r] = open(v); return v > 126 - 10 * (Math.abs(u) / 40) && (u < l || u > r) || Math.abs(u) > 42; };
  const seams: Seam[] = [];
  for (const k of [0, 1] as const) seams.push({ points: Array.from({ length: 30 }, (_, i) => { const y = mix(129, FOOT - 4, i / 29); return onShell(at, open(y)[k] + (k ? 2 : -2), y, 23); }), w: 1.9, thread: hem });
  return { parts: [{ form: shell(at, { from, to: FOOT, off: 20, stuff: STUFF.cloak, layer: 11, folds: f, keep }), cloth: woven([dye], { w: 1.4, gap: 1.3 }) }], seams };
}

/** A point of a garment, by its place seen from the front. */
export function onShell(at: (y: number) => Level, x: number, y: number, off: number): P3 {
  const l = at(y), w = l[1] + off, s = Math.min(1, Math.abs(x) / w);
  return [x, y - off * 0.35 * (1 - step(118, 150, y)), (l[2] + off) * (1 - s ** l[4]) ** (1 / l[4]) - 18];
}

/** A felt hood, pushed back: it lies round the neck in a thick roll. */
export function cowl(at: (y: number) => Level, dye: string, hem: string, roll: () => number): Worn {
  const ph = roll() * 6, low = (u: number): number => 129 + 13 * Math.sqrt(Math.max(0, 1 - (u / 60) ** 2)), puff = (y: number): number => 15 * Math.sin(Math.PI * Math.min(1, Math.max(0.04, (y - 99) / 46)));
  return {
    parts: [{ form: shell(at, { from: 100, to: 146, off: 5, stuff: STUFF.hood, layer: 13, along: [1, 0.12], folds: (a, y) => puff(y) + 1.6 * Math.sin(a * 5 + ph + y * 0.2), keep: (u, v) => v < low(Math.abs(u) > 300 ? 60 : u) }), cloth: woven([dye], { long: 10, w: 1.3, gap: 1.15 }) }],
    seams: [{ points: Array.from({ length: 40 }, (_, i) => { const x = -58 + (116 * i) / 39, y = low(x) - 2; return onShell(at, x, y, 8 + puff(y)); }), w: 1.3, thread: hem }],
  };
}

/** Small things that say where somebody has been: the keys of a post, a mourning thread, a cord with a knot for each promise. */
export function kept(what: string, at: (y: number) => Level, roll: () => number): Worn {
  const worn: Worn = { parts: [], seams: [] }, on = (x: number, y: number, off = 17): P3 => onShell(at, x, y, off);
  const line = (n: number, f: (t: number) => P3, w: Seam['w'], thread: string): void => { worn.seams.push({ points: Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, thread }); };
  // A cord round the neck comes down to a point on the chest.
  const cord = (low: number, thread: string): void => { for (const s of [-1, 1]) line(16, (t) => on(s * mix(40, 1.5, t ** 0.8), mix(108, low, t)), 1.3, thread); };
  if (/key/.test(what)) {
    const iron = shade(palette.birch, -30), n = /shrine/.test(what) ? 1 : 3;
    cord(166, shade(palette.clay, 40));
    if (n > 1) line(18, (t) => { const w = t * 2 * Math.PI; return on(7 * Math.sin(w), 173 - 7 * Math.cos(w), 19); }, 1.5, iron);
    for (let k = 0; k < n; k++) {
      const lean = (k - (n - 1) / 2) * 9, y0 = n > 1 ? 179 : 168, size = n > 1 ? 1 : 1.35;
      line(8, (t) => on(lean * (0.4 + t), y0 + 27 * t * size, 20), 2.2, iron);
      for (const d of [21, 27]) line(3, (t) => on(lean * 1.4 + 8 * t * size, y0 + d * size, 20), 1.9, iron);
    }
  }
  if (/cord|knot/.test(what) && !/knotted/.test(what)) {
    cord(178, palette.birch);
    const knots = 4 + Math.floor(roll() * 4);
    for (let k = 0; k < knots; k++) { const y = 184 + k * 6.5; line(4, (t) => on(-3.4 + 6.8 * t, y + Math.sin(t * Math.PI) * 1.6, 19), 2.8, k % 3 === 1 ? palette.rose : palette.birch); }
    line(6, (t) => on(0, mix(178, 188 + knots * 6.5, t), 17), 1.2, palette.birch);
  }
  // A rope from shoulder to hip, with a knot for every voyage. Whoever has never sailed wears it plain.
  if (/voyages/.test(what)) {
    const way = (t: number): P3 => on(mix(-62, 74, t), mix(112, 240, t) + 7 * Math.sin(t * Math.PI), 14), n = Number(/\d+/.exec(what)?.[0] ?? 0);
    line(40, way, 2.6, shade(palette.clay, -75));
    // The knots begin low on the chest, where no beard hides them, and are turned round the rope twice.
    for (let k = 0; k < n; k++) for (const [d, dye] of [[0, -55], [2.6, -30]] as const) { const [x, y] = way(0.86 - k * 0.075 - d / 160); line(4, (s) => on(x - 4.2 + 8.4 * s, y + 3.6 - 7.2 * s, 17), 2.3, shade(palette.clay, dye)); }
  }
  // A cloth across the back with something in it for somebody farther on. In front one sees how it is knotted.
  if (/back-cloth/.test(what)) {
    const dye = shade(fade(roll() < 0.5 ? palette.clay : palette.rose, palette.grey, 45), 10);
    for (const s of [-1, 1]) {
      worn.parts.push({ form: tube([{ p: onShell(at, s * 62, 114, 12), r: 13 }, { p: onShell(at, s * 40, 136, 14), r: 11.5 }, { p: onShell(at, s * 8, 163, 15), r: 7 }], { cols: 18, rows: 22, stuff: STUFF.cloak, layer: 14, flat: 0.45, fold: (a, t) => 1.3 * Math.sin(a * 4 + t * 6) }), cloth: woven([dye], { long: 13 }) });
      worn.parts.push({ form: tube([{ p: onShell(at, 0, 166, 18), r: 5 }, { p: onShell(at, s * 12, 182, 18), r: 8 }, { p: onShell(at, s * 19, 200, 16), r: 9.5 }], { cols: 14, rows: 14, stuff: STUFF.cloak, layer: 15, flat: 0.35, ends: [true, false] }), cloth: woven([shade(dye, 15)], { long: 9 }) });
    }
    worn.parts.push({ form: tube([{ p: onShell(at, -8, 163, 20), r: 7 }, { p: onShell(at, 0, 165, 22), r: 9 }, { p: onShell(at, 8, 164, 20), r: 7 }], { cols: 16, rows: 12, stuff: STUFF.cloak, layer: 16, ends: [true, true] }), cloth: woven([shade(dye, 25)], { long: 7 }) });
  }
  // Two strips of silver on a cord.
  if (/^cross$/.test(what)) { const silver = shade(palette.birch, -18); cord(158, shade(palette.clay, -40)); for (const o of [-1.4, 1.4]) { line(5, (t) => on(o, 158 + 23 * t, 19), 2.2, shade(silver, o * 12)); line(4, (t) => on(-8 + 16 * t, 166 + o, 19.5), 2.2, shade(silver, o * 12)); } }
  if (/reed/.test(what)) { cord(160, palette.clay); line(10, (t) => on(1 - 3 * t, 160 + 27 * t, 19), 4.4, shade(palette.birch, -20)); for (const y of [170, 176]) line(2, (t) => on(-1.5 + 2 * t, y, 21), 1.4, shade(palette.clay, -90)); }
  if (/peg/.test(what)) { cord(140, palette.clay); line(8, (t) => on(0, 139 + 19 * t, 19), (t) => 6 - 2.4 * t, shade(palette.clay, -20)); }
  if (/bridle|strap/.test(what)) {
    for (const o of [-3.2, 3.2]) line(30, (t) => on(mix(66, -84, t) + o, mix(112, 236, t) + o * 0.8, 16), 2, shade(palette.clay, -35));
    line(18, (t) => { const w = t * 2 * Math.PI; return on(-14 + 9 * Math.sin(w), 178 - 9 * Math.cos(w), 19); }, 2, shade(palette.grey, 55));
  }
  if (/scale/.test(what)) {
    // Rows of scales, each lying over the gap between two below it.
    const scale = (u: number, v: number): number => { const row = Math.floor(v / 11), x = (((u + (row % 2) * 7) % 14) + 14) % 14 - 7, y = v - row * 11; return y > 10.5 - (x * x) / 9 || Math.abs(x) > 6.3 ? 1 : 0; };
    worn.parts.push({ form: shell(at, { from: 100, to: FOOT, off: 13, stuff: STUFF.metal, layer: 12, keep: (u, v) => Math.abs(u) > 300 || v > 118 + 13 * Math.sqrt(Math.max(0, 1 - (u / 46) ** 2)) }), cloth: woven([shade(palette.grey, 25), shade(palette.grey, -85)], { long: 7, pick: scale }) });
  }
  return worn;
}
