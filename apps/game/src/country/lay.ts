/** Where names and numbers lie over the map, so that none covers another. Pure, so that a test can hold it. */
import type { Country } from '@holds/cloth';

type Spot = readonly [x: number, y: number];
interface Box { x: number; y: number; w: number; h: number }
const PIN = 30, LINE = 20;
const wide = (text: number): number => text * 8.6 + 8;

/** A name with a line under it. `at` is the middle of its upper edge, where it stands as long as `whose` still holds that land. */
export interface Title { id: string; at: Spot | null; w: number; h: number; seat: string | null; mine: (land: string) => boolean }

export function lay(map: Country, { titles, pins, names, long, seat }: { titles: readonly Title[]; pins: readonly string[]; names: readonly string[]; long: (id: string) => number; seat: string }): { titles: Map<string, Spot>; words: Map<string, Spot>; spots: Spot[] } {
  const taken: Box[] = [], keep = (at: Spot, w: number, h: number): Spot => { taken.push({ x: at[0], y: at[1], w, h }); return at; }, over = new Map<string, Spot>(), words = new Map<string, Spot>();
  const tent = map.place(seat);
  if (tent) keep([tent[0], tent[1] - 4], 36, 28);
  for (const t of titles) {
    const land = t.at && map.landAt(t.at[0], t.at[1] + t.h / 2), ok = land && t.mine(land) ? [t.at![0], t.at![1] + t.h / 2] as const : t.seat ? map.room(t.seat, t.w, t.h, taken) : null;
    if (ok) over.set(t.id, keep(ok, t.w, t.h));
  }
  // A number has to stand somewhere, if need be beside the tent. The small names come last, and where there is no room there is no name.
  const spots = pins.map((id): Spot => { const p = map.place(id) ?? [0, 0]; return keep(map.room(id, PIN, PIN, taken) ?? [p[0] + 26, p[1] - 26 - 32 * taken.filter((t) => Math.abs(t.x - p[0] - 26) < 4).length], PIN, PIN); });
  for (const id of names) {
    const w = wide(long(id)), at = map.room(id, w, LINE, taken);
    if (at) words.set(id, keep(at, w, LINE));
  }
  return { titles: over, words, spots };
}
