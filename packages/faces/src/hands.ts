/** Arms, hands and the few things they hold, as forms. A hand is a palm and five fingers that bend, and nothing here knows why they do. */
import { STUFF } from './head.ts';
import { form, type Form, type P3 } from './solid.ts';

const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => { const l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mixed = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** `v` turned about the axis `k`, by an angle. */
const round = (v: P3, k: P3, by: number): P3 => { const c = Math.cos(by), s = Math.sin(by), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };

export interface Knot { p: P3; r: number }
export interface TubeOptions {
  cols: number; rows: number; stuff: number; layer: number;
  /** Which way it is broad, and how thick it is compared with that. */
  broad?: P3; flat?: number;
  /** Rounded at its beginning, at its end. */
  ends?: [boolean, boolean];
  along?: [number, number];
  fold?: (a: number, t: number) => number;
}
/** A form round a line. */
export function tube(knots: readonly Knot[], o: TubeOptions): Form {
  const n = knots.length - 1, at = (k: number): Knot => knots[Math.min(n, Math.max(0, k))]!;
  const spline = (a: number, b: number, c: number, d: number, f: number): number => b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  const point = (t: number): Knot => {
    const x = Math.min(0.9999, Math.max(0, t)) * n, i = Math.floor(x), f = x - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return { p: [0, 1, 2].map((k) => spline(a.p[k]!, b.p[k]!, c.p[k]!, d.p[k]!, f)) as P3, r: b.r + (c.r - b.r) * f };
  };
  const long = knots.reduce((l, k, i) => (i === 0 ? 0 : l + Math.hypot(k.p[0] - knots[i - 1]!.p[0], k.p[1] - knots[i - 1]!.p[1], k.p[2] - knots[i - 1]!.p[2])), 0) || 1;
  const rings = Array.from({ length: o.rows }, (_, j) => {
    const s = j / (o.rows - 1), t = 0.55 * s + 0.45 * (1 - Math.cos(Math.PI * s)) / 2, k = point(t), way = unit(add(point(t + 0.02).p, point(t - 0.02).p, -1));
    const near = Math.min(o.ends?.[0] ? t * long : 1e9, o.ends?.[1] ? (1 - t) * long : 1e9), shut = near < k.r ? Math.sqrt(Math.max(0, 1 - (1 - near / k.r) ** 2)) : 1;
    const want = o.broad ?? [0, 0, 1], across = unit(add(want, way, -dot(want, way))), over = cross(way, across);
    return { ...k, r: k.r * Math.max(0.02, shut), across, over, t };
  });
  const flat = o.flat ?? 1, made = form(o.cols, o.rows, true, o.stuff, o.layer, (i, j) => {
    const g = rings[j]!, a = (i / o.cols) * 2 * Math.PI, r = g.r + (o.fold?.(a, g.t) ?? 0);
    return { p: add(add(g.p, g.across, r * Math.cos(a)), g.over, r * flat * Math.sin(a)), along: o.along ?? [0, 1], u: i / o.cols, v: g.t };
  });
  return { ...made, closed: true };
}

/** Thumb, then first finger to little finger: 0 straight, 1 shut. */
export type Curl = readonly [number, number, number, number, number];
export interface HandPose {
  /** The middle of the palm, which way the fingers point, and which way the back of the hand faces. */
  at: P3; to: P3; back: P3;
  curl: Curl;
  spread: number;
}
/** `side` -1 is the hand on the left as we see it, which is their right one. Everywhere on it `u` above a half is the side of the palm. */
export function hand(side: -1 | 1, h: HandPose, size: number, layer: number): { forms: Form[]; wrist: P3; nails: P3[][] } {
  const to = unit(h.to), back = unit(add(h.back, to, -dot(h.back, to))), c = cross(to, back), thumb: P3 = side < 0 ? c : [-c[0], -c[1], -c[2]];
  const at = (f: number, t: number, b: number): P3 => add(add(add(h.at, to, f * size), thumb, t * size), back, b * size);
  const wrist = at(-31, -1, 0), forms: Form[] = [], nails: P3[][] = [];
  forms.push(tube([{ p: at(-40, -1, 0), r: 14 * size }, { p: at(-27, -1, 0.5), r: 15.5 * size }, { p: at(-8, 1, 1.5), r: 22 * size }, { p: at(14, 0.5, 2), r: 24.5 * size }, { p: at(27, 0, 0.5), r: 22 * size }], { cols: 22, rows: 14, stuff: STUFF.hand, layer, broad: cross(back, to), flat: 0.46, ends: [false, true] }));
  // A finger bends about the line across the palm, each joint more than the last one.
  const bent = (from: P3, dir: P3, axis: P3, joints: readonly [number, number, number], bones: readonly [number, number, number], r: number, l: number): void => {
    let p = from, d = dir;
    const knots: Knot[] = [{ p: add(from, dir, -5 * size), r: r * size }, { p: from, r: r * 1.04 * size }];
    bones.forEach((b, i) => { d = round(d, axis, joints[i]!); p = add(p, d, b * size); knots.push({ p, r: r * [0.98, 0.9, 0.76][i]! * size }); });
    forms.push(tube(knots, { cols: 10, rows: 14, stuff: STUFF.hand, layer: layer + l, broad: axis, ends: [false, true] }));
    const up = unit(cross(d, axis)), n = dot(up, back) * Math.cos(joints[0] + joints[1] + joints[2]) >= 0 ? up : ([-up[0], -up[1], -up[2]] as P3);
    nails.push([add(add(p, d, -7 * size), n, r * 0.8 * size), add(add(p, d, -1.5 * size), n, r * 0.62 * size)]);
  };
  // Turning about `axis` takes the finger from `to` towards the palm.
  const axis = unit(cross(back, to)), D = Math.PI / 180;
  const LONG = [[24, 15, 12], [27, 17, 12], [25, 16, 12], [19, 12, 10]] as const;
  for (let k = 0; k < 4; k++) {
    const bend = h.curl[k + 1]!, off = [17, 6, -5.5, -16.5][k]!, fan = [1, 0.25, -0.5, -1.25][k]! * h.spread * 24 * D;
    const dir = unit(add(add([0, 0, 0], to, Math.cos(fan)), thumb, Math.sin(fan))), ax = unit(cross(back, dir));
    bent(at([25, 28, 26, 20][k]!, off, 0.5), dir, ax, [bend * 78 * D, bend * 98 * D, bend * 58 * D], LONG[k]!, [6.7, 7, 6.6, 5.7][k]!, k + 2);
  }
  // The thumb stands across from them: it starts at the side of the palm and closes over its front.
  const open = 1 - h.curl[0], out = unit(add(add(mixed([0, 0, 0], to, 0.72), thumb, 0.2 + 0.85 * open), back, -0.3 - 0.35 * h.curl[0]));
  bent(at(-13, 14, -2.5), out, unit(cross(out, add(mixed([0, 0, 0], thumb, -1), back, -0.55))), [h.curl[0] * 26 * D, h.curl[0] * 40 * D, h.curl[0] * 42 * D], [21, 18, 13], 8.2, 1);
  return { forms, wrist, nails };
}

/** A thing turned on a wheel: radius and height, up the outside and down the inside. */
export function lathe(profile: readonly [number, number][], at: P3, up: P3, stuff: number, layer: number, cols = 30): Form {
  const u = unit(up), a = unit(cross(u, Math.abs(u[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), b = cross(u, a), rows = (profile.length - 1) * 4 + 1;
  return form(cols, rows, true, stuff, layer, (i, j) => {
    const k = Math.min(profile.length - 2, Math.floor(j / 4)), t = (j - k * 4) / 4, p = profile[k]!, q = profile[k + 1]!, r = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, w = (i / cols) * 2 * Math.PI;
    return { p: add(add(add(at, u, y), a, r * Math.cos(w)), b, r * Math.sin(w)), along: [1, 0], u: i / cols, v: j / (rows - 1) };
  });
}
export { add, cross, dot, mixed, unit };
