/** The paid guard, and when a war is over. */
import type { Decision, Make, PersonId, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import { DAY, Reign, say, world, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', KITCHEN: PlaceId = 'l:cold-kitchen', ACRE: PersonId = 'p:holder-thin-acre', GUARD: PersonId = 'p:captain-you', MONTH = 30 * DAY;
const minded = (says: Partial<Record<PersonId, Decision['does']>>): Make<'mind'> => (kit) => {
  const real = stubs.mind(kit);
  return { ...real, api: { ...real.api, decide: (who, asked, s) => { const x = says[who], d = real.api.decide(who, asked, s); return x ? { ...d, does: x, asksFor: null } : d; } } };
};
const open: Make<'land'> = (kit) => { const real = stubs.land(kit); return { ...real, api: { ...real.api, doors: (who) => (who === GUARD ? ['w:grey-stairs'] : []) } }; };
const guard = (r: Reign) => r.bands.find((b) => b.id === 'b:guard-you');
const paid = (r: Reign, stock: 'silver' | 'grain') => r.made('stock.drawn').filter((f) => f.by === GUARD && f.data.stock === stock).map((f) => [f.data.from, f.data.n]);
const size = (r: Reign, n: number) => r.do('order', { to: [GUARD], about: 'b:guard-you', say: say({ aim: 'spend', about: 'b:guard-you' }), want: [{ that: 'holds', who: 'b:guard-you', what: 's:hands', n }] }, (f) => f.aims.includes('spend') && f.about.includes('b:guard-you'));
const poor = (r: Reign, months: number): Reign => { for (let d = 1; d <= months * 30 + 1; d++) { r.s.slices.land.places[HOME]!.stock.silver = 0; r.until(d * DAY); } return r; };

describe('The paid guard', () => {
  it('costs a silver and a sack a man each month', () => {
    const r = new Reign(), n = guard(r)!.men;
    r.until(MONTH + DAY);
    expect([paid(r, 'silver'), paid(r, 'grain')]).toEqual([[[HOME, n]], [[HOME, n]]]);
    expect(guard(r)!.unpaid).toBe(0);
  });
  it('says so after one month without pay, and only once', () => {
    const r = poor(new Reign(), 2), asked = Object.values(r.s.facts).filter((f) => f!.kind === 'asked' && f!.by === GUARD);
    expect(guard(r)!.unpaid).toBe(2);
    expect(asked.map((f) => f!.act!.want)).toEqual([[{ that: 'pays', who: YOU, what: 'b:guard-you' }]]);
  });
  it('goes over to whoever would open to its captain, after three', () => {
    const r = poor(new Reign(world({ instead: { mind: minded({ [GUARD]: 'leaves' }), land: open } })), 3);
    r.until(110 * DAY);
    expect(guard(r)).toMatchObject({ of: 'w:grey-stairs', at: 'l:grey-stairs' });
    const stays = poor(new Reign(world({ instead: { mind: minded({ [GUARD]: 'usual' }), land: open } })), 3);
    expect(guard(stays)).toMatchObject({ of: 'w:you', at: HOME, unpaid: 3 });
  });
  it('grows by thirty a month if you say so, and shrinks at once', () => {
    const r = new Reign();
    r.until(2 * DAY);
    size(r, 100);
    r.until(MONTH + DAY);
    expect(guard(r)!.men).toBe(90);
    r.until(3 * MONTH + DAY);
    expect(guard(r)!.men).toBe(100);
    const before = (r.s.slices.land.places[HOME]!.stock.silver = 500);
    size(r, 40);
    r.until(r.now + 60);
    expect([guard(r)!.men, before - r.s.slices.land.places[HOME]!.stock.silver]).toEqual([40, 60]);
  });
});

describe('A war', () => {
  const called = (): Reign => { const r = new Reign(world({ instead: { mind: minded({ [ACRE]: 'usual' }) } })); r.until(2 * DAY); r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) }); return r; };
  const how = (r: Reign) => r.made('war.over').map((f) => f.data.how);
  it('that nobody marched for is over when everybody is at home again, and is told once', () => {
    const r = called();
    r.until(40 * DAY);
    expect(how(r)).toEqual([]);
    r.until(150 * DAY);
    expect(how(r)).toEqual(['nobody-marched']);
    expect(r.made('war.over')[0]!.who).toContain(ACRE);
  });
  it('ends with the men gone home, or with what it was for', () => {
    const lost = called(), won = called();
    won.s.slices.war.bands['b:guard-you']!.men = 200;
    for (const r of [lost, won]) {
      for (let i = 0; i < 90 && r.view.scene.kind !== 'muster'; i++) r.do('wait', { until: r.now + 240 });
      const bands = r.bands.filter((b) => b.of === 'w:you').map((b) => b.id);
      r.do('go', { at: KITCHEN, say: say({ aim: 'take', about: KITCHEN, means: { stock: {}, bands, people: [] } }) }, (f) => f.aims.includes('take'));
      while (r.view.at !== KITCHEN) r.do('wait', { until: r.now + 60 });
      if (r === won) { r.until((Math.floor(r.now / DAY) + 1) * DAY + 360); for (let i = 0; i < 15 && r.view.scene.kind === 'field'; i++) r.do('stand'); } else r.do('break-off', { about: HOME });
      r.until(70 * DAY);
    }
    expect([how(lost), how(won)]).toEqual([['gone-home'], ['aim-met']]);
  });
  it('whose caller has died is over by nobody, once, and the fact still says whose it was', () => {
    const r = called(), head = 'p:head-grey-stairs' as PersonId, f = r.made('war.called')[0]!;
    Object.assign(f, { by: head, act: { ...f.act!, by: head } });
    r.s.slices.war.calls = [{ fact: f.id, by: head, say: f.act!.say!, answers: { [ACRE]: 'full' } }];
    (r.s.about[head] ??= []).push(f.id);
    r.s.slices.court.people[head]!.dead = r.now;
    r.until(6 * DAY);
    expect(r.made('war.over').map((o) => [o.by, o.who, o.data.how])).toEqual([[null, [head, ACRE], 'head-gone']]);
  });
});
