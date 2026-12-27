/** From what can be seen to thread: outlines, felt under them, and satin that follows the form. Nothing here touches a canvas. */
import type { Stitch } from '@holds/cloth';
import type { Seen } from './solid.ts';

export type XY = [number, number];

/** Same numbers for the same key, for ever. */
export function chance(...key: (string | number)[]): () => number {
  let h = 2166136261;
  for (const c of key.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The edge of an area, walked with the inside on the right. `beyond` is the point of the view on its other side, -1 at the rim of the picture. */
export interface Edge { label: number; points: XY[]; beyond: number[]; within: number[] }

/** The edges of all areas at once. `label` says what a point belongs to, 0 is nothing. `rows`: outside of these there is nothing. */
/** Room for the steps, kept from one call to the next. Between two calls `lead` holds nothing but -1, and `used` nothing but 0. */
let lead = new Int32Array(0), over = new Int32Array(0), under = new Int32Array(0), used = new Uint8Array(0);
export function edges(s: Seen, label: Uint8Array, [y0, y1]: readonly [number, number] = [0, s.h]): Edge[] {
  const { w, h, grain } = s, wide = w + 1, first0 = y0 * wide * 4;
  // At a corner of the raster up to four steps begin, one for each point round it: where they lead, and the points on both sides.
  const size = wide * (y1 - y0 + 1) * 4, starts: number[] = [], found: Edge[] = [];
  if (lead.length < size) { lead = new Int32Array(size).fill(-1); over = new Int32Array(size); under = new Int32Array(size); used = new Uint8Array(size); }
  const to = lead;
  const add = (from: number, next: number, beyond: number, within: number): void => {
    let k = from * 4 - first0;
    while (to[k] !== -1) k++;
    to[k] = next; over[k] = beyond; under[k] = within;
    starts.push(k);
  };
  for (let y = y0, m = y0 * w; y < y1; y++) for (let x = 0; x < w; x++, m++) {
    const l = label[m]!;
    if (l === 0) continue;
    const c = y * wide + x;
    if (y === 0 || label[m - w] !== l) add(c, c + 1, y === 0 ? -1 : m - w, m);
    if (x === w - 1 || label[m + 1] !== l) add(c + 1, c + wide + 1, x === w - 1 ? -1 : m + 1, m);
    if (y === h - 1 || label[m + w] !== l) add(c + wide + 1, c + wide, y === h - 1 ? -1 : m + w, m);
    if (x === 0 || label[m - 1] !== l) add(c + wide, c, x === 0 ? -1 : m - 1, m);
  }
  for (const first of starts) {
    if (used[first]) continue;
    const l = label[under[first]!]!, start = (first + first0) >> 2, e: Edge = { label: l, points: [], beyond: [], within: [] };
    for (let k = first; k >= 0;) {
      used[k] = 1;
      const at = (k + first0) >> 2, next = to[k]!;
      e.points.push([(at % wide) / grain, Math.floor(at / wide) / grain]);
      e.beyond.push(over[k]!);
      e.within.push(under[k]!);
      k = -1;
      if (next !== start) for (let i = next * 4 - first0, e4 = i + 4; i < e4 && to[i] !== -1; i++) if (!used[i] && label[under[i]!] === l) { k = i; break; }
    }
    if (e.points.length >= 4) found.push(e);
  }
  for (const k of starts) { to[k] = -1; used[k] = 0; }
  return found;
}

/** Takes the steps out of an edge. `reach` in pixels to each side. */
export function smooth(points: readonly XY[], reach: number, closed: boolean): XY[] {
  const n = points.length, r = Math.max(1, Math.round(reach));
  return points.map((_, i) => {
    let x = 0, y = 0, k = 0;
    const span = closed ? r : Math.min(r, i, n - 1 - i);
    for (let d = -span; d <= span; d++) {
      const p = points[closed ? (i + d + n * r) % n : i + d]!, weight = span + 1 - Math.abs(d);
      x += p[0] * weight; y += p[1] * weight; k += weight;
    }
    return [x / k, y / k];
  });
}

/** Cuts a line where `keep` says no, and gives the pieces that are long enough. */
export function pieces(points: readonly XY[], keep: (i: number) => boolean, closed: boolean, least: number): XY[][] {
  const n = points.length, found: XY[][] = [];
  let from = 0;
  if (closed) { while (from < n && keep(from)) from++; if (from === n) return [[...points, points[0]!]]; }
  let now: XY[] = [];
  const end = (): void => { if (length(now) >= least) found.push(now); now = []; };
  for (let k = 0; k < n; k++) { const i = (from + k) % n; if (keep(i)) now.push(points[i]!); else end(); }
  end();
  return found;
}
export const length = (p: readonly XY[]): number => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]); return l; };

