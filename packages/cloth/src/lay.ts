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

export interface Patch {
  id: Place['id']; at: Point; radius: number; edge: Point[];
  /** The corner that comes loose where only soldiers hold the place: the edge that is left, which runs along the fold, and the corner that is turned over. */
  loose: { edge: Point[]; fold: Point[] };
}
export interface Way { id: RoadId; road: Road; line: Point[] }
/** A whole river, downstream, and how wide it is at each point. It keeps its name as more of it becomes known. */
export interface Water { id: string; line: Point[]; wide: number[] }
export interface Lay { patches: Map<Place['id'], Patch>; ways: Way[]; rivers: Water[]; coast: Point[] | null }

const plus = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const unit = (a: Point): Point => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const side = (a: Point): Point => [-a[1], a[0]];

/** A hamlet is a small scrap, and the largest town one of three times its size in cloth. What nobody has counted lies between. */
export const radius = (p: KnownPlace): number => {
  const n = p.households?.value;
  return (p.kind === 'camp' ? 0.9 : 1) * (n === undefined ? 41 : Math.round(Math.min(70, Math.max(34, 34 + 8.4 * Math.log2(Math.max(1, n) / 100)))));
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

/** `once` says how many households a place had while anybody lived there. What burned is as large as it was. */
export function lay(v: Pick<View, 'places' | 'roads'>, once?: ReadonlyMap<Place['id'], number>): Lay {
  const places = once ? v.places.map((p) => (p.households?.value === 0 && once.has(p.id) ? { ...p, households: { ...p.households, value: once.get(p.id)! } } : p)) : v.places;
  const known = new Map(places.map((p) => [p.id, p]));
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
  const coast = shore(roads, known);
  const lengths: Water[] = flow.map((r) => {
    const a = banks.get(r.a)!, b = banks.get(r.b)!, size = far(a.at, b.at) * 0.9;
    const line = wander(bow(a.at, b.at, plus([0, 0], a.way, size), plus([0, 0], b.way, size)), r.id, 9);
    return { id: r.id, line, wide: line.map(wide) };
  });
  // Where nobody has said how it goes on, it runs a little further and is lost.
  for (const [id, bank] of banks) for (const [open, sign] of [[!before.has(id), -1], [!next.has(id), 1]] as const) if (open) {
    // Unless the sea is near. Then everybody knows where it goes.
    const ahead = (q: Point): number => (q[0] - bank.at[0]) * bank.way[0] + (q[1] - bank.at[1]) * bank.way[1] - Math.abs((q[0] - bank.at[0]) * bank.way[1] - (q[1] - bank.at[1]) * bank.way[0]) * 0.4;
    const mouth = sign > 0 ? coast?.filter((q) => far(q, bank.at) < 210 && ahead(q) > 0).sort((a, b) => far(a, bank.at) - far(b, bank.at))[0] : undefined;
    if (mouth) {
      const end = plus(mouth, [0, 1], 16), size = far(bank.at, end) * 0.9, line = bow(bank.at, end, plus([0, 0], bank.way, size), [0, size]);
      lengths.push({ id: '~', line, wide: line.map(wide) });
      continue;
    }
    const end = plus(plus(bank.at, bank.way, sign * 88), side(bank.way), about(hand(`${id}${sign}`), 40));
    const line = bow(bank.at, end, plus([0, 0], bank.way, sign * 80), plus([0, 0], bank.way, sign * 60));
    const less = line.map((p, i) => wide(p) * (1 - (0.6 * i) / (line.length - 1)));
    lengths.push(sign < 0 ? { id: '~', line: line.reverse(), wide: less.reverse() } : { id: '~', line, wide: less });
  }
  const rivers = whole(lengths);

  const ways: Way[] = roads.filter((r) => r.kind !== 'river' && r.kind !== 'coast').map((road) => {
    const a = at(road.a), b = at(road.b), d = minus(b, a);
    return { id: road.id, road, line: wander(bow(a, b, d, d), road.id, Math.min(16, 5 + long([a, b]) * 0.05)) };
  });

  const patches = new Map(places.map((p): [Place['id'], Patch] => [p.id, { id: p.id, at: [p.x, p.y], radius: radius(p), ...scrap(edge(p, places, roads, rivers), ways.filter((w) => w.road.a === p.id || w.road.b === p.id)) }]));
  return { patches, ways, rivers, coast };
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
      r = { id: a.id < b.id ? a.id : b.id, line: [...a.line, ...b.line.slice(1)], wide: [...a.wide, ...b.wide.slice(1)] };
    }
    done.push(r);
  }
  return done;
}

