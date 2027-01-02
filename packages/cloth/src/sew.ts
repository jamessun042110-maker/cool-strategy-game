/**
 * The stitcher. An outline and a thread go in, a numbered list of stitches comes out, in the order in which a hand would make them.
 * Everything in the game that looks like a picture is made here, so it all looks as if one person had sewn it.
 * All lengths are CSS pixels at zoom 1. A larger zoom enlarges the stitches and never adds any.
 */
import type { Motif } from '@holds/contracts';
import { about, hand } from './chance.ts';
import { around, box, corners, long, parse, spans, walk, type Outline, type Point } from './path.ts';
import { isThread, palette, shade } from './palette.ts';

export interface Stitch {
  x1: number; y1: number; x2: number; y2: number;
  /** How far its middle lies off the straight line, positive to the right of the direction of sewing. */
  bend?: number;
  /** A loop this wide instead of a straight stitch: the link of a chain. */
  loop?: number;
  /** Width of the thread. */
  w: number;
  /** A colour from the palette, or one made from it with `shade` or `fade`. */
  thread: string;
  /** How much darker the stroke under it is, in per cent. Missing: 130, a deep furrow round every thread. */
  shade?: number;
}
/** An outline as SVG path text, as points, or cut already. Points are closed for a filling and open for a line, so end them where they began if the line is to close. */
export type Shape = string | readonly Point[] | readonly Outline[];

const isPoints = (s: readonly Point[] | readonly Outline[]): s is readonly Point[] => Array.isArray(s[0]);
export const cut = (shape: Shape, closed: boolean): readonly Outline[] =>
  typeof shape === 'string' ? parse(shape, 3) : isPoints(shape) ? [{ points: [...shape], closed }] : shape;

/** Measures of each stitch: length, one every, width, slant in degrees, and for fillings a row every. look-sound-words.md, section 2. */
export const GAUGE = {
  stem: { length: 7, every: 4.2, w: 2.2, slant: 18 },
  rows: { length: 7, every: 4.2, w: 2.4, slant: 9, row: 2.6 },
  /** The filling of a patch on the map: longer and further apart, so that one sees which way it runs. */
  field: { length: 12, every: 8, w: 3.2, slant: 9, row: 4.2 },
  /** Level rows mean that soldiers hold the place, so they have to look level. */
  level: { length: 12, every: 8, w: 3.2, slant: 4, row: 4.2 },
  chain: { length: 8, every: 7, w: 1.4, wide: 5 },
  basting: { length: 11, gap: 9, w: 1.8, wander: 1.5 },
  satin: { length: 22, w: 1.4, row: 1.5 },
};

/** One dye is never quite even. In steps, so that a picture has few colours. */
const uneven = (thread: string, h: () => number, by = 20): string => shade(thread, Math.round(about(h, 2.4)) * by);

/** Stem stitch along a line: each stitch leans over the one before, like the strands of a rope. */
export function stem(line: Shape, w: number, thread: string, key: string, size: number = w / GAUGE.stem.w): Stitch[] {
  const h = hand(key), done: Stitch[] = [];
  const length = GAUGE.stem.length * size, every = GAUGE.stem.every * size;
  for (const o of cut(line, false)) for (const piece of corners(around(o))) {
    const whole = long(piece);
    if (whole < 0.3) continue;
    const n = whole <= length ? 1 : Math.max(2, Math.round((whole - length) / every) + 1);
    const each = Math.min(length, whole), step = n > 1 ? (whole - each) / (n - 1) : 0;
    const start = walk(piece), middle = walk(piece), stop = walk(piece);
    const lean = ((n < 3 ? 6 : GAUGE.stem.slant) * Math.PI) / 180;
    for (let i = 0; i < n; i++) {
      const a = start(i * step), m = middle(i * step + each / 2), b = stop(i * step + each);
      // Round a tight bend it lies flatter, or a small ring would grow teeth.
      const round = Math.abs(Math.atan2((m[0] - a[0]) * (b[1] - m[1]) - (m[1] - a[1]) * (b[0] - m[0]), (m[0] - a[0]) * (b[0] - m[0]) + (m[1] - a[1]) * (b[1] - m[1])));
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]) - lean * Math.max(0.2, 1 - 1.7 * round) + about(h, 0.07), half = each / 2 + about(h, 0.35 * size);
      const cx = (a[0] + b[0] + 2 * m[0]) / 4, cy = (a[1] + b[1] + 2 * m[1]) / 4;
      const dx = Math.cos(turn) * half, dy = Math.sin(turn) * half;
      done.push({ x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy, w: w * (1 + about(h, 0.1)), thread: uneven(thread, h, 14) });
    }
  }
  return done;
}

