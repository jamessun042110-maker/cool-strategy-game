/** The long coat of the steppe, crossed in front, the round-collared one of the south, and a coat of leather plates. What is sure about each stands in docs/taste/notes/steppe-dress-faces.md. */
import { palette, shade } from '@holds/cloth';
import { tube } from './hands.ts';
import { shag } from './hats.ts';
import { STUFF, type Level } from './head.ts';
import type { P3 } from './solid.ts';
import { ladder, onShell, shell, woven, type Seam, type Worn } from './wear.ts';

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Clothes go on to here, well below the edge of any table. */
const FOOT = 296;

export interface Deel {
  /** On which side of the one who wears it the coat is closed. */
  closes: 'right' | 'left';
  /** A collar that goes round the neck, and not across the chest. */
  round?: boolean;
  /** Along the edge: another cloth, how broad, and a second thread beside it. */
  border: string; wide: number; line: string;
  /** Fur at the edge, instead of cloth. */
  fur?: string;
  /** Figures woven into it, in this thread. */
  figured?: string;
  belt?: { dye: string; plates?: string };
  patches?: string[];
  /** What is under it: a shirt, or a second coat. */
  under: string;
  /** A leather apron over it, for the forge. */
  apron?: string;
  /** Plates of leather laced in rows: their dye, and that of the lace. */
  plates?: [string, string];
  /** The thread of whoever gave them their post. */
  trim?: string;
}

