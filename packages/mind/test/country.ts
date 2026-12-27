/** A country of six places by hand: families, holders, captains, posts, and a life for everybody who is grown. */
import type { Card, Person, PersonId, PlaceId, Skill } from '@holds/contracts';
import { drawCode } from '../src/between/contact.ts';
import { makeCard } from '../src/person/card.ts';
import { dice, World, YOU } from './world.ts';

export const PLACES: PlaceId[] = ['l:seat', 'l:ferry', 'l:mill', 'l:hill', 'l:salt', 'l:shrine'], YEAR = 518400;
const SKILLS: Skill[] = ['command', 'count', 'build', 'heal', 'speak', 'judge', 'scout', 'trade', 'rite', 'ride', 'read'];
/** Six places, twenty-four houses in each: a couple with two children, and in every third house an old parent. */
export function country(seed: number): { w: World; cards: Map<PersonId, Card> } {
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
