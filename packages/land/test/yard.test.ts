/** The voice of the seat has had enough, and the ruler is the holder: docs/plan/land-and-rivals.md, section 19. */
import { expect, it } from 'vitest';
import type { FactId, Hold, PersonId, Place, PlaceId, PowerId, State } from '@holds/contracts';
import { ctxOf, emptyState, kitWith, personOf } from '../lab/state.ts';
import { yard, yardAt } from '../src/yard.ts';

const YOU: PowerId = 'w:you', GREAT: PowerId = 'w:great', DAY = 1440;
/** A seat with a voice, a judge and a steward, and a guard. `thinks`: the margins of the three. */
function world(guard: number, thinks: Partial<Record<PersonId, number>>, under: PowerId | null = null) {
  const s: State = emptyState(1), seat: PlaceId = 'l:seat';
  const person = (id: PersonId, at: PlaceId): void => { s.slices.court.people[id] = personOf({ id, as: 'household', at, people: 'n:river' }, 0); };
  for (const id of ['p:you', 'p:voice', 'p:judge', 'p:steward', 'p:daughter'] as const) person(id, seat);
  person('p:king', 'l:far');
  s.slices.land.places[seat] = { id: seat, name: seat, people: 'n:river', x: 0, y: 0, kind: 'town', households: 400, larder: 0, stock: { grain: 0, silver: 0, hands: 400 }, wall: 0, gift: null, holder: 'p:you', voice: 'p:voice', answersTo: YOU, works: [] } satisfies Place;
  s.slices.rivals.powers = {
    [YOU]: { id: YOU, name: YOU, head: 'p:you', seat, council: [], heir: null, under, custom: 'custom.eldest' }, [GREAT]: { id: GREAT, name: GREAT, head: 'p:king', seat: 'l:far', council: [], heir: null, under: null, custom: 'custom.eldest' },
  };
  for (const [job, who] of [['judge', 'p:judge'], ['steward', 'p:steward']] as const) s.slices.court.posts[`j:${job}@seat`] = { id: `j:${job}@seat`, job, of: YOU, at: [seat], who, since: 0 } as never;
  if (guard > 0) s.slices.war.bands['b:guard'] = { id: 'b:guard', of: YOU, captain: 'p:c', from: null, men: guard, mounted: false, at: seat, homeBy: null, food: 0, unpaid: 0 };
  const c = ctxOf(s, kitWith({ court: { under: () => ['p:you', 'p:voice'] } as never })), margins: Partial<Record<PersonId, number>> = { 'p:voice': -1, 'p:judge': 1, 'p:steward': 1, ...thinks };
  const out = yard({ at: 10 * DAY, to: 'land', what: 'yard', data: { who: 'p:voice', at: seat, of: YOU, news: null as FactId | null } }, c, kitWith({}), (who) => ({ margin: margins[who] ?? 0, because: [{ kind: 'habit', weight: 0, fact: null, fn: null, line: 'x' }] }) as unknown as Hold, () => 'p:daughter');
  const p = s.slices.land.places[seat]!;
  return [out.facts.map((f) => f.kind).join(' '), p.answersTo, p.holder];
}

it('happens in the watch after the next six in the morning', () => {
  expect([yardAt(10 * DAY), yardAt(10 * DAY + 360), yardAt(10 * DAY + 361), yardAt(10 * DAY + 1000)]).toEqual([10 * DAY + 600, 11 * DAY + 600, 11 * DAY + 600, 11 * DAY + 600]);
});
it('comes to nothing if the voice has thought better of it by then', () => { expect(world(0, { 'p:voice': 0 })).toEqual(['', YOU, 'p:you']); });
it('splits the town if as many stand behind the ruler', () => {
  expect(world(0, {})).toEqual(['place.split', YOU, 'p:you']);
  expect(world(30, { 'p:judge': -1 })).toEqual(['place.split', YOU, 'p:you']);
});
it('gives the town to the voice’s house if fewer do, and then it stands alone or under whoever stood above', () => {
  expect(world(29, { 'p:judge': -1, 'p:steward': -1 })).toEqual(['place.left', null, 'p:daughter']);
  expect(world(0, { 'p:judge': -1 }, GREAT)).toEqual(['place.left place.joined', GREAT, 'p:daughter']);
});
