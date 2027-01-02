/** The few things on this side of the table: what hands hold, and a stool that nobody sits on. */
import { palette, shade } from '@holds/cloth';
import type { Work } from './figure.ts';
import type { Thing } from './gestures.ts';
import { lathe, tube } from './hands.ts';
import { STUFF } from './head.ts';
import { edges, even, pieces, satin, smooth, stem } from './sew.ts';
import { form, look, type Form, type P3 } from './solid.ts';
import { woven, type Cloth, type Part, type Seam } from './wear.ts';

/** Things that hands turn, hold and line up. */
export function thing(t: Thing, side: number, table: number, layer: number): { parts: Part[]; seams: Seam[] } {
  const k = t.size ?? 1, at: P3 = [side * t.x, table - t.up, t.z], lean: P3 = t.lean ? [side * t.lean[0], t.lean[1], t.lean[2]] : [0, -1, 0], S = STUFF.metal;
  const of = (f: Form, dye: string, more: Partial<Cloth> = {}): Part => ({ form: f, cloth: woven([dye], { w: 1.05, gap: 1, ...more }) });
  const none: Seam[] = [];
  switch (t.what) {
    // Turned wood, darker than any hand, so that the two are not one lump.
    case 'cup': return { parts: [of(lathe([[1, 0], [16, 0], [18.5, 8], [21.5, 26], [23, 46], [20.5, 46], [18.5, 26], [15, 8], [1, 6]].map(([r, y]) => [r! * k, y! * k] as [number, number]), at, lean, S, layer), shade(palette.clay, -72))], seams: none };
    case 'bowl': return { parts: [of(lathe([[1, 0], [13, 0], [13, 4], [24, 11], [30, 22], [32, 34], [29.5, 34], [26, 22], [20, 12], [1, 8]], at, lean, S, layer), shade(palette.clay, -60))], seams: none };
    case 'sheet': {
      // Paper on a slanting board, with columns of writing that is not finished.
      const on = (x: number, z: number): P3 => [at[0] + side * x, at[1] - (34 - z) * 0.72, at[2] + z];
      return {
        parts: [{ form: form(16, 12, false, STUFF.cloth, layer, (i, j) => ({ p: on(-66 + 126 * (i / 15), -44 + 78 * (j / 11)), along: [1, 0], u: i / 15, v: j / 11 })), cloth: woven([palette.bone], { w: 1.1, gap: 1.05, lift: 0.22, depth: 0.7 }) }],
        seams: Array.from({ length: 34 }, (_, i) => { const c = Math.floor(i / 5), q = i % 5; return { points: [on(50 - c * 12, -36 + q * 13), on(50.6 - c * 12, -29 + q * 13)] as P3[], w: 1.5, thread: shade(palette.ink, 25) }; }).map((q) => ({ ...q, points: q.points.map((p): P3 => [p[0], p[1] - 2, p[2]]) })),
      };
    }
    case 'brush': { const end = (d: number): P3 => [at[0] + lean[0] * d, at[1] + lean[1] * d, at[2] + lean[2] * d]; return { parts: [of(tube([{ p: end(16), r: 3.6 }, { p: end(96), r: 3.2 }], { cols: 10, rows: 20, stuff: S, layer, ends: [true, true] }), palette.birch), of(tube([{ p: end(0), r: 0.8 }, { p: end(9), r: 4 }, { p: end(18), r: 3.4 }], { cols: 10, rows: 8, stuff: S, layer: layer + 1, ends: [true, false] }), palette.ink)], seams: none }; }
    case 'falcon': {
      const on = (x: number, y: number, z: number): P3 => [at[0] + side * x, at[1] - y, at[2] + z], back = shade(palette.hair[1]!, 14), pale = shade(palette.bone, -18), knot = (x: number, y: number, z: number, r: number): { p: P3; r: number } => ({ p: on(x, y, z), r });
      const body = tube([knot(7, -30, -16, 5), knot(4, 4, -9, 9), knot(1, 26, -1, 17), knot(-1, 46, 2, 18), knot(-3, 62, 3, 12.5), knot(-4, 75, 4, 13), knot(-4, 89, 3, 4)], { cols: 30, rows: 46, stuff: STUFF.cloak, layer, ends: [true, true] });
      const wing = (s: number): Part => ({ form: tube([knot(s * 14, 55, 3, 7), knot(s * 16, 34, 1, 10), knot(s * 10, 8, -5, 7), knot(s * 3 + 3, -16, -10, 3)], { cols: 16, rows: 26, stuff: STUFF.cloak, layer: layer + 1, ends: [true, true], flat: 0.7 }), cloth: woven([back], { long: 9, w: 1.05, gap: 1 }) });
      const eye = (s: number): Seam => ({ points: [on(-4 + s * 6, 78, 16), on(-4 + s * 6.4, 76.5, 16)], w: 2.6, thread: palette.soot });
      return {
        parts: [{ form: body, cloth: woven([back, pale, shade(back, -12)], { long: 7, w: 1, gap: 0.98, pick: (u, v) => { const f = Math.abs(((u - 0.25 + 1.5) % 1) - 0.5); return f > 0.2 || v > 0.86 || v < 0.16 ? 0 : v < 0.66 && (v * 17) % 1 < 0.3 ? 2 : 1; } }) }, wing(-1), wing(1), of(tube([knot(-4, 74, 15, 3.4), knot(-4.5, 72, 21, 2.4), knot(-5, 68, 22, 0.8)], { cols: 8, rows: 8, stuff: S, layer: layer + 2, ends: [true, true] }), shade(palette.grey, -20))],
        seams: [eye(-1), eye(1), ...[-5, 4].flatMap((x) => [0, 3].map((d) => ({ points: [on(x + d, 10, 12), on(x + d, -5, 15)], w: 1.8, thread: shade(palette.hair[3]!, d ? -10 : 15) })))],
      };
    }
    case 'lamp': {
      // A saucer of clay with a lip for the wick. The flame is the palest thread there is.
      const lip: P3 = [at[0] - side * 26 * k, at[1] - 10 * k, at[2] + 6], tongue = ([[0, 0, 3.6], [1, -12, 5.8], [-1, -24, 2.6], [1.5, -35, 0.8]] as const).map(([x, y, r]) => ({ p: [lip[0] + x * k, lip[1] + y * k, lip[2]] as P3, r: r * k })), flame = tube(tongue, { cols: 14, rows: 20, stuff: S, layer: layer + 1, ends: [true, true] });
      return { parts: [of(lathe([[1, 0], [16, 0], [25, 7], [28, 15], [25.5, 15], [21, 9], [1, 6]].map(([r, y]) => [r! * k, y! * k] as [number, number]), at, [0, -0.94, 0.33], S, layer), palette.clay), { form: flame, cloth: { ...woven([palette.cream], { long: 9, w: 0.95, gap: 0.95 }), dyes: [[shade(palette.shell, -20), palette.shell, palette.shell, palette.cream, palette.cream, palette.cream, palette.cream]], rim: palette.shell, dark: palette.shell } }], seams: none };
    }
    case 'jug': return { parts: [of(lathe([[1, 0], [22, 0], [31, 16], [35, 34], [30, 54], [18, 68], [16, 80], [21, 90], [18, 90], [13, 80], [1, 70]].map(([r, y]) => [r! * k, y! * k] as [number, number]), at, lean, S, layer), shade(palette.clay, -25))], seams: none };
    case 'stone': return { parts: [of(tube([{ p: [at[0] - 9, at[1], at[2]], r: 8 }, { p: at, r: 11.5 }, { p: [at[0] + 9, at[1] + 2, at[2]], r: 9 }], { cols: 18, rows: 14, stuff: S, layer, ends: [true, true] }), palette.birch)], seams: none };
    case 'bone': return { parts: [of(tube([{ p: [at[0] - 9, at[1] + 1, at[2]], r: 8.5 }, { p: at, r: 6 }, { p: [at[0] + 9, at[1] - 1, at[2]], r: 9 }], { cols: 18, rows: 16, stuff: S, layer, ends: [true, true], flat: 0.8 }), palette.bone)], seams: none };
    case 'crumb': return { parts: [of(tube([{ p: [at[0] - 2.4, at[1], at[2]], r: 2.6 }, { p: [at[0] + 2.4, at[1], at[2]], r: 3 }], { cols: 10, rows: 8, stuff: S, layer, ends: [true, true] }), palette.birch)], seams: none };
    case 'tally': {
      const end = (d: number): P3 => [at[0] + lean[0] * d, at[1] + lean[1] * d, at[2] + lean[2] * d];
      return { parts: [of(tube([{ p: end(-46), r: 6 }, { p: at, r: 6.4 }, { p: end(46), r: 5.6 }], { cols: 14, rows: 20, stuff: S, layer, ends: [true, true] }), palette.birch)], seams: Array.from({ length: 9 }, (_, i) => { const p = end(-34 + i * 7 + (i > 4 ? 8 : 0)); return { points: [[p[0] - lean[1] * 5, p[1] + lean[0] * 5, p[2] + 6], [p[0], p[1], p[2] + 7], [p[0] + lean[1] * 5, p[1] - lean[0] * 5, p[2] + 6]] as P3[], w: 1.1, thread: palette.ink }; }) };
    }
    case 'needle': return { parts: [], seams: [{ points: [[at[0] - lean[0] * 16, at[1] - lean[1] * 16, at[2] + 8], at, [at[0] + lean[0] * 20, at[1] + lean[1] * 20, at[2] + 8]], w: 1.4, thread: palette.cream }] };
    case 'cloth': return { parts: [of(tube([{ p: [at[0] - 30 * k, at[1] + 4, at[2] - 8], r: 6 * k }, { p: [at[0] - 8 * k, at[1] - 9 * k, at[2]], r: 11 * k }, { p: [at[0] + 14 * k, at[1] - 13 * k, at[2]], r: 9 * k }, { p: [at[0] + 36 * k, at[1] + 3, at[2] - 6], r: 5 * k }], { cols: 20, rows: 24, stuff: S, layer, ends: [true, true], along: [1, 0.3], fold: (a, s) => 1.6 * Math.sin(a * 5 + s * 9) }), palette.bone, { w: 1.2, gap: 1.1 })], seams: none };
    case 'bird': return { parts: [of(tube([{ p: [at[0] - 26, at[1] + 6, at[2]], r: 3 }, { p: [at[0] - 8, at[1] + 2, at[2]], r: 11 }, { p: [at[0] + 8, at[1] - 4, at[2]], r: 11 }, { p: [at[0] + 17, at[1] - 16, at[2]], r: 6.5 }, { p: [at[0] + 24, at[1] - 18, at[2]], r: 3 }], { cols: 18, rows: 24, stuff: S, layer, ends: [true, true], flat: 0.8 }), palette.birch)], seams: none };
  }
}

