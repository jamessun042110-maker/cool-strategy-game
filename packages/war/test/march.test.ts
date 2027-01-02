/** Bread, carts, the cut, hands sent along with an errand, and armed men nobody has spoken of. */
import type { Act, Decision, Make, PersonId, PlaceId, State } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import { make } from '../src/system.ts';
import { DAY, errands, Reign, say, world, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', MARSH: PlaceId = 'l:long-marsh', KITCHEN: PlaceId = 'l:cold-kitchen', ACRE: PersonId = 'p:holder-thin-acre', GUARD: PersonId = 'p:captain-you', THEIRS: PersonId = 'p:captain-grey-stairs';
const minded = (says: Partial<Record<PersonId, Decision['does']>>): Make<'mind'> => (kit) => {
  const real = stubs.mind(kit);
  return { ...real, api: { ...real.api, decide: (who, asked, s) => { const x = says[who], d = real.api.decide(who, asked, s); return x ? { ...d, does: x, asksFor: null } : d; } } };
};
const store = (s: State, at: PlaceId): number => s.slices.land.places[at]!.stock.grain;
const band = (r: Reign, id: string) => r.bands.find((b) => b.id === id);
const drawn = (r: Reign, at: PlaceId) => r.made('stock.drawn').filter((f) => f.data.from === at && f.data.stock === 'grain' && f.data.to === null && f.by !== null && r.bands.some((b) => b.captain === f.by));

describe('A band', () => {
  it('has bread for ten days, eats it, and then takes a little out of the store every five days', () => {
    const r = new Reign(world({ instead: { war: errands({ by: GUARD, at: MARSH, aim: 'hold', bands: ['b:guard-you'] }) } }));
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
      const r = new Reign(world({ instead: { mind: minded({ [GUARD]: does }), war: errands({ by: GUARD, at: MARSH, aim: 'hold', bands: ['b:guard-you'] }) } }));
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
    const r = new Reign(world({ instead: { war: errands({ by: GUARD, at: MARSH, aim: 'hold', bands: ['b:guard-you'] }) } })), sent20: number[] = [];
    for (let d = 4; d < 29; d++) { r.until(d * DAY); r.s.slices.land.places[MARSH]!.stock.grain = 0; sent20.push(band(r, 'b:guard-you')!.food); }
    expect(Math.min(...sent20)).toBeGreaterThan(0);
    expect(r.made('stock.drawn').filter((f) => f.by === GUARD).map((f) => [f.data.from, f.data.n]).every(([from, n]) => from === HOME && n === 20)).toBe(true);
  });
  it('takes carts along if grain is in the sentence', () => {
    const r = new Reign(world({ instead: { war: errands({ by: GUARD, at: KITCHEN, aim: 'hold', bands: ['b:guard-you'], stock: { grain: 20 } }) } })), before = store(r.s, HOME);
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

describe('Nobody is left standing somewhere', () => {
  const levy = (r: Reign, by: PersonId, at: PlaceId, homeBy: number): void => {
    r.s.slices.war.bands['b:levy-thin-acre'] = { id: 'b:levy-thin-acre', of: 'w:you', captain: by, from: 'l:thin-acre', men: 70, mounted: false, at, homeBy, food: 700, unpaid: 0 };
  };
  it('if their captain is called back on the road, they turn round with him', () => {
    for (const aim of ['come-back', 'hold'] as const) {
      const r = new Reign(world({ instead: { mind: minded({ [ACRE]: 'usual' }) } }));
      r.until(2 * DAY);
      r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
      for (let i = 0; i < 60 && typeof band(r, 'b:levy-thin-acre')?.at !== 'object'; i++) r.do('wait', { until: r.now + 60 });
      r.do('order', { to: [ACRE], about: 'l:thin-acre', say: say({ aim, about: 'l:thin-acre' }) }, (f) => f.venue === 'letter' && f.aims.includes(aim));
      r.until(9 * DAY);
      expect(r.s.slices.time.bodies[ACRE]!.at).toBe('l:thin-acre');
      expect(band(r, 'b:levy-thin-acre')?.at ?? 'at home').toBe(aim === 'hold' ? 'l:thin-acre' : 'at home');
      r.until(45 * DAY);
      expect(band(r, 'b:levy-thin-acre')).toBeUndefined();
    }
  });
  it('comes home with you if you turn round after you have passed a place, and so does whoever rode beside you', () => {
    // Somebody stops you on the second stretch.
    const stops: Make<'war'> = (kit) => { const real = make(kit); return { ...real, system: { ...real.system, due: (d, c) => { const out = real.system.due(d, c), { now } = c.s.slices.time; return d.what === 'day' && Math.floor(now / DAY) === 4 ? { ...out, facts: [...out.facts, { kind: 'wake', at: now, where: null, by: null, who: [YOU], act: null, data: null, charges: [], cause: [], seenBy: [YOU] } as never] } : out; } } }; };
    const r = new Reign(world({ instead: { war: stops } }));
    r.until(2 * DAY);
    r.s.slices.war.bands['b:levy-thin-acre'] = { ...r.s.slices.war.bands['b:guard-you']!, id: 'b:levy-thin-acre', captain: YOU, from: 'l:thin-acre', homeBy: 40 * DAY, food: 700 };
    r.do('go', { at: 'l:grey-stairs', say: say({ aim: 'hold', about: 'l:grey-stairs', means: { stock: {}, bands: ['b:guard-you', 'b:levy-thin-acre'], people: [] } }) }, (f) => f.aims.includes('hold') && f.means !== null);
    expect(r.s.slices.time.bodies[YOU]!.at).toMatchObject({ road: ['l:red-ford', 'l:grey-stairs'] });
    r.do('go', { at: HOME });
    r.until(12 * DAY);
    expect(['b:guard-you', 'b:levy-thin-acre'].map((id) => band(r, id)!.at)).toEqual([HOME, HOME]);
  });
  it('if they are on a road and nobody leads them, they come out of it', () => {
    const r = new Reign();
    r.until(2 * DAY);
    Object.assign(band(r, 'b:guard-you')!, { at: { road: [HOME, MARSH], left: r.now, due: r.now + 600 } });
    r.until(4 * DAY);
    expect(band(r, 'b:guard-you')!.at).toBe(MARSH);
  });
  it('if their captain is elsewhere when their days are over, somebody else of theirs leads them, or they find the way', () => {
    for (const there of [true, false]) {
      const r = new Reign();
      r.until(2 * DAY);
      levy(r, ACRE, MARSH, 4 * DAY);
      if (there) r.s.slices.time.bodies[GUARD]!.at = MARSH;
      r.until(5 * DAY);
      if (there) expect(r.made('set-out').filter((f) => f.by === GUARD).map((f) => f.act!.say!.means.bands)).toContainEqual(['b:levy-thin-acre']);
      r.until(12 * DAY);
      expect(band(r, 'b:levy-thin-acre')).toBeUndefined();
    }
  });
  it('is not led home by somebody who has men of his own to lead there', () => {
    const r = new Reign();
    r.until(4 * DAY);
    const { war, time } = r.s.slices, levy = (id: string, captain: PersonId, homeBy: number | null) => ({ ...war.bands['b:guard-you']!, id: `b:${id}` as const, captain, from: HOME, at: MARSH, homeBy, food: 900 });
    Object.assign(war.bands['b:guard-you']!, { at: MARSH, food: 900 });
    for (const who of [GUARD, ACRE]) time.bodies[who]!.at = MARSH;
    war.bands['b:levy-two-ovens'] = levy('levy-two-ovens', GUARD, 5 * DAY);
    war.bands['b:levy-thin-acre'] = levy('levy-thin-acre', ACRE, null);
    r.until(7 * DAY);
    expect([band(r, 'b:guard-you')!.at, band(r, 'b:levy-thin-acre')!.at, band(r, 'b:levy-two-ovens')]).toEqual([MARSH, MARSH, undefined]);
    expect([time.bodies[GUARD], ACRE].map(() => [GUARD, ACRE].map((p) => r.s.slices.time.bodies[p]!.at))[0]).toEqual([MARSH, MARSH]);
  });
  it('if only some of a captain\'s men may go, he stays with the others', () => {
    const r = new Reign();
    r.until(2 * DAY);
    levy(r, GUARD, MARSH, 4 * DAY);
    band(r, 'b:guard-you')!.at = MARSH;
    r.s.slices.time.bodies[GUARD]!.at = MARSH;
    r.until(8 * DAY);
    expect([band(r, 'b:levy-thin-acre'), band(r, 'b:guard-you')!.at, r.s.slices.time.bodies[GUARD]!.at]).toEqual([undefined, MARSH, MARSH]);
  });
  it('a ruler goes home with his men like everybody else', () => {
    const r = new Reign(), HEAD: PersonId = 'p:head-grey-stairs';
    r.until(2 * DAY);
    r.s.slices.war.bands['b:levy-grey-stairs'] = { id: 'b:levy-grey-stairs', of: 'w:grey-stairs', captain: HEAD, from: 'l:grey-stairs', men: 90, mounted: false, at: MARSH, homeBy: 4 * DAY, food: 900, unpaid: 0 };
    r.s.slices.time.bodies[HEAD]!.at = MARSH;
    r.until(12 * DAY);
    expect([band(r, 'b:levy-grey-stairs'), r.s.slices.time.bodies[HEAD]!.at]).toEqual([undefined, 'l:grey-stairs']);
  });
});

describe('The guard', () => {
  it('follows whoever has the watch, and can be raised again', () => {
    const r = new Reign(), post = Object.values(r.s.slices.court.posts).find((p) => p.job === 'watch_captain')!, next: PersonId = 'p:steward';
    r.until(2 * DAY);
    Object.assign(post, { who: next });
    r.until(4 * DAY);
    expect(band(r, 'b:guard-you')!.captain).toBe(next);
    delete r.s.slices.war.bands['b:guard-you'];
    const f = r.form('order', (x) => x.aims.includes('spend') && x.goals?.want?.some((g) => g.what === 's:hands') === true);
    expect([f.to, f.about, r.view.names[HOME] !== undefined]).toEqual([[next], [HOME], true]);
    r.play({ by: YOU, verb: 'order', to: [next], venue: f.venue, at: f.at, before: [], about: HOME, say: say({ aim: 'spend', about: HOME }), give: [], want: [{ that: 'holds', who: HOME, what: 's:hands', n: 80 }], until: null });
    expect(band(r, 'b:guard-you')).toMatchObject({ captain: next, men: 30, at: HOME });
    r.s.slices.land.places[HOME]!.stock.silver += 900;
    r.until(64 * DAY);
    expect(band(r, 'b:guard-you')!.men).toBe(80);
  });
});

describe('Hands without a call', () => {
  it('are forty at most, go under whoever carries the errand, and find their own way home', () => {
    const r = new Reign(world({ instead: { war: errands({ by: ACRE, at: KITCHEN, aim: 'hold', stock: { hands: 90 } }) } })), hands = 'b:with-holder-thin-acre';
    r.until(6 * DAY);
    expect(band(r, hands)).toMatchObject({ men: 40, from: 'l:thin-acre', captain: ACRE, at: KITCHEN });
    r.until(50 * DAY);
    expect(band(r, hands)).toBeUndefined();
  });
});

describe('Men on the road', () => {
  it('of whom nobody has spoken are seen half a day before they are here, and nobody knows whose they are', () => {
    // Somebody sends sixty men through your town on the way to somebody else.
    const r = new Reign(world({ instead: { war: errands({ by: THEIRS, at: MARSH, aim: 'hold', bands: ['b:guard-grey-stairs'] }) } }));
    r.do('go', { at: 'l:red-ford' }, (f) => f.at === 'l:red-ford');
    r.until(9 * DAY);
    const seen = r.made('enemy-in-sight');
    expect(seen.map((f) => [f.where, f.data.of, f.data.men])).toEqual([['l:red-ford', null, 74]]);
    expect(seen[0]!.seenBy).toContain(YOU);
  });
});