export function deel(at: (y: number) => Level, dye: string, o: Deel, roll: () => number): Worn {
  const worn: Worn = { parts: [], seams: [] }, ph = roll() * 6, m = o.closes === 'right' ? -1 : 1, collar = at(100)[1] > 54 ? 90 : 100;
  const on = (x: number, y: number, off: number): P3 => onShell(at, m * x, y, off);
  const line = (n: number, f: (t: number) => P3, w: Seam['w'], thread: string): void => { worn.seams.push({ points: Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, thread }); };
  // Felt and wool hang in few long folds, and a belt gathers them.
  const soft = (a: number, y: number): number => (0.9 * Math.sin(a * 11 + ph + y * 0.02) + 3.2 * Math.sin(a * 5.5 - ph + y * 0.012) ** 3) * step(122, 165, y) + (o.belt ? 1.6 * Math.sin(a * 24 + ph) * step(205, 224, y) : 0);
  // Everything below is thought of as closed on their left, which is right as we see it, and turned round for the others.
  /** The edge of the upper flap, from the neck across to the armpit and down the side. */
  const lapel = (y: number): number => (o.round ? 76 : mix(-41, 74, Math.min(1, Math.max(0, (y - 106) / 84)) ** 1.06));
  const under = (y: number): number => mix(41, -30, step(108, 172, y));
  const ring = (x: number): number => 112 + 15 * Math.sqrt(Math.max(0, 1 - (x / 46) ** 2));
  const broad = (y: number): number => (y < 190 ? o.wide * 1.75 : mix(o.wide * 1.75, o.wide, step(190, 200, y)));
  const border = o.fur ?? o.border, patches = (o.patches ?? []).map((d, i) => ({ d, x: (i % 2 ? -1 : 1) * mix(26, 80, roll()), y: mix(138, 205, roll()), w: mix(9, 18, roll()), h: mix(10, 20, roll()), lean: mix(-0.25, 0.25, roll()) }));
  const patch = (x: number, y: number): number => { for (let i = patches.length; i > 0; i--) { const p = patches[i - 1]!, a = x - p.x, b = y - p.y; if (Math.abs(a + b * p.lean) < p.w && Math.abs(b - a * p.lean) < p.h) return 1 + 2 * i; } return 0; };
  /** Small figures, set like bricks. */
  const figure = (x: number, y: number): boolean => { const r = Math.floor(y / 21), a = ((x + (r % 2) * 13) % 26 + 26) % 26 - 13, b = y - r * 21 - 10; return Math.abs(a) * 0.95 + Math.abs(b) < 7.2 && Math.abs(a) * 0.95 + Math.abs(b) > 1.5; };
  const dyes = [dye, border, o.figured ?? dye, ...patches.flatMap((p) => [p.d, p.d])], cloth = woven([dye], { w: 1.32, gap: 1.2 });
  // A silk has more light and more shadow than a felt.
  const sewn = (edge: (x: number, y: number) => boolean): typeof cloth => ({ ...cloth, ...(o.figured && { depth: 1.15, w: 1.18, gap: 1.1 }), dyes: dyes.map((d) => ladder(d)), pick: (u, y) => { const x = m * u; return Math.abs(u) < 300 && edge(x, y) ? 1 : patch(x, y) || (o.figured && Math.abs(u) < 300 && figure(x, y) ? 2 : 0); } });

  // A shirt or a second coat, crossed like the first, so that only its collar is seen.
  const inner = (y: number): number => mix(-34, 44, Math.min(1, Math.max(0, (y - 104) / 70)));
  worn.parts.push({ form: shell(at, { from: collar, to: 200, off: 1.5, stuff: STUFF.cloth, layer: 7, folds: soft, keep: (u, y) => y < 146 && Math.abs(u) < 52 && (m * u > mix(36, -20, step(104, 150, y)) || Math.abs(u) > 42) }), cloth: woven([shade(o.under, -18)]) });
  worn.parts.push({ form: shell(at, { from: collar, to: 200, off: 3, stuff: STUFF.cloth, layer: 8, folds: soft, keep: (u, y) => y < 146 && Math.abs(u) < 52 && m * u < inner(y) }), cloth: woven([o.under]) });
  line(16, (t) => { const y = mix(105, 150, t); return on(inner(y) - 1, y, 4.5); }, 1.1, shade(o.under, -75));

  if (o.round) {
    const hem = (u: number, y: number): boolean => Math.abs(u) > 46 || y > ring(u);
    worn.parts.push({ form: shell(at, { from: collar, to: FOOT, off: 8, stuff: STUFF.cloth, layer: 10, folds: soft, keep: (u, y) => Math.abs(u) > 300 || hem(u, y) }), cloth: sewn((x, y) => Math.abs(x) < 46 + o.wide && y < ring(x * 46 / (46 + o.wide)) + o.wide && Math.abs(x) < 60) });
    for (const [d, w, dyed] of [[1, 1.3, o.line], [o.wide + 1, 1.1, shade(dye, -75)]] as const) line(34, (t) => { const x = mix(-46, 46, t) * (1 + d / 60); return on(x, ring(x * 46 / (46 + d)) + d * 0.9, 9.5); }, w, dyed);
    // It is closed with one knot on the shoulder, and from there down the side. A row of toggles came centuries later.
    line(20, (t) => on(mix(44, 73, t ** 0.8), mix(116, 196, t ** 1.1), 10), 1.5, shade(dye, -85));
    for (const d of [0, 3]) line(3, (k) => on(39 + 13 * k, 116 + d + 2 * k, 11.5), 2.1, shade(o.line, d ? -30 : 0));
  } else {
    const band = (d: number, y: number): boolean => d > 0 && d < broad(y);
    worn.parts.push({ form: shell(at, { from: collar, to: FOOT, off: 5, stuff: STUFF.cloth, layer: 9, folds: soft, keep: (u, y) => { const x = m * u; return Math.abs(u) > 300 || (x > under(y) && x > -60) || x > 42; } }), cloth: sewn((x, y) => band(x - under(y), y)) });
    worn.parts.push({ form: shell(at, { from: collar, to: FOOT, off: 8, stuff: STUFF.cloth, layer: 10, folds: soft, keep: (u, y) => (Math.abs(u) > 300 ? m * u < 0 : m * u < lapel(y)) }), cloth: sewn((x, y) => band(lapel(y) - x, y)) });
    for (const d of [1.2, ...(o.fur ? [] : [0.86])]) line(40, (t) => { const y = mix(106, 262, t); return on(lapel(y) - (d > 1 ? d : d * broad(y)), y, 9.6); }, d > 1 ? 1.5 : 1.15, d > 1 ? (o.fur ? shade(o.fur, -40) : o.line) : shade(o.line, -10));
    line(16, (t) => { const y = mix(106, 150, t); return on(under(y) + 1.4, y, 6.6); }, 1.4, o.fur ? shade(o.fur, -40) : o.line);
    if (o.fur) worn.seams.push(...shag(Array.from({ length: 210 }, () => { const y = mix(104, 250, roll() ** 1.4), d = roll(), x = lapel(y) - d * broad(y), s = d < 0.5 ? 1 : -1; return { p: on(x, y, 11), out: [s * m * 0.8, -0.35 * s, 0.3] as P3 }; }), o.fur, 7, roll), ...shag(Array.from({ length: 60 }, () => { const y = mix(104, 146, roll()), d = roll(); return { p: on(under(y) + d * broad(y), y, 9), out: [(d < 0.5 ? -1 : 1) * m * 0.8, -0.3, 0.3] as P3 }; }), o.fur, 6, roll));
  }
  for (const p of patches) for (let k = 0; k < 4; k++) { const [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].slice(k, k + 2) as [[number, number], [number, number]]; for (let i = 0; i < 3; i++) line(2, (t) => { const f = (i + 0.15 + 0.55 * t) / 3, x = p.w * mix(a[0], b[0], f), y = p.h * mix(a[1], b[1], f); return on(p.x + x - y * p.lean, p.y + y + x * p.lean, 11); }, 0.9, shade(dye, -90)); }
  // The thread of the one they serve runs round the neck.
  if (o.trim) for (const d of [4, 8.5]) line(40, (t) => { const y = mix(106, 262, t); return o.round ? on(mix(-46, 46, t) * (1 + d / 60), ring(mix(-46, 46, t)) + d, 10) : on(lapel(y) - d * (y < 190 ? 1.7 : 1), y, 10.5); }, 1.9, shade(o.trim, d > 5 ? -12 : 12));

  if (o.plates) {
    const [leather, lace] = o.plates, W = 15.5, H = 21, low = (x: number): number => 121 + 11 * Math.sqrt(Math.max(0, 1 - (x / 50) ** 2));
    // Rows of plates, each row lying over the one above it, and a lace through every plate.
    worn.parts.push({ form: shell(at, { from: 100, to: FOOT, off: 13, stuff: STUFF.metal, layer: 12, keep: (u, y) => Math.abs(u) > 300 || y > low(u) }), cloth: woven([leather, shade(leather, -78)], { long: 9, w: 1.15, gap: 1.08, depth: 1.2, pick: (u, y) => ((y % H) > H - 3 || ((u % W) + W) % W < 2.5 ? 1 : 0) }) });
    for (let r = 5; r < 13; r++) for (let c = -7; c <= 7; c++) for (const d of [-2.2, 2.2]) { const x = c * W + W * 0.58 + d, y = r * H + 4; if (Math.abs(x) < 0.97 * at(y)[1] && y > low(x) + 3) line(2, (t) => onShell(at, x, y + 6 * t, 15), 1.3, shade(lace, (c + r) % 3 ? -10 : 15)); }
    line(30, (t) => { const x = mix(-50, 50, t); return onShell(at, x, low(x) + 1, 14.5); }, 2, lace);
  }
  if (o.apron) {
    const bib = (x: number, y: number): boolean => Math.abs(x) < 49 + (y - 165) * 0.12 && y > 161 + 3 * Math.cos(x * 0.05);
    worn.parts.push({ form: shell(at, { from: 150, to: FOOT, off: 13, stuff: STUFF.cloak, layer: 13, folds: (a, y) => soft(a, y) * 0.5, keep: bib }), cloth: woven([o.apron], { long: 9 }) });
    for (const s of [-1, 1]) line(20, (t) => onShell(at, s * mix(46, 57, t), mix(162, 114, t), 14), 2.8, shade(o.apron, -25));
    for (const d of [3, 6.5]) line(24, (t) => { const x = mix(-46, 46, t); return onShell(at, x, 161 + 3 * Math.cos(x * 0.05) + d, 15.5); }, 1, shade(o.apron, d > 5 ? -70 : 45));
  }
  // Where the body ends and the sleeves begin.
  const waist = (y: number): number => at(y)[1] - 7 - 4 * step(160, 226, y);
  if (o.belt && !o.plates) {
    for (const s of [-1, 1]) line(22, (t) => { const y = mix(156, 284, t); return onShell(at, s * waist(y), y, 9.5); }, (t) => 0.5 + 1.1 * step(0, 0.4, t), shade(dye, -90));
    // Cloth gathers above a belt and below it.
    for (let k = -3; k <= 3; k++) { const x = k * 23 + 5 * Math.sin(k * 7 + ph); for (const [y0, y1] of [[219 - 9 - 6 * Math.sin(k * 3 + ph), 220], [236, 246 + 7 * Math.cos(k * 5 + ph)]] as const) line(6, (t) => on(x * mix(y0 < 220 ? 0.93 : 1, y0 < 220 ? 1 : 1.06, t), mix(y0, y1, t), 10.5), 0.95, shade(dye, -65)); }
  }
  if (o.belt) {
    const { dye: d, plates } = o.belt, off = o.plates ? 18 : 14;
    worn.parts.push({ form: shell(at, { from: 221, to: 234, off, stuff: STUFF.cloak, layer: 14, along: [1, 0.04], keep: (u, y) => Math.abs(u) < waist(y) + (o.plates ? 8 : 0) }), cloth: woven([d], { long: 12, w: 1.1, gap: 1.05 }) });
    if (plates) for (let x = -72; x <= 72; x += 24) for (const k of [-3, 0, 3]) line(2, (t) => onShell(at, x - 5 + 10 * t, 227.5 + k, off + 2.5), 2, shade(plates, k < 0 ? 35 : k ? -35 : 5));
    else { line(8, (t) => onShell(at, 9 + 4 * Math.sin(t * 3), 231 + 34 * t, off + 3), 3, shade(d, 15)); line(8, (t) => onShell(at, 3 - 5 * t, 231 + 27 * t, off + 3), 3, shade(d, -15)); }
  }
  return worn;
}