/**
 * A place is a scrap that somebody cut: longer along its road or its river, with a few straight edges and corners between them, and no two alike.
 * It stops short of halfway to every neighbour. Buildings stand upright on it, so it never lies steeper than a roof.
 */
function edge(p: KnownPlace, all: readonly KnownPlace[], roads: readonly Road[], rivers: readonly Water[]): Point[] {
  const h = hand(`edge ${p.id}`), r = radius(p), n = 72, known = new Map(all.map((q) => [q.id, q]));
  let c2 = 0.9, s2 = 0;
  for (const w of roads) {
    const q = w.a === p.id ? known.get(w.b) : w.b === p.id ? known.get(w.a) : undefined;
    if (!q) continue;
    const t = 2 * Math.atan2(q.y - p.y, q.x - p.x);
    c2 += Math.cos(t); s2 += Math.sin(t);
  }
  const way = Math.atan2(s2, c2) / 2, steep = Math.abs(way) > 0.62, axis = steep ? Math.sign(way) * 0.3 : way, long = steep ? 1.04 + h() * 0.08 : 1.12 + h() * 0.2;
  // Straight cuts all round, none as long as the next, each as far out as an oval of this shape would be.
  const cuts: [number, number][] = [], many = 5 + Math.floor(h() * 3), first = h() * 6.3;
  for (let i = 0; i < many; i++) {
    const t = first + ((i + about(h, 0.27)) / many) * 2 * Math.PI, c = Math.cos(t - axis), s = Math.sin(t - axis);
    cuts.push([t, r * Math.hypot(c * long, s / long) * (0.93 + about(h, 0.09))]);
  }
  for (const q of all) {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    // Between two scraps there is room for a line of words.
    if (q.id !== p.id && d < r * 3) cuts.push([Math.atan2(q.y - p.y, q.x - p.x), Math.max(d / 2 - 9, 24)]);
  }
  // It ends on the bank.
  for (const { line, wide } of rivers) for (let i = 0; i < line.length; i += 3) {
    const q = line[i]!, d = far(q, [p.x, p.y]);
    if (d < r * 1.7) cuts.push([Math.atan2(q[1] - p.y, q[0] - p.x), Math.max(d - wide[i]! / 2 - 3, r * 0.5)]);
  }
  const waves = [5, 7].map((k) => [k, h() * 6.3, about(h, 0.012)] as const);
  return Array.from({ length: n }, (_, i): Point => {
    const t = (i / n) * 2 * Math.PI;
    let sum = (1 / (r * 1.5)) ** 14;
    for (const [at, d] of cuts) sum += (Math.max(0, Math.cos(t - at)) / d) ** 14;
    const size = sum ** (-1 / 14) * (1 + waves.reduce((a, [k, from, by]) => a + Math.sin(k * t + from) * by, 0));
    return [p.x + Math.cos(t) * size, p.y + Math.sin(t) * size * 0.93];
  });
}

