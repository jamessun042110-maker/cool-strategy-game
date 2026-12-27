/** A ruler is dead. Custom names one, somebody else claims the power, and every holder chooses whom to follow. */
import { expect, it } from 'vitest';
import type { Because, Hold, MindApi, NewFact, PersonId, Place, PlaceId, Power, PowerId } from '@holds/contracts';
import { fresh, simOf } from '../lab/sim.ts';
import { emptyState, kitWith, personOf } from '../lab/state.ts';
import { answers } from '../src/ties/index.ts';

const DAY = 1440, OLD: PowerId = 'w:old', NEW: PowerId = 'w:uncle', TOWNS: PlaceId[] = ['l:seat', 'l:uncle', 'l:near', 'l:far'];
const fact = (f: Partial<NewFact> & { kind: string }): NewFact => ({ at: 0, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f }) as unknown as NewFact;
const holder = (at: PlaceId): PersonId => (at === 'l:seat' ? 'p:heir' : at === 'l:uncle' ? 'p:uncle' : `p:holder-${at.slice(2)}`);

/** What each holder thinks of the two, before anything leans. Whoever is not named here has 2 for the heir and nothing for anybody else. */
function realm(margins: Partial<Record<PersonId, [number, number]>>) {
  const s = emptyState(3);
  s.slices.land.places = Object.fromEntries(TOWNS.map((id): [PlaceId, Place] => [id, {
    id, name: id, people: 'n:river', x: 0, y: 0, kind: 'town', households: 300, larder: 9000, stock: { grain: 100, silver: 50, hands: 300 }, wall: 0, gift: null, holder: holder(id), voice: `p:voice-${id.slice(2)}`, answersTo: OLD, works: [],
  }]));
  s.slices.land.roads = TOWNS.slice(1).map((b) => ({ id: `r:seat-${b}`, a: 'l:seat', b, kind: 'road', days: { summer: 1, winter: 1 } }));
  for (const [i, id] of Object.values(s.slices.land.places).flatMap((p) => [p.holder!, p.voice!]).entries()) s.slices.court.people[id] = personOf({ id, as: 'holder', at: 'l:seat', people: 'n:river' }, i);
  const power = (id: PowerId, head: PersonId, seat: PlaceId): Power => ({ id, name: id, head, seat, council: [], heir: null, under: null, custom: 'custom.eldest' });
  s.slices.rivals.powers = { [OLD]: power(OLD, 'p:heir', 'l:seat'), [NEW]: { ...power(NEW, 'p:uncle', 'l:uncle'), claims: OLD } };
  const hold: MindApi['hold'] = (who, to, ties, burdens, open, leans): Hold => {
    const [heir, uncle] = margins[who] ?? [2, -2], margin = (to === OLD ? heir : uncle) + leans.reduce((n, l) => n + l.weight, 0);
    return { who, to, margin, after: DAY, ties: [...ties], burdens: [...burdens], door: open[0] ?? null, because: [{ kind: 'tie', weight: 1, fact: null, fn: null, line: 'because.tie' }] as Because };
  };
  const sim = simOf(fresh(s), hold);
  const claims = (places?: PlaceId[]): void => {
    sim.emit(fact({ kind: 'ruler.named', where: 'l:seat', who: ['p:heir'], data: { of: OLD, after: 'p:old', custom: 'custom.eldest' }, seenBy: ['p:heir'] }));
    sim.emit(fact({ kind: 'claim.made', where: 'l:uncle', by: 'p:uncle', who: ['p:uncle'], data: { of: OLD, as: NEW, ...(places ? { places } : {}) }, seenBy: ['p:uncle'] }));
    sim.run(30 * DAY);
  };
  return { s, claims, rules: () => TOWNS.map((id) => s.slices.land.places[id]!.answersTo!.slice(2)).join(' ') };
}

it('sends a holder to the claimant they would hold to, and keeps the claimant’s own town with the claimant', () => {
  const { s, claims, rules } = realm({ 'p:holder-near': [0, 2] });
  claims();
  expect(rules()).toBe('old uncle uncle old');
  const near = Object.values(s.facts).filter((f) => f?.where === 'l:near' && (f.kind === 'place.left' || f.kind === 'place.joined'));
  expect(near.map((f) => [f!.kind, f!.by, f!.data])).toEqual([['place.left', 'p:holder-near', { from: OLD, to: NEW }], ['place.joined', 'p:holder-near', { from: OLD, to: NEW }]]);
});
it('costs one point of freedom, but not where custom has given the place to the claimant', () => {
  const some: Parameters<typeof realm>[0] = { 'p:holder-near': [0, 1], 'p:holder-far': [0, 1] }, whole = realm(some), divided = realm(some);
  whole.claims();
  expect(whole.rules()).toBe('old uncle old old');
  divided.claims(['l:uncle', 'l:far']);
  expect(divided.rules()).toBe('old uncle old uncle');
});
it('keeps a place with the heir on a draw', () => {
  const { claims, rules } = realm({ 'p:holder-near': [1, 2], 'p:holder-far': [3, 3] });
  claims();
  expect(rules()).toBe('old uncle old old');
});
it('opens the claimant’s door to the whole realm, or only to what custom gives', () => {
  const open = (places?: PlaceId[]): string[] => {
    const { s, claims } = realm({});
    claims(places);
    return TOWNS.slice(2).filter((at) => answers(kitWith()).doors(holder(at), s).includes(NEW));
  };
  expect([open(), open(['l:uncle', 'l:far'])]).toEqual([['l:near', 'l:far'], ['l:far']]);
});