/** A piece of leather plates over the shoulder and half the upper arm. */
export function guard([top, elbow]: readonly [P3, P3, P3], k: number, [leather, lace]: readonly [string, string], layer: number): Worn {
  const at = (t: number): P3 => [0, 1, 2].map((n) => mix(top[n]!, elbow[n]!, t)) as P3;
  return {
    parts: [{ form: tube([{ p: [top[0] * 0.66, top[1] - 17 * k, top[2]], r: 15 * k }, { p: [top[0] * 0.9, top[1] + 2, top[2]], r: 30 * k }, { p: at(0.34), r: 34 * k }, { p: at(0.62), r: 35 * k }], { cols: 26, rows: 24, stuff: STUFF.metal, layer, ends: [true, false] }), cloth: woven([leather, shade(leather, -78)], { long: 9, w: 1.15, gap: 1.08, pick: (u, t) => ((t * 5) % 1 > 0.84 || (u * 15) % 1 < 0.15 ? 1 : 0) }) }],
    seams: [{ points: Array.from({ length: 17 }, (_, i) => { const a = -1.45 + (2.9 * i) / 16, p = at(0.6); return [p[0] + 36 * k * Math.sin(a), p[1] + 1 + 5 * Math.cos(a), p[2] + 36 * k * Math.cos(a)] as P3; }), w: 2, thread: lace }],
  };
}
/** Fur turned out at the wrist. */
export const PALEST = palette.bone;
