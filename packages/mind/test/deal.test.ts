import { describe, expect, it } from 'vitest';
import type { Card, Code, Person, PersonId, PlaceId, Skill } from '@holds/contracts';
import { drawCode } from '../src/between/contact.ts';
import { makeCard } from '../src/person/card.ts';
import { couldGive, ownerOf, toward } from '../src/person/goals.ts';
import { DAY, dice, World, YOU } from './world.ts';

const PLACES: PlaceId[] = ['l:seat', 'l:ferry', 'l:mill', 'l:hill', 'l:salt', 'l:shrine'], YEAR = 360 * DAY;
const SKILLS: Skill[] = ['command', 'count', 'build', 'heal', 'speak', 'judge', 'scout', 'trade', 'rite', 'ride', 'read'];
/** Six places, twenty-four houses in each: a couple with two children, and in every third house an old parent. */
function country(seed: number): { w: World; cards: Map<PersonId, Card> } {
  const w = new World(), d = dice(seed), all: PersonId[] = [];
  for (const [i, at] of PLACES.entries()) {
    w.place(at, { answersTo: i < 4 ? 'w:you' : 'w:hills', kind: at === 'l:shrine' ? 'shrine' : 'town', stock: { grain: 400 + 900 * (i % 2), silver: 200, hands: 300 }, larder: 900 });
    w.s.slices.land.roads.push({ id: `r:${i}`, a: at, b: PLACES[(i + 1) % PLACES.length]!, kind: 'road', days: { summer: 1, winter: 2 } });
  }
  w.s.slices.court.people[YOU]!.home = 'l:seat';
  const add = (id: PersonId, sex: 'f' | 'm', age: number, home: PlaceId, kin: Person['kin']): void => {
    const skill = Object.fromEntries([d.pick(SKILLS, id, 'a'), d.pick(SKILLS, id, 'b')].map((x) => [x, d.int(2, 5, id, x)])) as Person['skill'];
    w.person(id, drawCode(id, 'town', d), { sex, born: -age * YEAR, home, kin, skill });
    all.push(id);
  };
  for (const at of PLACES) for (let h = 0; h < 24; h++) {
    const n = `${at.slice(2)}-${h}`, a: PersonId = `p:${n}-a`, b: PersonId = `p:${n}-b`, c: PersonId = `p:${n}-c`, e: PersonId = `p:${n}-e`, o: PersonId = `p:${n}-o`, old = h % 3 === 0;
    const kids = [{ who: c, as: 'child' as const }, { who: e, as: 'child' as const }], base = d.int(24, 50, n);
    add(a, 'f', base, at, [{ who: b, as: 'spouse' }, ...kids, ...(old ? [{ who: o, as: 'parent' as const }] : [])]);
    add(b, 'm', base + 2, at, [{ who: a, as: 'spouse' }, ...kids]);
    add(c, d.chance(500, n) ? 'f' : 'm', Math.max(2, base - 20), h % 5 === 0 ? PLACES[(PLACES.indexOf(at) + 1) % 6]! : at, [{ who: a, as: 'parent' }, { who: b, as: 'parent' }, { who: e, as: 'sibling' }]);
    add(e, 'm', Math.max(1, base - 23), at, [{ who: a, as: 'parent' }, { who: b, as: 'parent' }, { who: c, as: 'sibling' }]);
    if (old) add(o, 'f', base + 24, at, [{ who: a, as: 'child' }]);
  }
  for (const [i, at] of PLACES.entries()) {
    const p = w.s.slices.land.places[at]!;
    p.holder = at === 'l:seat' ? YOU : `p:${at.slice(2)}-1-b`;
    p.voice = `p:${at.slice(2)}-2-a`;
    if (i % 2 === 0) w.band(`b:${at.slice(2)}`, `p:${at.slice(2)}-4-b`, 40, { from: at, at, of: p.answersTo! });
  }
  const power = (id: 'w:you' | 'w:hills', head: PersonId, seat: PlaceId): void => { w.s.slices.rivals.powers[id] = { id, name: id, head, seat, council: [], heir: null, under: null, custom: '' }; };
  power('w:you', YOU, 'l:seat');
  for (const [i, job] of ['steward', 'watch_captain', 'works', 'doorkeeper', 'factor', 'priest', 'healer'].entries()) w.post(job, `p:seat-${i + 5}-b`, 'l:seat');
  power('w:hills', w.s.slices.land.places['l:salt']!.holder!, 'l:salt');
  // Those who matter at the table: holders, voices, captains, and thirty more.
  const grown = all.filter((x) => w.s.slices.court.people[x]!.born <= -17 * YEAR);
  return { w, cards: new Map(grown.map((x) => [x, makeCard(w.s.slices.court.people[x]!, w.s, d)])) };
}
const worlds = [1, 2, 3, 4].map(country), all = worlds.flatMap(({ w, cards }) => [...cards].map(([who, card]) => ({ w, who, card })));
const share = (n: number): number => Math.round((100 * n) / all.length);

