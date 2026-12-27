/** Bread, carts, the cut, hands sent along with an errand, and armed men nobody has spoken of. */
import type { Act, Decision, Make, PersonId, PlaceId, State } from '@holds/contracts';
import { make as mind } from '@holds/mind';
import { describe, expect, it } from 'vitest';
import { make } from '../src/system.ts';
import { DAY, Reign, say, world, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', MARSH: PlaceId = 'l:long-marsh', KITCHEN: PlaceId = 'l:cold-kitchen', ACRE: PersonId = 'p:holder-thin-acre', GUARD: PersonId = 'p:captain-you', THEIRS: PersonId = 'p:captain-grey-stairs';
const minded = (says: Partial<Record<PersonId, Decision['does']>>): Make<'mind'> => (kit) => {
  const real = mind!(kit);
  return { ...real, api: { ...real.api, decide: (who, asked, s) => { const x = says[who], d = real.api.decide(who, asked, s); return x ? { ...d, does: x, asksFor: null } : d; } } };
};
/** An order that somebody else's half of the game would give: the sentence is done by the captain as it stands. */
const sent = (by: PersonId, at: PlaceId, aim: 'take' | 'hold' | 'raid', means: Partial<NonNullable<Act['say']>['means']>): Make<'war'> => (kit) => {
  const real = make(kit);
  return { ...real, system: { ...real.system, due: (d, c) => { const out = real.system.due(d, c); return d.what === 'day' && c.s.slices.time.now < 3 * DAY && c.s.slices.time.now > 2 * DAY ? { ...out, acts: [...out.acts, { by, verb: 'go', to: [], venue: 'road', at, before: [], about: at, say: say({ aim, about: at, means: { stock: {}, bands: [], people: [], ...means } }), give: [], want: [], until: null, cause: [] }] } : out; } } };
};
const store = (s: State, at: PlaceId): number => s.slices.land.places[at]!.stock.grain;
const band = (r: Reign, id: string) => r.bands.find((b) => b.id === id);
const drawn = (r: Reign, at: PlaceId) => r.made('stock.drawn').filter((f) => f.data.from === at && f.data.stock === 'grain' && f.data.to === null && f.by !== null && r.bands.some((b) => b.captain === f.by));

describe('A band', () => {
  it('has bread for ten days, eats it, and then takes a little out of the store every five days', () => {
    const r = new Reign(world({ instead: { war: sent(GUARD, MARSH, 'hold', { bands: ['b:guard-you'] }) } }));
    r.until(5 * DAY);
    expect([band(r, 'b:guard-you')!.at, band(r, 'b:guard-you')!.food]).toEqual([MARSH, 480]);
    r.until(9 * DAY);
    expect(drawn(r, MARSH).length).toBe(1);
    r.until(27 * DAY);
    const all = drawn(r, MARSH);
    expect(all.length).toBeGreaterThan(2);
    for (let i = 1; i < all.length; i++) expect(all[i]!.at - all[i - 1]!.at).toBeGreaterThanOrEqual(5 * DAY);
    for (const f of all) expect([f.by, f.data.n]).toEqual([GUARD, 12]);
  });
  it('goes hungry where the store is empty, and then its captain may go home and say why', () => {
    const of = (does: Decision['does']): Reign => {
      const r = new Reign(world({ instead: { mind: minded({ [GUARD]: does }), war: sent(GUARD, MARSH, 'hold', { bands: ['b:guard-you'] }) } }));
      const empty = (): void => { for (const at of [MARSH, HOME, 'l:thin-acre'] as const) r.s.slices.land.places[at]!.stock.grain = 0; };
      for (let d = 4; d < 21; d++) { r.until(d * DAY); empty(); }
      return r;
    };
    const gone = of('refuses'), stays = of('as-you-would'), why = gone.made('order.bent').find((f) => f.by === GUARD)!;
    expect(band(gone, 'b:guard-you')!.at).toBe(HOME);
    expect([why.because![0].line, why.act!.at]).toEqual(['because.no-bread', HOME]);
    expect([band(stays, 'b:guard-you')!.at, band(stays, 'b:guard-you')!.food]).toEqual([MARSH, 0]);
  });
  it('gets carts from home where the store is empty', () => {
    const r = new Reign(world({ instead: { war: sent(GUARD, MARSH, 'hold', { bands: ['b:guard-you'] }) } })), sent20: number[] = [];
    for (let d = 4; d < 29; d++) { r.until(d * DAY); r.s.slices.land.places[MARSH]!.stock.grain = 0; sent20.push(band(r, 'b:guard-you')!.food); }
    expect(Math.min(...sent20)).toBeGreaterThan(0);
    expect(r.made('stock.drawn').filter((f) => f.by === GUARD).map((f) => [f.data.from, f.data.n]).every(([from, n]) => from === HOME && n === 20)).toBe(true);
  });
  it('takes carts along if grain is in the sentence', () => {
    const r = new Reign(world({ instead: { war: sent(GUARD, KITCHEN, 'hold', { bands: ['b:guard-you'], stock: { grain: 20 } }) } })), before = store(r.s, HOME);
    r.until(5 * DAY);
    expect(store(r.s, HOME)).toBe(before - 20);
    expect(band(r, 'b:guard-you')!.food).toBeGreaterThan(10 * 60);
  });
});

describe('The cut', () => {
  const called = (does: Decision['does']): Reign => {
    const r = new Reign(world({ instead: { mind: minded({ [ACRE]: does }) } }));
    r.until(150 * DAY);
    r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
    r.until(173 * DAY);
    return r;
  };
  it('has everybody at home on the first day of the seventh month', () => {
    const r = called('usual');
    expect(band(r, 'b:levy-thin-acre')!.at).toBe(HOME);
    r.until(181 * DAY);
    expect(r.bands.filter((b) => b.from !== null)).toEqual([]);
    expect(r.s.slices.time.bodies[ACRE]!.at).toBe('l:thin-acre');
  });
  it('waits for a captain who has been asked to stay and has said yes', () => {
    const stays = called('usual'), goes = called('usual');
    stays.do('ask', { to: [ACRE], about: 'b:levy-thin-acre', want: [{ that: 'stays', who: 'b:levy-thin-acre', what: HOME }] }, (f) => f.goals?.want?.some((g) => g.that === 'stays' && g.who === 'b:levy-thin-acre') === true);
    for (const r of [stays, goes]) r.until(183 * DAY);
    expect([band(stays, 'b:levy-thin-acre')?.at, band(goes, 'b:levy-thin-acre')]).toEqual([HOME, undefined]);
    stays.until(215 * DAY);
    expect(band(stays, 'b:levy-thin-acre')).toBeUndefined();
  });
});

describe('Hands without a call', () => {
  it('are forty at most, go under whoever carries the errand, and find their own way home', () => {
    const r = new Reign(world({ instead: { war: sent(ACRE, KITCHEN, 'hold', { stock: { hands: 90 } }) } })), hands = 'b:with-holder-thin-acre';
    r.until(6 * DAY);
    expect(band(r, hands)).toMatchObject({ men: 40, from: 'l:thin-acre', captain: ACRE, at: KITCHEN });
    r.until(50 * DAY);
    expect(band(r, hands)).toBeUndefined();
  });
});

describe('Men on the road', () => {
  it('of whom nobody has spoken are seen half a day before they are here, and nobody knows whose they are', () => {
    // Somebody sends sixty men through your town on the way to somebody else.
    const r = new Reign(world({ instead: { war: sent(THEIRS, MARSH, 'hold', { bands: ['b:guard-grey-stairs'] }) } }));
    r.do('go', { at: 'l:red-ford' }, (f) => f.at === 'l:red-ford');
    r.until(9 * DAY);
    const seen = r.made('enemy-in-sight');
    expect(seen.map((f) => [f.where, f.data.of, f.data.men])).toEqual([['l:red-ford', null, 74]]);
    expect(seen[0]!.seenBy).toContain(YOU);
  });
});
