/** Where Screens lays what is no thread: a button on every place, its name on bare cloth, and the marks of what waits. */
import type { PlaceId } from '@holds/contracts';
import type { Item, MapView } from './items.ts';
import { away, type Box, type Lay } from './lay.ts';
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

export function names(v: MapView, l: Lay, zoom: number, things: readonly Item[]): Spot[] {
  const taken: Box[] = [], wide = LETTER / zoom, high = LINE / zoom;
  const patches = [...l.patches.values()].map((p) => ({ id: p.id, box: { left: p.at[0] - p.radius * 0.95, right: p.at[0] + p.radius * 0.95, top: p.at[1] - p.radius * 0.85, bottom: p.at[1] + p.radius * 0.85 } }));
  const solid = things.filter((i) => THINGS.test(i.id)).map((i) => i.box);
  // From the top down, so that a name gives way to those above it.
  return [...v.places].sort((a, b) => a.y - b.y || a.x - b.x).map((p): Spot => {
    const r = l.patches.get(p.id)!.radius, w = p.name.length * wide, options: Spot['name'][] = [
      { x: p.x, y: p.y + r * 0.96 + high * 0.75, align: 'center' }, { x: p.x, y: p.y - r * 0.96 - high * 0.7, align: 'center' },
      { x: p.x + r * 1.08 + 4 / zoom, y: p.y, align: 'left' }, { x: p.x - r * 1.08 - 4 / zoom, y: p.y, align: 'right' },
      { x: p.x + r * 0.35, y: p.y + r * 0.96 + high * 0.75, align: 'left' }, { x: p.x - r * 0.35, y: p.y + r * 0.96 + high * 0.75, align: 'right' },
      { x: p.x - r * 0.1, y: p.y - r * 0.96 - high * 0.7, align: 'right' }, { x: p.x + r * 0.1, y: p.y - r * 0.96 - high * 0.7, align: 'left' },
      // On the far bank, if the river runs along the town.
      { x: p.x + r * 1.08 + 26, y: p.y, align: 'left' }, { x: p.x - r * 1.08 - 26, y: p.y, align: 'right' },
    ];
    let best = options[0]!, least = Infinity, kept: Box | null = null;
    options.forEach((o, i) => {
      const left = o.align === 'left' ? o.x : o.align === 'right' ? o.x - w : o.x - w / 2, box: Box = { left, right: left + w, top: o.y - high / 2, bottom: o.y + high / 2 };
      let cost = i * 30;
      for (const q of patches) if (q.id !== p.id) cost += over(box, q.box) * 3;
      for (const q of taken) cost += over(box, q) * 6;
      for (const q of solid) cost += over(box, q) * 4;
      const ends = [0, 0.25, 0.5, 0.75, 1].map((t): Point => [left + w * t, o.y]);
      for (const w of l.ways) for (const e of ends) if (away(e, w.line) < high * 0.6) cost += 90;
      for (const r of l.rivers) for (const e of ends) if (away(e, r.line) < high * 0.5 + Math.max(...r.wide) / 2 + 2) cost += 120;
      if (cost < least) [least, best, kept] = [cost, o, box];
    });
    if (kept) taken.push(kept);
    return { id: p.id, x: p.x, y: p.y, r, name: best };
  });
}
