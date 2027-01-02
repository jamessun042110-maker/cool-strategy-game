/**
 * Somebody at work, whole and small, with the thing they work on. `l` is forward from where they stand, `h` up from the ground, `s` towards us, all in the units of a head.
 * The names of the tasks are those of the steps in the crafts of the camp. Who does what in a camp: docs/taste/notes/people-at-work-faces.md.
 */
import { palette, shade } from '@holds/cloth';
import { HIP, type Dressed, type Looks } from './figure.ts';
import { add as plus, cross, dot, hand, lathe, mixed, tube, unit, type Curl, type Knot } from './hands.ts';
import { shag } from './hats.ts';
import { STUFF } from './head.ts';
import { horse } from './rider.ts';
import { form, type P3 } from './solid.ts';
import { arm, woven, type Cloth, type Part, type Seam, type Worn } from './wear.ts';

export type Craft = 'charcoal' | 'feather' | 'forge' | 'beat' | 'roll' | 'string' | 'wheels' | 'milk' | 'idle';
/** How they stand or kneel: how high the hip is, which way they face, how far they bend, and how much room the picture needs to the left, to the right, above the eyes and below the feet. */
interface Stance { legs: 'stand' | 'kneel' | 'sit' | 'knee'; hip: number; yaw: number; tip: number; pitch: number; left: number; right: number; over: number; low: number }
export const STANCES: Record<Craft, Stance> = {
  forge: { legs: 'stand', hip: 500, yaw: 52, tip: 9, pitch: 12, left: 190, right: 470, over: 360, low: 100 },
  charcoal: { legs: 'stand', hip: 500, yaw: 56, tip: 14, pitch: 10, left: 230, right: 800, over: 190, low: 200 },
  beat: { legs: 'kneel', hip: 270, yaw: 56, tip: 10, pitch: 12, left: 300, right: 720, over: 360, low: 200 },
  roll: { legs: 'kneel', hip: 270, yaw: 56, tip: 34, pitch: 14, left: 320, right: 620, over: 190, low: 160 },
  feather: { legs: 'sit', hip: 78, yaw: 40, tip: 6, pitch: 16, left: 260, right: 470, over: 190, low: 150 },
  string: { legs: 'sit', hip: 78, yaw: 48, tip: 8, pitch: 12, left: 270, right: 560, over: 190, low: 150 },
  wheels: { legs: 'kneel', hip: 270, yaw: 50, tip: 8, pitch: 12, left: 290, right: 660, over: 330, low: 160 },
  milk: { legs: 'knee', hip: 262, yaw: 78, tip: 8, pitch: 6, left: 1010, right: 620, over: 540, low: 110 },
  idle: { legs: 'stand', hip: 500, yaw: 26, tip: 0, pitch: 0, left: 250, right: 250, over: 190, low: 90 },
};
/** We look at the ground from a little above: what lies nearer lies lower. */
const SLOPE = 0.24;
const SHUT: Curl = [0.75, 0.86, 0.9, 0.94, 0.96];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type Spot = readonly [l: number, h: number, s: number, r: number];