const scrap = (edge: Point[], ways: readonly Way[]): Pick<Patch, 'edge' | 'loose'> => ({ edge, loose: turnedOver(edge, ways) });
/** The corner that sticks out most is the first to come loose, but not one where a road comes in. */
function turnedOver(edge: Point[], ways: readonly Way[]): Patch['loose'] {
  const n = edge.length, reach = 7, at = (i: number): Point => edge[(i + n) % n]!;
  // How far a corner stands out from the line that would cut it off.
  const out = edge.map((q, i) => { const a = at(i - reach), b = at(i + reach), d = far(a, b) || 1; return ((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / d - (ways.some((w) => away(q, w.line) < 20) ? 99 : 0); });
  const tip = out.reduce((best, d, i) => (d > out[best]! ? i : best), 0);
  const a = at(tip - reach), b = at(tip + reach), way = unit(minus(b, a)), across = side(way);
  const over = Array.from({ length: 2 * reach - 1 }, (_, i): Point => { const q = at(tip - reach + 1 + i), d = minus(q, a), u = d[0] * across[0] + d[1] * across[1]; return plus(q, across, -1.9 * u); });
  const cut = new Set(Array.from({ length: 2 * reach - 1 }, (_, i) => (tip - reach + 1 + i + n) % n));
  const fold = Array.from({ length: 5 }, (_, i): Point => plus(a, minus(b, a), (i + 1) / 6)), rest: Point[] = [];
  for (let i = 0; i < n; i++) { const k = (tip + reach + i) % n; if (!cut.has(k)) rest.push(edge[k]!); }
  return { edge: [...rest, ...fold], fold: [a, ...over, b] };
}

/** The line where the land ends, below the harbours that are known to lie on one coast. The sea is on the lower side of the country. */
function shore(roads: readonly Road[], known: ReadonlyMap<Place['id'], KnownPlace>): Point[] | null {
  const on = new Set(roads.filter((r) => r.kind === 'coast').flatMap((r) => [r.a, r.b]));
  for (const p of known.values()) if (p.kind === 'harbour') on.add(p.id);
  const all = [...on].map((id) => known.get(id)!).sort((a, b) => a.x - b.x);
  if (all.length === 0) return null;
  const marks = all.map((p): Point => [p.x, p.y + radius(p) * 0.62]);
  const first = marks[0]!, last = marks[marks.length - 1]!;
  const through: Point[] = [[Math.max(CLOTH.left + 14, first[0] - 95), first[1] + 12], ...marks, [Math.min(CLOTH.right - 14, last[0] + 95), last[1] + 14]];
  return through.slice(1).flatMap((b, i) => {
    const a = through[i]!, line = bow(a, b, [b[0] - a[0], 0], [b[0] - a[0], 0]);
    return wander(line, `shore ${i} ${Math.round(a[0])}`, 7).slice(i === 0 ? 0 : 1);
  });
}

/** How near a point is to a line, looked at every few points. */
export function away(p: Point, line: readonly Point[]): number {
  let least = Infinity;
  for (let i = 0; i < line.length; i += 2) { const q = line[i]!, x = p[0] - q[0], y = p[1] - q[1], d = x * x + y * y; if (d < least) least = d; }
  return Math.sqrt(least);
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
  if (p[0] < CLOTH.left + room + 12 || p[0] > CLOTH.right - room - 12 || p[1] < CLOTH.top + room + 12 || p[1] > CLOTH.bottom - room - 12) return false;
  for (const q of l.patches.values()) if (far(p, q.at) < q.radius * (q.id === home ? 1.02 : 1.12) + room) return false;
  for (const r of l.rivers) if (away(p, r.line) < room + 9) return false;
  for (const w of l.ways) if (away(p, w.line) < (w.id === but ? room * 0.72 : room)) return false;
  return !l.coast || p[1] < l.coast.reduce((y, q) => (Math.abs(q[0] - p[0]) < 6 ? q[1] : y), Infinity) - room;
}

/** Whether a point lies in the sea. */
export const wet = (p: Point, l: Lay): boolean => {
  if (!l.coast || p[0] < l.coast[0]![0] || p[0] > l.coast[l.coast.length - 1]![0]) return false;
  return p[1] > l.coast.reduce((best, q) => (Math.abs(q[0] - p[0]) < Math.abs(best[0] - p[0]) ? q : best))[1] + 2;
};

export function inside([x, y]: Point, area: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const a = area[i]!, b = area[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) within = !within;
  }
  return within;
}
