/**
 * How far a point lies from a border, worked out on a grid of page pixels. Everything a border needs comes from that one number: the two lines of the
 * seam at the same distance all the way round, the band of strong colour along its inside, and the calm middle where the names lie.
 * It does not matter how crooked the land is, or whether two lands meet in a point.
 */
import { spans, type Outline, type Point } from './path.ts';

/** Cells of `cell` px. The first lies with its corner at `left`, `top`. */
export interface Grid { left: number; top: number; cell: number; w: number; h: number }
export const gridOver = (box: { left: number; top: number; right: number; bottom: number }, cell = 2): Grid =>
  ({ left: box.left, top: box.top, cell, w: Math.ceil((box.right - box.left) / cell), h: Math.ceil((box.bottom - box.top) / cell) });

/** Which area each cell lies in. −1 where nobody said anything. */
export function label(grid: Grid, areas: readonly (readonly Outline[])[]): Int16Array {
  const all = new Int16Array(grid.w * grid.h).fill(-1);
  areas.forEach((outlines, n) => {
    let top = Infinity, bottom = -Infinity;
    for (const { points } of outlines) for (const [, y] of points) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const from = Math.max(0, Math.floor((top - grid.top) / grid.cell)), to = Math.min(grid.h - 1, Math.ceil((bottom - grid.top) / grid.cell));
    for (let j = from; j <= to; j++) for (const [a, b] of spans(outlines, grid.top + (j + 0.5) * grid.cell)) {
      const u = Math.max(0, Math.ceil((a - grid.left) / grid.cell - 0.5)), v = Math.min(grid.w, Math.ceil((b - grid.left) / grid.cell - 0.5));
      if (v > u) all.fill(n, j * grid.w + u, j * grid.w + v);
    }
  });
  return all;
}

const FAR = 1e12;
/**
 * For each cell of `inside` how far it is to the nearest one that is not, in px, and 0 outside. After Felzenszwalb and Huttenlocher.
 * Past the rim of the grid nothing is known, so nothing there counts as a border.
 */
export function depth(grid: Grid, inside: (cell: number) => boolean): Float32Array {
  const { w, h, cell } = grid, done = new Float32Array(w * h);
  // Only the box round the area is worked out, and one cell more on each side.
  let left = w, right = -1, top = h, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(y * w + x)) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = y; }
  if (right < 0) return done;
  left = Math.max(0, left - 1); right = Math.min(w - 1, right + 1); top = Math.max(0, top - 1); bottom = Math.min(h - 1, bottom + 1);
  const wide = right - left + 1, high = bottom - top + 1, all = new Float64Array(wide * high), n = Math.max(wide, high), f = new Float64Array(n), at = new Int32Array(n), edge = new Float64Array(n + 1);
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) all[y * wide + x] = inside((y + top) * w + x + left) ? FAR : 0;
  const pass = (start: number, step: number, size: number): void => {
    for (let q = 0; q < size; q++) f[q] = all[start + q * step]!;
    let k = 0;
    at[0] = 0; edge[0] = -FAR; edge[1] = FAR;
    for (let q = 1; q < size; q++) {
      let s = 0;
      do { const p = at[k]!; s = (f[q]! + q * q - f[p]! - p * p) / (2 * q - 2 * p); } while (s <= edge[k]! && --k >= 0);
      k++;
      at[k] = q; edge[k] = s; edge[k + 1] = FAR;
    }
    k = 0;
    for (let q = 0; q < size; q++) { while (edge[k + 1]! < q) k++; const d = q - at[k]!; all[start + q * step] = d * d + f[at[k]!]!; }
  };
  for (let x = 0; x < wide; x++) pass(x, wide, high);
  for (let y = 0; y < high; y++) pass(y * wide, 1, wide);
  // The border runs between two cells, half a cell before the first that lies outside.
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) { const v = all[y * wide + x]!; if (v > 0) done[(y + top) * w + x + left] = Math.max(0.01, (Math.sqrt(v) - 0.5) * cell); }
  return done;
}

/** The lines on which a field has the value `level`, closed round whatever is higher. What touches the rim of the grid is closed along it. */
export function contours(grid: Grid, field: Float32Array, level: number): Point[][] {
  const { w, h, cell, left, top } = grid, v = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : field[y * w + x]!);
  // Each crossing has a number of its own: even for one on a level side, odd for one on an upright side.
  const next = new Map<number, number>(), point = (id: number): Point => {
    const upright = id & 1, n = id >> 1, x = (n % (w + 2)) - 1, y = Math.floor(n / (w + 2)) - 1, a = v(x, y), b = upright ? v(x, y + 1) : v(x + 1, y), t = (level - a) / (b - a);
    return [left + (x + 0.5 + (upright ? 0 : t)) * cell, top + (y + 0.5 + (upright ? t : 0)) * cell];
  };
  const id = (x: number, y: number, upright: 0 | 1): number => (((y + 1) * (w + 2) + x + 1) << 1) | upright;
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const a = v(x, y) > level, b = v(x + 1, y) > level, c = v(x + 1, y + 1) > level, d = v(x, y + 1) > level, n = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (n === 0 || n === 15) continue;
    const N = id(x, y, 0), E = id(x + 1, y, 1), S = id(x, y + 1, 0), W = id(x, y, 1);
    // What is higher lies to the right of the way, so an area runs clockwise on the page.
    const go: [number, number][] = ({ 1: [[N, W]], 2: [[E, N]], 3: [[E, W]], 4: [[S, E]], 5: [[N, W], [S, E]], 6: [[S, N]], 7: [[S, W]], 8: [[W, S]], 9: [[N, S]], 10: [[E, N], [W, S]], 11: [[E, S]], 12: [[W, E]], 13: [[N, E]], 14: [[W, N]] } as Record<number, [number, number][]>)[n]!;
    for (const [from, to] of go) next.set(from, to);
  }
  const done: Point[][] = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const line: Point[] = [];
    for (let at: number | undefined = start; at !== undefined && next.has(at); ) { line.push(point(at)); const to: number = next.get(at)!; next.delete(at); at = to; }
    if (line.length > 3) done.push(line);
  }
  return done;
}

/** The same closed line without the steps of the grid: each point moves towards the middle of its neighbours, and then it is thinned to about `step` px. */
export function smooth(line: readonly Point[], rounds = 3, every = 3): Point[] {
  let now = [...line];
  for (let r = 0; r < rounds; r++) now = now.map(([x, y], i): Point => { const a = now[(i - 1 + now.length) % now.length]!, b = now[(i + 1) % now.length]!; return [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * y + b[1]) / 4]; });
  return now.length < every * 3 ? now : now.filter((_, i) => i % every === 0);
}
export const outline = (points: readonly Point[]): Outline => ({ points: [...points], closed: true });
