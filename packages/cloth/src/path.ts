/** Outlines: SVG path text becomes lists of points, and everything the needle needs to know about a list of points. */

export type Point = readonly [number, number];
export interface Outline { points: Point[]; closed: boolean }

const COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Reads M L H V C S Q T A Z in capital and small letters. Curves are cut into pieces of about `step` units. */
export function parse(path: string, step: number): Outline[] {
  const found: Outline[] = [];
  let now: Point[] = [], x = 0, y = 0, fromX = 0, fromY = 0, backX = 0, backY = 0, before = '';
  const end = (closed: boolean) => {
    if (now.length > 1) found.push({ points: closed ? open(now) : now, closed });
    now = [];
  };
  const curve = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    const [x0, y0] = [x, y];
    if (now.length === 0) now.push([x, y]);
    const size = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
    const n = Math.min(64, Math.max(2, Math.ceil(size / step)));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      now.push([a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3]);
    }
    [backX, backY, x, y] = [x2, y2, x3, y3];
  };
  for (const [, letter, rest] of path.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    const kind = letter!.toUpperCase(), small = letter !== kind, count = COUNT[kind]!;
    const n = (rest!.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (count === 0 ? n.length > 0 : n.length === 0 || n.length % count !== 0) throw new Error(`"${letter}${rest}" in the path "${path}" has ${n.length} numbers`);
    for (let i = 0; i === 0 || i < n.length; i += Math.max(1, count)) {
      const [dx, dy] = small ? [x, y] : [0, 0];
      const at = (k: number): Point => [n[i + k]! + dx, n[i + k + 1]! + dy];
      if (kind === 'Z') {
        end(true);
        [x, y] = [fromX, fromY];
      } else if (kind === 'M' && i === 0) {
        end(false);
        [x, y] = at(0);
        [fromX, fromY] = [x, y];
      } else if (kind === 'C') curve(...at(0), ...at(2), ...at(4));
      else if (kind === 'S') curve(...(/[CS]/.test(before) ? [2 * x - backX, 2 * y - backY] as const : [x, y] as const), ...at(0), ...at(2));
      else if (kind === 'Q' || kind === 'T') {
        const [qx, qy] = kind === 'Q' ? at(0) : /[QT]/.test(before) ? [2 * x - backX, 2 * y - backY] : [x, y];
        const [tx, ty] = at(kind === 'Q' ? 2 : 0);
        curve(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), tx + (2 / 3) * (qx - tx), ty + (2 / 3) * (qy - ty), tx, ty);
        [backX, backY] = [qx, qy];
      } else if (kind === 'A') {
        for (const c of arc([x, y], n[i]!, n[i + 1]!, n[i + 2]!, n[i + 3] !== 0, n[i + 4] !== 0, at(5))) curve(...c);
        [x, y] = at(5);
      } else {
        [x, y] = kind === 'H' ? [n[i]! + dx, y] : kind === 'V' ? [x, n[i]! + dy] : at(0);
      }
      if (kind !== 'Z') {
        if (now.length === 0) now.push([fromX, fromY]);
        const last = now[now.length - 1]!;
        if (last[0] !== x || last[1] !== y) now.push([x, y]);
      }
      before = kind;
    }
  }
  end(false);
  return found;
}
/** Without the last point if it lies on the first. */
const open = (points: Point[]): Point[] => {
  const [a, z] = [points[0]!, points[points.length - 1]!];
  return points.length > 2 && Math.hypot(a[0] - z[0], a[1] - z[1]) < 0.01 ? points.slice(0, -1) : points;
};
type Curve = [number, number, number, number, number, number];
/** An arc of an ellipse as curves, after the notes on arcs in the SVG standard. */
function arc([x1, y1]: Point, rx: number, ry: number, turn: number, large: boolean, sweep: boolean, [x2, y2]: Point): Curve[] {
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return [[x1, y1, x2, y2, x2, y2]];
  const c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180);
  const hx = (x1 - x2) / 2, hy = (y1 - y2) / 2, px = c * hx + s * hy, py = c * hy - s * hx;
  const grow = Math.max(1, Math.hypot(px / rx, py / ry)), a = Math.abs(rx) * grow, b = Math.abs(ry) * grow;
  const under = a * a * py * py + b * b * px * px;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (a * a * b * b - under) / under));
  const mx = (k * a * py) / b, my = (-k * b * px) / a;
  const from = Math.atan2((py - my) / b, (px - mx) / a);
  let by = Math.atan2((-py - my) / b, (-px - mx) / a) - from;
  if (sweep && by < 0) by += 2 * Math.PI;
  if (!sweep && by > 0) by -= 2 * Math.PI;
  const n = Math.ceil(Math.abs(by) / (Math.PI / 2) - 0.001), t = (4 / 3) * Math.tan(by / n / 4);
  const at = (u: number, v: number): Point => [c * a * u - s * b * v + c * mx - s * my + (x1 + x2) / 2, s * a * u + c * b * v + s * mx + c * my + (y1 + y2) / 2];
  return Array.from({ length: n }, (_, i) => {
    const p = from + (by * i) / n, q = p + by / n;
    return [...at(Math.cos(p) - t * Math.sin(p), Math.sin(p) + t * Math.cos(p)), ...at(Math.cos(q) + t * Math.sin(q), Math.sin(q) - t * Math.cos(q)), ...at(Math.cos(q), Math.sin(q))];
  });
}

