/** At the accounts whoever could not hold out anyway gives in to the only one who could take them. */
import { expect, it } from 'vitest';
import type { Act, Because, Decision, Hold, Kit, NewFact, Outcome, PersonId, Place, PlaceId, Power, PowerId, State } from '@holds/contracts';
import { ctxOf, emptyState, kitWith, personOf, store } from '../lab/state.ts';
import { terms } from '../src/terms.ts';

const GREAT: PowerId = 'w:great', SMALL: PowerId = 'w:small';
const tie = [{ kind: 'tie', weight: 1, fact: null, fn: null, line: 'because.tie' }] as Because;
/** A small ruler with a seat, a mill and a ford, and a great one whose door is open to them. */
function world({ men = 120, own = 10, doors = [GREAT], says = 'usual', margins = {} }: { men?: number; own?: number; doors?: PowerId[]; says?: Decision['does']; margins?: Partial<Record<PersonId, number>> } = {}) {
  const s: State = emptyState(1), asked: Act[] = [];
  const place = (id: PlaceId, holder: PersonId, answersTo: PowerId | null, households: number): void => {
    s.slices.land.places[id] = { id, name: id, people: 'n:river', x: 0, y: 0, kind: 'town', households, larder: 0, stock: { grain: 0, silver: 0, hands: households }, wall: 0, gift: null, holder, voice: holder, answersTo, works: [] } satisfies Place;
    s.slices.court.people[holder] = personOf({ id: holder, as: 'holder', at: id, people: 'n:river' }, 0);
  };
  place('l:mill', 'p:mill', SMALL, 200); place('l:seat', 'p:small', SMALL, 400); place('l:ford', 'p:ford', SMALL, 200); place('l:far', 'p:great', GREAT, 1500); place('l:alone', 'p:alone', null, 300);
  const power = (id: PowerId, head: PersonId, seat: PlaceId): Power => ({ id, name: id, head, seat, council: [], heir: null, under: null, custom: 'custom.eldest' });
  s.slices.rivals.powers = { [GREAT]: power(GREAT, 'p:great', 'l:far'), [SMALL]: power(SMALL, 'p:small', 'l:seat') };
  const band = (id: string, of: PowerId, n: number, from: PlaceId | null = null): void => { s.slices.war.bands[`b:${id}`] = { id: `b:${id}`, of, captain: 'p:c', from, men: n, mounted: false, at: 'l:far', homeBy: null, food: 0, unpaid: 0 }; };
  band('great', GREAT, men); band('called', GREAT, 900, 'l:far'); band('small', SMALL, own);
  const kit: Kit = kitWith({ mind: { decide: (_who: PersonId, a: Act) => { asked.push(a); return { does: says }; } } as unknown as Kit['ask']['mind'] });
  const { accounts, hear } = terms(kit, { ties: () => [], burdens: () => [], doors: (who) => (who === 'p:small' ? doors : []) }, (_c, who) => ({ margin: margins[who] ?? 2, because: tie }) as unknown as Hold);
  const c = ctxOf(s, kit), says_ = (f: Partial<NewFact> & { kind: string }): Outcome<'land'> | null => hear(s.facts[store(s, { at: 0, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f } as unknown as NewFact)]!, c);
  return { s, asked, year: () => accounts(c), hears: says_, whose: () => ['l:seat', 'l:mill', 'l:ford', 'l:alone'].map((id) => s.slices.land.places[id as PlaceId]!.answersTo?.slice(2) ?? 'none').join(' ') };
}

it('comes in to the one who could take it, keeps the seat, and loses whoever would not follow', () => {
  const w = world({ margins: { 'p:ford': 0 } }), out = w.year();
  expect(w.whose()).toBe('great great none none');
  expect(out.facts.map((f) => [f.kind, f.where, f.by, f.data, f.cause])).toEqual([
    ['place.left', 'l:seat', 'p:small', { from: SMALL, to: GREAT }, []], ['place.joined', 'l:seat', 'p:small', { from: SMALL, to: GREAT }, [0]],
    ['place.left', 'l:ford', 'p:small', { from: SMALL, to: null }, [0]],
    ['place.left', 'l:mill', 'p:small', { from: SMALL, to: GREAT }, [0]], ['place.joined', 'l:mill', 'p:small', { from: SMALL, to: GREAT }, [3]],
  ]);
  expect(w.s.slices.land.places['l:seat']!.holder).toBe('p:small');
  expect(out.acts).toMatchObject([{ by: 'p:great', verb: 'swear', to: ['p:small'], give: [{ that: 'holds', who: 'p:small', what: 'l:seat' }] }]);
  expect(w.asked).toMatchObject([{ by: 'p:great', verb: 'ask', want: [{ that: 'gets', who: GREAT, what: 'l:seat' }] }]);
});
it.each([
  ['with fewer than three times their guard', { own: 41 }], ['with less than a man for eight households, whoever is called to arms', { men: 99, own: 0 }],
  ['if there is another door', { doors: [GREAT, 'w:other'] as PowerId[] }], ['if the ruler refuses', { says: 'refuses' as Decision['does'] }],
])('does not come in %s', (_name, how) => {
  const w = world(how);
  expect([w.year().facts, w.whose()]).toEqual([[], 'small small small none']);
});
it('asks the player by an envoy, and waits for the answer', () => {
  const w = world();
  w.s.slices.court.leader = 'p:small';
  const out = w.year(), envoy = out.acts[0]!;
  expect([w.whose(), out.facts, envoy.by, envoy.verb]).toEqual(['small small small none', [], 'p:great', 'ask']);
  const asked = store(w.s, { at: 0, where: 'l:seat', by: 'p:great', who: ['p:small'], act: envoy, data: null, charges: [], cause: [], seenBy: [], kind: 'asked' } as unknown as NewFact);
  expect(w.hears({ kind: 'answered', by: 'p:small', act: envoy, data: { does: 'refuses', asksFor: null } })).toBe(null);
  const came = w.hears({ kind: 'vow.made', by: 'p:small', act: { ...envoy, by: 'p:small', to: ['p:great'], verb: 'promise', about: asked, want: [] }, data: { vow: 'v:x' } } as never);
  expect([came!.facts.length, w.whose()]).toEqual([6, 'great great great none']);
});
it('is what anybody means who says yes to it, whatever the guards are', () => {
  const w = world({ men: 0 }), a = { by: 'p:great', verb: 'ask', to: ['p:small'], venue: 'table', at: 'l:seat', before: [], about: null, say: null, give: [], until: null } as const;
  expect(w.hears({ kind: 'answered', by: 'p:small', act: { ...a, want: [{ that: 'gets', who: GREAT, what: 'l:mill' }] } as never, data: { does: 'as-you-would', asksFor: null } })).toBe(null);
  expect(w.hears({ kind: 'answered', by: 'p:small', act: { ...a, want: [{ that: 'gets', who: GREAT, what: 'l:seat' }] } as never, data: { does: 'as-you-would', asksFor: null } })).not.toBe(null);
  expect(w.whose()).toBe('great great great none');
});
it('turns a place that somebody yields, or everything they rule, and nothing for a field', () => {
  const w = world(), yields = (place: PlaceId | null): unknown => w.hears({ kind: 'yielded', by: 'p:small', where: 'l:seat', data: { to: GREAT, place } });
  yields('l:mill');
  expect(w.whose()).toBe('small great small none');
  w.s.slices.war.field = {} as never;
  expect([yields(null), w.whose()]).toEqual([null, 'small great small none']);
  w.s.slices.war.field = null;
  yields(null);
  expect(w.whose()).toBe('great great great none');
});
