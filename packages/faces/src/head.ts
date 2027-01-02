/**
 * A head as a form. Fourteen of them are designed by hand in content/heads, each around one strong fact. This file knows how such a design
 * becomes a surface, and what years, weight, chance and a mood do to it. Units: 200 from crown to chin, eyes at y 0, x to the right as we see it.
 */
import { form, type Form, type P3, type Point } from './solid.ts';

/** One level of the skull and the flesh on it: how wide to each side, how far forward, how far back, and how square in front (2 is round). */
export type Level = [y: number, wide: number, front: number, back: number, square: number];

export interface HeadDesign {
  id: string;
  /** The strong fact, for people. */
  fact: string;
  levels: Level[];
  brow: { y: number; from: number; to: number; arch: number; tilt: number; thick: number; ridge: number };
  eye: { x: number; y: number; wide: number; up: number; down: number; tilt: number; bulge: number; socket: number; fold: number; bag: number; low: [number, number]; /** 0: the upper lid has a crease of its own. 1: its fold hangs to the lashes, and covers the corner at the nose. Neither makes an eye narrower. */ lid: number };
  nose: { top: number; dip: number; tip: number; base: number; out: number; bridge: number; wide: number; wings: number; bump: number; bumpY: number; bend: number; lean: number; ball: number };
  mouth: { y: number; wide: number; upper: number; lower: number; out: number; bow: number; corner: number; apart: number; gap: number };
  cheek: { x: number; y: number; out: number; hollow: number; full: number };
  chin: { y: number; out: number; wide: number; cleft: number; second: number };
  ear: { y: number; high: number; wide: number; off: number; lobe: number; z: number };
  neck: { wide: number; long: number; apple: number };
  /** How deep the line from nose to jaw is, 0 to 10. */
  fold: number;
  /** Lines that belong to this head at any age. */
  lines: { at: [number, number][]; w: number }[];
}

/** What a mood does to it. All 0: at rest. */
export interface Mood {
  /** 0 open, 1 shut. Left and right as we see them. */
  lids: [number, number];
  brow: [number, number];
  /** Brows drawn together. */
  frown: number;
  /** Corners of the mouth, up in units. */
  corners: [number, number];
  open: number;
  /** Lips pressed, the jaw set. */
  press: number;
  squint: number;
  /** Where the pupils stand, -1 to 1. */
  gaze: [number, number];
}
export const calm: Mood = { lids: [0, 0], brow: [0, 0], frown: 0, corners: [0, 0], open: 0, press: 0, squint: 0, gaze: [0, 0] };

export const STUFF = { none: 0, skin: 1, ear: 2, hair: 3, beard: 4, neck: 5, cloth: 6, cloak: 7, hood: 8, hand: 9, metal: 10 } as const;

const bell = (d: number): number => Math.exp(-d * d);
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const pow = (x: number, n: number): number => (x <= 0 ? 0 : x ** n);

/** A smooth way through the levels, by position in the list. */
function through(levels: readonly Level[], t: number): Level {
  const n = levels.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(t))), f = t - i;
  const at = (k: number): Level => levels[Math.min(n, Math.max(0, k))]!;
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b.map((_, k) => {
    const [p, q, r, s] = [a[k]!, b[k]!, c[k]!, d[k]!];
    return q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)));
  }) as Level;
}

export interface Head {
  d: HeadDesign;
  mood: Mood;
  /** The surface in front, at a point of the face. Null beside the head. */
  z(x: number, y: number): number;
  level(y: number): Level;
  /** Opening of an eye at `u` (-1 inner, 1 outer corner): upper and lower edge as y. Side -1 is the left one as we see it. */
  eye(side: -1 | 1): Eye;
  brow(side: -1 | 1, u: number): [number, number];
  /** Middle line, upper and lower edge of the lips at `u`, -1 to 1. */
  lips(u: number): { x: number; mid: [number, number]; top: number; bottom: number };
  noseX(y: number): number;
}
export interface Eye { x: number; y: number; wide: number; top(u: number): number; bottom(u: number): number; crease(u: number): number; at(u: number): number; iris: { x: number; y: number; r: number } }

