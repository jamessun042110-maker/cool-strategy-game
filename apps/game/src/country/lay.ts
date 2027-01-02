/** Where names and numbers lie over the map, so that none covers another. Pure, so that a test can hold it. */
import type { Country } from '@holds/cloth';

type Spot = readonly [x: number, y: number];
interface Box { x: number; y: number; w: number; h: number }
const PIN = 30, LINE = 20;
const meet = (a: Box, b: Box): boolean => Math.abs(a.x - b.x) * 2 < a.w + b.w + 4 && Math.abs(a.y - b.y) * 2 < a.h + b.h + 4;
const wide = (text: number): number => text * 8.6 + 8;

export function lay(map: Country, names: readonly string[], pins: readonly string[], long: (id: string) => number = (id) => id.length, seat: string | null = null): { words: { id: string; at: Spot }[]; spots: Spot[] } {
  const taken: Box[] = [], words: { id: string; at: Spot }[] = [];
  const free = (b: Box): boolean => !taken.some((t) => meet(t, b));
  /** The nearest spot round a point that is still free and lies in the same land. */
  const near = (id: string, from: Spot, w: number, h: number): Spot | null => {
    for (let far = 0; far <= 90; far += 10) for (const turn of [-90, -45, -135, 0, 180, 45, 135, 90]) {
      const x = from[0] + Math.cos((turn * Math.PI) / 180) * far, y = from[1] + Math.sin((turn * Math.PI) / 180) * far;
      if (free({ x, y, w, h }) && [-0.5, 0, 0.5].every((u) => map.landAt(x + u * w, y) === id)) return [x, y];
      if (far === 0) break;
    }
    return null;
  };
  for (const id of [...new Set([...names, ...pins])]) { const p = map.place(id); if (p) taken.push({ x: p[0], y: p[1] - 4, w: 34, h: 24 }); }
  const spots = pins.map((id): Spot => {
    const room = map.room(id, PIN, PIN), place = map.place(id) ?? [0, 0], at = (room && near(id, room, PIN, PIN)) ?? near(id, place, PIN, PIN) ?? [place[0] + 26, place[1] - 26];
    taken.push({ x: at[0], y: at[1], w: PIN, h: PIN });
    return at;
  });
  for (const id of names) {
    const w = wide(long(id)), room = map.room(id, w, LINE), place = map.place(id), at = (room && near(id, room, w, LINE)) ?? (place && id === seat ? near(id, [place[0], place[1] - 27], w, LINE) : null);
    if (!at) continue;
    words.push({ id, at });
    taken.push({ x: at[0], y: at[1], w, h: LINE });
  }
  return { words, spots };
}
