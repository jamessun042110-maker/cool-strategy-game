/**
 * What is worn on a head: a felt hood drawn up, or a cloth knotted round the hair. Neither may be taken for hair, so each has an
 * edge that is folded over and stands off the brow, and its thread runs round the face and not down it.
 */
import { fade, palette, shade } from '@holds/cloth';
import { tube } from './hands.ts';
import { hat, type HatDyes, type HatKind } from './hats.ts';
import { STUFF, type Head } from './head.ts';
import { combed, form, type P3 } from './solid.ts';
import { woven, type Worn } from './wear.ts';

const isHat = (c: Cover): c is Extract<Cover, { dyes: HatDyes }> => c.dyes.length === 3;
/** `before`: a knotted cloth has its knot over the brow, as at work, and not in the neck. */
export type Cover = { kind: 'hood' | 'knotted'; dyes: [string, string]; before?: boolean } | { kind: HatKind; dyes: HatDyes; back?: number; untied?: boolean };

const bell = (d: number): number => Math.exp(-d * d);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The hole the face looks out of: how far round it goes in radians, its highest, widest and lowest point. */
const HOLE = { wide: 1.04, top: -62, middle: 14, low: 132 };

export function cover(h: Head, c: Cover, roll: () => number): Worn {
  if (isHat(c)) return hat(h, c.kind, c.dyes, roll, c.back, c.untied);
  const ph = roll() * 6, side = roll() < 0.5 ? -1 : 1, crown = h.d.levels[0]![0], widest = h.level(-20), worn: Worn = { parts: [], seams: [] };
  /** The skull, and below it whatever hangs from its widest point. */
  const on = (a: number, y: number, k: number, narrow: number): P3 => {
    const l = h.level(Math.min(y, 90)), hang = step(-22, 26, y), s = Math.sin(a), cos = Math.cos(a);
    const wide = mix(l[1], widest[1] * narrow, hang), back = mix(l[3], widest[3] * 0.9 * narrow, hang), front = mix(mix(l[2], widest[2] * 0.92, hang), widest[2] * 0.52, step(56, 112, y));
    const x = wide * s, z = cos > 0 ? front * Math.max(0, 1 - Math.abs(s) ** l[4]) ** (1 / l[4]) : back * cos;
    const up = y < -10 ? (y + 10) / 8300 : 0, nx = x / 4900, nz = z / 7800, n = Math.hypot(nx, up, nz) || 1;
    return [x + (k * nx) / n, y + (k * up) / n, z + (k * nz) / n];
  };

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

  /** 1 on the edge, more outside of it. */
  const o = HOLE, out = (a: number, y: number): number => Math.hypot(a / o.wide, (y - o.middle) / (y < o.middle ? o.middle - o.top : o.low - o.middle));
  // Felt is stiff and stands in a ridge along its seam.
  const thick = (a: number, y: number): number => { const r = out(a, y); return 10 + 6 * bell(a / 0.22) * step(-50, -95, y) + Math.sin(r * 15 + ph + 2 * Math.abs(a)) * 1.5 * step(1.05, 1.3, r) + 5 * step(40, 100, y); };
  const cols = 84, rows = 60, narrow = (y: number): number => 1 - 0.1 * step(30, 90, y);
  const shell = form(cols, rows, true, STUFF.hood, 8, (i, j) => {
    const a = ((i / cols) * 2 - 1) * Math.PI, t = j / (rows - 1), y = mix(crown, 116, (1 - Math.cos(Math.min(1, t * 1.15) * Math.PI * 0.5)) * 0.3 + t * 0.7);
    return { p: on(a, y, thick(a, y), narrow(y)), along: [0, 1], u: a, v: y };
  }, (a, y) => out(a, y) > 1);
  // Round the face, whatever the surface does.
  worn.parts.push({ form: combed(shell, (p) => [-(p[1] - o.middle) * 0.9, p[0], 0.1]), cloth: woven([c.dyes[0]], { long: 9, w: 1.35, gap: 1.18 }) });
  /** A point beside the hole, `r` times as far out as its edge and `k` above the felt. */
  const round = (f: number, r: number, k: number): P3 => { const a = o.wide * r * Math.sin(f), y = o.middle - (Math.cos(f) > 0 ? o.middle - o.top : o.low - o.middle) * r * Math.cos(f); return on(a, y, thick(a, y) + k, narrow(y)); };
  worn.parts.push({ form: tube(Array.from({ length: 26 }, (_, i) => ({ p: round(mix(-1, 1, i / 25) * Math.PI * 0.8, 1, 1), r: 5.6 })), { cols: 12, rows: 96, stuff: STUFF.hood, layer: 9 }), cloth: woven([shade(c.dyes[0], 22)], { long: 10, w: 1.2 }) });
  // Stitched down behind the fold, and joined over the crown.
  worn.seams.push({ points: Array.from({ length: 70 }, (_, i) => round(mix(-1, 1, i / 69) * Math.PI * 0.72, 1.12, 1.5)), w: 1.1, thread: c.dyes[1] });
  worn.seams.push({ points: Array.from({ length: 12 }, (_, i) => { const y = mix(o.top - 9, crown + 1, i / 11); return on(0, y, thick(0, y) + 1.5, 1); }), w: 1.3, thread: shade(c.dyes[0], -90) });
  return worn;
}

/** Felt is grey, brown or walnut, and dark blue at the most. Hair is never one of the colours of a dress, and a dress never one of hair's. */
export const FELT = [shade(palette.grey, 40), shade(palette.clay, -45), shade(palette.hair[1]!, 40), shade(palette['deep-woad'], -10)];
export const LINEN = [shade(palette.bone, -35), shade(palette.birch, -30), shade(palette.clay, 25), shade(fade(palette.sky, palette.grey, 45), -25)];
