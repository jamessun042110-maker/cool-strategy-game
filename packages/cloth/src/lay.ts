/**
 * Where everything lies on the cloth. Only shapes, no thread and no canvas. One map unit is one CSS pixel at zoom 1.
 * It is worked out from the places and roads the leader knows, so a road nobody has mentioned leaves no gap that gives it away.
 */
import type { KnownPlace, Place, Road, RoadId, View } from '@holds/contracts';
import { about, hand, hash } from './chance.ts';
import { far, long, walk, type Point } from './path.ts';

export interface Box { left: number; top: number; right: number; bottom: number }
/** The whole piece of cloth. The country is 1,100 by 900 (land-and-rivals.md, section 2), and the rest is hem. */
export const CLOTH: Box = { left: -60, top: -60, right: 1160, bottom: 960 };

export interface Patch { id: Place['id']; at: Point; radius: number; edge: Point[] }
export interface Way { id: RoadId; road: Road; line: Point[] }
/** A whole river, downstream, and how wide it is at each point. */
export interface Water { line: Point[]; wide: number[] }
export interface Lay { patches: Map<Place['id'], Patch>; ways: Way[]; rivers: Water[]; coast: Point[] | null }

const plus = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const unit = (a: Point): Point => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const side = (a: Point): Point => [-a[1], a[0]];

/** 40, and 6 more for each doubling above 120 households. What nobody has counted is 40. */
export const radius = (p: KnownPlace): number => {
  const n = p.households?.value ?? 0;
  return (p.kind === 'camp' ? 34 : 40) + (n > 120 ? Math.round(6 * Math.log2(n / 120)) : 0);
};

/** A line of points through `through`, leaving and arriving in the directions given, in about 4 unit steps. */
function bow(from: Point, to: Point, out: Point, into: Point): Point[] {
  const n = Math.max(2, Math.ceil(far(from, to) / 4));
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const t = i / n, a = 2 * t ** 3 - 3 * t ** 2 + 1, b = t ** 3 - 2 * t ** 2 + t, c = 3 * t ** 2 - 2 * t ** 3, d = t ** 3 - t ** 2;
    return [a * from[0] + b * out[0] + c * to[0] + d * into[0], a * from[1] + b * out[1] + c * to[1] + d * into[1]];
  });
}
/** Nobody draws a straight road. The same road always wanders the same way. */
function wander(line: Point[], key: string, by: number): Point[] {
  const h = hand(key), size = long(line), waves = [1, 2, 3].map((k) => [k * Math.PI * (0.8 + h() * 0.5), h() * 6.3, about(h, by / k)] as const);
  let gone = 0;
  return line.map((p, i) => {
    const before = line[i - 1] ?? p, next = line[i + 1] ?? p;
    gone += far(before, p);
    const t = size === 0 ? 0 : gone / size, near = Math.min(1, 4 * t, 4 * (1 - t)), still = near * near * (3 - 2 * near);
    return plus(p, side(unit(minus(next, before))), still * waves.reduce((sum, [k, from, size]) => sum + Math.sin(k * t + from) * size, 0));
  });
}

export function lay(v: Pick<View, 'places' | 'roads'>): Lay {
  const known = new Map(v.places.map((p) => [p.id, p]));
  const at = (id: Place['id']): Point => { const p = known.get(id)!; return [p.x, p.y]; };
  const roads = v.roads.filter((r) => known.has(r.a) && known.has(r.b)).sort((a, b) => (a.id < b.id ? -1 : 1));

  // The river passes beside a town and never through it. Upstream is `a`.
  const flow = roads.filter((r) => r.kind === 'river'), next = new Map(flow.map((r) => [r.a, r.b])), before = new Map(flow.map((r) => [r.b, r.a]));
  const banks = new Map<Place['id'], { at: Point; way: Point }>();
  for (const id of new Set(flow.flatMap((r) => [r.a, r.b]))) {
    const up = before.get(id), down = next.get(id), way = unit(minus(down ? at(down) : at(id), up ? at(up) : at(id)));
    // On the inner side of the bend, so that it never has to run round the town.
    const off = side(way), chord = up && down ? minus(plus(at(up), minus(at(down), at(up)), 0.5), at(id)) : [0, 0] as const, inner = chord[0] * off[0] + chord[1] * off[1];
    const sign = Math.abs(inner) > 6 ? Math.sign(inner) : hash(id) % 2 === 0 ? 1 : -1;
    banks.set(id, { at: plus(at(id), off, sign * (radius(known.get(id)!) * 0.92 + 12)), way });
  }
  const wide = (p: Point) => 9 + 7 * Math.min(1, Math.max(0, p[1] / 900));
  const lengths: Water[] = flow.map((r) => {
    const a = banks.get(r.a)!, b = banks.get(r.b)!, size = far(a.at, b.at) * 0.9;
    const line = wander(bow(a.at, b.at, plus([0, 0], a.way, size), plus([0, 0], b.way, size)), r.id, 9);
    return { line, wide: line.map(wide) };
  });
  // Where nobody has said how it goes on, it runs a little further and is lost.
  for (const [id, bank] of banks) for (const [open, sign] of [[!before.has(id), -1], [!next.has(id), 1]] as const) if (open) {
    const end = plus(plus(bank.at, bank.way, sign * 88), side(bank.way), about(hand(`${id}${sign}`), 40));
    const line = bow(bank.at, end, plus([0, 0], bank.way, sign * 80), plus([0, 0], bank.way, sign * 60));
    const less = line.map((p, i) => wide(p) * (1 - (0.6 * i) / (line.length - 1)));
    lengths.push(sign < 0 ? { line: line.reverse(), wide: less.reverse() } : { line, wide: less });
  }
  const rivers = whole(lengths);

  const ways: Way[] = roads.filter((r) => r.kind !== 'river' && r.kind !== 'coast').map((road) => {
    const a = at(road.a), b = at(road.b), d = minus(b, a);
    return { id: road.id, road, line: wander(bow(a, b, d, d), road.id, Math.min(16, 5 + long([a, b]) * 0.05)) };
  });

  const patches = new Map(v.places.map((p) => [p.id, { id: p.id, at: [p.x, p.y] as Point, radius: radius(p), edge: edge(p, v.places) }]));
  return { patches, ways, rivers, coast: shore(roads, known) };
}

