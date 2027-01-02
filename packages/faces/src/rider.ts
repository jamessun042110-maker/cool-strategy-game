/**
 * Somebody on a horse: small and strong, with a big head, a thick mane and short legs. The horse is thought of along its own back: `l` forward from the saddle,
 * `h` up from the ground, `s` towards us, all in the units of a head. What is done with the hands is here too, because nobody on a horse has a table.
 */
import { palette, shade } from '@holds/cloth';
import type { Looks } from './figure.ts';
import { add as plus, cross, hand, mixed, tube, unit, type HandPose, type Knot } from './hands.ts';
import { GOLD, shag } from './hats.ts';
import { STUFF } from './head.ts';
import { combed, form, type P3 } from './solid.ts';
import { arm, woven, type Cloth, type Part, type Seam } from './wear.ts';

export type Gait = 'standing' | 'gallop';
/** `way`: 1 towards the right of the picture, -1 towards the left. `coat`: which horse. */
export interface Ride { gait: Gait; way: -1 | 1; coat: number }

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Where somebody sits, below their own eyes, and how high above the ground that is. */
const SEAT = 436, TALL = 800;
export const GROUND = SEAT + TALL;
/** Bay, dun, chestnut, dark, grey, pale, and what of each is mane and tail. */
const COATS: readonly (readonly [string, string])[] = [
  [shade(palette.hair[2]!, -18), palette.hair[0]!], [shade(palette.hair[3]!, -38), shade(palette.hair[1]!, -25)], [shade(palette.hair[2]!, 22), shade(palette.hair[2]!, -25)], [shade(palette.hair[1]!, -12), palette.hair[0]!], [shade(palette.birch, -42), shade(palette.grey, 15)], [shade(palette.bone, -22), shade(palette.hair[3]!, 18)], [shade(palette.clay, -12), palette.hair[0]!],
];
export const HORSES = COATS.length;

type Spot = readonly [l: number, h: number, s: number, r: number];
interface Pose { neck: Spot[]; head: Spot[]; ear: number; front: [near: Spot[], far: Spot[]]; hind: [near: Spot[], far: Spot[]]; tail: Spot[]; lift: number; wind: number }
const STANDS: Pose = {
  neck: [[250, 650, 0, 168], [352, 800, 0, 132], [432, 930, 0, 102], [486, 1000, 0, 84]], head: [[462, 1018, 0, 86], [522, 956, 0, 106], [610, 850, 0, 74], [674, 756, 0, 61], [696, 718, 0, 52]], ear: 0,
  front: [[[240, 560, 74, 92], [250, 430, 84, 62], [262, 268, 84, 40], [256, 110, 84, 27], [268, 52, 84, 33]], [[250, 560, -74, 92], [286, 430, -84, 62], [306, 268, -84, 40], [310, 110, -84, 27], [324, 52, -84, 33]]],
  hind: [[[-262, 600, 70, 138], [-214, 470, 92, 98], [-318, 290, 88, 46], [-306, 110, 88, 28], [-290, 52, 88, 34]], [[-262, 600, -70, 138], [-190, 460, -92, 92], [-268, 290, -88, 44], [-246, 110, -88, 28], [-230, 52, -88, 34]]],
  tail: [[-372, 740, 0, 26], [-424, 696, 10, 40], [-450, 540, 14, 54], [-444, 340, 14, 56], [-430, 130, 14, 40]], lift: 0, wind: 0.05,
};
const GALLOPS: Pose = {
  neck: [[250, 655, 0, 168], [378, 780, 0, 130], [488, 872, 0, 100], [556, 920, 0, 84]], head: [[528, 940, 0, 86], [602, 892, 0, 106], [710, 806, 0, 74], [790, 732, 0, 61], [818, 702, 0, 52]], ear: 26,
  front: [[[246, 560, 74, 94], [352, 486, 84, 64], [488, 420, 84, 41], [600, 300, 84, 27], [640, 262, 84, 33]], [[246, 560, -74, 94], [350, 420, -84, 62], [452, 330, -84, 40], [376, 210, -84, 27], [334, 196, -84, 32]]],
  hind: [[[-262, 600, 70, 140], [-268, 452, 92, 98], [-430, 326, 88, 47], [-556, 200, 88, 29], [-606, 180, 88, 33]], [[-262, 600, -70, 138], [-226, 440, -92, 92], [-356, 270, -88, 44], [-420, 110, -88, 28], [-454, 70, -88, 33]]],
  tail: [[-372, 750, 0, 26], [-446, 758, 8, 42], [-560, 730, 12, 56], [-690, 660, 12, 58], [-820, 560, 12, 40]], lift: 36, wind: 1,
};
/** The barrel, from the chest to the tail. */
const BARREL: readonly Spot[] = [[372, 640, 0, 74], [318, 640, 0, 158], [214, 632, 0, 192], [60, 618, 0, 196], [-90, 622, 0, 194], [-226, 642, 0, 190], [-318, 660, 0, 158], [-378, 680, 0, 82]];
const FLAT = 0.84;