/** The same line with its points `every` pixels apart. */
export function even(p: readonly XY[], every: number): XY[] {
  if (p.length < 2) return [...p];
  const n = Math.max(1, Math.round(length(p) / every)), gap = length(p) / n, found: XY[] = [p[0]!];
  let left = gap;
  for (let i = 1; i < p.length; i++) {
    let [x, y] = p[i - 1]!;
    const [bx, by] = p[i]!;
    for (let l = Math.hypot(bx - x, by - y); l >= left && found.length < n; l = Math.hypot(bx - x, by - y)) {
      x += ((bx - x) * left) / l; y += ((by - y) * left) / l;
      found.push([x, y]);
      left = gap;
    }
    left -= Math.hypot(bx - x, by - y);
  }
  found.push(p.at(-1)!);
  return found;
}

/** Stem stitch: short strokes that each begin beside the last one. `w` may change along the line. */
export function stem(line: readonly XY[], w: number | ((t: number) => number), thread: string): Stitch[] {
  const total = length(line);
  if (total < 1) return [];
  const step = 3.1, p = even(line, step), found: Stitch[] = [];
  const wide = typeof w === 'number' ? () => w : w;
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i]!, b = p[Math.min(p.length - 1, i + 2)]!, t = (i + 1) / p.length, off = wide(t) * 0.22;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    const c = p[i + 1]!, bend = (c[0] - (a[0] + b[0]) / 2) * nx + (c[1] - (a[1] + b[1]) / 2) * ny;
    found.push({ x1: a[0] - nx * off, y1: a[1] - ny * off, x2: b[0] + nx * off, y2: b[1] + ny * off, bend, w: wide(t), thread });
  }
  return found;
}

/** How an area is filled: length and width of a thread, and how far it is to the next. */
export interface Lay { long: number; w: number; gap: number; /** How much darker the stroke under a thread is, if not as dark as everywhere. */ shade?: number }
export interface Laying {
  /** Which area a point belongs to. Thread never crosses from one into another. 0: no thread here. */
  area: Uint8Array;
  how(area: number): Lay;
  thread(m: number, roll: number): string | null;
  key: string;
  /** Which form an area is part of. A thread takes room from its own form alone, so a blink moves no thread of a coat. */
  form(area: number): number;
  /** The narrowest gap there can be, seen or not. */
  least: number;
  /** Direction, if it is not that of the form. */
  way?(m: number): XY | null;
}