/** Rows of stem stitch side by side, every second row shifted by half a stitch. No threads run across them. `fixed`: every stitch lies where it lies whatever the outline is, so a field that grows is the old one and some more. */
export function rows(area: Shape, angle: number, thread: string, key: string, gauge: 'rows' | 'field' | 'level' = 'rows', every = 1, size = 1, fixed = false): Stitch[] {
  const g = { ...GAUGE[gauge] }, h = hand(key), done: Stitch[] = [];
  if (size !== 1) for (const k of ['length', 'every', 'w', 'row'] as const) g[k] *= size;
  const { back, outlines } = turned(cut(area, true), angle);
  if (outlines.length === 0) return done;
  const { top, bottom } = box(outlines), lean = Math.tan((g.slant * Math.PI) / 180), step = g.row * every, first = fixed ? Math.ceil(top / step) : 0;
  let odd = fixed && first % 2 !== 0;
  for (let v = fixed ? first * step : top + g.row * 0.55; v < bottom; v += g.row * every, odd = !odd) for (const [left, right] of spans(outlines, v)) {
    const room = right - left;
    if (room < g.w * 0.8) continue;
    if (fixed) {
      const n = Math.round(v / step), steady = hand(`${key} ${n}`), drift = about(steady, g.row * 0.13), wave = steady() * 6.3, off = odd ? g.every / 2 : 0;
      for (let m = Math.floor((left - off - g.length) / g.every) + 1; m * g.every + off < right; m++) {
        const q = hand(`${key} ${n} ${m}`), u = m * g.every + off, a = Math.max(left + 0.4, u), b = Math.min(right - 0.4, u + g.length + about(q, 1));
        if (b - a < g.length * 0.3 && room > g.length * 0.6) continue;
        const y = v + drift + Math.sin(wave + u / 23) * g.row * 0.12, rise = ((b - a) / 2) * lean * (1 + about(q, 0.4)), [x1, y1] = back(a, y + rise), [x2, y2] = back(b, y - rise);
        done.push({ x1, y1, x2, y2, bend: about(q, 0.35), w: g.w * (1 + about(q, 0.1)), thread: uneven(thread, q) });
      }
      continue;
    }
    // A slow drift, because nobody sews a ruler.
    const drift = about(h, g.row * 0.13), wave = h() * 6.3;
    let u = left - (odd ? g.every / 2 : 0) - h() * g.every * 0.35;
    for (; u < right; u += g.every) {
      const a = Math.max(left + 0.4 + h() * 0.9, u), b = Math.min(right - 0.4 - h() * 0.9, u + g.length + about(h, 1));
      if (b - a < g.length * 0.3 && room > g.length * 0.6) continue;
      const y = v + drift + Math.sin(wave + u / 23) * g.row * 0.12, rise = ((b - a) / 2) * lean * (1 + about(h, 0.4));
      const [x1, y1] = back(a, y + rise), [x2, y2] = back(b, y - rise);
      done.push({ x1, y1, x2, y2, bend: about(h, 0.35), w: g.w * (1 + about(h, 0.1)), thread: uneven(thread, h) });
    }
  }
  return done;
}

/** Long flat stitches side by side, for faces, hair and small shapes. A wide place takes several, their ends never in one line. */
export function satin(area: Shape, angle: number, thread: string, key: string, w: number = GAUGE.satin.w, every = 1): Stitch[] {
  const h = hand(key), done: Stitch[] = [];
  const { back, outlines } = turned(cut(area, true), angle);
  if (outlines.length === 0) return done;
  const size = w / GAUGE.satin.w, { top, bottom } = box(outlines);
  for (let v = top + w * 0.5; v < bottom; v += GAUGE.satin.row * size * every) for (const [left, right] of spans(outlines, v)) {
    const room = right - left;
    if (room < 0.8) continue;
    const n = Math.ceil(room / (GAUGE.satin.length * size)), each = room / n;
    let a = left;
    for (let i = 1; i <= n; i++) {
      const b = i === n ? right : left + each * i + about(h, each * 0.4);
      const [x1, y1] = back(a - (i > 1 ? 1 : 0), v), [x2, y2] = back(b, v + about(h, 0.3));
      done.push({ x1, y1, x2, y2, bend: about(h, 0.4), w: w * (1 + about(h, 0.12)), thread: uneven(thread, h, 12) });
      a = b;
    }
  }
  return done;
}

/** A row of loops, each caught in the next: the edge of what is certain. */
export function chain(line: Shape, thread: string, key: string, size = 1): Stitch[] {
  const h = hand(key), g = GAUGE.chain, done: Stitch[] = [];
  for (const o of cut(line, false)) {
    const track = around(o), whole = long(track), n = Math.max(2, Math.round(whole / (g.every * size))), step = whole / n;
    const start = walk(track), stop = walk(track);
    for (let i = 0; i < n; i++) {
      const a = start(i * step), b = stop(Math.min(whole, (i + g.length / g.every) * step));
      done.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], loop: g.wide * size * (1 + about(h, 0.12)), w: g.w * size, thread: uneven(thread, h, 14) });
    }
  }
  return done;
}