export function working(who: Looks, doing: Craft, way: -1 | 1, on: Dressed, roll: () => number): Worn {
  const st = STANCES[doing], Y = (st.yaw * Math.PI) / 180, [c, sn] = [Math.cos(Y), Math.sin(Y)], parts: Part[] = [], seams: Seam[] = [], ph = roll() * 6;
  const at = (l: number, h: number, s = 0): P3 => { const z = l * c + s * sn; return [way * (l * sn - s * c), HIP + st.hip - h + SLOPE * z, z - 18]; };
  const go = (l: number, h: number, s = 0): P3 => [way * (l * sn - s * c), -h, l * c + s * sn];
  const fwd = go(1, 0), out = go(0, 0, 1), up: P3 = [0, -1, 0], near = -way as -1 | 1, far = way;
  const knots = (k: readonly Spot[]): Knot[] => k.map(([l, h, s, q]) => ({ p: at(l, h, s), r: q }));
  const put = (f: Part['form'], cloth: Cloth): void => { parts.push({ form: f, cloth }); };
  const line = (n: number, f: (t: number) => P3, w: Seam['w'], thread: string): void => { seams.push({ points: Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, thread }); };
  const rod = (a: P3, b: P3, r: number, dye: string, layer = 42, r2 = r): void => put(tube([{ p: a, r }, { p: mixed(a, b, 0.5), r: (r + r2) / 2 }, { p: b, r: r2 }], { cols: 10, rows: 24, stuff: STUFF.metal, layer, ends: [true, true] }), woven([dye], { long: 12, w: 1.05, gap: 1 }));
  /** A flat cake of something, seen from a little above. */
  const disc = (l: number, h: number, s: number, r: number, thick: number, cloth: Cloth, layer: number): void => put(lathe([[1, 0], [r, 0], [r * 1.02, thick * 0.5], [r * 0.96, thick], [1, thick]], at(l, h, s), unit([0, -1, 0.55]), STUFF.metal, layer, 40), cloth);

  // The coat goes on from the belt down to where somebody stands or kneels.
  const coat = on.sleeve, trim = who.furred ?? who.deel?.border ?? who.dyes[1] ?? palette.rose, waist = on.trunk([0, 236, -18]), hip: P3 = [0, HIP, -18], wide = who.build.wide;
  const SKIRTS: Record<Stance['legs'], Knot[]> = {
    stand: [{ p: waist, r: 119 * wide }, { p: hip, r: 121 * wide }, { p: at(14, 390), r: 124 * wide }, { p: at(10, 250), r: 134 * wide }],
    kneel: [{ p: waist, r: 110 * wide }, { p: hip, r: 122 * wide }, { p: at(24, 130), r: 132 * wide }, { p: at(-6, 8), r: 162 * wide }],
    knee: [{ p: waist, r: 88 * wide }, { p: hip, r: 112 * wide }, { p: at(0, 130), r: 124 * wide }, { p: at(-16, 20), r: 132 * wide }],
    sit: [{ p: waist, r: 98 * wide }, { p: hip, r: 120 * wide }, { p: at(10, 50), r: 136 * wide }, { p: at(20, 14), r: 140 * wide }],
  };
  const skirt = SKIRTS[st.legs], fold = (a: number, t: number): number => (5 * Math.sin(a * 7 + ph) + 3 * Math.sin(a * 13 - ph)) * step(0.25, 1, t) * (doing === 'idle' ? 1.25 : 1);
  put(tube(skirt, { cols: 52, rows: 40, stuff: STUFF.cloth, layer: 10, flat: st.legs === 'sit' ? 0.9 : 0.74, broad: out, fold, ends: [false, false] }), coat);
  const hemAt = (a: number, t: number, off: number): P3 => { const x = Math.min(0.9999, t) * (skirt.length - 1), i = Math.floor(x), f = x - i, m = mixed(skirt[i]!.p, skirt[i + 1]!.p, f), q = mix(skirt[i]!.r, skirt[i + 1]!.r, f) + off; return plus(plus(m, out, q * Math.cos(a)), fwd, q * (st.legs === 'sit' ? 0.9 : 0.74) * Math.sin(a)); };
  if (who.furred && st.legs !== 'sit') seams.push(...shag(Array.from({ length: 120 }, () => { const a = roll() * 2 * Math.PI; return { p: hemAt(a, 0.985, 6), out: plus(plus([0, 0.9, 0], out, Math.cos(a)), fwd, Math.sin(a)) }; }), who.furred, 12, roll));
  else if (st.legs !== 'sit') for (const d of [0.945, 0.985]) line(60, (t) => hemAt(t * 2 * Math.PI, d, 6), 2, d > 0.96 ? trim : who.deel?.line ?? trim);
  // It closes on one side, and the edge runs down from the belt there.
  if (who.deel && st.legs !== 'sit') { const a = who.deel.closes === 'right' ? 1.0 : 2.14, q = way > 0 ? a : Math.PI - a; for (const d of [0, 0.045]) line(26, (t) => hemAt(q + d, mix(0.2, 0.96, t), 5), d ? 1.2 : 1.7, d ? shade(coat.dyes[0]![4]!, -30) : trim); }
  if (who.deel?.apron) put({ ...tube(skirt.map((k) => ({ ...k, r: k.r + 7 })), { cols: 56, rows: 34, stuff: STUFF.cloak, layer: 13, flat: 0.78, broad: out, fold: (a, t) => 0.5 * fold(a, t), ends: [true, false] }), closed: false, keep: (u, t) => Math.abs(u - (way > 0 ? 0.25 : 0.75)) < 0.135 && t < 0.84 }, woven([who.deel.apron], { long: 9 }));

  const boot = woven([shade(palette.hair[1]!, -5)], { long: 9, w: 1.2, gap: 1.1 });
  const shoe = (l: number, h: number, s: number, lean = 0): void => put(tube(knots([[l - 30, h + 34, s, 32], [l + 26, h + 30, s, 36], [l + 82, h + 24 - lean, s, 29], [l + 118, h + 20 - lean, s, 15]]), { cols: 18, rows: 22, stuff: STUFF.metal, layer: 12, ends: [true, true], flat: 0.8, broad: out }), boot);
  const leg = (k: readonly Spot[], cloth: Cloth, layer: number): void => put(tube(knots(k), { cols: 20, rows: 26, stuff: STUFF.metal, layer, ends: [true, true] }), cloth);
  if (doing === 'idle') { leg([[6, 300, -44, 52], [0, 160, -40, 45], [0, 44, -36, 36]], boot, 8); shoe(0, 0, -36); leg([[30, 300, 62, 50], [74, 176, 92, 44], [64, 44, 112, 35]], boot, 9); shoe(64, 0, 112); }
  else if (st.legs === 'stand') for (const s of [-58, 58]) { leg([[s > 0 ? 4 : 34, 300, s * 0.9, 50], [s > 0 ? 0 : 38, 160, s, 44], [s > 0 ? -4 : 40, 44, s, 36]], boot, 8); shoe(s > 0 ? -4 : 40, 0, s); }
  // Whoever kneels stands on the toes: the shin on the ground, the heel up, and the pale felt sole behind it.
  const sole = woven([shade(palette.birch, -62)], { long: 7, w: 1.15, gap: 1.05 }), toes = (from: number, s: number): void => {
    leg([[from + 190, 48, s, 46], [from + 60, 42, s, 40], [from, 56, s, 35], [from - 30, 80, s, 32]], boot, 8);
    leg([[from - 16, 84, s, 30], [from - 34, 52, s, 31], [from - 30, 24, s, 27], [from + 12, 15, s, 20]], boot, 9);
    put(tube(knots([[from - 42, 104, s, 20], [from - 64, 66, s, 24], [from - 60, 26, s, 28], [from - 34, 6, s, 22], [from + 14, 2, s, 14]]), { cols: 16, rows: 26, stuff: STUFF.metal, layer: 10, ends: [true, true], flat: 0.42, broad: out }), sole);
  };
  if (st.legs === 'kneel') for (const s of [-62, 62]) toes(s > 0 ? -196 : -224, s);
  if (st.legs === 'sit') { leg([[30, 84, 80, 84], [150, 76, 190, 78], [214, 62, 176, 64]], coat, 10); leg([[30, 84, -80, 84], [170, 76, -170, 78], [230, 62, -150, 64]], coat, 9); leg([[216, 50, 150, 44], [232, 44, 60, 40], [214, 40, -30, 34]], boot, 12); leg([[236, 46, -130, 42], [262, 42, -50, 38], [250, 38, 30, 32]], boot, 13); }
  if (st.legs === 'knee') { leg([[10, 236, -40, 78], [120, 290, -70, 74], [196, 312, -74, 62]], coat, 11); leg([[200, 290, -74, 54], [214, 170, -74, 44], [206, 46, -74, 35]], boot, 9); shoe(206, 0, -74); toes(-190, 60); }

  // Arms. The elbow goes where two bones of this length leave it, and hangs down and out.
  const k = on.grown * 1.06 * (0.4 + 0.6 * who.build.wide) * 1.1, UPPER = 168 * on.grown / 1.24, LOWER = 176 * on.grown / 1.24;
  const holds = (side: -1 | 1, p: P3, to: P3, back: P3, curl: Curl, layer: number, hint: P3 = plus([0, 0.9, 0], [side, 0, 0], 0.55)): void => {
    const made = hand(side, { at: p, to, back, curl, spread: 0 }, k, layer), top = on.trunk([side * 93 * who.build.wide, 150, -18]), v = plus(made.wrist, top, -1), d = Math.min(Math.hypot(...v), (UPPER + LOWER) * 0.995), n = unit(v), a = (UPPER ** 2 - LOWER ** 2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, UPPER ** 2 - a * a)), pole = unit(plus(hint, n, -dot(hint, n)));
    for (const f of made.forms) put(f, on.hand);
    const w = arm([top, plus(plus(top, n, a), pole, off), made.wrist], { size: on.grown * who.build.wide, bare: doing === 'forge' || doing === 'roll', skin: on.flesh, cloth: on.sleeve, ...(who.cuff && { trim: who.cuff }), ...((who.furred ?? who.cuffs) && { turned: (who.furred ?? who.cuffs)! }), layer: layer + 6, roll });
    parts.push(...w.parts); seams.push(...w.seams);
  };
  /** A hand shut round something straight at `p` that runs along `along`, with the thumb towards its end. */
  const grips = (side: -1 | 1, p: P3, along: P3, back: P3, layer: number, curl = SHUT): void => {
    const r = unit(along), b = unit(plus(back, r, -dot(back, r))), to = side < 0 ? cross(b, r) : cross(r, b);
    holds(side, plus(plus(p, b, 9 * k), to, -12 * k), to, b, curl, layer);
  };

  const wood = shade(palette.clay, -42), iron = shade(palette.grey, 8), pale = shade(palette.birch, -14), glow = shade(palette.rose, 45);
  /** Flames are red at the edge and pale in the middle, and they are sewn, so they stand still. */
  const flames = (l: number, h: number, s: number, big: number, n = 5): void => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 24 * big, tall = (70 + 44 * Math.sin(i * 2.4 + ph)) * big, p = at(l, h, s); for (const [f, dye, z] of [[1, palette.rose, 0], [0.62, glow, 8], [0.34, palette.cream, 14]] as const) put(tube([{ p: [p[0] + x, p[1], p[2] + z], r: 18 * big * f }, { p: [p[0] + x * 1.1 + 4, p[1] - tall * 0.42 * f, p[2] + z], r: 15 * big * f }, { p: [p[0] + x * 0.9 + 8 * Math.sin(i + ph), p[1] - tall * f, p[2] + z], r: 2 }], { cols: 10, rows: 14, stuff: STUFF.hair, layer: 36 + (f < 0.5 ? 2 : f < 1 ? 1 : 0), ends: [true, true] }), woven([dye], { long: 9, w: 1.05, gap: 1, lift: 0.2, depth: 0.5 })); } };
  const smoke = (p: P3, tall: number, lean: number, w = 1, n = 3): void => { for (let i = 0; i < n; i++) { const o = 5 * (i - (n - 1) / 2); line(30, (t) => [p[0] + o * (1 + t) * w + lean * t * t * tall + 16 * Math.sin(t * 7 + ph) * t, p[1] - tall * t, p[2]], (t) => 3 * w * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.6 + 0.4, shade(palette.grey, 15 * Math.sin(i * 2.3) + 24)); } };
  const stones = (l: number, s: number, r: number, n: number): void => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, p = at(l + r * Math.sin(a), 16, s + r * Math.cos(a)); put(tube([{ p: plus(p, [-14, 0, 0]), r: 15 }, { p, r: 20 + 4 * Math.sin(i * 5) }, { p: plus(p, [14, 3, 0]), r: 14 }], { cols: 12, rows: 10, stuff: STUFF.metal, layer: 33 + (i % 3), ends: [true, true] }), woven([shade(palette.grey, 20 + 9 * (i % 3))], { long: 7 })); } };

  if (doing === 'forge') {
    // A block of wood, a small anvil let into it, iron that glows, and the hammer above it.
    put(lathe([[1, 0], [104, 0], [98, 60], [92, 340], [90, 352], [1, 352]], at(330, 0), unit([0, -1, 0.3]), STUFF.metal, 32, 40), woven([wood, shade(wood, -45)], { long: 16, pick: (u, v) => (v > 0.1 && v < 0.75 && Math.sin(u * 60 + ph) > 0.86 ? 1 : 0) }));
    put(tube([{ p: plus(at(330, 404), [-way * 104, 4, 0]), r: 12 }, { p: plus(at(330, 404), [-way * 40, 0, 0]), r: 40 }, { p: plus(at(330, 404), [way * 46, 0, 0]), r: 42 }, { p: plus(at(330, 404), [way * 70, 0, 0]), r: 38 }], { cols: 20, rows: 24, stuff: STUFF.metal, layer: 34, flat: 0.9, broad: up, ends: [true, true] }), woven([iron, shade(iron, 50)], { long: 10, pick: (u) => (u > 0.1 && u < 0.4 ? 1 : 0) }));
    const hot = plus(at(330, 452), [-way * 10, 0, 26]), cold = plus(at(196, 500, -30), [0, 0, 0]);
    rod(mixed(cold, hot, 0.8), plus(hot, [way * 44, 2, 0]), 9, glow, 44, 6); for (const d of [-3, 3]) line(6, (t) => plus(mixed(mixed(cold, hot, 0.85), plus(hot, [way * 40, 2, 0]), t), up, 4 + d), 1.6, palette.cream);
    for (const d of [-7, 7]) line(14, (t) => plus(mixed(plus(cold, [-way * 60, -10, 0]), mixed(cold, hot, 0.82), t), up, d * (1 - 1.5 * t)), 3.4, iron);
    for (let i = 0; i < 9; i++) { const a = -2.9 + 2.7 * (i / 8), q = 60 + 50 * roll(); line(3, (t) => plus(hot, [Math.cos(a) * (q + 24 * t), Math.sin(a) * (q + 24 * t) * 0.8, 30]), 1.7, i % 2 ? palette.cream : glow); }
    const fist = at(296, 770, 40), head = plus(fist, unit(go(0.5, 0.86, -0.05)), 190), way2 = unit(plus(head, fist, -1)), across = unit(cross(way2, out));
    rod(plus(fist, way2, -40), plus(head, way2, 20), 9, wood, 42);
    put(lathe([[1, -58], [28, -58], [30, 56], [26, 60], [1, 60]], head, across, STUFF.metal, 43, 24), woven([shade(iron, 20), shade(iron, -18)], { long: 9, pick: (_, v) => (v < 0.24 || v > 0.76 ? 1 : 0) }));
    grips(near, fist, way2, plus(out, fwd, -0.2), 36); grips(far, plus(cold, [-way * 40, -6, 0]), go(0.8, -0.3), plus(up, out, 0.3), 26);
  }
  if (doing === 'charcoal') {
    // Wood under turf, which must smoulder for days and not burn. Smoke comes out where somebody has made a hole.
    const earth = shade(palette.hair[1]!, 4), R = 300, p0 = at(560, 0);
    put(form(60, 30, true, STUFF.cloak, 30, (i, j) => { const a = (i / 60) * 2 * Math.PI, t = j / 29, q = R * Math.cos(t * 1.5707) ** 0.8 * (1 + 0.03 * Math.sin(a * 9 + t * 11 + ph)); return { p: [p0[0] + q * Math.cos(a), p0[1] - 330 * Math.sin(t * 1.5707) ** 1.1 + SLOPE * 0.9 * q * Math.sin(a), p0[2] + q * Math.sin(a)], along: [1, 0.15], u: i / 60, v: t }; }), woven([earth, shade(palette.leaf, -38), shade(palette.soot, 6), shade(earth, 14)], { long: 8, w: 1.2, gap: 1.1, pick: (u, v) => { const y = (v + 0.012 * Math.sin(u * 50 + ph)) * 6.2, row = Math.floor(y), x = u * Math.max(5, Math.round(17 * Math.cos(Math.min(0.97, row / 6.2) * 1.5707))) + row * 0.5 + 0.08 * Math.sin(y * 5), fy = y - row, fx = x - Math.floor(x); return fy < 0.13 || fx < 0.07 ? 2 : fy > 0.74 ? 1 : (row + Math.floor(x)) % 3 === 0 ? 3 : 0; } }));
    const hole = (a: number, t: number): P3 => { const q = R * Math.cos(t * 1.5707) ** 0.8 + 6; return [p0[0] + q * Math.cos(a), p0[1] - 330 * Math.sin(t * 1.5707) ** 1.1 + SLOPE * 0.9 * q * Math.sin(a), p0[2] + q * Math.sin(a) + 8]; };
    for (const [a, t] of [[0.9, 0.05], [1.5, 0.05], [2.1, 0.05]] as const) { for (const d of [-8, -3, 2, 7]) line(6, (q) => plus(hole(a, t), [(q - 0.5) * 42, d, 4]), 2.6, Math.abs(d) < 5 ? (d < 0 ? palette.rose : glow) : palette.soot); }
    // One thick smoke from the top, in puffs that grow and lean with the wind.
    const top = hole(1.6, 0.99); for (let i = 0; i < 9; i++) { const t = i / 8, c0 = plus(top, [way * (150 * t * t + 16 * Math.sin(i * 2.1)), -34 - 300 * t, -4 * i]), q = 30 + 40 * Math.sin(Math.min(1, t * 1.25) * 1.9); put(tube([{ p: plus(c0, [-q * 0.5, 6, 0]), r: q * 0.72 }, { p: c0, r: q }, { p: plus(c0, [q * 0.55, 8, 0]), r: q * 0.66 }], { cols: 26, rows: 22, stuff: STUFF.hair, layer: 24 - i, ends: [true, true] }), woven([shade(palette.grey, 18 + (i % 2) * 14)], { long: 9, w: 1.3, gap: 1.2 })); }
    for (let i = 0; i < 6; i++) rod(at(330 + 22 * (i % 3), 20 + 34 * Math.floor(i / 3), 250 - 10 * i), at(470 + 22 * (i % 3), 18 + 34 * Math.floor(i / 3), 360 - 10 * i), 17, i % 2 ? wood : shade(palette.birch, -40), 40 + (i % 3));
    const a = at(-70, 720, 90), b = plus(hole(way > 0 ? 2.3 : 0.84, 0.5), [0, 0, 26]), q = unit(plus(b, a, -1));
    rod(a, b, 9, shade(palette.birch, -35), 42); put(tube([{ p: plus(b, q, -40), r: 10 }, { p: b, r: 24 }, { p: plus(b, q, 30), r: 14 }], { cols: 12, rows: 12, stuff: STUFF.metal, layer: 43, flat: 0.3, broad: up, ends: [true, true] }), woven([iron]));
    grips(near, mixed(a, b, 0.26), q, plus(out, up, 0.4), 36); grips(far, mixed(a, b, 0.56), q, plus(up, out, -0.3), 26);
  }
  if (doing === 'beat') {
    // Clean wool on an old felt, and two rods that beat it until it lies like a cloud.
    disc(480, 2, 0, 290, 10, woven([shade(palette.grey, 30), palette.rose], { long: 14, pick: (_, v) => (v > 0.3 && v < 0.5 ? 1 : 0) }), 30);
    const p0 = at(480, 8), white = woven([shade(palette.bone, -8), shade(palette.bone, -36)], { long: 9, w: 1.5, gap: 1.3, pick: (u, v) => (Math.sin(u * 40 + v * 9 + ph) * Math.sin(v * 17 + u * 12) > 0.5 ? 1 : 0) });
    put(form(56, 24, true, STUFF.hair, 32, (i, j) => { const a = (i / 56) * 2 * Math.PI, t = j / 23, q = 235 * Math.cos(t * 1.5707) ** 0.6 * (1 + 0.07 * Math.sin(a * 7 + ph) + 0.04 * Math.sin(a * 13 + t * 9)); return { p: [p0[0] + q * Math.cos(a), p0[1] - (104 + 16 * Math.sin(a * 5 + ph)) * Math.sin(t * 1.5707) + 0.34 * q * Math.sin(a), p0[2] + q * Math.sin(a)], along: [1, 0.3], u: i / 56, v: t }; }), white);
    for (let i = 0; i < 46; i++) { const a = roll() * 2 * Math.PI, q = 60 + 170 * roll(), p = plus(p0, [q * Math.cos(a), 0.34 * q * Math.sin(a) - 104 * Math.sqrt(Math.max(0, 1 - (q / 240) ** 2)), q * Math.sin(a) + 30]), b = 9 + 7 * roll(); line(7, (t) => plus(p, [b * Math.cos(t * 4 + a), b * Math.sin(t * 4 + a) * 0.8, 0]), 1.7, shade(palette.bone, i % 3 ? -48 : 6)); }
    for (let i = 0; i < 9; i++) { const p = at(400 + 260 * roll(), 170 + 300 * roll(), 160 * (roll() - 0.5)), a = roll() * 3; for (const d of [-5, 0, 5]) line(5, (t) => plus(p, [(t - 0.5) * 22 * Math.cos(a) + d * Math.sin(a), (t - 0.5) * 22 * Math.sin(a) - d * Math.cos(a) + 4 * Math.sin(t * 3), 0]), (t) => 2.4 * Math.sin(mix(0.15, 1, t) * Math.PI) + 0.3, shade(palette.bone, d * 4 - 12)); }
    const a = at(296, 500, 50), b = at(560, 872, 10), q = unit(plus(b, a, -1)), d = at(244, 336, -70), e = at(520, 124, -20), f = unit(plus(e, d, -1));
    rod(plus(a, q, -46), b, 8, pale, 42, 5); rod(plus(d, f, -46), e, 8, pale, 24, 5);
    grips(near, a, q, plus(out, fwd, -0.2), 36); grips(far, d, f, plus(up, out, 0.2), 26);
  }
  if (doing === 'roll') {
    // The wet felt is rolled up and pressed under the forearms, a few steps forward and back, all day.
    const L = 250, core = (s: number, a: number, r: number): P3 => plus(plus(at(336, 104, s), fwd, r * Math.cos(a)), up, r * Math.sin(a)), white = shade(palette.bone, -14);
    put(form(30, 14, false, STUFF.cloth, 29, (i, j) => ({ p: at(mix(330, 640, j / 13), 4 + 2 * Math.sin(i), mix(-L + 14, L - 14, i / 29)), along: [1, 0], u: i / 29, v: j / 13 })), woven([shade(white, -12), palette.rose], { long: 12, w: 1.4, gap: 1.25, lift: 0.2, pick: (u, v) => (v > 0.84 && v < 0.93 ? 1 : 0) }));
    put(form(40, 30, true, STUFF.cloak, 31, (i, j) => ({ p: core(mix(-L, L, j / 29), (i / 40) * 2 * Math.PI, 100 + 2.5 * Math.sin(j * 1.7 + ph)), along: [0, 1], u: i / 40, v: j / 29 })), woven([white, shade(white, -30)], { long: 13, w: 1.45, gap: 1.28, pick: (u, v) => (Math.sin(u * 19 + ph) > 0.93 ? 1 : 0) }));
    // The end of the roll that we see is a snail.
    put(form(30, 8, true, STUFF.cloth, 32, (i, j) => ({ p: core(L + 1, (i / 30) * 2 * Math.PI, 100 * (j / 7) + 0.1), along: [1, 0], u: i / 30, v: j / 7 })), woven([shade(white, -45)], { long: 9 }));
    line(90, (t) => core(L + 5, t * 3.4 * 2 * Math.PI, 12 + 86 * t), 2.3, shade(white, 22));
    for (const s of [-170, 0, 170]) for (const d of [0, 8]) line(34, (t) => core(s + d, mix(-0.6, 3.6, t), 104), 2.2, shade(palette.clay, d ? -45 : -25));
    for (const [side, s] of [[near, 96], [far, -86]] as const) holds(side, at(338, 222, s), unit(go(0.95, -0.24)), unit(go(0.24, 0.95)), [0.3, 0.16, 0.14, 0.16, 0.2], side === near ? 36 : 26, [0, 0.4, 0]);
  }
  if (doing === 'feather') {
    // Three feathers on a shaft, tied with sinew. The shafts that wait stand in a bucket of leather.
    const nock = at(96, 292, 108), tipAt = plus(nock, unit(go(0.9, 0.2, -0.2)), 440), q = unit(plus(tipAt, nock, -1)), v = unit(cross(q, out)), high: P3 = v[1] < 0 ? v : [-v[0], -v[1], -v[2]];
    rod(nock, tipAt, 6, shade(palette.birch, -18), 42);
    put(tube([{ p: plus(tipAt, q, -6), r: 6 }, { p: plus(tipAt, q, 16), r: 15 }, { p: plus(tipAt, q, 60), r: 1.5 }], { cols: 10, rows: 12, stuff: STUFF.metal, layer: 43, flat: 0.4, broad: high, ends: [false, true] }), woven([shade(iron, 30)], { long: 7 }));
    for (let i = 0; i < 13; i++) for (const e of [-1, 1]) line(3, (t) => plus(plus(plus(nock, q, 12 + i * 7 - 10 * t), high, e * 21 * t * step(-1, 3, i)), out, 6), 1.9, shade(i % 5 > 2 ? palette.grey : palette.bone, e * 12));
    grips(near, plus(nock, q, 128), q, plus(out, up, 0.35), 36, [0.6, 0.6, 0.66, 0.8, 0.86]); grips(far, plus(nock, q, 268), q, plus(up, out, -0.4), 26, [0.6, 0.6, 0.66, 0.8, 0.86]);
    const b = at(392, 0, 40); put(lathe([[1, 0], [58, 0], [66, 60], [70, 150], [62, 150], [56, 20]], b, unit([0, -1, 0.2]), STUFF.metal, 34, 30), woven([shade(palette.hair[1]!, 14)], { long: 9 }));
    for (const h of [30, 128]) line(30, (t) => { const a = mix(-0.1, 3.24, t); return plus(b, [70 * Math.cos(a), -h + 10 * Math.sin(a), 74 * Math.sin(a)]); }, 2, trim);
    for (let i = 0; i < 11; i++) { const x = mix(-46, 46, i / 10), h = 330 + 46 * Math.sin(i * 4 + ph), foot = plus(b, [x * 0.8, -130, 10 * Math.sin(i * 3)]), top = plus(b, [x * 1.7, -h, 10 * Math.sin(i * 3)]), g = unit(plus(top, foot, -1)); line(10, (t) => mixed(foot, top, t), 2, shade(palette.birch, i % 2 ? -40 : -20)); for (const e of [-1, 1]) for (let n = 0; n < 5; n++) line(2, (t) => plus(plus(top, g, -8 - n * 9 - 6 * t), [e * 9 * t, 0, 2]), 1.7, i % 3 ? palette.bone : shade(palette.grey, 30)); }
    for (let i = 0; i < 4; i++) { const p = at(300 + 40 * i, 6, 200 - 26 * i); line(8, (t) => plus(p, [52 * t, -5 * Math.sin(t * 3), 0]), (t) => 5.5 * Math.sin(mix(0.12, 1, t) * Math.PI) ** 0.5, i % 2 ? palette.bone : shade(palette.grey, 20)); }
  }
  if (doing === 'string') {
    // Horn and sinew become soft over a small fire, and then the bow lets itself be bent the other way.
    stones(340, 20, 104, 11); for (let i = 0; i < 5; i++) rod(at(298 + 18 * i, 20, -50 + 8 * i), at(398 - 16 * i, 26, 80 - 9 * i), 11, i % 2 ? palette.soot : shade(palette.hair[1]!, -20), 35);
    flames(286, 16, 20, 0.5, 6);
    // Without its string it bends the wrong way round, like a C. Whoever warms it sees all of it.
    const mid = at(286, 176, 20), p = (u: number): P3 => { const a = 2.15 * u; return plus(mid, [way * 158 * Math.sin(a), -96 * (1 - Math.cos(a)) + 12 * Math.exp(-((u / 0.14) ** 2)), 26 * u]); };
    put(tube(Array.from({ length: 19 }, (_, i) => { const u = i / 9 - 1; return { p: p(u), r: mix(15, 7.5, Math.abs(u) ** 1.3) + 4 * Math.exp(-((u / 0.1) ** 2)) }; }), { cols: 12, rows: 70, stuff: STUFF.metal, layer: 42, ends: [true, true] }), woven([shade(palette.clay, -50), palette.bone, palette.ink], { long: 8, w: 1.05, gap: 1, pick: (_, t) => (Math.abs(t - 0.5) > 0.44 ? 1 : Math.abs(t - 0.5) < 0.055 ? 1 : Math.abs(Math.abs(t - 0.5) - 0.24) < 0.016 ? 2 : 0) }));
    for (const [side, u] of [[near, -0.56], [far, 0.5]] as const) { const q = unit(plus(p(u + 0.05), p(u - 0.05), -1)); grips(side, p(u), q, plus(up, fwd, -0.5), side === near ? 36 : 26); }
  }
  if (doing === 'wheels') {
    // One wheel, twelve spokes, and the last of them goes in with a wooden hammer.
    const o = at(440, 262, 60), ax = unit([-way * 0.34, -0.1, 1]), e1 = unit(cross([0, 1, 0], ax)), e2 = unit(cross(ax, e1)), rim = (a: number, r: number, d = 0): P3 => plus(plus(plus(o, e1, r * Math.cos(a)), e2, r * Math.sin(a)), ax, d), ash = shade(palette.birch, -52);
    put(form(96, 12, true, STUFF.metal, 33, (i, j) => { const a = (i / 96) * 2 * Math.PI, w = (j / 11) * 2 * Math.PI; return { p: rim(a, 226 + 24 * Math.cos(w), 26 * Math.sin(w)), along: [1, 0], u: i / 96, v: j / 11 }; }), woven([ash, shade(ash, -55)], { long: 15, pick: (u) => ((u * 6 + 0.1) % 1 < 0.035 ? 1 : 0) }));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI + 0.2; put(tube([{ p: rim(a, 30), r: 13 }, { p: rim(a, 204), r: 10 }], { cols: 10, rows: 20, stuff: STUFF.metal, layer: 31 + (i % 2), ends: [false, false] }), woven([shade(ash, i % 3 ? 14 : 2)], { long: 12 })); }
    put(lathe([[1, -44], [30, -44], [46, -22], [48, 16], [34, 42], [20, 46], [16, 40], [1, 40]], o, ax, STUFF.metal, 35, 30), woven([shade(ash, -25)], { long: 9 })); line(30, (t) => plus(rim(t * 2 * Math.PI, 40), ax, 30), 2.2, shade(iron, 20));
    for (let i = 0; i < 7; i++) { const p = at(150 + 60 * i, 5, 190 + 46 * Math.sin(i * 3)); line(2, (t) => plus(p, [22 * t * Math.cos(i * 2), 9 * t * Math.sin(i * 2), 0]), 2.6, i % 2 ? pale : shade(palette.clay, 15)); }
    const fist = at(292, 548, 30), q = unit(go(0.5, 0.86, 0)), head = plus(fist, q, 150), x = unit(cross(q, out));
    rod(plus(fist, q, -42), plus(head, q, 26), 9, wood, 42); put(lathe([[1, -56], [32, -56], [33, 56], [30, 60], [1, 60]], head, x, STUFF.metal, 43, 24), woven([shade(palette.clay, -12), shade(palette.clay, 22)], { long: 9, pick: (_, v) => (v < 0.24 || v > 0.76 ? 1 : 0) }));
    grips(near, fist, q, plus(out, fwd, -0.2), 36); const a = way > 0 ? Math.PI * 1.17 : -Math.PI * 0.17; holds(far, plus(rim(a, 232), ax, 20), unit(go(0.7, -0.5, 0.3)), unit(go(-0.2, 0.6, 0.8)), [0.4, 0.4, 0.44, 0.5, 0.55], 26);
  }
  if (doing === 'milk') {
    // Mares are milked by men, on one knee, with the bucket on the other. She looks back at whoever does it.
    const mare = horse({ gait: 'standing', way: -way as -1 | 1, coat: Math.floor(roll() * 7) }, [-way * 120, HIP + st.hip - 62, -330], roll); parts.push(...mare.parts); seams.push(...mare.seams);
    for (const s of [0, 1]) put(tube([{ p: mare.at(-150 + 10 * s, 480, 20 + 34 * s), r: 44 }, { p: mare.at(-150, 424, 24 + 34 * s), r: 34 }, { p: mare.at(-150, 382, 26 + 34 * s), r: 11 }], { cols: 16, rows: 16, stuff: STUFF.cloak, layer: 24, ends: [true, true] }), woven([shade(palette.hair[1]!, 30)], { long: 9 }));
    const b = at(226, 352, -74); put(lathe([[1, 0], [60, 0], [70, 60], [76, 124], [69, 124], [62, 20]], b, unit([0, -1, 0.24]), STUFF.metal, 34, 34), woven([shade(palette.hair[1]!, 6)], { long: 11 }));
    for (const h of [20, 104]) for (const d of [0, 7]) line(30, (t) => { const a = mix(-0.1, 3.24, t); return plus(b, [(64 + 0.1 * h) * Math.cos(a), -h - d + 12 * Math.sin(a), 76 * Math.sin(a)]); }, 2, shade(palette.birch, d ? -60 : -35));
    const teat = plus(b, [0, -196, -20]); for (const o of [-10, 12]) line(6, (t) => plus(teat, [o, 20 + 54 * t, 10]), 1.5, palette.cream);
    holds(near, plus(teat, [-way * 26, -14, 40]), unit([way * 0.92, 0.3, -0.24]), unit([way * 0.1, -0.5, 0.86]), [0.5, 0.7, 0.72, 0.76, 0.8], 36); holds(far, plus(teat, [-way * 4, -20, -20]), unit([way * 0.92, 0.3, -0.24]), unit([0, -0.9, 0.3]), [0.5, 0.7, 0.72, 0.76, 0.8], 26);
  }
  // One thumb in the belt, and the other arm hangs.
  if (doing === 'idle') {
    holds(near, on.trunk([near * 92 * wide, 272, 50]), unit([near * -0.42, 0.9, 0.1]), unit([near * 0.6, 0.1, 0.8]), [0.05, 0.62, 0.68, 0.74, 0.8], 30, [near * 0.75, 0.3, -1]);
    holds(far, at(46, 452, -142), unit([far * 0.05, 1, 0.16]), unit([far * 0.7, 0, 0.7]), [0.32, 0.3, 0.36, 0.42, 0.48], 30, [far * 0.5, 0, -1]);
  }
  return { parts, seams };
}