/** Satin over every area. Threads lie side by side, follow the form, and begin and end at uneven places. */
export function satin(s: Seen, l: Laying): Stitch[] {
  const lays = new Map<number, Lay>();
  // A plain count of the numbers in use. A Set would ask the iterator once for every point of the view.
  const used = new Uint8Array(256);
  for (let m = 0; m < l.area.length; m++) used[l.area[m]!] = 1;
  for (let a = 1; a < 256; a++) if (used[a]) lays.set(a, l.how(a));
  if (lays.size === 0) return [];
  const { least } = l, { grain, w: sw, h: sh } = s, { area } = l;
  const fine = Math.max(2, Math.ceil(2.3 / least)), W = Math.ceil((sw / grain) * fine), H = Math.ceil((sh / grain) * fine);
  const taken = new Uint8Array(W * H), start = Math.floor(chance(l.key)() * 4294967296), found: Stitch[] = [];
  // Every place has chances of its own, whatever happened before it.
  let h = 0;
  const roll = (): number => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const at = (x: number, y: number): number => {
    const i = Math.floor(x * grain), j = Math.floor(y * grain);
    return i < 0 || j < 0 || i >= sw || j >= sh ? -1 : j * sw + i;
  };
  // The form that lies at each point of the finer grid in which room is taken.
  const owner = new Uint8Array(W * H), forms = Uint8Array.from({ length: 256 }, (_, a) => (a === 0 ? 0 : l.form(a)));
  for (let j = 0, c = 0; j < H; j++) { const row = Math.min(sh - 1, Math.floor(((j + 0.5) / fine) * grain)) * sw; for (let i = 0; i < W; i++, c++) owner[c] = forms[area[row + Math.min(sw - 1, Math.floor(((i + 0.5) / fine) * grain))]!]!; }
  const free = (x: number, y: number): boolean => {
    const i = Math.floor(x * fine), j = Math.floor(y * fine);
    return i >= 0 && j >= 0 && i < W && j < H && taken[j * W + i] === 0;
  };
  const take = (x: number, y: number, r: number, own: number): void => {
    const cx = x * fine, cy = y * fine, r2 = r * r, x1 = Math.min(W - 1, Math.floor(cx + r)), y1 = Math.min(H - 1, Math.floor(cy + r));
    const x0 = Math.max(0, Math.floor(cx - r));
    for (let j = Math.max(0, Math.floor(cy - r)); j <= y1; j++) {
      // A row of a disc has no gaps: look for its two ends only, and fill what lies between.
      const dy = (j + 0.5 - cy) * (j + 0.5 - cy), row = j * W;
      if (dy >= r2) continue;
      let i = x0, e = x1;
      while (i <= e && (i + 0.5 - cx) * (i + 0.5 - cx) + dy >= r2) i++;
      while (e > i && (e + 0.5 - cx) * (e + 0.5 - cx) + dy >= r2) e--;
      for (; i <= e; i++) if (owner[row + i] === own) taken[row + i] = 1;
    }
  };
  const path = new Float32Array(400);
  const stride = 0.9;
  let dirX = 0, dirY = 0;
  const way = (m: number): boolean => {
    const d = l.way?.(m);
    dirX = d ? d[0] : s.dx[m]!; dirY = d ? d[1] : s.dy[m]!;
    const n = Math.sqrt(dirX * dirX + dirY * dirY);
    if (n < 1e-3) return false;
    dirX /= n; dirY /= n;
    return true;
  };
  /** Walks along the thread and writes points into `path` from `from` on. Gives how many. */
  const walk = (x: number, y: number, m: number, sign: number, most: number, from: number): number => {
    if (!way(m)) return 0;
    let dx = dirX * sign, dy = dirY * sign, n = 0;
    for (let gone = 0; gone < most && from + n * 2 < 398; gone += stride) {
      const nx = x + dx * stride, ny = y + dy * stride, k = at(nx, ny);
      if (k < 0 || area[k] !== area[m] || !free(nx, ny) || !way(k)) break;
      if (dirX * dx + dirY * dy < 0) { dx = -dirX; dy = -dirY; } else { dx = dirX; dy = dirY; }
      x = nx; y = ny;
      path[from + n * 2] = x; path[from + n * 2 + 1] = y;
      n++;
    }
    return n;
  };
  const every = least * 0.68;
  for (let j = 0; j * every < H / fine; j++) for (let i = 0; i * every < W / fine; i++) {
    h = start ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663);
    const x = (i + roll()) * every, y = (j + roll()) * every, m = at(x, y);
    if (m < 0 || area[m] === 0 || !free(x, y)) continue;
    const { long, w, gap, shade: under } = lays.get(area[m]!)!, soft = under === undefined ? null : { shade: under }, r = gap * 0.86 * fine, own = forms[area[m]!]!;
    const most = long * (0.55 + 0.9 * roll()), ahead = roll() * most, back = walk(x, y, m, -1, ahead, 0), on = walk(x, y, m, 1, most - ahead, back * 2), n = back + on;
    // `path` holds first the way back, then the way on. A point of the whole thread, counted from its beginning:
    const px = (k: number): number => (k < back ? path[(back - 1 - k) * 2]! : k === back ? x : path[(k - 1) * 2]!);
    const py = (k: number): number => (k < back ? path[(back - 1 - k) * 2 + 1]! : k === back ? y : path[(k - 1) * 2 + 1]!);
    for (let k = 0; k <= n; k++) take(px(k), py(k), r, own);
    const x1 = px(0), y1 = py(0), x2 = px(n), y2 = py(n), mx = px(n >> 1), my = py(n >> 1), thread = l.thread(Math.max(0, at(mx, my)), roll());
    if (!thread) continue;
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 0.9) { found.push({ x1: x - 0.6, y1: y, x2: x + 0.6, y2: y, w, thread, ...soft }); continue; }
    const bend = ((mx - (x1 + x2) / 2) * -(y2 - y1) + (my - (y1 + y2) / 2) * (x2 - x1)) / len;
    found.push({ x1, y1, x2, y2, bend, w, thread, ...soft });
  }
  return found;
}