describe('a life', () => {
  it('is the same whenever it is made, whatever the letters', () => {
    const { w, cards } = worlds[0]!, who: PersonId = 'p:ferry-3-a', p = w.s.slices.court.people[who]!, [type, , accent] = p.code!.split('-');
    w.now = 900 * DAY;
    for (const order of ['DCNH', 'HNCD', 'NHDC']) expect(makeCard({ ...p, code: [type, order, accent].filter(Boolean).join('-') as Code }, w.s, dice(1))).toEqual(cards.get(who));
    w.now = 0;
  });
  it('names only people who live, and never the leader as a friend', () => {
    for (const { w, who, card } of all) for (const x of [...card.talksTo, ...card.trusts, ...card.caresFor, ...card.watches]) {
      expect(w.s.slices.court.people[x]?.dead).toBeNull();
      expect([who, YOU]).not.toContain(x);
    }
  });
  it('has wishes that do not fight each other', () => {
    for (const { card } of all) {
      expect(card.want).not.toEqual(card.settlesFor);
      expect(toward(card.want, card.fear)).not.toBe(1);
      expect(toward(card.want, card.line)).not.toBe(1);
      expect(card.trusts.length).toBeGreaterThan(0);
      expect(card.watches.length).toBeGreaterThan(1);
    }
  });
  it('wants what costs others, or nobody can give', () => {
    const yours = all.filter(({ w, who }) => w.s.slices.land.places[w.s.slices.court.people[who]!.home]!.answersTo === 'w:you');
    const none = Math.round((100 * yours.filter(({ w, card }) => !couldGive(YOU, card.want, w.s)).length) / yours.length);
    const costs = all.filter(({ w, who, card }) => (card.want.that === 'gets' && card.want.what !== null && ![null, who].includes(ownerOf(card.want.what, w.s))) || card.want.not || card.want.that === 'pays').length;
    expect(none).toBeGreaterThanOrEqual(20);
    expect(none).toBeLessThanOrEqual(45);
    expect(share(costs)).toBeGreaterThanOrEqual(12);
    expect(share(costs)).toBeLessThanOrEqual(40);
  });
  it('gives no type a wish of its own', () => {
    const kind = (c: Card): string => `${c.want.that} ${(c.want.what ?? '-')[0]}${c.want.what?.startsWith('t:') || c.want.what?.startsWith('s:') ? c.want.what : ''}`, by: Record<string, Record<string, number>> = {}, sum: Record<string, number> = {}, of: Record<string, number> = {};
    for (const { w, who, card } of all) {
      const type = w.s.slices.court.people[who]!.code!.slice(0, 3);
      (by[kind(card)] ??= {})[type] = (by[kind(card)]![type] ?? 0) + 1;
      sum[kind(card)] = (sum[kind(card)] ?? 0) + 1;
      of[type] = (of[type] ?? 0) + 1;
    }
    for (const k in by) for (const t in of) {
      const expected = (sum[k]! * of[t]!) / all.length;
      if (expected >= 12) expect([k, t, (by[k]![t] ?? 0) <= 2 * expected]).toEqual([k, t, true]);
    }
  });
  it('leaves about half of them another door', () => {
    const doors = share(all.filter((x) => x.card.elsewhere.length > 0).length), dates = share(all.filter((x) => x.card.ownDate).length);
    expect(doors).toBeGreaterThan(35);
    expect(doors).toBeLessThan(65);
    expect(Math.abs(dates - 40)).toBeLessThan(6);
  });
});