export function head(d: HeadDesign, mood: Mood): Head {
  const TABLE = 240, y0 = d.levels[0]![0], y1 = d.levels.at(-1)![0], table: Level[] = [];
  {
    // By height instead of by position in the list.
    const fine = Array.from({ length: (d.levels.length - 1) * 24 + 1 }, (_, i) => through(d.levels, i / 24));
    let k = 0;
    for (let i = 0; i <= TABLE; i++) {
      const y = mix(y0, y1, i / TABLE);
      while (k < fine.length - 2 && fine[k + 1]![0] < y) k++;
      const a = fine[k]!, b = fine[k + 1]!, t = Math.min(1, Math.max(0, (y - a[0]) / Math.max(1e-6, b[0] - a[0])));
      table.push(a.map((v, n) => (n === 0 ? y : mix(v, b[n]!, t))) as Level);
    }
  }
  // A form is made row by row, so nearly every question is the one before. Nobody writes into the answer.
  let asked = NaN, answer = table[0]!;
  const level = (y: number): Level => {
    if (y === asked) return answer;
    const t = Math.min(TABLE - 1e-6, Math.max(0, ((y - y0) / (y1 - y0)) * TABLE)), i = Math.floor(t);
    const l = table[i]!.map((v, n) => mix(v, table[i + 1]![n]!, t - i)) as Level;
    // Teeth pressed together widen the jaw.
    if (mood.press > 0) l[1] += 4.8 * mood.press * bell((y - 68) / 22);
    asked = y;
    return (answer = l);
  };

  const { nose, brow, cheek, chin, mouth } = d;
  const noseX = (y: number): number => {
    const s = Math.min(1.1, Math.max(0, (y - nose.top) / (nose.tip - nose.top)));
    return nose.bend * Math.sin(Math.PI * Math.min(1, s)) + nose.lean * s;
  };
  const drop = mood.open * 14;
  const lipsAt = (u: number): { x: number; mid: [number, number]; top: number; bottom: number } => {
    const w = mouth.wide * (1 - 0.14 * mood.press) * (1 + 0.012 * Math.max(mood.corners[0], mood.corners[1])), a = Math.min(1, Math.abs(u));
    const lift = (u < 0 ? mood.corners[0] : mood.corners[1]) + mouth.corner;
    const x = u * w, m = mouth.y - lift * pow(a, 1.8) - mouth.bow * 0.5 * bell(u / 0.22) + mouth.bow * 0.25;
    const thin = 1 - 0.45 * mood.press, half = Math.sqrt(Math.max(0, 1 - a * a));
    const open = (mouth.apart + drop) * half;
    const cupid = 1 - 0.32 * bell(u / 0.13) + 0.12 * bell((a - 0.28) / 0.2);
    return { x, mid: [m - open * 0.28, m + open * 0.72], top: m - open * 0.28 - mouth.upper * thin * cupid * pow(1 - a, 0.62), bottom: m + open * 0.72 + mouth.lower * thin * pow(1 - a * a, 0.75) };
  };

  const eye = (side: -1 | 1): Eye => {
    const e = d.eye, n = side < 0 ? 0 : 1, shut = Math.min(1, mood.lids[n]!), low = e.low[n]!;
    // A smile pushes the lower lid up, a start opens both.
    const x = side * e.x, tilt = e.tilt, smile = Math.max(0, mood.squint), sq = 1 - 0.35 * Math.min(0, mood.squint);
    // -1 is the corner at the nose. The upper lid is highest a little inside of the middle, the lower one lowest outside of it.
    const curve = (u: number, peak: number): number => { const t = u < peak ? (u - peak) / (1 + peak) : (u - peak) / (1 - peak); return pow(1 - t * t, 0.72); };
    const line = (u: number): number => e.y - tilt * u;
    const open = (u: number): number => line(u) - (e.up - low) * sq * curve(u, -0.12);
    const bottom = (u: number): number => mix(line(u) + e.down * sq * curve(u, 0.18), open(u) + 1, 0.8 * smile);
    const top = (u: number): number => Math.min(mix(open(u), bottom(u) + 0.4, shut), bottom(u) + 0.4);
    // The far eye of a turned head turns less, or the dark of it would lie on the edge of the face.
    const r = (e.up + e.down) * 0.66, look = mood.gaze[0] * (side * mood.gaze[0] > 0 ? 0.85 : 1);
    return {
      x, y: e.y, wide: e.wide, at: (u) => x + side * u * e.wide, top, bottom,
      crease: (u) => line(u) - (e.up + e.fold * (1 - 0.55 * shut) + low * 0.4) * curve(u, -0.05) - 0.5,
      iris: { x: x + look * (e.wide - r * 0.72), y: e.y + (e.down - e.up) * 0.32 + mood.gaze[1] * 5, r },
    };
  };
  const eyes = { left: eye(-1), right: eye(1) };

  const browAt = (side: -1 | 1, u: number): [number, number] => {
    const raise = mood.brow[side < 0 ? 0 : 1]!, inner = pow(1 - u, 1.6);
    const x = side * (mix(brow.from, brow.to, u) - mood.frown * 4 * inner);
    return [x, brow.y - brow.tilt * (u - 0.4) - brow.arch * Math.sin(Math.PI * pow(u, 1.25)) - raise + mood.frown * 6 * inner];
  };

  /** What a whole row has in common. Forms are made row by row, so it is worked out once for each. */
  const across = (y: number) => {
    const s = (y - nose.top) / (nose.tip - nose.top);
    return {
      y, brow: bell((y - brow.y - 3) / 9), socket: bell((y - d.eye.y + 1) / 13), ball: bell((y - d.eye.y) / 10.5), bag: bell((y - d.eye.y - d.eye.down - 8) / 2.5),
      cheek: bell((y - cheek.y) / 11), hollow: bell((y - cheek.y - 32) / 17), full: bell((y - 44) / 22), mouth: bell((y - mouth.y) / 17), chin: bell((y - chin.y) / 11), cleft: bell((y - chin.y) / 9),
      groove: step(nose.base, nose.base + 5, y), tip: bell((y - nose.tip) / 7), wing: bell((y - nose.base + 6) / 6.5), noseX: noseX(y),
      up: s < 0 ? nose.dip * bell(s * (nose.tip - nose.top) / 13) : s <= 1 ? mix(nose.dip, nose.out, pow(s, 1.15)) + nose.bump * bell((y - nose.bumpY) / 8) : nose.out * Math.sqrt(Math.max(0, 1 - ((y - nose.tip) / (nose.base + 2 - nose.tip)) ** 2)),
      half: s < 0 ? nose.bridge * (1 - s * 1.4) : mix(nose.bridge, nose.wide, pow(Math.min(1, s), 1.6)),
    };
  };
  let row = across(0);
  /** Everything that stands out from the plain egg. */
  const relief = (x: number, y: number): number => {
    if (y !== row.y) row = across(y);
    const side = x < 0 ? -1 : 1, ax = Math.abs(x), e = side < 0 ? eyes.left : eyes.right, r = row;
    let z = 0;
    // Brow ridge, sockets, eyeballs.
    z += brow.ridge * r.brow * bell((ax - 24) / 26);
    z -= d.eye.socket * r.socket * bell((ax - d.eye.x + 2) / 17);
    z += d.eye.bulge * r.ball * bell((x - e.x) / 14.5);
    z -= d.eye.bag * 0.35 * r.bag * bell((x - e.x) / 13);
    // Cheeks.
    z += cheek.out * bell((ax - cheek.x) / 15) * r.cheek;
    z -= cheek.hollow * bell((ax - cheek.x + 3) / 15) * r.hollow;
    z += cheek.full * bell((ax - 30) / 19) * r.full;
    // Mouth and chin. So far above the lips nothing is left of them.
    z += mouth.out * bell(x / 30) * r.mouth;
    if (y > mouth.y - 80) {
      const m = lipsAt(Math.max(-1, Math.min(1, x / mouth.wide)));
      if (ax < mouth.wide * 1.05) {
        const edge = 1 - pow(ax / (mouth.wide * 1.05), 3);
        if (y < m.mid[0]) z += edge * 4.4 * bell((y - (m.top + m.mid[0]) / 2 - 0.6) / (1.4 + (m.mid[0] - m.top) * 0.55));
        else if (y > m.mid[1]) z += edge * 5.4 * bell((y - (m.bottom + m.mid[1]) / 2) / (1.6 + (m.bottom - m.mid[1]) * 0.55));
        else z -= edge * 5;
      }
      z -= 3.2 * bell((y - m.bottom - 6) / 4.5) * bell(x / 20);
      if (r.groove > 0) z -= 1.8 * bell(x / 3.4) * r.groove * step(m.top, m.top - 5, y);
    }
    z += chin.out * bell(x / chin.wide) * r.chin - chin.cleft * bell(x / 3) * r.cleft;
    // A second chin hangs under the first, with a furrow between them.
    if (chin.second > 0) { const c = chin.y + 12 - (ax / 34) ** 2 * 7; z -= chin.second * 3 * bell((y - c) / 4) * bell(ax / 34); z += chin.second * 5 * bell((y - c - 12) / 10) * bell(ax / 38); }
    // The line from nose to mouth: the cheek stands over it.
    const t = (y - nose.base + 9) / (mouth.y + 8 - nose.base + 9);
    if (t > -0.1 && t < 1.5) { const fx = nose.wings + 5 + t * (mouth.wide - nose.wings + 4); z += d.fold * 0.5 * step(-2, 5, ax - fx) * bell((ax - fx - 3) / 11) * bell((t - 0.5) / 0.75); }
    // Nose.
    if (y < nose.base + 5 && y > nose.top - 26) {
      const nx = x - r.noseX;
      z += r.up * Math.exp(-pow(Math.abs(nx) / r.half, 2.3));
      z += nose.ball * bell(nx / (nose.wide * 0.8)) * r.tip;
      z += nose.out * 0.5 * bell((Math.abs(nx) - nose.wings + 3) / 5) * r.wing;
    }
    return z;
  };
  const egg = (x: number, l: Level): number => l[2] * pow(1 - pow(Math.min(1, Math.abs(x) / Math.max(0.1, l[1])), l[4]), 1 / l[4]);
  const z = (x: number, y: number): number => egg(x, level(y)) + relief(x, y);
  return { d, mood, z, level, eye: (side) => (side < 0 ? eyes.left : eyes.right), brow: browAt, lips: lipsAt, noseX };
}

