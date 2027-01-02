/** What a neighbour wants for keeping still, what each payment teaches, and what a lost battle costs. */
import { expect, it } from 'vitest';
import type { Act, Goal, PersonId, PowerId } from '@holds/contracts';
import { sentence } from '../../src/half.ts';
import { pacts } from '../../src/league/pacts.ts';
import { names, priceOf, still, type Price } from '../../src/league/still.ts';
import { headOf } from './country.ts';
import { Country } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', SARN: PowerId = 'w:sarn-ford', FAR: PowerId = 'w:far-gate';
const grey = headOf('grey-stairs'), well = headOf('white-well'), sarn = headOf('sarn-ford'), far = headOf('far-gate');
const stays = (who: PersonId, what: PowerId): Goal => ({ that: 'stays', who, what }), silver = (who: PersonId, n: number): Goal => ({ that: 'gets', who, what: 's:silver', n });
const peace = (by: PersonId, mine: PowerId, to: PersonId, theirs: PowerId, give: Goal[] = [], at: Act['at'] = 'l:white-well'): Act => ({ by, verb: 'offer', to: [to], venue: 'letter', at, before: [], about: theirs, say: sentence({ aim: 'guard' }), give: [stays(by, theirs), ...give], want: [stays(to, mine)], until: null });
const calm = (): Country => { const w = new Country(() => 'usual').days(1); for (const p of [grey, sarn, far]) w.wants(p, { that: 'stays', who: p, what: null }, { that: 'dies', who: p, what: null }); return w; };
const price = (w: Country, of: PowerId, from: PowerId): Price => w.inside((c) => priceOf({ ask: c.ask, s: c.s }, c.mine.powers[of]!, c.mine.powers[from]!));
const sends = (w: Country, a: Act): Country => w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: JSON.parse(JSON.stringify(a)) }).days(8);
const why = (w: Country, who: PersonId, a: Act): string[] => w.inside((c) => still({ ask: c.ask, s: c.s }, who, a)).map((r) => `${r.line.slice(8)} ${r.weight}`);

it('everybody names silver, more if they have more riders', () => {
  const w = calm(), small = price(w, SARN, WELL), great = price(w, GREY, WELL);
  expect(small.says).toMatchObject({ that: 'gets', who: sarn, what: 's:silver' });
  expect(great.says.n!).toBeGreaterThan(small.says.n!);
  expect(small).toMatchObject({ truly: null, land: null });
});
it('each payment teaches the price, to whoever had it and to whoever heard of it', () => {
  const w = calm(), before = price(w, GREY, WELL).says.n!, others = price(w, SARN, WELL).says.n!;
  sends(w, peace(well, WELL, grey, GREY, [silver(grey, before)]));
  expect(pacts({ s: w.s })).toHaveLength(1);
  const after = price(w, GREY, WELL).says.n!;
  expect(after).toBeGreaterThan(before);
  expect(price(w, GREY, FAR).says.n).toBe(before);
  expect(price(w, SARN, WELL).says.n).toBe(others);
});
it('what they really want stands on their card: a marriage, somebody back, a third one kept away, or a land of yours', () => {
  const w = calm(), wed: Goal = { that: 'marries', who: sarn, what: well };
  w.wants(sarn, wed);
  expect(price(w, SARN, WELL).truly).toEqual(wed);
  w.wants(sarn, { that: 'stays', who: sarn, what: null }, { that: 'gets', who: GREY, what: 'l:sarn-ford' });
  expect(price(w, SARN, WELL).truly).toEqual({ that: 'stays', who: well, what: GREY, not: true });
  w.wants(sarn, { that: 'gets', who: sarn, what: 'l:five-elms' });
  expect(price(w, SARN, WELL).land).toMatchObject({ what: 'l:five-elms' });
  expect(price(w, SARN, GREY).land).toBeNull();
});
it('a ruler says what speaks for it: what they really want, their price, or too little', () => {
  const w = calm(), wed: Goal = { that: 'marries', who: sarn, what: well }, n = price(w, SARN, WELL).says.n!;
  expect(why(w, sarn, peace(well, WELL, sarn, SARN))).toEqual([]);
  expect(why(w, sarn, peace(well, WELL, sarn, SARN, [silver(sarn, n)]))).toEqual(['price 1']);
  expect(why(w, sarn, peace(well, WELL, sarn, SARN, [silver(sarn, n - 1)]))).toEqual(['too-little -1']);
  w.wants(sarn, wed);
  expect(why(w, sarn, peace(well, WELL, sarn, SARN, [{ that: 'marries', who: well, what: sarn }]))).toEqual(['truly 2']);
  w.wants(sarn, { that: 'gets', who: sarn, what: 'l:five-elms' });
  expect(why(w, sarn, peace(well, WELL, sarn, SARN, [silver(sarn, n)]))).toEqual(['price 1', 'land -2']);
  expect(why(w, sarn, { ...peace(well, WELL, sarn, SARN), about: GREY })).toEqual([]);
  expect(w.inside((c) => names({ ask: c.ask, s: c.s }, sarn, peace(well, WELL, sarn, SARN)))).toMatchObject({ what: 's:silver', n });
});
it('whoever was paid for keeping still is free once they hear that the other one has lost a battle', () => {
  const lost = (w: Country): Country => w.soon({ at: w.now + 1, to: 'war', what: 'test.lost', data: { of: WELL, to: FAR, at: 'l:five-elms', seenBy: [grey, sarn] } }).days(6);
  const w = calm();
  sends(sends(w, peace(well, WELL, grey, GREY, [silver(grey, 60)])), peace(well, WELL, sarn, SARN));
  expect(pacts({ s: w.s })).toHaveLength(2);
  lost(w);
  expect(pacts({ s: w.s }).map((p) => p.with)).toEqual([sarn]);
  expect(w.made('vow.released').map((f) => f.by)).toEqual([grey]);
  expect(w.made('vow.broken')).toEqual([]);
});
it('a battle that nobody won frees nobody, and grain that somebody did not ask for is no insult', () => {
  const w = calm();
  sends(w, peace(well, WELL, sarn, SARN, [silver(sarn, 50)]));
  w.soon({ at: w.now + 1, to: 'war', what: 'test.lost', data: { of: WELL, to: null, at: 'l:five-elms', seenBy: [grey, sarn] } }).days(6);
  expect(pacts({ s: w.s })).toHaveLength(1);
  expect(why(w, sarn, peace(well, WELL, sarn, SARN, [{ that: 'gets', who: sarn, what: 's:grain', n: 900 }]))).toEqual([]);
});
