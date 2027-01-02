import { describe, expect, it } from 'vitest';
import type { Ctx, Due, Fact, Int, NewFact, State } from '@holds/contracts';
import { countryState, ctxOf, emptyState, kitWith } from '../lab/state.ts';
import { harvestAt, skyAhead, skyCame } from '../src/month/index.ts';

const DAY = 1440, MONTH = 43200, SEASON = 3 * MONTH, YEAR = 518400;
type Land = Ctx<'land'>;
const bare = (seed: Int, changed: Record<string, Int> = {}): { s: State; c: Land } => {
  const s = emptyState(seed);
  return { s, c: ctxOf(s, kitWith({}, changed)) };
};
/** All seasons of some years and the one after them, asked for one after the other as in the game, with what they put on the calendar. */
function years(seed: Int, n: Int, changed: Record<string, Int> = {}): { seasons: State['slices']['land']['sky']; dues: { from: Int; due: Due }[] } {
  const { c } = bare(seed, changed), seasons: State['slices']['land']['sky'] = [], dues: { from: Int; due: Due }[] = [];
  for (let i = 0; i < n * 4; i++) {
    dues.push(...skyAhead(c, i * SEASON).dues.map((due) => ({ from: i * SEASON, due })));
    seasons.push(c.mine.sky.at(-2)!);
  }
  seasons.push(c.mine.sky.at(-1)!);
  return { seasons, dues };
}
const all = Array.from({ length: 60 }, (_, i) => years(i * 7919, 20));

describe('the sky', () => {
  it('is known one season ahead and no further, and asking twice changes nothing', () => {
    const { c } = bare(5), first = skyAhead(c, 0);
    expect(c.mine.sky.map((e) => e.until)).toEqual([SEASON - 1, 2 * SEASON - 1]);
    const before = JSON.stringify(c.mine.sky);
    expect(skyAhead(c, 0).dues).toEqual([]);
    expect(skyAhead(c, SEASON - 1).dues).toEqual([]);
    expect(JSON.stringify(c.mine.sky)).toBe(before);
    skyAhead(c, SEASON);
    expect(c.mine.sky.map((e) => e.until)).toEqual([SEASON - 1, 2 * SEASON - 1, 3 * SEASON - 1]);
    expect(first.facts).toEqual([]);
  });
  it('keeps last year, because the last cut sets the price of bread, and forgets what is older', () => {
    const { c } = bare(5);
    for (let i = 0; i < 12; i++) skyAhead(c, i * SEASON);
    expect([c.mine.sky[0]!.until, c.mine.sky.at(-1)!.until]).toEqual([8 * SEASON - 1, 13 * SEASON - 1]);
    expect(harvestAt(c.mine, 11 * SEASON)).toBe(c.mine.sky.find((e) => e.until === 12 * SEASON - 1)!.harvest);
  });
  it('puts nothing on the calendar that is over', () => {
    for (let seed = 0; seed < 40; seed++) expect(skyAhead(bare(seed, { 'land.floodSpring': 1000 }).c, 80 * DAY).dues.filter((d) => d.at < 80 * DAY)).toEqual([]);
  });
  it('does not care what anybody did, or when it was asked', () => {
    const { s, c } = bare(9), late = bare(9);
    s.slices.time.now = 77;
    s.slices.court.leader = 'p:else';
    for (let i = 0; i < 8; i++) skyAhead(c, i * SEASON);
    skyAhead(late.c, 7 * SEASON);
    expect(late.c.mine.sky).toEqual(c.mine.sky.slice(-2));
  });
  it('gives one harvest to all four seasons of a year: bad in one year of four, good in one, and milder at first', () => {
    const cuts: Record<number, Int> = {};
    for (const { seasons } of all) for (let y = 0; y < 20; y++) {
      const four = seasons.slice(y * 4, y * 4 + 4).map((e) => e.harvest);
      expect(new Set(four).size).toBe(1);
      if (y > 0) cuts[four[0]!] = (cuts[four[0]!] ?? 0) + 1;
      else expect([80, 100, 129]).toContain(four[0]);
    }
    expect(all.some((w) => w.seasons[0]!.harvest === 80)).toBe(true);
    expect(Object.keys(cuts)).toEqual(['60', '100', '129']);
    const n = 60 * 19;
    expect([cuts[60]! / n, cuts[100]! / n, cuts[129]! / n].map((x) => Math.round(x * 20) / 20)).toEqual([0.25, 0.5, 0.25]);
  });
  it('floods and freezes seldom, and mostly in spring', () => {
    for (const what of ['flood', 'frost'] as const) {
      const spring = all.flatMap((w) => w.seasons.filter((e, i) => i % 4 === 0 && e[what])).length, other = all.flatMap((w) => w.seasons.filter((e, i) => i % 4 > 0 && e[what])).length;
      expect(spring).toBeGreaterThan(other);
      // Less than one year in three, more than one in ten.
      expect((spring + other) / (60 * 20)).toBeGreaterThan(0.1);
      expect((spring + other) / (60 * 20)).toBeLessThan(0.33);
    }
  });
});