/** Which way thread runs on the face: down the forehead, round the eyes and the mouth, along the nose. Angles add up doubled, because thread has no front end. */
export function grain(h: Head, x: number, y: number): [number, number] {
  let c = 0, s = 0;
  const add = (dx: number, dy: number, w: number): void => {
    const n = dx * dx + dy * dy;
    if (n < 1e-6) return;
    c += w * (dx * dx - dy * dy) / n;
    s += w * 2 * dx * dy / n;
  };
  const { d } = h, ax = Math.abs(x), side = x < 0 ? -1 : 1;
  add(x * 0.5, 90, 0.75);
  const nx = x - h.noseX(y);
  add(h.noseX(y + 4) - h.noseX(y - 4), 8, 2.6 * bell(nx / 9) * step(d.nose.top - 14, d.nose.top + 2, y) * step(d.nose.base + 6, d.nose.base - 2, y));
  const ex = x - side * d.eye.x, ey = y - d.eye.y;
  add(-ey * 1.9, ex, 2.4 * bell(ex / 24) * bell(ey / 17));
  const my = y - d.mouth.y;
  add(-my * 1.7, x, 2.2 * bell(ax / 34) * bell(my / 21));
  add(side * 26, 40, 0.9 * bell((ax - 42) / 20) * bell((y - 34) / 26));
  const a = Math.atan2(s, c) / 2;
  return [Math.cos(a), Math.sin(a)];
}

