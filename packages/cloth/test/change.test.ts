import { describe, expect, it } from 'vitest';
import type { PlaceId, View } from '@holds/contracts';
import { view as winter } from '@holds/contracts/canned/late-winter-no-grain';
import { view as wave } from '@holds/contracts/canned/wave';
import { country } from '../bench/region.ts';
import { change, ends, progress, PULL } from '../src/change.ts';
import { items, points } from '../src/items.ts';
import { CLOTH, inside, lay } from '../src/lay.ts';
import { names } from '../src/spots.ts';

const DAY = 1440, all = (v: View) => new Map(items(v).map((i) => [i.id, i]));
/** The first so many places of the strongest ruler go over to `to`, an hour after one another, told in the wrong order. */
function leave(v: View, many: number, to: 'w:you' | null): { after: View; order: PlaceId[] } {
  const count = (id: string | null) => v.places.filter((p) => p.whose.value === id).length;
  const big = v.powers.filter((p) => p.id !== 'w:you').sort((a, b) => count(b.id) - count(a.id))[0]!.id;
  const order = v.places.filter((p) => p.whose.value === big).slice(0, many).map((p) => p.id).reverse();
  return { order, after: { ...v, now: v.now + DAY, places: v.places.map((p) => (order.includes(p.id) ? { ...p, proven: false, whose: { ...p.whose, value: to, how: 'saw', asOf: v.now + order.indexOf(p.id) * 60 } } : p)) } };
}

describe('when one View follows another', () => {
  const v = country('a');
  it('nothing is done if nothing is new', () => expect(change(all(v), all({ ...v, now: v.now + 30 }))).toEqual({ jobs: [], leaving: [], touched: [], waits: new Map() }));

  it('towns are unpicked in the order in which the news arrived, six tenths of a second apart', () => {
    const { after, order } = leave(v, 4, null), c = change(all(v), all(after)), pulled = c.jobs.filter((j) => j.does === 'unpick');
    expect(c.leaving).toEqual(order);
    expect(pulled.map((j) => j.id)).toEqual(order.map((id) => `patch ${id}`));
    pulled.forEach((j, i) => { expect(j.from).toBeCloseTo(i * PULL.next); expect(j.lasts).toBe(0.9); });
  });
  it('the new thread follows the old, and houses and marks wait for it', () => {
    const { after, order } = leave(v, 3, 'w:you'), c = change(all(v), all(after));
    for (const id of order) {
      const [pull, sew] = [c.jobs.find((j) => j.id === `patch ${id}` && j.does === 'unpick')!, c.jobs.find((j) => j.id === `patch ${id}` && j.does === 'sew')!];
      expect(sew.from).toBeGreaterThan(pull.from);
      expect(c.waits.get(`mark ${id}`)).toBe(sew.from);
    }
  });
  it('a wave of any length is over after five and a half seconds, and anything else after four', () => {
    const many = { ...v, places: v.places.map((p) => ({ ...p, whose: { ...p.whose, value: 'w:1' as const } })) };
    for (const n of [1, 2, 8, 9, 20, 48]) for (const to of ['w:you', null] as const) expect(ends(change(all(many), all(leave(many, n, to).after)).jobs)).toBeLessThanOrEqual(PULL.wave + 1e-9);
    expect(ends(change(new Map(), all(v)).jobs)).toBeLessThanOrEqual(4);
  });
  it('a job runs from nothing to all of it', () => {
    for (const does of ['sew', 'unpick'] as const) {
      const job = { id: 'x', does, from: 1, lasts: 2 }, at = [0, 1, 1.5, 2, 2.5, 3, 9].map((s) => progress(job, s));
      expect([at[0], at[1], at[5], at[6]]).toEqual([0, 0, 1, 1]);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    }
  });
});

describe('what Screens lays over the map', () => {
  it.each(['a', 'b', 'c', 'd'])('writes no name across somebody else\'s town, even from far off, in country %s', (seed) => {
    const v = country(seed), l = lay(v), zoom = 1;
    for (const s of names(v, l, zoom, items(v, l))) {
      const w = (v.places.find((p) => p.id === s.id)!.name.length * 7.4) / zoom, left = s.name.align === 'left' ? s.name.x : s.name.align === 'right' ? s.name.x - w : s.name.x - w / 2;
      const on = [...l.patches.values()].filter((q) => q.id !== s.id && Array.from({ length: 9 }, (_, i) => i / 8).some((t) => inside([left + w * t, s.name.y], q.edge))).map((q) => q.id);
      expect(on, s.id).toEqual([]);
      expect(left).toBeGreaterThan(CLOTH.left); expect(left + w).toBeLessThan(CLOTH.right);
    }
  });
  it.each([['a wave', wave], ['a winter', winter], ['a whole country', country('c')]] as const)('gives every place its spot, and names that do not cover one another, in %s', (_, v: View) => {
    const l = lay(v), all = names(v, l, 1.5, items(v, l));
    expect(all.map((s) => s.id).sort()).toEqual(v.places.map((p) => p.id).sort());
    const boxes = all.map((s) => {
      const w = (v.places.find((p) => p.id === s.id)!.name.length * 7.4) / 1.5, left = s.name.x - (s.name.align === 'left' ? 0 : s.name.align === 'right' ? w : w / 2);
      return { left, right: left + w, top: s.name.y - 5.6, bottom: s.name.y + 5.6 };
    });
    const clashes = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
    expect(clashes).toEqual([]);
  });
  it('shows five matters at most, the first to close first, and one without a place at your seat', () => {
    const v: View = { ...winter, matters: Array.from({ length: 7 }, (_, i) => ({ ...winter.matters[0]!, about: `f:${i}` as const, at: null, due: { value: 7 - i, saidBy: null, asOf: 0, how: 'told' as const } })) };
    const l = lay(v), found = points(v, l), home = l.patches.get('l:eel-weir')!;
    expect([...found.keys()]).toEqual(['f:6', 'f:5', 'f:4', 'f:3', 'f:2']);
    for (const [x, y] of found.values()) expect(Math.hypot(x - home.at[0], y - home.at[1])).toBeLessThan(home.radius * 1.1);
  });
});
