/** How somebody looks to somebody else, and what they are called. */
import type { Face, Int, PersonId, Services, State, Venue, Content } from '@holds/contracts';
import { ageOf, now, placeOf } from '../look.ts';

type S = Readonly<State>;
/** The place of each person in the order in which people came into this world. People who came one after the other never look alike. */
const orders = new WeakMap<object, Map<string, Int>>();
function orderOf(who: PersonId, s: S): Int {
  const { people } = s.slices.court;
  let order = orders.get(people);
  if (!order?.has(who)) { order = new Map(Object.keys(people).map((id, i) => [id, i])); orders.set(people, order); }
  return order.get(who) ?? 0;
}
/** The same number for the same words, always. */
export function hashOf(words: string): Int {
  let h = 7;
  for (let i = 0; i < words.length; i++) h = (Math.imul(h, 31) + words.charCodeAt(i)) >>> 0;
  return h;
}
const STILL: Face['bearing'] = { pose: 'still', at: null, tired: 0, hands: null };

/** "Ulpet of the Late Supper", "Ladle Bren", "Hedda of Orn". The short name stands in `View.names`. */
export function fullName(who: PersonId, s: S, content: Content): string {
  const p = s.slices.court.people[who];
  if (!p) return who;
  const kind = content.peoples.find((x) => x.id === p.people);
  if (!kind?.full) return p.name;
  const parent = p.kin.find((k) => k.as === 'parent')?.who, of = parent ? s.slices.court.people[parent]?.name : undefined, seconds = kind.seconds ?? [];
  return kind.full.replace('{name}', p.name).replace('{parent}', of ?? kind.names[hashOf(who) % Math.max(1, kind.names.length)] ?? p.name)
    .replace('{second}', seconds[hashOf(p.home) % Math.max(1, seconds.length)] ?? p.name);
}
export function face(who: PersonId, by: PersonId, venue: Venue, s: S, ask: Services, content: Content): Face {
  const p = s.slices.court.people[who];
  if (!p) return { id: who, name: who, they: 'she', seed: 0, age: 30, people: content.peoples[0]?.id ?? 'n:river', bearing: STILL, wears: [] };
  const i = orderOf(who, s), wears = content.peoples.find((x) => x.id === p.people)?.wears ?? [], here = placeOf(who, s);
  const seen = who !== by && p.dead === null && here !== null && here === placeOf(by, s);
  return {
    id: who, name: fullName(who, s, content), they: p.sex === 'f' ? 'she' : 'he', seed: 14 * (3 * i + 100) + (i % 14), age: ageOf(p, now(s)), people: p.people,
    bearing: seen ? ask.mind.bearing(who, venue, s, by) : STILL,
    wears: wears.length > 0 ? [{ what: wears[i % wears.length]!, from: null }] : [],
  };
}
