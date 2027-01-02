/** Hats of felt, fur, silk and iron. Each is a dome over the skull with something round its rim. What is known of each, and how surely, stands in docs/taste/notes/steppe-dress-faces.md. */
import { fade, palette, shade } from '@holds/cloth';
import { add, cross, dot, tube, unit } from './hands.ts';
import { STUFF, type Head, type Level } from './head.ts';
import { form, type P3 } from './solid.ts';
import { woven, type Cloth, type Seam, type Worn } from './wear.ts';

/** `flaps`: felt and fur with flaps over the ears. `brim`: felt, its edge turned up. `cap`: cloth in six pieces over a roll of fur. `black`: the soft cap of an official. `tall`: stiff, tied under the chin. `petals`: a small crown over a knot of hair. `iron`: a helmet. */
export type HatKind = 'flaps' | 'brim' | 'cap' | 'black' | 'tall' | 'petals' | 'iron';
/** The dome, its edge, and the thread it is sewn with. */
export type HatDyes = [string, string, string];
export const HATS: readonly HatKind[] = ['flaps', 'brim', 'cap', 'black', 'tall', 'petals', 'iron'];
/** Whoever wears one of these has their ears in it. */
export const earsIn = (kind: string): boolean => kind === 'flaps' || kind === 'iron' || kind === 'hood';

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Single hairs that stand out of whatever lies under them, away from `from` and a little down. */
export function shag(spots: readonly { p: P3; out: P3 }[], dye: string, long: number, roll: () => number): Seam[] {
  return spots.map(({ p, out }) => {
    const l = long * mix(0.6, 1.25, roll()), way = unit(add(out, [(roll() - 0.5) * 0.7, 0.35 + roll() * 0.3, (roll() - 0.5) * 0.4]));
    return { points: [add(p, way, -0.5 * l), add(p, way, 0.25 * l), add(add(p, way, l), [0, 0.12 * l, 0])], w: (t) => 1.35 - 0.7 * t, thread: shade(dye, Math.round(mix(-55, 50, roll()))) };
  });
}
/** A roll of fur along a line. */
export function fur(knots: readonly { p: P3; r: number }[], dye: string, layer: number, roll: () => number, o: { flat?: number; broad?: P3; often?: number; ends?: [boolean, boolean] } = {}): Worn {
  const ph = roll() * 6, flat = o.flat ?? 1, n = knots.length - 1, long = knots.reduce((l, k, i) => (i ? l + Math.hypot(k.p[0] - knots[i - 1]!.p[0], k.p[1] - knots[i - 1]!.p[1], k.p[2] - knots[i - 1]!.p[2]) : 0), 0);
  const spots = Array.from({ length: Math.round(long * (o.often ?? 0.9)) }, () => {
    const x = Math.min(0.9999, roll()) * n, i = Math.floor(x), f = x - i, a = knots[i]!, b = knots[i + 1]!, way = unit(add(b.p, a.p, -1)), want = o.broad ?? [0, 0, 1], across = unit(add(want, way, -dot(want, way))), over = cross(way, across);
    const w = roll() * 2 * Math.PI, r = mix(a.r, b.r, f), out = unit(add(add([0, 0, 0], across, Math.cos(w)), over, flat * Math.sin(w)));
    return { p: add(add(add(a.p, add(b.p, a.p, -1), f), across, r * Math.cos(w)), over, r * flat * Math.sin(w)), out };
  });
  return {
    parts: [{ form: tube(knots, { cols: 20, rows: Math.max(14, Math.round(long / 5)), stuff: STUFF.hood, layer, flat, ends: o.ends ?? [true, true], along: [1, 0.35], ...(o.broad && { broad: o.broad }), fold: (a, t) => 1.5 * Math.sin(a * 5 + ph + t * long * 0.3) + 1.1 * Math.sin(t * long * 0.9 + a * 3) }), cloth: woven([dye], { long: 7, w: 1.1, gap: 1.05, rim: shade(dye, 25), dark: shade(dye, -70) }) }],
    seams: shag(spots, dye, 6.5, roll),
  };
}

