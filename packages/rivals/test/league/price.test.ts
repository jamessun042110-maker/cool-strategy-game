import { describe, expect, it } from 'vitest';
import type { Act, Decision, Fact, Goal, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { sentence } from '../../src/half.ts';
import { bound, leagues, price, shareOf } from '../../src/league/pacts.ts';
import { DAY, YOU } from '../play.ts';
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

describe('prices, when more than one asks', () => {
  const cook = headOf('cold-kitchen'), ferry = headOf('low-ferry'), gate = headOf('far-gate'), hollow = headOf('hollow-way');
  /** Each of them wants this for coming, and says yes to whoever offers it. */
  const wants = (all: Partial<Record<PersonId, [Goal['what'], number?]>>) => (who: PersonId, a: Act): Partial<Decision> | null => {
    const x = all[who];
    if (!x || a.verb !== 'offer') return { does: 'stalls' };
    return a.give.some((g) => g.what === x[0]) ? { does: 'own-way' } : { does: 'asks-for', asksFor: { that: 'gets', who, what: x[0], ...(x[1] ? { n: x[1] } : {}) } };
  };
  it('one place is promised to one of them, also while the letter is still on the road', () => {
    const w = new Country(wants({ [sarn]: ['l:salt-pans'], [cook]: ['l:salt-pans'] })).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), all = leagues(w).flatMap((l) => l.members.map(shareOf)).filter((x) => x === 'l:salt-pans');
    expect(all).toHaveLength(1);
  });

  it('no more than a third of the store is promised, all letters together', () => {
    const w = new Country(wants({ [sarn]: ['s:silver', 46], [cook]: ['s:silver', 46], [ferry]: ['s:silver', 46], [gate]: ['s:silver', 46] })).calls(WELL, GREY, { at: 'l:red-ford' }).days(20);
    const sums = w.made('asked').filter((f) => f.by === well).flatMap((f) => f.act!.give).reduce((n, g) => n + (g.what === 's:silver' ? g.n! : 0), 0);
    expect(sums).toBe(46);
    expect(w.days(90).made('vow.broken')).toEqual([]);
  });

  it('one payment settles one promise, and it is the same whether it goes to somebody or to their town', () => {
    const w = new Country((who) => (who === cook ? 'usual' : 'refuses')), to = (n: number, who: Goal['who']): Goal => ({ that: 'gets', who, what: 's:silver', n });
    const calls = (about: PowerId): void => { w.do('offer', { venue: 'letter', to: [cook], about, say: sentence({ aim: 'guard' }), give: [to(20, cook)], want: [{ that: 'stays', who: cook, what: 'w:you' }] }, (f) => f.aims.includes('guard')); w.days(5); };
    calls('w:oxwait');
    calls(GREY);
    const owes = (): number[] => leagues(w).filter((l) => l.convener === YOU).map((l) => l.members.flatMap((m) => price(w, m)).reduce((n, g) => n + g.n!, 0));
    expect(owes()).toEqual([20, 20]);
    w.do('share', { venue: 'letter', to: [cook], give: [to(20, 'l:cold-kitchen')] });
    w.days(3);
    expect(owes()).toEqual([0, 20]);
    w.do('share', { venue: 'letter', to: [cook], give: [to(15, cook)] });
    w.days(3);
    expect(owes()).toEqual([0, 5]);
  });

  it('a place that somebody has refused is free for the next', () => {
    const at: PlaceId = 'l:sallow-weir', w = new Country((who, a) => (who === cook && a.verb === 'offer' ? 'refuses' : wants({ [ferry]: [at] })(who, a))).soon({ at: 2, to: 'rivals', what: 'test.acts', data: JSON.parse(JSON.stringify({
      by: hollow, verb: 'offer', to: [cook], venue: 'letter', at: 'l:hollow-way', before: [], about: 'w:oxwait', say: sentence({ aim: 'take', about: 'l:mill-end', by: 300 * DAY }), give: [{ that: 'gets', who: cook, what: at }], want: [], until: null })) }).days(10);
    w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: JSON.parse(JSON.stringify({ by: hollow, verb: 'offer', to: [ferry], venue: 'letter', at: 'l:hollow-way', before: [], about: 'w:oxwait', say: sentence({ aim: 'take', about: 'l:mill-end', by: 300 * DAY }), give: [], want: [], until: null })) }).days(10);
    expect(leagues(w).flatMap((l) => l.members.map((m) => [m.with, shareOf(m)]))).toEqual([[ferry, at]]);
  });
});

describe('a price that cannot be met today', () => {
  const taken = (w: Country, since: number, days: number): Country => { w.until(since).s.slices.war.taken[well] = { by: GREY, since: w.now }; w.days(days); delete w.s.slices.war.taken[well]; return w; };
  it('is written again tomorrow', () => {
    const w = calls(asks(silver(20)));
    while (w.made('answered').filter((f) => f.by === sarn).length === 0) w.days(1);
    // On the road when the answer comes, and home again two days later.
    w.s.slices.time.bodies[well]!.at = 'l:old-toll';
    w.days(4).s.slices.time.bodies[well]!.at = 'l:white-well';
    expect(letters(w.days(6))).toHaveLength(2);
  });

  it('is sent by somebody who was a prisoner, as soon as they are let go', () => {
    const w = taken(calls(asks(silver(20))), 5 * DAY + 200, 6).days(70);
    expect(w.made('shared').filter((f) => f.by === well)).toHaveLength(1);
    expect(w.made('vow.broken')).toEqual([]);
  });

  it('is heard at the second call, if there was no answer to the first', () => {
    let first = true;
    const w = new Country((who, a) => (first ? 'stalls' : asks(silver(20))(who, a))).calls(WELL, GREY, { at: 'l:red-ford' }).days(45);
    first = false;
    w.calls(WELL, GREY, { at: 'l:red-ford' }).days(15);
    expect(leagues(w)[0]!.members.map((m) => m.with)).toEqual([sarn]);
  });
});
