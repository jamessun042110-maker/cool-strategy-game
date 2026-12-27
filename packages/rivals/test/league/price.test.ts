import { describe, expect, it } from 'vitest';
import type { Act, Decision, Fact, Goal, PersonId, PowerId } from '@holds/contracts';
import { bound, leagues } from '../../src/league/pacts.ts';
import { headOf } from './country.ts';
import { Country } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', well = headOf('white-well'), sarn = headOf('sarn-ford');
const silver = (n: number): Goal => ({ that: 'gets', who: sarn, what: 's:silver', n });
/** Sarn wants this for coming, and everybody else is silent. Whoever offers it gets a yes, unless Sarn has thought of something new by then. */
const asks = (g: Goal, then: Decision['does'] = 'own-way') => (who: PersonId, a: Act): Partial<Decision> | null =>
  (who !== sarn || a.verb !== 'offer' ? { does: 'stalls' } : a.give.some((x) => x.what === g.what) ? { does: then, asksFor: { ...g, what: 's:grain' } } : { does: 'asks-for', asksFor: g });
const letters = (w: Country): Fact[] => w.made('asked').filter((f) => f.by === well && f.who.includes(sarn) && f.act!.about === GREY);
const calls = (answers: ReturnType<typeof asks>): Country => new Country(answers).calls(WELL, GREY, { at: 'l:red-ford' });

describe('somebody who names a price for coming', () => {
  it('gets a second letter with it, and the silver follows the yes', () => {
    const w = calls(asks(silver(20))).days(12), [first, second] = letters(w), store = 180;
    expect(second!.act!.give).toEqual([...first!.act!.give, silver(20)]);
    expect(second!.act!.say).toEqual(first!.act!.say);
    expect(w.fact(second!.cause[0]!)).toMatchObject({ kind: 'answered', by: sarn });
    expect(leagues(w)[0]!.members.map((m) => m.with)).toEqual([sarn]);
    expect(w.days(2).made('shared').filter((f) => f.by === well).map((f) => f.act!.give)).toEqual([[silver(20)]]);
    expect(w.s.slices.land.places['l:white-well']!.stock.silver).toBe(store - 20);
    expect(w.days(60).made('shared').filter((f) => f.by === well)).toHaveLength(1);
  });

  it('gets no more than a third of what lies in the store, and no third letter', () => {
    expect(letters(calls(asks(silver(61))).days(20))).toHaveLength(1);
    expect(letters(calls(asks(silver(60), 'asks-for')).days(30))).toHaveLength(2);
  });

  it('can ask for another place, but not for the one it is all about', () => {
    const other: Goal = { that: 'gets', who: sarn, what: 'l:stone-bridge' }, w = calls(asks(other)).days(12);
    expect(letters(w)[1]!.act!.give).toEqual([other]);
    expect(leagues(w)[0]!.members[0]!.act.give).toEqual([other]);
    expect(letters(calls(asks({ ...other, what: 'l:red-ford' })).days(20))).toHaveLength(1);
  });

  it('leaves when nothing has come after sixty days, and the word was broken by whoever did not send it', () => {
    const w = calls(asks(silver(20)));
    while (leagues(w).length === 0) w.days(1);
    w.s.slices.land.places['l:white-well']!.stock.silver = 0;
    expect(w.days(110).made('shared').filter((f) => f.by === well)).toEqual([]);
    expect(w.made('vow.broken').map((f) => f.by)).toEqual([well]);
    expect(leagues(w)).toEqual([]);
    expect(w.inside((c) => bound(c, c.s.slices.rivals.powers[WELL]!))).toEqual([]);
  });
});

it('nobody writes again to somebody who has said no, before a year has gone by', () => {
  const w = new Country(() => 'refuses').calls(WELL, GREY).days(10), asked = (): number => letters(w).length;
  expect(asked()).toBe(1);
  w.calls(WELL, GREY).days(10);
  expect(asked()).toBe(1);
  w.days(345).calls(WELL, GREY).days(10);
  expect(asked()).toBe(2);
});
