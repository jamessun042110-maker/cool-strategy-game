import { expect, test } from 'vitest';
import type { Country } from '@holds/cloth';
import { lay } from '../src/country/lay.ts';
import { heldIn, landOf, rulersIn, SEAT, YOU } from '../src/country/world.ts';
import { RULER } from '../src/words.ts';
import type { View } from '@holds/contracts';

const nobody = {} as View;

test('every land that somebody rules has a ruler with a name, and every ruler with a seat has it in a land of the map', () => {
  for (const l of heldIn(nobody)) if (l.whose) expect(RULER[l.whose], l.id).toBeDefined();
  for (const r of rulersIn(nobody)) expect(landOf(r.seat!), r.id).not.toBeNull();
  expect(heldIn(nobody).find((l) => l.id === SEAT)?.whose).toBe(YOU);
});

test('no name and no number lies on another', () => {
  // A land is a box of 200 by 120, and its place is in the middle.
  const boxes: Record<string, [number, number]> = { [SEAT]: [100, 60], 'l:avarga': [300, 60], 'l:deluun': [100, 180] };
  const landAt = (x: number, y: number) => Object.entries(boxes).find(([, [u, v]]) => Math.abs(x - u) < 100 && Math.abs(y - v) < 60)?.[0] ?? null;
  const map = {
    place: (id: string) => boxes[id] ?? null, landAt, at: () => [0, 0],
    room: (id: string, w: number, h: number, more: { x: number; y: number; w: number; h: number }[] = []) => {
      for (let y = boxes[id]![1] - 60 + h / 2; y <= boxes[id]![1] + 60 - h / 2; y += 4) for (let x = boxes[id]![0] - 100 + w / 2; x <= boxes[id]![0] + 100 - w / 2; x += 4) if (!more.some((t) => Math.abs(t.x - x) * 2 < t.w + w && Math.abs(t.y - y) * 2 < t.h + h)) return [x, y];
      return null;
    },
  } as unknown as Country;
  const is = lay(map, { titles: [{ id: 'a', at: [100, 10], w: 90, h: 28, seat: SEAT, mine: (l) => l === SEAT }, { id: 'b', at: [100, 20], w: 90, h: 28, seat: 'l:deluun', mine: (l) => l === 'l:deluun' }], pins: [SEAT, 'l:avarga', 'l:avarga'], names: [SEAT, 'l:avarga'], long: () => 9, seat: SEAT });
  expect(is.titles.get('a')).toEqual([100, 24]);
  // The land under the second name is no longer theirs, so it stands in the land with their camp.
  expect(landAt(...(is.titles.get('b') as [number, number]))).toBe('l:deluun');
  const all = [...[...is.titles.values()].map(([x, y]) => ({ x, y, w: 90, h: 28 })), ...is.spots.map(([x, y]) => ({ x, y, w: 30, h: 30 })), ...[...is.words.values()].map(([x, y]) => ({ x, y, w: 85, h: 20 }))];
  expect(all.length).toBe(7);
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h, JSON.stringify([a, b])).toBe(false)));
});