/** One thread runs down the whole river, so its lengths are joined from town to town. */
function whole(lengths: readonly Water[]): Water[] {
  const same = (a: Point, b: Point): boolean => far(a, b) < 0.5, first = (w: Water): Point => w.line[0]!, last = (w: Water): Point => w.line[w.line.length - 1]!;
  const left = [...lengths], done: Water[] = [];
  for (let r = left.shift(); r; r = left.shift()) {
    for (;;) {
      const i = left.findIndex((o) => same(last(o), first(r!)) || same(first(o), last(r!))), o = left[i];
      if (!o) break;
      left.splice(i, 1);
      const [a, b]: [Water, Water] = same(last(o), first(r)) ? [o, r] : [r, o];
      r = { line: [...a.line, ...b.line.slice(1)], wide: [...a.wide, ...b.wide.slice(1)] };
    }
    done.push(r);
  }
  return done;
}

/** An uneven round, a little wider than high, that stops halfway to every neighbour. */
function edge(p: KnownPlace, all: readonly KnownPlace[]): Point[] {
  const h = hand(`edge ${p.id}`), r = radius(p), n = 48;
  const waves = [2, 3, 4, 5].map((k) => [k, h() * 6.3, about(h, 0.2 / k)] as const);
  const near = all.filter((q) => q.id !== p.id && Math.hypot(q.x - p.x, q.y - p.y) < r * 3)
    .map((q) => [q.x - p.x, q.y - p.y, Math.hypot(q.x - p.x, q.y - p.y)] as const);
  return Array.from({ length: n }, (_, i): Point => {
    const t = (i / n) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    let size = (r / Math.hypot(c / 1.06, s / 0.9)) * (1 + waves.reduce((sum, [k, from, by]) => sum + Math.sin(k * t + from) * by, 0));
    for (const [dx, dy, d] of near) {
      const towards = (c * dx + s * dy) / d;
      if (towards > 0.05) size = Math.min(size, (d / 2 - 4) / towards);
    }
    return [p.x + c * size, p.y + s * size];
  });
}

/** The line where the land ends, below the harbours that are known to lie on one coast. The sea is on the lower side of the country. */
function shore(roads: readonly Road[], known: ReadonlyMap<Place['id'], KnownPlace>): Point[] | null {
  const on = new Set(roads.filter((r) => r.kind === 'coast').flatMap((r) => [r.a, r.b]));
  for (const p of known.values()) if (p.kind === 'harbour') on.add(p.id);
  const all = [...on].map((id) => known.get(id)!).sort((a, b) => a.x - b.x);
  if (all.length === 0) return null;
  const marks = all.map((p): Point => [p.x, p.y + radius(p) * 0.62]);
  const first = marks[0]!, last = marks[marks.length - 1]!;
  const through: Point[] = [[first[0] - 95, first[1] + 12], ...marks, [last[0] + 95, last[1] + 14]];
  return through.slice(1).flatMap((b, i) => {
    const a = through[i]!, line = bow(a, b, [b[0] - a[0], 0], [b[0] - a[0], 0]);
    return wander(line, `shore ${i} ${Math.round(a[0])}`, 7).slice(i === 0 ? 0 : 1);
  });
}

/** How near a point is to a line, looked at every few points. */
export function away(p: Point, line: readonly Point[]): number {
  let least = Infinity;
  for (let i = 0; i < line.length; i += 2) least = Math.min(least, far(p, line[i]!));
  return least;
}

/** Points along a road where something may stand beside it, clear of patches, water and other roads. */
export function beside(way: Way, l: Lay, n: number, gap: [number, number], room: number): Point[] {
  const h = hand(`beside ${way.id}`), size = long(way.line), found: Point[] = [];
  for (let i = 0; i < n * 3 && found.length < n; i++) {
    const s = size * (0.18 + 0.64 * h()), step = walk(way.line), a = step(s), b = step(s + 3);
    const p = plus(a, side(unit(minus(b, a))), (h() < 0.5 ? -1 : 1) * (gap[0] + h() * (gap[1] - gap[0])));
    if (free(p, l, room, way.id) && found.every((q) => far(p, q) > room * 1.1)) found.push(p);
  }
  return found;
}
export function free(p: Point, l: Lay, room: number, but?: RoadId, home?: Place['id']): boolean {
  for (const q of l.patches.values()) if (far(p, q.at) < q.radius * (q.id === home ? 1.02 : 1.12) + room) return false;
  for (const r of l.rivers) if (away(p, r.line) < room + 9) return false;
  for (const w of l.ways) if (away(p, w.line) < (w.id === but ? room * 0.72 : room)) return false;
  return !l.coast || p[1] < l.coast.reduce((y, q) => (Math.abs(q[0] - p[0]) < 6 ? q[1] : y), Infinity) - room;
}

export function inside([x, y]: Point, area: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const a = area[i]!, b = area[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) within = !within;
  }
  return within;
}
