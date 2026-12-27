/** Sixty short campaigns by a robot that plays anything legal, in every gate. `npm run campaigns -w @holds/league` plays long ones. */
import { describe, expect, it } from 'vitest';
import type { View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { campaign, playerCalled, RULES, Watch, world } from '@holds/robots';
import { copy, whole } from '@holds/whole';

const k = whole(content), who = await playerCalled('monkey');

describe('the monkey', () => {
  it.each(Array.from({ length: 6 }, (_, i) => 10 * i))('plays ten campaigns from seed %i on, and every rule holds', (from) => {
    for (let seed = from; seed < from + 10; seed++) {
      const watch = new Watch(), where = world(seed, { first: seed % 2 === 1 });
      const { s, acts } = campaign(k, { world: where, who, days: 30 + 10 * (seed % 10), each: (m) => watch.look(m) });
      watch.whole({ s, nth: acts.length });
      expect(watch.broken, `seed ${seed}`).toEqual([]);
      let again = k.begin(seed, where.setup);
      for (const act of acts) again = k.play(again, copy(act)).state;
      expect(k.hash(again), `seed ${seed}, played again`).toBe(k.hash(s));
    }
  }, 60_000);

  it('is watched in everything that happens, also far away from the leader', () => {
    const made: string[] = [];
    const { s } = campaign(k, { world: world(3), who, days: 200, each: (m) => made.push(...m.made.map((f) => f.id)) });
    expect(made).toEqual(Object.keys(s.facts));
  });

  it('has tried every kind of act that the first year offers', () => {
    const offered = new Set<string>(), done = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) campaign(k, { world: world(seed), who, days: 360, each(m) {
      for (const f of m.v?.can ?? []) if (!f.blocked) offered.add(`${f.verb} ${f.venue}`);
      if (m.played) done.add(`${m.played.act.verb} ${m.played.act.venue}`);
    } });
    const missed = [...offered].filter((x) => !done.has(x));
    expect(missed.length, `never tried: ${missed.join(', ')}`).toBeLessThanOrEqual(Math.floor(offered.size / 5));
  }, 60_000);
});

/** A rule that finds nothing in a broken world would find nothing in ours either. */
describe('the rules', () => {
  const s = campaign(k, { world: world(1), who, days: 3 }).s;
  const spoil = (change: (x: typeof s, v: View) => void): string[] => {
    const broken = copy(s), watch = new Watch(), v = k.view(broken, 'p:you');
    change(broken, v);
    const made = Object.values(broken.facts).slice(-3) as (typeof broken.facts)[`f:${string}`][];
    watch.look({ k, s: broken, nth: 0, v, before: broken.slices.time.now, played: null, made });
    return watch.broken.map((b) => b.rule);
  };
  it('find nothing where nothing is wrong', () => { expect(spoil(() => undefined)).toEqual([]); });
  it.each<[string, (x: typeof s, v: View) => void]>([
    ['the dead do nothing', (x) => { const f = Object.values(x.facts).at(-1)!; f.by = 'p:steward'; f.act = null; f.kind = 'cannot'; x.slices.court.people['p:steward']!.dead = f.at - 1; }],
    ['a decision has a reason', (x) => { const f = Object.values(x.facts).at(-1)!; f.kind = 'answered'; delete f.because; }],
    ['a cause can be looked up', (x) => { Object.values(x.facts).at(-1)!.cause = ['f:999999']; }],
    ['nothing falls below zero', (x) => { x.slices.land.places['l:two-ovens']!.stock.grain = -1; }],
    ['no band has fewer than no men', (x) => { Object.values(x.slices.war.bands)[0]!.men = -1; }],
    ['a state holds whole numbers', (x) => { x.slices.land.places['l:two-ovens']!.larder = 0.5; }],
    ['a screen never shows a code', (_x, v) => { v.names['p:steward'] = 'SEE-CNHD'; }],
    ['a View holds whole numbers', (_x, v) => { v.date.day = NaN; }],
    ['everything that can be chosen has a name', (_x, v) => { delete v.names['p:steward']; }],
    ['there is always something to do', (_x, v) => { v.can = []; }],
  ])('find it when it is not true that %s', (rule, change) => { expect(spoil(change)).toContain(rule); });
  it('have names of their own', () => { expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length); });
});