/** Smoothly through the points. */
function through(p: readonly (readonly number[])[], t: number, k: number): number {
  const n = p.length - 1, x = Math.min(0.9999, Math.max(0, t)) * n, i = Math.floor(x), f = x - i, at = (j: number): number => p[Math.min(n, Math.max(0, j))]![k]!, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/** `back`: how much farther from the brow it sits, so that hair is seen under it. `untied`: no cord under the chin, where a beard would hide half of it. */
export function hat(h: Head, kind: HatKind, [dye, edge, line]: HatDyes, roll: () => number, back = 0, untied = false): Worn {
  const worn: Worn = { parts: [], seams: [] }, base: Level = h.level(-42), ph = roll() * 6, side = roll() < 0.5 ? -1 : 1;
  /** Round the head at the height of the rim, `k` outside of it, `s` times as far. */
  const round = (a: number, y: number, k: number, s = 1, back = 0): P3 => { const q = Math.sin(a), c = Math.cos(a), l = base[4]; return [(base[1] + k) * s * q, y, (c > 0 ? (base[2] + k) * Math.max(0, 1 - Math.abs(q) ** l) ** (1 / l) : (base[3] + k) * c) * s + back]; };
  /** From the top down: height, how wide, how far back. A hat sits lower behind than in front. */
  const dome = (rows: readonly [number, number, number?][], k: number, o: { front: number; behind: number; cloth: Cloth; layer?: number; fold?: (a: number, t: number) => number }): ((a: number, t: number, off?: number) => P3) => {
    const full = rows.map(([y, s, b]) => [y, s, b ?? 0]), at = (a: number, t: number, off = 0): P3 => { const low = step(0.35, 1, t); return round(a, through(full, t, 0) + low * mix(o.front, o.behind, (1 - Math.cos(a)) / 2), k + off + (o.fold?.(a, t) ?? 0), Math.max(0.01, through(full, t, 1)), through(full, t, 2)); };
    worn.parts.push({ form: { ...form(72, 34, true, STUFF.hood, o.layer ?? 10, (i, j) => { const a = ((i / 72) * 2 - 1) * Math.PI, t = j / 33; return { p: at(a, t), along: [0, 1], u: a, v: t }; }), closed: true }, cloth: o.cloth });
    return at;
  };
  const seam = (n: number, f: (t: number) => P3, w: Seam['w'], thread: string): void => { worn.seams.push({ points: Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, thread }); };
  /** A band that runs round the rim, and may stand off it. */
  const band = (y0: number, y1: number, k0: number, k1: number, front: number, behind: number, cloth: Cloth, layer: number, high: (a: number) => number = () => 1): void => {
    worn.parts.push({ form: form(84, 9, true, STUFF.hood, layer, (i, j) => { const a = ((i / 84) * 2 - 1) * Math.PI, t = j / 8, lean = mix(front, behind, (1 - Math.cos(a)) / 2); return { p: round(a, mix(mix(y1, y0, high(a)), y1, t) + lean, mix(k0, k1, t)), along: [1, 0.06], u: a, v: t }; }), cloth });
    seam(60, (t) => { const a = mix(-2.6, 2.6, t); return round(a, mix(y1, y0, high(a)) + mix(front, behind, (1 - Math.cos(a)) / 2) + 1, k0 + 1.2); }, 1.2, shade(edge, 35));
  };
  const roll0 = (y: number, r: number, k: number, front: number, behind: number, dyed = edge): void => { const f = fur(Array.from({ length: 29 }, (_, i) => { const a = ((i / 28) * 2 - 1) * Math.PI; return { p: round(a, y + mix(front, behind, (1 - Math.cos(a)) / 2), k), r }; }), dyed, 12, roll, { ends: [false, false] }); worn.parts.push(...f.parts); worn.seams.push(...f.seams); };
  const felt = woven([dye], { long: 11, w: 1.35, gap: 1.18 });

  if (kind === 'flaps') {
    const at = dome([[-131, 0.02], [-127, 0.3], [-112, 0.68], [-88, 0.94], [-62, 1.02], [-44, 1]], 8, { front: -2, behind: 22, cloth: felt });
    for (const a of [-1.25, -0.42, 0.42, 1.25]) seam(16, (t) => at(a, mix(0.05, 0.9, t), 1.5), 1.2, line);
    // The flaps hang down over the ears, fur inwards and a little outwards.
    for (const s of [-1, 1]) { const x = base[1]; const f = fur([{ p: [s * (x + 9), -34, -6], r: 17 }, { p: [s * (x + 14), -6, 0], r: 24 }, { p: [s * (x + 13), 26, 6], r: 23 }, { p: [s * (x + 5), 54, 12], r: 13 }], edge, 11, roll, { flat: 0.42, broad: [0.35 * s, 0, 0.94], often: 1.5 }); worn.parts.push(...f.parts); worn.seams.push(...f.seams); }
    roll0(-47, 12, 9, -2, 20);
  }
  if (kind === 'brim') {
    const at = dome([[-136, 0.02], [-133, 0.16], [-122, 0.42], [-104, 0.72], [-80, 0.94], [-58, 1.02], [-44, 1]], 7, { front: -3, behind: 20, cloth: felt });
    for (const a of [-1.57, 0, 1.57]) seam(18, (t) => at(a, mix(0.1, 0.72, t), 1.5), 1.1, line);
    const split = side * 0.5;
    band(-76, -42, 21, 8.5, -3, 20, woven([edge], { long: 9, w: 1.25, gap: 1.15 }), 11, (a) => 1 - 0.75 * Math.exp(-(((a - split) / 0.13) ** 2)) + 0.05 * Math.sin(a * 2 + ph));
    worn.parts.push({ form: tube([{ p: [0, -140, 0], r: 3 }, { p: [0, -135, 0], r: 5 }], { cols: 12, rows: 8, stuff: STUFF.hood, layer: 12, ends: [true, true] }), cloth: woven([line], { long: 5 }) });
  }
  if (kind === 'cap') {
    const at = dome([[-122, 0.02], [-119, 0.3], [-108, 0.66], [-88, 0.9], [-64, 1], [-46, 1]], 6, { front: -4 - back, behind: 18 + 0.4 * back, cloth: woven([dye, shade(dye, -28)], { long: 12, w: 1.2, gap: 1.12, pick: (a) => (Math.floor((a + 9) / (Math.PI / 3)) % 2 ? 1 : 0) }) });
    for (let k = 0; k < 6; k++) seam(16, (t) => at((k - 2.5) * (Math.PI / 3) + 0.29, mix(0.04, 0.82, t), 1.4), 1.1, line);
    roll0(-49, back ? 7.5 : 8.5, 6, -4 - back, 16 + 0.4 * back);
  }
  if (kind === 'black') {
    // A low front drawn over the forehead, a higher box behind it, and two soft tails in the neck.
    dome([[-148, 0.02, -30], [-146, 0.34, -30], [-138, 0.56, -29], [-112, 0.64, -24], [-90, 0.7, -16]], 6, { front: 0, behind: 0, cloth: felt, layer: 10 });
    const at = dome([[-112, 0.02], [-110, 0.3], [-102, 0.62], [-84, 0.88], [-62, 1], [-44, 1.005]], 6, { front: -2, behind: 20, cloth: felt, layer: 11, fold: (a, t) => 1.4 * Math.sin(a * 6 + ph) * t });
    for (const o of [0, 5]) seam(50, (t) => { const a = mix(-2.2, 2.2, t); return at(a, 0.985 - o * 0.012, 1.4); }, o ? 0.9 : 1.7, o ? line : shade(dye, 70));
    for (const s of [-1, 1]) { const knots = [{ p: [s * 30, -14, -base[3] - 4], r: 7 }, { p: [s * 62, 4, -72], r: 9 }, { p: [s * 84, 34, -52], r: 11 }, { p: [s * 88, 70, -40], r: 9 }] as { p: P3; r: number }[]; worn.parts.push({ form: tube(knots, { cols: 14, rows: 24, stuff: STUFF.hood, layer: 8, flat: 0.28, broad: [1, 0, 0.3], ends: [true, true] }), cloth: felt }); }
  }
  if (kind === 'tall') {
    const figured = woven([dye, line], { long: 10, w: 1.25, gap: 1.12, pick: (a, t) => { const x = ((a * 2.2 + (Math.floor(t * 4.4) % 2 ? 0.5 : 0) + 20) % 1) - 0.5, y = (t * 4.4) % 1 - 0.5; return t < 0.88 && t > 0.2 && Math.abs(x) * 1.15 + Math.abs(y) < 0.36 ? 1 : 0; } });
    const at = dome([[-156, 0.02, -4], [-154, 0.3, -4], [-146, 0.56, -4], [-122, 0.8, -3], [-88, 0.95], [-46, 1]], 6, { front: -4, behind: 18, cloth: figured });
    band(-60, -44, 9, 8, -4, 18, woven([edge], { long: 9 }), 11);
    for (const s of [-1, 1]) seam(20, (t) => at(s * 0.9, mix(0.06, 0.8, t), 1.5), 1.3, shade(edge, 20));
    // A cord from both sides of it, tied under the chin.
    if (untied) return worn;
    const jaw = h.d.chin.y + 12;
    for (const s of [-1, 1]) seam(30, (t) => { const y = mix(-36, jaw, t), l = h.level(Math.min(94, y)), x = mix(base[1] + 2, 3, step(0.45, 1, t) ** 1.2); return [s * Math.min(x, l[1] + 4), y, Math.max(mix(26, 30, t), y > -30 && x < l[1] ? h.z(x * 0.98, Math.min(95, y)) + 4 : 20)]; }, 2.1, edge);
    for (const s of [-1, 1]) seam(8, (t) => [s * 9 * Math.sin(t * 2.6), jaw + 22 * t, 46], 2, edge);
  }
  if (kind === 'petals') {
    // A ring of stiff leaves round a knot of hair.
    const leaf = woven([dye, edge], { long: 9, w: 1.1, gap: 1.05, rim: shade(dye, 55), pick: (_, t) => (t > 0.8 ? 1 : 0) }), n = 7;
    for (let k = 0; k < n; k++) { const a = ((k - 3) * 2 * Math.PI) / 9, [x, , z] = round(a, 0, 0, 0.56, -8), high = 40 - 4 * Math.abs(k - 3); worn.parts.push({ form: form(11, 12, false, STUFF.hood, 12 + ((k + 1) % 2), (i, j) => { const f = (i / 10) * 2 - 1, t = j / 11, w = 15 * Math.sqrt(Math.max(0.001, t)) * (1 - 0.18 * t) * f; return { p: [x + w * Math.cos(a) * 1.1 + Math.sin(a) * 9 * (1 - t), -87 - high * (1 - t), z - w * Math.sin(a) + Math.cos(a) * 9 * (1 - t) + 3], along: [0, 1], u: f, v: t }; }), cloth: leaf }); seam(8, (t) => [x + Math.sin(a) * 9 * (1 - t), mix(-87 - high * 0.72, -95, t), z + Math.cos(a) * 9 * (1 - t) + 5], 1.5, line); }
    for (const s of [-1, 1]) { seam(3, (t) => [s * (base[1] * 0.56 + 4 + 22 * t), -92 - 2 * t, -4], 1.9, dye); seam(6, (t) => [s * (base[1] * 0.56 + 26), -92 + 12 * t, -4], 1.1, line); }
  }
  if (kind === 'iron') {
    const at = dome([[-141, 0.02], [-137, 0.13], [-126, 0.36], [-106, 0.7], [-80, 0.95], [-58, 1.02], [-46, 1.02]], 8, { front: -2, behind: 14, cloth: woven([dye], { long: 9, w: 1.2, gap: 1.1, depth: 1.35, lift: -0.04 }) });
    for (const a of [-1.57, -0.785, 0, 0.785, 1.57]) { seam(18, (t) => at(a, mix(0.1, 0.9, t), 1.8), 2.1, shade(dye, 45)); for (let k = 1; k < 5; k++) seam(1, (t) => add(at(a, 0.16 + k * 0.17, 2.6), [t * 1.5, 0, 0]), 2, shade(dye, -70)); }
    // Leather plates behind and at the sides of the neck.
    const lames = woven([edge, shade(edge, -60)], { long: 8, pick: (a, t) => ((a * 7 + 40) % 1 < 0.14 || (t * 4) % 1 > 0.86 ? 1 : 0) });
    worn.parts.push({ form: form(60, 20, false, STUFF.hood, 9, (i, j) => { const a = mix(0.98, 2 * Math.PI - 0.98, i / 59), t = j / 19, [x, , z] = round(a, 0, 10 + 9 * t); return { p: [x, mix(-44 + 8 * (1 - Math.cos(a)) * 0.5, 92, t), z], along: [0, 1], u: a, v: t }; }), cloth: lames });
    band(-54, -42, 11, 9.5, -2, 14, woven([shade(dye, -35)], { long: 8 }), 11);
    seam(8, (t) => [0, -140 - 15 * t, 0], (t) => 3 - 1.4 * t, shade(dye, 35));
    for (let k = 0; k < 16; k++) { const lean = (roll() - 0.5) * 26; seam(6, (t) => [lean * t ** 1.4, -153 - 8 * Math.sin(t * 2.4) + 20 * t ** 2, 4 * (roll() - 0.5)], 1.2, shade(line, Math.round(mix(-30, 25, roll())))); }
  }
  return worn;
}

/** Gold as thread: paler and greener than the thread that belongs to one person only. */
export const GOLD = fade(palette.hair[3]!, palette.willow, 50);
export const SILVER = shade(palette.birch, -25);
