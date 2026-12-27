/**
 * What is worn on a head: a felt hood drawn up, a cloth bound round it, a cloth laid over it. None of them may be taken for hair, so each has an
 * edge that is folded over and stands off the brow, and its thread runs round the face and not down it.
 */
import { fade, palette, shade } from '@holds/cloth';
import { tube } from './hands.ts';
import { STUFF, type Head } from './head.ts';
import { combed, form, type P3 } from './solid.ts';
import { woven, type Worn } from './wear.ts';

export type CoverKind = 'hood' | 'bound' | 'laid';
export interface Cover { kind: CoverKind; dyes: [string, string] }

const bell = (d: number): number => Math.exp(-d * d);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The hole the face looks out of: how far round it goes in radians, its highest, widest and lowest point. */
const HOLE = { hood: { wide: 1.04, top: -62, middle: 14, low: 132 }, laid: { wide: 1.2, top: -76, middle: 10, low: 190 } } as const;

export function cover(h: Head, c: Cover, roll: () => number): Worn {
  const ph = roll() * 6, side = roll() < 0.5 ? -1 : 1, crown = h.d.levels[0]![0], widest = h.level(-20), worn: Worn = { parts: [], seams: [] };
  /** The skull, and below it whatever hangs from its widest point. */
  const on = (a: number, y: number, k: number, narrow: number): P3 => {
    const l = h.level(Math.min(y, 90)), hang = step(-22, 26, y), s = Math.sin(a), cos = Math.cos(a);
    const wide = mix(l[1], widest[1] * narrow, hang), back = mix(l[3], widest[3] * 0.9 * narrow, hang), front = mix(l[2], widest[2] * 0.92, hang);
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
    worn.parts.push({ form: bound, cloth: woven([c.dyes[0], c.dyes[1]], { long: 16, w: 1.25, gap: 1.12, depth: 1.25, pick: (a, y) => { const s = at(a, y) / 15.5; return s - Math.floor(s) > 0.86 && Math.floor(s) % 2 === 0 ? 1 : 0; } }) });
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

  const o = HOLE[c.kind], hood = c.kind === 'hood', long = hood ? 116 : 150;
  /** 1 on the edge, more outside of it. */
  const out = (a: number, y: number): number => Math.hypot(a / o.wide, (y - o.middle) / (y < o.middle ? o.middle - o.top : o.low - o.middle));
  const thick = (a: number, y: number): number => {
    const r = out(a, y), folds = Math.sin(r * 15 + ph + 2 * Math.abs(a)) * 1.5 * step(1.05, 1.3, r);
    // Felt is stiff and stands in a ridge along its seam. Linen lies where it is laid, and falls in folds.
    return hood ? 10 + 6 * bell(a / 0.22) * step(-50, -95, y) + folds + 5 * step(40, 100, y) : 6 + folds * 0.6 + 2.6 * Math.sin(a * 9 + ph) * step(0, 60, y) + 7 * step(60, 140, y);
  };
  const cols = 84, rows = 60, narrow = (y: number): number => (hood ? 1 - 0.1 * step(30, 90, y) : 1 + 0.1 * step(40, 150, y));
  const shell = form(cols, rows, true, STUFF.hood, 8, (i, j) => {
    const a = ((i / cols) * 2 - 1) * Math.PI, t = j / (rows - 1), y = mix(crown, long, (1 - Math.cos(Math.min(1, t * 1.15) * Math.PI * 0.5)) * 0.3 + t * 0.7);
    return { p: on(a, y, thick(a, y), narrow(y)), along: [0, 1], u: a, v: y };
  }, (a, y) => out(a, y) > 1);
  const cloth = woven([c.dyes[0], c.dyes[1]], hood ? { long: 9, w: 1.35, gap: 1.18 } : { long: 14, w: 1.1, gap: 1.08, pick: (a, y) => { const r = out(a, y); return (r > 1.13 && r < 1.18) || (r > 1.22 && r < 1.24) ? 1 : 0; } });
  // Round the face, whatever the surface does.
  worn.parts.push({ form: combed(shell, (p) => [-(p[1] - o.middle) * 0.9, p[0], 0.1]), cloth });
  const n = 26, edge = (t: number, k: number): P3 => {
    const f = mix(-1, 1, t) * Math.PI * (hood ? 0.8 : 0.62), a = o.wide * Math.sin(f), y = o.middle - (Math.cos(f) > 0 ? o.middle - o.top : o.low - o.middle) * Math.cos(f);
    return on(a, y, thick(a, y) + k, narrow(y));
  };
  worn.parts.push({ form: tube(Array.from({ length: n }, (_, i) => ({ p: edge(i / (n - 1), 1), r: hood ? 5.6 : 3.4 })), { cols: 12, rows: 96, stuff: STUFF.hood, layer: 9 }), cloth: woven([hood ? shade(c.dyes[0], 22) : c.dyes[0]], { long: 10, w: 1.2 }) });
  // Stitched down behind the fold, and joined over the crown.
  if (hood) {
    worn.seams.push({ points: Array.from({ length: 60 }, (_, i) => { const f = mix(-1, 1, i / 59) * Math.PI * 0.72, a = o.wide * 1.12 * Math.sin(f), y = o.middle - (Math.cos(f) > 0 ? o.middle - o.top : o.low - o.middle) * 1.12 * Math.cos(f); return on(a, y, thick(a, y) + 1.2, narrow(y)); }), w: 1.1, thread: c.dyes[1] });
    worn.seams.push({ points: Array.from({ length: 12 }, (_, i) => { const y = mix(o.top - 9, crown + 1, i / 11); return on(0, y, thick(0, y) + 1.5, 1); }), w: 1.3, thread: shade(c.dyes[0], -90) });
  }
  return worn;
}

/** Felt is grey, brown or walnut, and dark blue at the most. Hair is never one of the colours of a dress, and a dress never one of hair's. */
export const FELT = [shade(palette.grey, 40), shade(palette.clay, -45), shade(palette.hair[1]!, 40), shade(palette['deep-woad'], -10)];
export const LINEN = [shade(palette.bone, -35), shade(palette.birch, -30), shade(palette.clay, 25), shade(fade(palette.sky, palette.grey, 45), -25)];