/** A horse with nothing on it, standing at `spot`, and the ways to find a place on it again. */
export function horse(r: Ride, spot: P3, roll: () => number) {
  const g = r.gait === 'gallop', parts: Part[] = [], seams: Seam[] = [], pose = g ? GALLOPS : STANDS, { way } = r, near = (g ? 12 : 24) * (Math.PI / 180), [c, sn] = [Math.cos(near), Math.sin(near)];
  const [coat, dark] = COATS[((r.coat % HORSES) + HORSES) % HORSES]!, ph = roll() * 6, [x0, y0, z0] = spot;
  const at = (l: number, h: number, s: number): P3 => [x0 + way * (l * c - s * sn), y0 - h - pose.lift, z0 + l * sn + s * c];
  const fwd: P3 = [way * c, 0, sn], out: P3 = [-way * sn, 0, c], up: P3 = [0, -1, 0];
  const knots = (k: readonly Spot[]): Knot[] => k.map(([l, h, s, q]) => ({ p: at(l, h, s), r: q }));
  const put = (f: Part['form'], cloth: Cloth): void => { parts.push({ form: f, cloth }); };
  const line = (n: number, f: (t: number) => P3, w: Seam['w'], thread: string): void => { seams.push({ points: Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, thread }); };
  const hide = woven([coat], { long: 14, w: 1.25, gap: 1.14, dark: shade(coat, -70), rim: shade(coat, 45) }), shins = woven([shade(dark, 12), coat], { long: 12, w: 1.2, gap: 1.12, pick: (_, t) => (t < 0.5 ? 1 : 0) }), horn = woven([shade(palette.grey, -25)], { long: 6, w: 1.1, gap: 1.05 }), locks = woven([dark], { long: 20, w: 1.15, gap: 1.08, rim: shade(dark, 55) });

  // Legs, the far ones a little darker, each on a hoof.
  for (const pair of [pose.front, pose.hind]) ([1, 0] as const).forEach((k) => {
    const leg = pair[k], [l, h, s] = leg.at(-1)!, [l0, h0] = leg.at(-2)!, d = unit([l - l0, h - h0, 0]);
    put(tube(knots(leg), { cols: 22, rows: 44, stuff: STUFF.cloak, layer: k ? 18 : 19, flat: 0.86, broad: fwd, ends: [true, false] }), k ? { ...shins, lift: -0.14 } : shins);
    put(tube([{ p: at(l - d[0] * 4, h - d[1] * 4, s), r: 30 }, { p: at(l + d[0] * 20, h + d[1] * 20, s), r: 35 }, { p: at(l + d[0] * 42, h + d[1] * 42, s), r: 39 }], { cols: 18, rows: 9, stuff: STUFF.metal, layer: k ? 17 : 20, flat: 0.86, broad: fwd, ends: [false, false] }), horn);
  });
  // Long hair, which ends where each of its strands ends.
  put({ ...tube(knots(pose.tail), { cols: 40, rows: 46, stuff: STUFF.hair, layer: 20, flat: 0.55, broad: r.gait === 'gallop' ? up : fwd, ends: [true, false], fold: (a, t) => (5 * Math.sin(a * 5 + ph + t * 4) + 3 * Math.sin(a * 11 - t * 7)) * step(0.1, 0.5, t) }), closed: false, keep: (u, t) => t < 0.87 + 0.07 * Math.sin(u * 69 + ph) + 0.05 * Math.sin(u * 151) }, locks);
  { const k = knots(pose.tail), spine = (t: number): { p: P3; r: number } => { const x = Math.min(0.9999, t) * (k.length - 1), i = Math.floor(x); return { p: mixed(k[i]!.p, k[i + 1]!.p, x - i), r: mix(k[i]!.r, k[i + 1]!.r, x - i) }; }; for (let n = 0; n < 7; n++) { const w = mix(-0.8, 0.8, n / 6), end = mix(0.8, 0.99, roll()); line(20, (t) => { const { p, r: q } = spine(mix(0.16, end, t)); return plus(plus(p, g ? up : fwd, q * w * (1 + 0.1 * Math.sin(t * 6 + n))), out, 34); }, (t) => 1.9 - 0.9 * t, shade(dark, n % 2 ? 42 : -45)); } }
  put(tube(knots(BARREL), { cols: 44, rows: 60, stuff: STUFF.cloak, layer: 19, flat: FLAT, broad: up, ends: [true, true] }), { ...hide, lift: (hide.lift ?? 0) - 0.16 });
  put(tube(knots(pose.neck), { cols: 30, rows: 30, stuff: STUFF.cloak, layer: 19, flat: 0.62, broad: unit(cross(out, unit(plus(at(pose.neck.at(-1)![0], pose.neck.at(-1)![1], 0), at(pose.neck[0]![0], pose.neck[0]![1], 0), -1)))), ends: [true, true] }), hide);
  const H = pose.head, a = at(H[1]![0], H[1]![1], 0), b = at(H[3]![0], H[3]![1], 0), down = unit(plus(b, a, -1)), brow = unit(cross(out, down)), fore = brow[1] > 0 ? ([-brow[0], -brow[1], -brow[2]] as P3) : brow;
  put(tube(knots(H), { cols: 28, rows: 34, stuff: STUFF.cloak, layer: 21, flat: 0.66, broad: fore, ends: [true, true] }), { ...hide, dyes: [hide.dyes[0]!, hide.dyes[0]!.map((x) => shade(x, -28))], pick: (_, t) => (t > 0.86 ? 1 : 0) });
  /** A point of the head: so far down it, so far towards the brow, on the side that is seen. */
  const face = (t: number, high: number, off = 2): P3 => { const x = Math.min(0.9999, t) * (H.length - 1), i = Math.floor(x), f = x - i, [p, q] = [H[i]!, H[i + 1]!], m = mixed(at(p[0], p[1], 0), at(q[0], q[1], 0), f), w = mix(p[3], q[3], f); return plus(plus(m, fore, high * w), out, 0.66 * w * Math.sqrt(1 - high * high) + off); };
  for (const s of [-1, 1]) { const [l, h] = H[0]!, p = at(l + 6, h + 58, s * 32), q = at(l + 14 - pose.ear * 2, h + 136 - pose.ear, s * 40); put(tube([{ p, r: 24 }, { p: mixed(p, q, 0.5), r: 23 }, { p: q, r: 5 }], { cols: 12, rows: 12, stuff: STUFF.cloak, layer: s > 0 ? 23 : 18, flat: 0.5, broad: fwd, ends: [true, true] }), hide); }
  // An eye, a nostril, and a mouth that is shut.
  for (const d of [-7, -2, 3]) line(6, (t) => plus(plus(face(0.325 + 0.075 * t, 0.34, 4), fore, d * Math.sin(t * Math.PI)), up, 2), 2.3, palette.soot);
  line(8, (t) => plus(face(0.3 + 0.115 * t, 0.42, 4), fore, 5 * Math.sin(t * Math.PI)), 1.5, shade(coat, -85));
  line(1, (t) => face(0.36 + 0.008 * t, 0.37, 6), 1.4, palette.cream);
  line(5, (t) => face(0.9 + 0.05 * t, 0.42 - 0.3 * t, 3), 2.6, palette.soot);
  line(8, (t) => face(mix(0.985, 0.8, t), -0.38 - 0.12 * t, 3), 1.2, shade(coat, -85));

  // A mane that nobody has cut: it falls on the side we see, and a lock of it over the brow.
  const crest = (t: number): P3 => { const k = pose.neck, x = Math.min(0.9999, t) * (k.length - 1), i = Math.floor(x), f = x - i, [p, q] = [k[i]!, k[i + 1]!], m = mixed(at(p[0], p[1], 0), at(q[0], q[1], 0), f), w = unit(plus(at(q[0], q[1], 0), at(p[0], p[1], 0), -1)), o = unit(cross(out, w)); return plus(m, o[1] < 0 ? o : ([-o[0], -o[1], -o[2]] as P3), mix(p[3], q[3], f) * 0.94); };
  const sheet = (from: (t: number) => P3, long: (t: number) => number, blown: number, layer: number, [thick, flat]: readonly [(t: number) => number, number], cols = 60): void => {
    // It lies on whatever is under it, so far down as it has fallen. In the wind it rises first.
    const way2 = (t: number, d: number): P3 => { const R = thick(t), low = d * (1 - 0.5 * blown) - 34 * blown * Math.sin(Math.min(1, d / 120) * Math.PI), side = flat * R * Math.sqrt(Math.max(0, 1 - Math.max(0, 0.94 - Math.max(0, low) / R) ** 2)); return plus(plus(plus([0, 0, 0], up, 9 - low), fwd, -d * 0.8 * blown - 6 * Math.sin(t * 19 + d * 0.03 + ph)), out, side * Math.min(1, d / 24) + 13 + 4 * Math.sin(t * 40 + ph)); };
    const f = form(cols, 20, false, STUFF.hair, layer, (i, j) => { const t = i / (cols - 1), d = (j / 19) * long(t) * 1.15; return { p: plus(from(t), way2(t, d)), along: [0, 1], u: t, v: j / 19 }; }, (t, v) => v < 0.8 + 0.1 * Math.sin(t * 47 + ph) + 0.08 * Math.sin(t * 101));
    put(f, locks);
  };
  sheet((t) => crest(mix(0.1, 1, t)), (t) => mix(130, 190, Math.sin(t * 2.6)), pose.wind, 22, [(t) => mix(160, 84, t), 0.62]);
  sheet((t) => plus(at(H[0]![0] + mix(-10, 46, t), H[0]![1] + mix(82, 62, t), 8), out, 4), () => 104, pose.wind * 0.5, 24, [() => 80, 0.62], 18);

  /** A point of the barrel: so far along it, and so far round it. */
  const body = (l: number, w: number, off: number): P3 => { const k = BARREL.findIndex((q) => q[0] < l), [p, q] = [BARREL[k - 1]!, BARREL[k]!], f = (p[0] - l) / (p[0] - q[0]), R = mix(p[3], q[3], f) + off; return at(l, mix(p[1], q[1], f) + R * Math.sin(w), R * FLAT * Math.cos(w)); };
  return { parts, seams, pose, at, fwd, out, up, knots, put, line, face, body, dark, ph };
}