describe('its signs', () => {
  const signOf = (dues: { due: Due }[], of: string): Due[] => dues.filter(({ due }) => due.what === 'sky.sign' && (due.data as { of: string }).of === of).map((d) => d.due);
  it('come before every flood, every frost and every cut that is not ordinary, and never before the season was dealt', () => {
    for (const { seasons, dues } of all) {
      for (const { from, due } of dues) expect(due.at >= from && due.to === 'land' && due.what.startsWith('sky.')).toBe(true);
      const come = (what: string): Due[] => dues.filter(({ due }) => due.what === `sky.${what}`).map((d) => d.due);
      for (const what of ['flood', 'frost', 'bad-harvest', 'good-harvest']) {
        const signs = signOf(dues, what), things = come(what);
        expect(things.map((d, i) => d.at > signs[i]!.at)).toEqual(signs.map(() => true));
      }
      expect(come('flood').map((d) => Math.floor(d.at / SEASON))).toEqual(seasons.flatMap((e, i) => (e.flood ? [i] : [])));
      // A summer ahead of the cut, which comes in on the last day of month 7.
      const cuts = [...come('bad-harvest'), ...come('good-harvest')], hints = [...signOf(dues, 'bad-harvest'), ...signOf(dues, 'good-harvest')];
      expect(cuts.every((d) => Math.floor((d.at % YEAR) / DAY) === 209)).toBe(true);
      expect(hints.every((d) => Math.floor((d.at % YEAR) / MONTH) === 3 || Math.floor((d.at % YEAR) / MONTH) === 4)).toBe(true);
    }
  });
});

describe('what comes out of it', () => {
  const come = (c: Land, what: string, data: Due['data'] = null): NewFact[] => skyCame({ at: 40 * DAY, to: 'land', what, data }, c).facts;
  it('a flood at every place on the river that has no bridge', () => {
    const s = countryState(4), c = ctxOf(s, kitWith()), wet = [...new Set(s.slices.land.roads.filter((r) => r.kind === 'river').flatMap((r) => [r.a, r.b]))].sort();
    const facts = come(c, 'sky.flood');
    expect(wet).toHaveLength(9);
    expect(facts.map((f) => f.where).sort()).toEqual(wet);
    for (const f of facts) {
      const p = s.slices.land.places[f.where!]!, people = [...new Set([p.holder!, p.voice!])];
      expect(f).toMatchObject({ kind: 'sky.flood', by: null, seenBy: people, charges: [{ fn: 'F', size: 3, sign: 1, mode: 'asked', act: 'crisis', on: people }], cause: [], data: null });
    }
    s.slices.land.places[wet[0]!]!.works.push({ what: 'bridge', since: 0, left: 0, inCharge: null });
    s.slices.land.places[wet[1]!]!.works.push({ what: 'bridge', since: 0, left: 5, inCharge: null });
    expect(come(c, 'sky.flood').map((f) => f.where).sort()).toEqual(wet.slice(1));
    const signs = come(c, 'sky.sign', { of: 'flood' });
    expect(signs.map((f) => f.where).sort()).toEqual(wet.slice(1));
    expect(signs[0]).toMatchObject({ kind: 'sign', data: { line: 'sign.sky.flood' }, charges: [], cause: [] });
  });
  it('one fact for the whole country for a frost and for a cut, seen by everybody who holds a place or speaks for one', () => {
    const s = countryState(4), c = ctxOf(s, kitWith()), places = Object.values(s.slices.land.places), everybody = new Set(places.flatMap((p) => [p.holder!, p.voice!]));
    const good = come(c, 'sky.good-harvest'), bad = come(c, 'sky.bad-harvest'), frost = come(c, 'sky.frost'), sign = come(c, 'sky.sign', { of: 'bad-harvest' });
    for (const facts of [good, bad, frost, sign]) {
      expect(facts).toHaveLength(1);
      expect(facts[0]!.where).toBeNull();
      expect(new Set(facts[0]!.seenBy)).toEqual(everybody);
    }
    // The thing itself names everybody, so that it can be found later. The leader sees it too, and nobody who is dead.
    s.slices.court.leader = 'p:new';
    s.slices.court.people['p:new'] = { ...s.slices.court.people[places[0]!.holder!]!, id: 'p:new' };
    s.slices.court.people[places[0]!.holder!]!.dead = 5;
    const [later] = come(c, 'sky.bad-harvest');
    expect(later!.who).toEqual(later!.seenBy);
    expect([later!.who.includes('p:new'), later!.who.includes(places[0]!.holder!), sign[0]!.who]).toEqual([true, false, []]);
    expect(good[0]!.charges).toMatchObject([{ fn: 'S', size: 2, sign: 1, mode: 'gave' }]);
    expect([bad[0]!.charges, frost[0]!.charges, sign[0]!.charges]).toEqual([[], [], []]);
    expect((sign[0] as Fact).data).toEqual({ line: 'sign.sky.bad-harvest' });
  });
});
