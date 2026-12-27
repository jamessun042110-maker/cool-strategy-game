/**
 * What is worn on a head: a felt hood drawn up, a cloth bound round it, a cloth laid over it, a cloth knotted round the hair. None of them may be taken for hair, so each has an
 * edge that is folded over and stands off the brow, and its thread runs round the face and not down it.
 */
import { fade, palette, shade } from '@holds/cloth';
import { tube } from './hands.ts';
import { STUFF, type Head } from './head.ts';
import { combed, form, type P3 } from './solid.ts';
import { woven, type Worn } from './wear.ts';

export type CoverKind = 'hood' | 'bound' | 'laid' | 'knotted';
/** `before`: a knotted cloth has its knot over the brow, as at work, and not in the neck. */
export interface Cover { kind: CoverKind; dyes: [string, string]; before?: boolean }

const bell = (d: number): number => Math.exp(-d * d);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The hole the face looks out of: how far round it goes in radians, its highest, widest and lowest point. */
const HOLE = { hood: { wide: 1.04, top: -62, middle: 14, low: 132 }, laid: { wide: 1.2, top: -76, middle: 10, low: 172 } } as const;

export function cover(h: Head, c: Cover, roll: () => number): Worn {
  const ph = roll() * 6, side = roll() < 0.5 ? -1 : 1, crown = h.d.levels[0]![0], widest = h.level(-20), worn: Worn = { parts: [], seams: [] };
  /** The skull, and below it whatever hangs from its widest point. */
  const on = (a: number, y: number, k: number, narrow: number): P3 => {
    const l = h.level(Math.min(y, 90)), hang = step(-22, 26, y), s = Math.sin(a), cos = Math.cos(a);
    const wide = mix(l[1], widest[1] * narrow, hang), back = mix(l[3], widest[3] * 0.9 * narrow, hang), front = mix(mix(l[2], widest[2] * 0.92, hang), widest[2] * 0.52, step(56, 112, y));
    const x = wide * s, z = cos > 0 ? front * Math.max(0, 1 - Math.abs(s) ** l[4]) ** (1 / l[4]) : back * cos;
    const up = y < -10 ? (y + 10) / 8300 : 0, nx = x / 4900, nz = z / 7800, n = Math.hypot(nx, up, nz) || 1;
    return [x + (k * nx) / n, y + (k * up) / n, z + (k * nz) / n];
  };

  if (c.kind === 'bound') {
    // Lengths of cloth, each lying over the one before, crossed above the brow. What is left over hangs down at one side.
    const low = (a: number): number => mix(-50, -12, step(0.5, 2.2, Math.abs(a))) + 5 * Math.sin(a + ph), at = (a: number, y: number): number => y + 13 * Math.sin(a * 0.9 + side * 0.6) - 9 * Math.abs(a - side * 0.35);
    const lies = (a: number, y: number): number => { const s = at(a, y) / 15.5, f = s - Math.floor(s); return 11 + 5.5 * Math.sin(Math.PI * f ** 0.7) + 4 * bell((y + 62) / 22); };
    const cols = 84, rows = 40;
    const bound = form(cols, rows, true, STUFF.hood, 8, (i, j) => {
      const a = ((i / cols) * 2 - 1) * Math.PI, y = mix(crown, 2, (j / (rows - 1)) ** 1.15);
      return { p: on(a, y, lies(a, y), 1), along: [1, 0.12 * side * Math.sign(a)], u: a, v: y };
    }, (a, y) => y < low(a));
    worn.parts.push({ form: bound, cloth: woven([c.dyes[0]], { long: 16, w: 1.25, gap: 1.12, depth: 1.25 }) });
    for (let k = -7; k < 1; k++) {
      const lap = Array.from({ length: 44 }, (_, i) => { const a = mix(-1.5, 1.5, i / 43); return [a, k * 15.5 - 13 * Math.sin(a * 0.9 + side * 0.6) + 9 * Math.abs(a - side * 0.35)] as const; }).filter(([a, y]) => y < low(a) - 2 && y > crown + 5);
      if (lap.length > 5) worn.seams.push({ points: lap.map(([a, y]) => on(a, y, lies(a, y) + 1.5, 1)), w: 1, thread: shade(c.dyes[0], -90) });
    }
    const [x, , z] = on(side * 1.75, -20, 8, 1), tail = (dx: number, long: number, layer: number): void => {
      worn.parts.push({ form: tube([{ p: [x, -22, z], r: 7 }, { p: [x + side * 5, 18, z - 2], r: 10 }, { p: [x + side * (3 + dx), 60, z], r: 12 }, { p: [x + side * (dx - 6), long, z + 12], r: 13 }], { cols: 18, rows: 22, stuff: STUFF.hood, layer, flat: 0.3, fold: (a, t) => 1.4 * Math.sin(a * 3 + t * 5 + ph) }), cloth: woven([c.dyes[0]], { long: 12 }) });
    };
    tail(6, 116, 9);
    return worn;
  }

  if (c.kind === 'knotted') {
    // One cloth over the hair, drawn tight towards its knot. The ears stay free, and so does the hair in the neck.
    const low = (a: number): number => 5 * side * Math.sin(a) - 3 * Math.cos(a * 2) + mix(-45, 30, step(0.75, 2.4, Math.abs(a))) - 5 * step(0.9, 1.5, Math.abs(a)) * step(2.3, 1.7, Math.abs(a)), knot: [number, number] = c.before ? [side * 0.16, -52] : [side * 2.7, 26];
    const pulled = (a: number, y: number): number => { const d = Math.hypot((a - knot[0]) * 62, y - knot[1]); return 9 + 2.6 * Math.sin(Math.atan2(y - knot[1], (a - knot[0]) * 62) * 7 + ph) * step(8, 45, d) * step(150, 70, d) + 4 * bell(d / 20) + 5 * step(1.2, 2.6, Math.abs(a)); };
    const sheet = form(84, 44, true, STUFF.hood, 8, (i, j) => {
      const a = ((i / 84) * 2 - 1) * Math.PI, y = mix(crown, 40, (j / 43) ** 1.1);
      return { p: on(a, y, pulled(a, y), 1), along: [1, 0.1], u: a, v: y };
    }, (a, y) => y < low(a));
    worn.parts.push({ form: sheet, cloth: woven([c.dyes[0]], { long: 14, w: 1.2, gap: 1.1 }) });
    const hem = (d: number): P3[] => Array.from({ length: 50 }, (_, i) => { const a = mix(-1.9, 1.9, i / 49), y = low(a) - d; return on(a, y, pulled(a, y) + 1.5, 1); });
    worn.seams.push({ points: hem(1.5), w: 1.5, thread: shade(c.dyes[0], -70) }, { points: hem(7), w: 1.2, thread: c.dyes[1] });
    // Folds that run together in the knot.
    if (!c.before) for (const s of [-1, 1]) for (const [a0, y0, y1] of [[0.1, -88, -34], [0.32, -72, -22], [0.55, -60, -12]] as const) { const fold = Array.from({ length: 18 }, (_, i): [number, number] => { const t = i / 17; return [s * mix(a0, 1.75, t), mix(y0, y1, t ** 1.5) + 3 * Math.sin(t * 5 + ph)]; }).filter(([a, y]) => y < low(a) - 9); if (fold.length > 4) worn.seams.push({ points: fold.map(([a, y]) => on(a, y, pulled(a, y) + 1.5, 1)), w: (t) => 0.5 + 0.8 * t, thread: shade(c.dyes[0], -80) }); }
    if (c.before) for (const w of [-2.75, -2.25, -1.75, -1.2, -0.7, -0.2]) { const fold = Array.from({ length: 16 }, (_, i): [number, number] => { const r = mix(12, 74, i / 15); return [knot[0] + (r * Math.cos(w)) / 62, knot[1] + r * Math.sin(w) + 5 * Math.sin((i / 15) * 3)]; }).filter(([a, y]) => y < low(a) - 9 && y > crown + 7); if (fold.length > 4) worn.seams.push({ points: fold.map(([a, y]) => on(a, y, pulled(a, y) + 1.5, 1)), w: (t) => 1.3 - 0.8 * t, thread: shade(c.dyes[0], -85) }); }
    const [x, y, z] = on(knot[0], knot[1], 11, 1), end = (dx: number, dy: number, layer: number): void => { worn.parts.push({ form: tube([{ p: [x, y, z], r: 5 }, { p: [x + dx * 0.55, y + dy * 0.6, z + 9], r: 8 }, { p: [x + dx, y + dy, z + 6], r: 10.5 }], { cols: 14, rows: 14, stuff: STUFF.hood, layer, flat: 0.32, ends: [true, false] }), cloth: woven([shade(c.dyes[0], 30)], { long: 9 }) }); };
    if (c.before) { end(-33, -20, 10); end(35, -13, 10); } else { end(side * 30, 66, 9); end(side * 47, 50, 9); }
    worn.parts.push({ form: tube([{ p: [x - 8, y + 1, z + 3], r: 8 }, { p: [x, y, z + 5], r: 10.5 }, { p: [x + 8, y - 1, z + 3], r: 8 }], { cols: 16, rows: 12, stuff: STUFF.hood, layer: 11, ends: [true, true] }), cloth: woven([shade(c.dyes[0], 25)], { long: 7 }) });
    return worn;
  }

  const o = HOLE[c.kind], hood = c.kind === 'hood', long = hood ? 116 : 150;
  /** 1 on the edge, more outside of it. */
  const out = (a: number, y: number): number => Math.hypot(a / o.wide, (y - o.middle) / (y < o.middle ? o.middle - o.top : o.low - o.middle));
  const thick = (a: number, y: number): number => {
    const r = out(a, y), folds = Math.sin(r * 15 + ph + 2 * Math.abs(a)) * 1.5 * step(1.05, 1.3, r);
    // Felt is stiff and stands in a ridge along its seam. Linen lies where it is laid, and falls in folds.
    return hood ? 10 + 6 * bell(a / 0.22) * step(-50, -95, y) + folds + 5 * step(40, 100, y) : 8 + folds * 1.5 * (1 + step(20, 90, y)) + 4 * step(20, 70, y) + 17 * step(92, 145, y);
  };
  /** Laid cloth ends on the shoulders, in a line that nobody has measured. */
  const hem = (a: number): number => 124 + 20 * step(0.9, 1.9, Math.abs(a)) + 2.5 * Math.sin(a * 5 + ph);
  const cols = 84, rows = 60, narrow = (y: number): number => (hood ? 1 - 0.1 * step(30, 90, y) : 1 + 0.1 * step(40, 150, y));
  const shell = form(cols, rows, true, STUFF.hood, 8, (i, j) => {
    const a = ((i / cols) * 2 - 1) * Math.PI, t = j / (rows - 1), y = mix(crown, long, (1 - Math.cos(Math.min(1, t * 1.15) * Math.PI * 0.5)) * 0.3 + t * 0.7);
    return { p: on(a, y, thick(a, y), narrow(y)), along: [0, 1], u: a, v: y };
  }, (a, y) => out(a, y) > 1 && (hood || y < hem(a)));
  const cloth = woven([c.dyes[0]], hood ? { long: 9, w: 1.35, gap: 1.18 } : { long: 14, w: 1.1, gap: 1.08 });
  // Round the face, whatever the surface does.
  worn.parts.push({ form: combed(shell, (p) => [-(p[1] - o.middle) * 0.9, p[0], 0.1]), cloth });
  const n = 26, edge = (t: number, k: number): P3 => {
    const f = mix(-1, 1, t) * Math.PI * (hood ? 0.8 : 0.62), a = o.wide * Math.sin(f), y = o.middle - (Math.cos(f) > 0 ? o.middle - o.top : o.low - o.middle) * Math.cos(f);
    return on(a, y, thick(a, y) + k, narrow(y));
  };
  worn.parts.push({ form: tube(Array.from({ length: n }, (_, i) => ({ p: edge(i / (n - 1), 1), r: hood ? 5.6 : 5 })), { cols: 12, rows: 96, stuff: STUFF.hood, layer: 9 }), cloth: woven([shade(c.dyes[0], hood ? 22 : 12)], { long: 10, w: 1.2 }) });
  /** A line that runs round the face, `r` times as far out as the edge. */
  const round = (r: number, w: number, thread: string): void => { worn.seams.push({ points: Array.from({ length: 70 }, (_, i) => { const f = mix(-1, 1, i / 69) * Math.PI * (hood ? 0.72 : 0.6), a = o.wide * r * Math.sin(f), y = o.middle - (Math.cos(f) > 0 ? o.middle - o.top : o.low - o.middle) * r * Math.cos(f); return on(a, y, thick(a, y) + 1.5, narrow(y)); }), w, thread }); };
  if (!hood) {
    round(1.17, 2, c.dyes[1]); round(1.27, 1, c.dyes[1]);
    // Hemmed where it ends, on the shoulders.
    for (const s of [-1, 1]) worn.seams.push({ points: Array.from({ length: 26 }, (_, i) => { const a = s * mix(0.7, 1.75, i / 25); const y = hem(a) - 4; return on(a, y, thick(a, y) + 1.5, narrow(y)); }), w: 1.5, thread: c.dyes[1] });
  }
  // Stitched down behind the fold, and joined over the crown.
  if (hood) {
    round(1.12, 1.1, c.dyes[1]);
    worn.seams.push({ points: Array.from({ length: 12 }, (_, i) => { const y = mix(o.top - 9, crown + 1, i / 11); return on(0, y, thick(0, y) + 1.5, 1); }), w: 1.3, thread: shade(c.dyes[0], -90) });
  }
  return worn;
}

/** Felt is grey, brown or walnut, and dark blue at the most. Hair is never one of the colours of a dress, and a dress never one of hair's. */
export const FELT = [shade(palette.grey, 40), shade(palette.clay, -45), shade(palette.hair[1]!, 40), shade(palette['deep-woad'], -10)];
export const LINEN = [shade(palette.bone, -35), shade(palette.birch, -30), shade(palette.clay, 25), shade(fade(palette.sky, palette.grey, 45), -25)];