export function riding(who: Looks, r: Ride, on: { hand: Cloth; flesh: Cloth; sleeve: Cloth; trunk: (p: P3) => P3; turn: (p: P3) => P3; grown: number }, roll: () => number): { parts: Part[]; seams: Seam[] } {
  const g = r.gait === 'gallop', { way } = r, { parts, seams, pose, at, fwd, out, up, knots, put, line, face, body, dark, ph } = horse(r, [0, GROUND, -14], roll), down = unit(plus(at(pose.head[3]![0], pose.head[3]![1], 0), at(pose.head[1]![0], pose.head[1]![1], 0), -1));
  // Felt under the saddle, with a border of its own, and a saddle of wood that rises in front and behind.
  const red = woven([shade(palette['ox-red'], 75)], { long: 9 }), felt = who.deel?.under ?? palette.bone, trim = who.dyes[1] ?? palette.rose;
  put(form(34, 24, false, STUFF.cloth, 23, (i, j) => { const u = i / 33, v = j / 23; return { p: body(mix(-176, 178, u), mix(1.75, -0.42 - 0.1 * Math.sin(u * Math.PI), v), 9), along: [1, 0.05], u, v }; }), woven([shade(felt, -30), trim], { long: 10, w: 1.3, gap: 1.18, pick: (u, v) => (u < 0.075 || u > 0.925 || v > 0.9 ? 1 : 0) }));
  for (const d of [0.1, 0.9]) line(20, (t) => body(mix(-176, 178, d), mix(0.9, -0.36, t), 12), 1.4, shade(trim, -45));
  line(24, (t) => body(mix(-142, 144, t), -0.4, 12), 1.4, shade(trim, -45));
  put(tube([[-164, 918, 0, 20], [-142, 862, 0, 52], [-60, 838, 0, 74], [60, 838, 0, 72], [132, 870, 0, 46], [152, 940, 0, 20]].map(([l, h, s, q]) => ({ p: at(l!, h!, s!), r: q! })), { cols: 22, rows: 30, stuff: STUFF.metal, layer: 24, flat: 0.34, broad: out, ends: [true, true] }), red);
  // Straps: round the chest, under the tail, on the head, and the reins.
  const strap = shade(palette.hair[1]!, 12), leather = woven([strap], { long: 9 });
  for (const o of [-5, 5]) { line(26, (t) => plus(body(mix(176, 352, t), mix(0.5, 0.06, t), 17), up, o), 1.9, strap); line(26, (t) => plus(body(mix(-176, -366, t), mix(0.55, 0.72, t), 9), up, o), 1.9, strap); }
  const chest = (t: number): P3 => { const s = mix(124, -124, t); return at(326 + 62 * Math.sqrt(1 - (s / 150) ** 2), 634 - 26 * Math.sin(t * Math.PI), s); };
  for (const o of [-5, 5]) line(26, (t) => plus(plus(chest(t), up, o), fwd, 8), 1.9, strap);
  for (const t of [0.14, 0.38, 0.62, 0.86]) for (const d of [-3, 0, 3]) line(4, (q) => plus(plus(plus(chest(t), fwd, 11), up, -6 - 40 * q), out, d * (1 + q)), 1.7, shade(trim, d * 6));
  for (let k = 0; k < 3; k++) { const p = body(mix(206, 330, k / 3), mix(0.43, 0.13, k / 3), 19); for (const d of [-3, 0, 3]) line(4, (t) => plus(plus(p, up, -6 - 44 * t), fwd, d * (1 + t) - 14 * pose.wind * t), 1.7, shade(trim, d * 6)); }
  for (const o of [-2.5, 2.5]) { line(14, (t) => plus(face(mix(0.14, 0.8, t), mix(0.1, -0.35, t), 5), fwd, o), 1.6, strap); line(8, (t) => plus(face(0.72, mix(0.92, -0.9, t), 5), down, o), 1.6, strap); line(8, (t) => plus(face(0.24, mix(0.95, -0.6, t), 5), down, o), 1.6, strap); }
  const bit = face(0.8, -0.35, 7);
  for (const [x, y] of [[0, 6], [6, 0], [0, -6], [-6, 0]] as const) line(3, (t) => plus(plus(bit, fwd, x * Math.cos(t * 1.57) - y * Math.sin(t * 1.57)), up, y * Math.cos(t * 1.57) + x * Math.sin(t * 1.57)), 1.8, shade(palette.birch, -35));

  // The leg that we see: the coat over the knee, a boot, and a foot in a stirrup.
  const boot = woven([shade(palette.hair[1]!, -5)], { long: 9, w: 1.2, gap: 1.1 }), knee: Spot = g ? [196, 712, 196, 74] : [186, 676, 196, 74], ankle: Spot = g ? [70, 470, 186, 38] : [112, 420, 186, 38], shin: Spot = [mix(knee[0], ankle[0], 0.4) + 6, mix(knee[1], ankle[1], 0.4), 194, 56];
  const toe = (d: number, h: number, q: number): Spot => [ankle[0] + d, ankle[1] + h, 190, q];
  put(tube(knots([[knee[0] - 6, knee[1] - 10, 194, 52], shin, [mix(knee[0], ankle[0], 0.75), mix(knee[1], ankle[1], 0.75), 190, 46], ankle, [ankle[0] - 2, ankle[1] - 22, 186, 36]]), { cols: 22, rows: 34, stuff: STUFF.metal, layer: 25, ends: [true, true] }), boot);
  put(tube(knots([toe(-22, -26, 34), toe(30, -40, 36), toe(86, -44, 30), toe(120, -32, 18), toe(132, -18, 8)]), { cols: 20, rows: 26, stuff: STUFF.metal, layer: 25, ends: [true, true], flat: 0.8, broad: out }), boot);
  for (const t of [0.34, 0.4]) line(12, (k) => { const m = mixed(at(knee[0], knee[1], 194), at(ankle[0], ankle[1], 186), t + 0.12), w = mix(-1.35, 1.35, k); return plus(plus(m, fwd, 54 * Math.sin(w)), out, 54 * Math.cos(w)); }, 2, t < 0.37 ? trim : GOLD);
  line(20, (t) => { const w = mix(-2.5, 2.5, t); return plus(plus(plus(at(ankle[0] + 34, ankle[1] - 14, 188), fwd, 34 * Math.sin(w) * 0.5), up, 62 * Math.cos(w)), out, 46 * Math.cos(w * 0.5)); }, 2.6, shade(palette.birch, -45));
  line(10, (t) => at(mix(ankle[0] + 34, 40, t), mix(ankle[1] + 48, 742, t), mix(236, 176, t)), 2.2, strap);
  // Two skirts of the coat, one behind and one over the thigh.
  const skirt = on.sleeve;
  put(tube(knots([[-50, 872, 40, 84], [-104, 760, 120, 84], [-120, 640, 160, 66], [-122 - 60 * pose.wind, 590 + 40 * pose.wind, 166, 58]]), { cols: 24, rows: 26, stuff: STUFF.cloth, layer: 25, flat: 0.42, broad: fwd, ends: [true, false], fold: (w, t) => 5 * Math.sin(w * 5 + ph) * t }), skirt);
  put(tube(knots([[-34, 880, 40, 104], [56, 812, 132, 104], [140, 742, 178, 92], [knee[0], knee[1], 194, 82], [knee[0] + 2, knee[1] - 54, 196, 84]]), { cols: 30, rows: 36, stuff: STUFF.cloth, layer: 26, flat: 0.86, broad: up, ends: [true, false], fold: (w, t) => 3.4 * Math.sin(w * 6 + ph + t * 3) * step(0.2, 0.8, t) }), skirt);
  put(tube(knots([[-20, 884, -30, 104], [70, 838, -104, 100], [136, 770, -156, 90], [160, 690, -176, 80]]), { cols: 24, rows: 22, stuff: STUFF.cloth, layer: 24, flat: 0.86, broad: up, ends: [true, false] }), { ...skirt, lift: -0.12 });
  const hem = (d: number, w: number): P3 => { const m = at(knee[0] + 2, knee[1] - 50 + d, 196); return plus(plus(m, fwd, 85 * Math.sin(w)), out, 80 * Math.cos(w)); };
  if (who.furred) seams.push(...shag(Array.from({ length: 90 }, () => { const w = (roll() * 2 - 1) * 1.6; return { p: hem(4 + 8 * roll(), w), out: [Math.sin(w), 0.9, Math.cos(w)] as P3 }; }), who.furred, 13, roll));
  else for (const d of [2, 13]) line(20, (t) => hem(d, mix(-1.5, 1.5, t)), 2.2, d > 5 ? trim : who.deel?.line ?? trim);

  // Arms, hands, and what is in them. Their left hand is the one on our right.
  const k = on.grown * 1.06 * (0.4 + 0.6 * who.build.wide), holds = (side: -1 | 1, h: HandPose, elbow: P3, layer: number): void => {
    const made = hand(side, h, k * 1.1, layer), top = on.trunk([side * 93 * who.build.wide, 150, -18]);
    for (const f of made.forms) put(f, on.hand);
    const w = arm([top, elbow, made.wrist], { size: on.grown * who.build.wide, bare: false, skin: on.flesh, cloth: on.sleeve, ...(who.cuff && { trim: who.cuff }), ...((who.furred ?? who.cuffs) && { turned: (who.furred ?? who.cuffs)! }), layer: layer + 6, roll });
    parts.push(...w.parts); seams.push(...w.seams);
  };
  const wood = woven([shade(palette.clay, -40), shade(palette.bone, -35)], { long: 8, w: 1.05, gap: 1, pick: (_, t) => (Math.abs(t - 0.5) > 0.44 || Math.abs(t - 0.5) < 0.05 ? 1 : 0) });
  /** A short bow of horn and sinew: `aim` is where the arrow goes, `bend` how far it is drawn. */
  const bow = (grip: P3, aim: P3, tall: P3, bend: number, long: number, layer: number): [P3, P3] => {
    const p = (u: number): P3 => { const q = Math.abs(u), back = bend * q ** 1.7 - 46 * step(0.74, 1, q) - 26 * Math.exp(-((q / 0.16) ** 2)); return plus(plus(grip, tall, long * (u - 0.1 * bend * 0.01 * u * q)), aim, -back - 0); };
    put(tube(Array.from({ length: 17 }, (_, i) => { const u = i / 8 - 1; return { p: p(u), r: mix(12, 6.5, Math.abs(u) ** 1.4) + 4 * Math.exp(-((u / 0.1) ** 2)) }; }), { cols: 12, rows: 70, stuff: STUFF.metal, layer, ends: [true, true] }), wood);
    return [p(-0.97), p(0.97)];
  };
  if (g) {
    // The bow arm is stretched out, the string is at the jaw, and the arrow lies between them.
    const grip: P3 = [way * 448, 58, 224], draw: P3 = [way * 52, 92, 136], aim = unit(plus(grip, draw, -1)), tall = unit(plus(up, out, 0.34)), lean = unit(plus(tall, aim, -(tall[0] * aim[0] + tall[1] * aim[1] + tall[2] * aim[2]))), left = way as -1 | 1, right = -way as -1 | 1;
    const tips = bow(grip, aim, lean, 168, 300, 44);
    for (const q of tips) line(24, (t) => mixed(q, draw, t), 1.1, palette.bone);
    put(tube([{ p: plus(draw, aim, -8), r: 4.5 }, { p: plus(grip, aim, 52), r: 4.5 }], { cols: 8, rows: 40, stuff: STUFF.metal, layer: 45, ends: [true, true] }), woven([shade(palette.clay, 30)], { long: 14 }));
    for (const o of [-1, 0, 1]) line(6, (t) => plus(plus(plus(grip, aim, 50 + 30 * t), lean, o * 7 * (1 - t) * Math.min(1, t * 6)), out, 3), 2, shade(palette.birch, -30));
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) line(3, (t) => plus(plus(plus(draw, aim, 14 + i * 6 - 8 * t), lean, s * 13 * t), out, 3), 1.7, shade(palette.bone, i % 2 ? -20 : 5));
    holds(left, { at: plus(grip, aim, -16), to: unit(plus(aim, lean, -0.1)), back: unit(plus(out, lean, 0.5)), curl: [0.75, 0.86, 0.9, 0.94, 0.96], spread: 0 }, [way * 280, 128, 118], 30);
    holds(right, { at: plus(plus(draw, aim, -26), lean, -8), to: unit(plus(aim, out, -0.12)), back: unit(plus(out, lean, 0.35)), curl: [0.7, 0.82, 0.95, 1, 1], spread: 0 }, [way * -178, 132, 128], 36);
  } else {
    const grip = at(128, 842, 286), aim = unit(plus(fwd, out, 0.25)), lean = unit(plus(up, fwd, 0.62)), tips = bow(grip, aim, lean, 84, 300, 44);
    line(24, (t) => mixed(tips[0], tips[1], t), 1.2, palette.bone);
    holds(-way as -1 | 1, { at: plus(grip, aim, -14), to: unit(plus(aim, out, -0.3)), back: unit(plus(out, lean, 0.35)), curl: [0.75, 0.84, 0.9, 0.95, 0.97], spread: 0 }, at(-70, 930, 190), 30);
    const rein = at(206, 938, 40);
    holds(way as -1 | 1, { at: rein, to: unit(plus(plus(fwd, up, -0.15), out, 0.5)), back: unit(plus(up, out, 0.5)), curl: [0.6, 0.85, 0.9, 0.92, 0.95], spread: 0 }, at(30, 950, -150), 36);
  }
  // The reins go from the bit over the neck to the hand, or lie on the neck while both hands are busy.
  const held: P3 = g ? at(150, 950, 60) : at(206, 930, 44);
  for (const o of [0, 9]) line(30, (t) => plus(plus(mixed(bit, held, t), up, -(g ? 60 : 34) * Math.sin(t * Math.PI) - o), out, 46 * Math.sin(t * Math.PI)), 1.9, shade(strap, o * 3));
  // A quiver behind the leg, open at the top, with arrows for a morning.
  const [q0, q1] = [at(-62, 950, 150), at(-196, 700, 190)];
  put(tube([{ p: q0, r: 46 }, { p: mixed(q0, q1, 0.5), r: 42 }, { p: q1, r: 36 }], { cols: 20, rows: 24, stuff: STUFF.metal, layer: 28, flat: 0.55, broad: fwd, ends: [false, true] }), leather);
  const qd = unit(plus(q0, q1, -1)), qs = unit(cross(qd, out));
  for (const t of [0.06, 0.14, 0.9]) line(10, (u) => plus(plus(mixed(q0, q1, t), qs, mix(-43, 43, u)), out, 25 * Math.sin(u * Math.PI) + 3), 1.9, t > 0.1 && t < 0.5 ? GOLD : trim);
  for (let i = 0; i < 9; i++) { const x = mix(-34, 34, i / 8), h = 46 + 16 * Math.sin(i * 5 + ph), f = [palette.bone, shade(palette.grey, 30), dark][i % 3]!; line(5, (t) => plus(plus(q0, qs, x * (1 + 0.16 * t)), qd, -6 + h * t), 1.5, shade(palette.clay, 20)); for (const s of [-1, 1]) line(4, (t) => plus(plus(q0, qs, x * 1.14 + s * 4.5 * Math.sin(Math.min(1, t * 1.4) * 2.4)), qd, h * mix(0.3, 0.95, t)), 1.8, f); }
  return { parts, seams };
}