/** An empty stool behind the table, and a cup turned over before it. */
export function stool(w: number, h: number): Work {
  const scale = Math.min(h / 400, w / 236), W = Math.min(2, 1.4 * Math.max(1, (h / 248) ** 0.45)), table = 250, wood = woven([shade(palette.clay, -45)], { long: 16, w: 1.1, gap: 1.05 });
  const up: P3 = [0, -0.92, 0.39], seat = table - 74, leg = (x: number, z: number, layer: number): Part => ({ form: tube([{ p: [x * 0.72, seat + 4, z * 0.6], r: 7 }, { p: [x, table + 30, z], r: 5.5 }], { cols: 14, rows: 18, stuff: STUFF.metal, layer, ends: [false, false] }), cloth: wood });
  const parts: Part[] = [
    { form: lathe([[0.5, 0], [30, -1], [54, 0], [58, -3], [58, -11], [53, -14], [1, -14]], [0, seat, -20], up, STUFF.metal, 1, 44), cloth: wood }, leg(-58, 4, 2), leg(56, 8, 3), leg(6, -44, 4),
    ...thing({ what: 'cup', x: 84, up: 44, z: 60, lean: [0.03, 0.95, -0.3] }, 1, table, 200).parts,
  ];
  const grain = Math.min(1.9, Math.sqrt(240_000 / (w * h))), place = { scale, x: w / 2, y: h - table * scale }, s = look(parts.map((p, i) => ({ ...p.form, stuff: i + 1 })), w, h, grain, place), work: Work = { felt: [], stitches: [] };
  const of = (m: number): Cloth => parts[s.stuff[m]! - 1]!.cloth;
  for (const e of edges(s, s.stuff)) work.felt.push({ outline: smooth(e.points, 1.1 * grain, true), colour: parts[e.label - 1]!.cloth.dyes[0]![1]! });
  work.stitches.push(...satin(s, {
    area: s.layer, key: 'stool', form: (a) => a, least: W, how: (a) => { const c = parts.find((p) => p.form.layer === a)!.cloth; return { long: c.long, w: W * c.w, gap: W * c.gap }; },
    thread: (m, r) => { const d = of(m).dyes[0]!, light = -0.5 * s.nx[m]! - 0.56 * s.ny[m]! + 0.5 * s.nz[m]!; return d[Math.min(d.length - 1, Math.max(0, Math.floor((0.05 + 0.7 * Math.max(0, light) + (r - 0.5) * 0.16) * d.length)))]!; },
  }));
  for (const e of edges(s, s.layer)) {
    const p = smooth(e.points, 1.8 * grain, true), rim = e.beyond.map((b, i) => (b < 0 ? 0 : s.layer[b] === 0 ? 1 : s.z[b]! < s.z[e.within[i]!]! - 1 ? 2 : 0)), c = of(e.within[0]!);
    for (const k of [1, 2]) for (const piece of pieces(p, (i) => rim[i] === k, true, 4)) work.stitches.push(...stem(even(piece, 1), W, k === 1 ? shade(c.rim, -45) : c.dark));
  }
  return work;
}
