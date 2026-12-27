/** Where Screens lays what is no thread: a button on every place, its name on bare cloth, and the marks of what waits. */
import type { PlaceId } from '@holds/contracts';
import type { Item, MapView } from './items.ts';
import { away, CLOTH, inside, type Box, type Lay, type Patch } from './lay.ts';
import type { Point } from './path.ts';

export interface Spot {
  id: PlaceId;
  /** The middle of the place and how far it reaches. */
  x: number; y: number; r: number;
  /** Where its name stands: the middle of the line in height, and its left end, middle or right end. */
  name: { x: number; y: number; align: 'left' | 'center' | 'right' };
}

/** Names are 16 px at every zoom (look-sound-words.md, section 4). A letter of Vollkorn takes about 8, one of Alegreya Sans 7.4. */
const LETTER = 8, LINE = 17;
const over = (a: Box, b: Box): number => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** What a name must not lie on. */
const THINGS = /^(field|hill|tree|band|standard|mark|me|matter|weir|bridge|ford|worn)\b/;
/** A word on a tree can be read. On shields it cannot. How much a square pixel costs, and the most that one thing costs. */
const dear = (id: string): readonly [number, number] => (/^(field|tree|worn)/.test(id) ? [0.12, 16] : id.startsWith('hill') ? [0.3, 40] : [0.9, 200]);

interface Try { name: Spot['name']; box: Box; cost: number }

/** Every name lies close to its own place and on bare cloth. It would sooner cross a road than a river, and a river sooner than another place. */
export function names(v: MapView, l: Lay, zoom: number, things: readonly Item[]): Spot[] {
  const wide = LETTER / zoom, high = LINE / zoom, patches = [...l.patches.values()].map((p) => ({ ...p, box: around(p.edge) }));
  const solid = things.filter((i) => THINGS.test(i.id)).map((i) => ({ ...i.box, dear: dear(i.id) }));
  const waters = l.rivers.map((r) => ({ line: r.line, by: Math.max(...r.wide) / 2, box: around(r.line) })), ways = l.ways.map((w) => ({ line: w.line, box: around(w.line) }));
  const meets = (a: Box, b: Box, by = 0): boolean => a.left < b.right + by && b.left < a.right + by && a.top < b.bottom + by && b.top < a.bottom + by;
  const tries = new Map(v.places.map((p): [PlaceId, Try[]] => {
    const own = patches.find((q) => q.id === p.id)!, w = p.name.length * wide, all: Spot['name'][] = [];
    // How far the scrap reaches where the name would stand.
    const reach = (from: number, to: number, flat: 0 | 1, sign: 1 | -1): number => sign * Math.max(...own.edge.filter((q) => q[flat] > from && q[flat] < to).map((q) => sign * q[1 - flat]!), sign * own.at[1 - flat as 0 | 1]);
    for (const off of [0, 11, 24]) {
      for (const [sign, extra] of [[1, 0], [-1, 0]] as const) for (const shift of [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9, -1.2, 1.2]) { const x = p.x + shift * own.radius; all.push({ x, y: reach(x - w / 2, x + w / 2, 0, sign) + sign * (high * 0.62 + 3 / zoom + off + extra), align: 'center' }); }
      for (const sign of [1, -1] as const) for (const shift of [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9]) { const y = p.y + shift * own.radius; all.push({ x: reach(y - high * 0.6, y + high * 0.6, 1, sign) + sign * (7 / zoom + off), y, align: sign > 0 ? 'left' : 'right' }); }
    }
    return [p.id, all.map((name, i): Try => {
      const left = name.align === 'left' ? name.x : name.align === 'right' ? name.x - w : name.x - w / 2, box: Box = { left, right: left + w, top: name.y - high / 2, bottom: name.y + high / 2 };
      const points = Array.from({ length: 7 }, (_, k): Point[] => [[left + (w * k) / 6, box.top + high * 0.15], [left + (w * k) / 6, box.bottom - high * 0.15]]).flat();
      let cost = i * 0.6;
      for (const q of patches) if (meets(box, q.box)) for (const e of points) if (inside(e, q.edge)) cost += q.id === p.id ? 14 : 30;
      for (const q of solid) cost += Math.min(over(box, q) * q.dear[0] * zoom * zoom, q.dear[1]);
      for (const q of waters) if (meets(box, q.box, 16)) for (const e of points) if (away(e, q.line) < q.by + high * 0.2) cost += 34;
      for (const q of ways) if (meets(box, q.box, 6)) for (const e of points) if (away(e, q.line) < high * 0.36) cost += 9;
      for (const e of points) if (e[0] < CLOTH.left + 12 || e[0] > CLOTH.right - 12 || e[1] < CLOTH.top + 12 || e[1] > CLOTH.bottom - 12) cost += 30;
      // Nobody should take it for the name of the place next door.
      const gap = (q: Patch): number => Math.min(...q.edge.map((e) => Math.hypot(Math.max(box.left - e[0], 0, e[0] - box.right), Math.max(box.top - e[1], 0, e[1] - box.bottom)))), mine = gap(own);
      for (const q of patches) if (q.id !== p.id && meets(box, q.box, mine + 7 / zoom)) { const less = mine + 7 / zoom - gap(q); if (less > 0) cost += 16 + less * 3; }
      return { name, box, cost };
    })];
  }));
  // Whoever has the fewest good spots chooses first. Then everybody looks once or twice more whether there is a better one now.
  const order = [...v.places].sort((a, b) => tries.get(a.id)!.filter((t) => t.cost < 30).length - tries.get(b.id)!.filter((t) => t.cost < 30).length || (a.id < b.id ? -1 : 1)), taken = new Map<PlaceId, Try>();
  for (let round = 0; round < 3; round++) for (const p of order) {
    let best: Try | null = null, least = Infinity;
    for (const t of tries.get(p.id)!) {
      let cost = t.cost;
      for (const [id, o] of taken) if (id !== p.id && meets(t.box, o.box, 3 / zoom)) cost += 150 + over(t.box, o.box) * 2;
      if (cost < least) [best, least] = [t, cost];
    }
    taken.set(p.id, best!);
  }
  return v.places.map((p) => ({ id: p.id, x: p.x, y: p.y, r: l.patches.get(p.id)!.radius, name: taken.get(p.id)!.name }));
}
const around = (line: readonly Point[]): Box => ({ left: Math.min(...line.map((p) => p[0])), right: Math.max(...line.map((p) => p[0])), top: Math.min(...line.map((p) => p[1])), bottom: Math.max(...line.map((p) => p[1])) });