/** Long loose stitches with cloth between them, for what somebody only says. */
export function basting(line: Shape, thread: string, key: string, size = 1): Stitch[] {
  const h = hand(key), g = GAUGE.basting, done: Stitch[] = [];
  for (const o of cut(line, false)) {
    const track = around(o), whole = long(track), n = Math.max(1, Math.round(whole / ((g.length + g.gap) * size)));
    const step = whole / n, each = Math.min(g.length * size, step * 0.62), start = walk(track), stop = walk(track);
    for (let i = 0; i < n; i++) {
      const from = i * step + h() * g.gap * size * 0.3, a = start(from), b = stop(from + each * (0.85 + h() * 0.3));
      const off = () => about(h, g.wander * size);
      done.push({ x1: a[0] + off(), y1: a[1] + off(), x2: b[0] + off(), y2: b[1] + off(), bend: about(h, 1.2 * size), w: g.w * size, thread });
    }
  }
  return done;
}

/** Outlines in a frame turned so that rows run level in it, and the way back. */
function turned(outlines: readonly Outline[], angle: number) {
  const t = angle === -1 ? along(outlines) : (angle * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const to = ([x, y]: Point): Point => [x * c + y * s, y * c - x * s];
  return {
    back: (u: number, v: number): Point => [u * c - v * s, u * s + v * c],
    outlines: outlines.filter((o) => o.points.length > 2).map((o) => ({ points: o.points.map(to), closed: true })),
  };
}
/** The direction in which a shape is longest, in radians. */
function along(outlines: readonly Outline[]): number {
  const all = outlines.flatMap((o) => o.points), n = all.length;
  const mx = all.reduce((sum, p) => sum + p[0], 0) / n, my = all.reduce((sum, p) => sum + p[1], 0) / n;
  let xx = 0, yy = 0, xy = 0;
  for (const [x, y] of all) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
  return Math.atan2(2 * xy, xx - yy) / 2;
}

// ------------------------------------------------------------------ whole motifs

/** The threads a motif leaves open: a colour, or the name of a thread. */
export type Role = 'owner' | 'mark' | 'skin' | 'hair' | 'cloth-a' | 'cloth-b';
export type Roles = Partial<Record<Role, string>>;
export interface Placement {
  /** Where the middle of its box lies, and how wide the box is. */
  x: number; y: number; size: number;
  /** Degrees clockwise. */
  turn?: number;
  mirrored?: boolean;
  /** The angle for strokes that say −2. */
  angle?: number;
  /** Finer or coarser yarn than usual, 1 is usual. Small things on the map are sewn with 0.6. */
  yarn?: number;
  /** Loose: everything in basting and only half of the filling, because somebody only says so. */
  loose?: boolean;
}

export const colour = (name: string, roles: Roles = {}): string => {
  const asked = roles[name as Role] ?? name;
  if (asked.startsWith('#')) return asked;
  if (isThread(asked)) return palette[asked];
  throw new Error(`"${name}" is neither a thread of the palette nor a role that was given`);
};

/** Puts a point of the box of 1000 where the motif stands. */
export function place(p: Placement): (at: Point) => Point {
  const t = ((p.turn ?? 0) * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), k = p.size / 1000;
  return ([x, y]) => {
    const u = (x - 500) * k * (p.mirrored ? -1 : 1), v = (y - 500) * k;
    return [p.x + u * c - v * s, p.y + u * s + v * c];
  };
}

/** Sews a motif: a numbered list of stitches. The same key always gives the same list. */
export function sew(motif: Motif, p: Placement, roles: Roles, key: string): Stitch[] {
  const put = place(p), unit = 1000 / p.size, yarn = p.yarn ?? 1;
  return motif.strokes.flatMap((stroke, i) => {
    const shape = parse(stroke.path, 3 * unit * yarn).map((o) => ({ points: o.points.map(put), closed: o.closed }));
    const thread = colour(stroke.thread, roles), name = `${key}/${motif.id}/${i}`;
    const lies = stroke.angle === -2 ? p.angle ?? 0 : stroke.angle;
    const angle = lies === -1 ? -1 : (p.mirrored ? -lies : lies) + (p.turn ?? 0);
    switch (stroke.stitch) {
      case 'rows': return rows(shape, angle, thread, name, 'rows', p.loose ? 2.2 : 1, yarn);
      case 'satin': return satin(shape, angle, thread, name, GAUGE.satin.w * yarn, p.loose ? 3 : 1);
      case 'chain': return p.loose ? basting(shape, thread, name, yarn) : chain(shape, thread, name, yarn);
      case 'basting': return basting(shape, thread, name, yarn);
      case 'stem': return p.loose ? basting(shape, thread, name, 0.6 * yarn) : stem(shape, GAUGE.stem.w * yarn, thread, name);
    }
  });
}