/** The skin of the head, all the way round. */
export function skull(h: Head, fineness = 1): Form {
  const cols = Math.round(104 * fineness), rows = Math.round(104 * fineness), front = Math.round(cols * 0.72);
  const y0 = h.d.levels[0]![0], y1 = h.d.levels.at(-1)![0];
  return form(cols, rows, true, STUFF.skin, 1, (i, j) => {
    // Rows lie closer at the crown and under the chin.
    const t = j / (rows - 1), y = mix(y0, y1, 0.86 * t + 0.14 * (1 - Math.cos(Math.PI * t)) / 2), l = h.level(y);
    if (i < front) {
      const a = (i + 0.5) / front, x = l[1] * Math.sin((a - 0.5) * Math.PI);
      const [dx, dy] = grain(h, x, y);
      return { p: [x, y, h.z(x, y)], along: [dx, dy], u: x, v: y } satisfies Point;
    }
    const a = (i + 0.5 - front) / (cols - front), x = l[1] * Math.cos(a * Math.PI);
    return { p: [x, y, -l[3] * Math.sin(a * Math.PI)] as P3, along: [0, 1], u: x * 100, v: y };
  });
}

export interface EarShape { outline: P3[]; inner: P3[] }
/** An ear is a shell with a rim, set on the side of the head and turned out by `off` degrees. */
export function ear(h: Head, side: -1 | 1, grown = 1): { shell: Form; lines: P3[][] } {
  const e = h.d.ear, l = h.level(e.y), high = e.high * grown, off = (e.off * Math.PI) / 180;
  // Along the head the ear leans back a little.
  const at = (a: number, r: number): P3 => {
    const c = Math.cos(a), s = Math.sin(a);
    // a = 0 points back, -90° up, 90° down to the lobe.
    const wide = e.wide * (0.86 + 0.24 * -s) * (c > 0 ? 1 : 0.42), long = high * 0.5 * (s > 0 ? 1 : 1.04);
    const lobe = s > 0.55 ? e.lobe * (s - 0.55) : 0;
    const back = c * wide * r, down = (s * long + lobe) * r;
    const rim = 3.2 * bell((r - 0.86) / 0.13) - 3.6 * bell((r - 0.45) / 0.3) * (c > -0.4 ? 1 : 0.4);
    const out = (back + 0.42 * e.wide) * Math.sin(off) + rim * Math.cos(off);
    return [side * (l[1] - 3.5 + out), e.y + down + back * 0.12, e.z - (back + 0.42 * e.wide) * Math.cos(off) + rim * Math.sin(off) + 4];
  };
  const cols = 30, rows = 9;
  const shell = form(cols, rows, true, STUFF.ear, 2, (i, j) => {
    const a = (side * i / cols) * 2 * Math.PI;
    return { p: at(a, 0.06 + 0.94 * j / (rows - 1)), along: [1, 0], u: j / (rows - 1), v: Math.sin(a) };
  });
  const curve = (from: number, to: number, r: (t: number) => number): P3[] => Array.from({ length: 14 }, (_, i) => { const t = i / 13; return at(mix(from, to, t), r(t)); });
  return { shell, lines: [curve(-2.7, 0.9, () => 0.7), curve(-0.9, 1.5, (t) => 0.42 - 0.1 * Math.sin(Math.PI * t))] };
}
