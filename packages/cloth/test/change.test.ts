import { describe, expect, it } from 'vitest';
import type { PlaceId, View } from '@holds/contracts';
import { view as winter } from '@holds/contracts/canned/late-winter-no-grain';
import { view as wave } from '@holds/contracts/canned/wave';
import { country } from '../bench/region.ts';
import { change, ends, progress, PULL } from '../src/change.ts';
import { items, journey, points } from '../src/items.ts';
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
  it('a town that burns is unpicked as well, and its houses stand until the thread is out', () => {
    const p = v.places.find((q) => q.whose.value !== null)!, after = { ...v, places: v.places.map((q) => (q === p ? { ...q, households: { ...q.households!, value: 0 } } : q)) }, c = change(all(v), all(after));
    expect(c.leaving).toEqual([p.id]);
    expect(c.jobs.filter((j) => j.id === `patch ${p.id}`).map((j) => j.does)).toEqual(['unpick']);
    expect(c.waits.get(`houses ${p.id}`)).toBeGreaterThan(0);
  });
  it('one ruler takes from another whose thread has the same colour, and still it is unpicked', () => {
    const [a, b] = v.powers.flatMap((p) => v.powers.filter((q) => q.id > p.id && q.thread === p.thread + 5 && p.id !== 'w:you').map((q) => [p, q] as const))[0] ?? [v.powers[1]!, { ...v.powers[1]!, id: 'w:other' as const }];
    const powers = v.powers.includes(b) ? v.powers : [...v.powers, b], p = v.places.find((q) => q.whose.value === a.id)!, before = { ...v, powers }, after = { ...before, places: v.places.map((q) => (q === p ? { ...q, whose: { ...q.whose, value: b.id } } : q)) };
    expect(change(all(before), all(after)).leaving).toEqual([p.id]);
  });
  it('whatever keeps its text would be sewn just as it is, so nothing old is left standing', () => {
    const one = v.places[9]!, claim = (value: number) => ({ value, saidBy: null, asOf: v.now, how: 'saw' as const }), of = (q: (typeof v.places)[number]) => ({ ...v, places: v.places.map((o) => (o === one ? q : o)) });
    const sewn = (i: ReturnType<typeof items>[number]) => i.make().stitches, same = (a: ReturnType<typeof sewn>, b: ReturnType<typeof sewn>) => a.length === b.length && a.every((s, k) => { const t = b[k]!; return s.thread === t.thread && Math.max(Math.abs(s.x1 - t.x1), Math.abs(s.y1 - t.y1), Math.abs(s.x2 - t.x2), Math.abs(s.y2 - t.y2), Math.abs(s.w - t.w)) < 0.01; });
    const coastal = v.places.find((q) => q.kind === 'harbour') ?? one, before = new Map([...all(v)].map(([id, i]) => [id, { sig: i.sig, made: sewn(i) }]));
    for (const [what, next] of [
      ['burned', of({ ...one, households: claim(0) })], ['grown', of({ ...one, households: claim((one.households?.value ?? 100) * 3) })], ['guarded', of({ ...one, garrisoned: { ...one.garrisoned, value: !one.garrisoned.value } })], ['proven or not', of({ ...one, proven: !one.proven })],
      ['one harbour less', { ...v, places: v.places.filter((q) => q !== coastal), roads: v.roads.filter((r) => r.a !== coastal.id && r.b !== coastal.id) }], ['one place less', { ...v, places: v.places.filter((q) => q !== one), roads: v.roads.filter((r) => r.a !== one.id && r.b !== one.id) }],
    ] as const) for (const [id, i] of all(next)) { const was = before.get(id); if (was?.sig === i.sig) expect(same(was.made, sewn(i)), `${what}: ${id}`).toBe(true); }
  });
  it('a river keeps its name when a town beside it grows, so it is not sewn again from the spring', () => {
    const rivers = (w: View) => [...all(w).keys()].filter((id) => id.startsWith('river '));
    for (const p of v.places) expect(rivers({ ...v, places: v.places.map((q) => (q === p ? { ...q, households: { value: 900, saidBy: null, asOf: v.now, how: 'saw' as const } } : q)) }), p.id).toEqual(rivers(v));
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
    for (const { at: [x, y] } of found.values()) expect(Math.hypot(x - home.at[0], y - home.at[1])).toBeLessThan(home.radius * 1.1);
  });
  it('leaves a needle where it hangs when another matter is settled', () => {
    const matter = (i: number) => ({ ...winter.matters[0]!, about: `f:${i}` as const, at: null, due: { value: i, saidBy: null, asOf: 0, how: 'told' as const } }), l = lay(winter);
    const before = points({ ...winter, matters: [1, 2, 3].map(matter) }, l), hung = new Map([...before].map(([id, p]) => [id, p.place]));
    const after = points({ ...winter, matters: [0, 2, 3].map(matter) }, l, hung);
    for (const id of ['f:2', 'f:3'] as const) expect(after.get(id)).toEqual(before.get(id));
    expect(after.get('f:0')).toEqual(before.get('f:1'));
  });
});

describe('somebody on the way', () => {
  const v = country('c'), l = lay(v);
  it.each(['river', 'coast', 'road', 'track', 'pass'] as const)('is never seen on a roof and never leaps, on a %s', (kind) => {
    for (const r of v.roads.filter((w) => w.kind === kind)) for (const [a, b] of [[r.a, r.b], [r.b, r.a]] as const) {
      const { line, water } = journey(v, l, a, b), [from, to] = [l.patches.get(a)!, l.patches.get(b)!], first = line[0]!, last = line[line.length - 1]!;
      expect(water, r.id).toBe(kind === 'river' || kind === 'coast');
      for (const q of line) for (const p of [from, to]) expect(inside(q, p.edge), r.id).toBe(false);
      line.slice(1).forEach((q, i) => expect(Math.hypot(q[0] - line[i]![0], q[1] - line[i]![1]), r.id).toBeLessThan(16));
      const off = (q: readonly [number, number], p: typeof from): number => Math.hypot(q[0] - p.at[0], q[1] - p.at[1]);
      if (line.length > 1) { expect(off(first, from), r.id).toBeLessThan(off(last, from)); expect(off(last, to), r.id).toBeLessThan(off(first, to)); }
    }
  });
});