/** A short text that is another one as soon as any of the points has moved. */
export function print(...lines: readonly (readonly Point[])[]): string {
  let a = 0x811c9dc5, n = 0;
  for (const line of lines) { for (const [x, y] of line) { a = Math.imul(a ^ Math.round(x * 4096), 0x01000193); a = Math.imul(a ^ Math.round(y * 4096), 0x01000193); a ^= a >>> 15; n++; } a = Math.imul(a ^ 0x5bd1, 0x01000193); }
  return `${n}.${(a >>> 0).toString(36)}`;
}
export const far = (a: Point, b: Point): number => { const x = a[0] - b[0], y = a[1] - b[1]; return Math.sqrt(x * x + y * y); };
/** The points of an outline with the first repeated at the end if it is closed. */
export const around = ({ points, closed }: Outline): readonly Point[] => (closed ? [...points, points[0]!] : points);

/** Cuts a line where it turns sharply, so that a needle goes down at every corner. */
export function corners(line: readonly Point[], least = 0.9): Point[][] {
  const pieces: Point[][] = [[line[0]!]];
  for (let i = 1; i < line.length; i++) {
    const p = line[i]!, last = pieces[pieces.length - 1]!, next = line[i + 1];
    last.push(p);
    if (!next) break;
    const before = line[i - 1]!;
    let turn = Math.atan2(next[1] - p[1], next[0] - p[0]) - Math.atan2(p[1] - before[1], p[0] - before[0]);
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    if (Math.abs(turn) > least) pieces.push([p]);
  }
  return pieces;
}
export const long = (line: readonly Point[]): number => line.reduce((sum, p, i) => (i === 0 ? 0 : sum + far(line[i - 1]!, p)), 0);

/** Walks along a line: gives the point at each distance asked for, which must not go backwards. */
export function walk(line: readonly Point[]): (distance: number) => Point {
  let i = 1, gone = 0;
  return (distance) => {
    while (i < line.length - 1 && gone + far(line[i - 1]!, line[i]!) < distance) gone += far(line[i - 1]!, line[i++]!);
    const a = line[i - 1]!, b = line[i] ?? a, size = far(a, b);
    const t = size === 0 ? 0 : (distance - gone) / size;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
}
/** Where level lines cross the outlines: for each height the pairs of x between which one is inside. Holes stay holes. */
export function spans(outlines: readonly Outline[], y: number): [number, number][] {
  const at: number[] = [];
  for (const { points } of outlines) for (let i = 0; i < points.length; i++) {
    const a = points[i]!, b = points[(i + 1) % points.length]!;
    if (a[1] <= y !== b[1] <= y) at.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
  }
  at.sort((a, b) => a - b);
  return Array.from({ length: at.length >> 1 }, (_, i) => [at[2 * i]!, at[2 * i + 1]!]);
}
export function box(outlines: readonly Outline[]): { left: number; top: number; right: number; bottom: number } {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const { points } of outlines) for (const [x, y] of points) {
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  return { left, top, right, bottom };
}

const beyond = (a: Point, b: Point, q: Point): number => Math.sign((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]));
/** Whether a line runs between two points. */
export const parts = (line: readonly Point[], a: Point, b: Point): boolean => line.some((q, i) => { const o = line[i + 1]; return o !== undefined && beyond(a, b, q) !== beyond(a, b, o) && beyond(q, o, a) !== beyond(q, o, b); });
