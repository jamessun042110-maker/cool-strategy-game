/** Everybody rides: what a band has with it, a battle by the hour, and what is left of both in the evening. On the real country of 1190. */
import type { PersonId, PlaceId } from '@holds/contracts';
import { describe, expect, it } from 'vitest';
import { DAY, grass, Reign, say, YOU } from '../lab/reign.ts';
import { PARTS } from '../src/field/shape.ts';

const CAMP: PlaceId = 'l:khorkhonag', GUARD: PersonId = 'p:captain-you';
const own = (r: Reign) => r.bands.filter((b) => b.of === 'w:you');
/** You have called everybody against your sworn brother, and somebody else comes to your camp first. */
const called = (() => { let r: Reign | null = null; return (): Reign => { if (!r) { r = new Reign(grass()); r.until(r.now + 1); const { to } = r.form('call', (f) => f.about.includes(CAMP)); r.do('call', { about: CAMP, to, say: say({ aim: 'take', about: CAMP }) }); while (r.view.scene.kind !== 'field') r.do('wait', { until: r.now + 360 }); } const again = new Reign(r.k); again.s = structuredClone(r.s); return again; }; })();

describe('A band that rides', () => {
  it('has with it what its people bring, and a khan\'s own forty have more', () => {
    const r = new Reign(grass()), guard = own(r)[0]!;
    expect([guard.men, guard.mounted, guard.kit!.bows, guard.kit!.horses]).toEqual([40, undefined, 40, 120]);
    expect(guard.kit!.lots).toEqual([{ people: 'n:mongol', men: 40, since: r.now, proven: true }]);
  });
  it('is called out of every tent, and its riders and their peoples always add up', () => {
    const r = called(), levy = own(r).filter((b) => b.from !== null);
    expect(levy.length).toBeGreaterThan(1);
    for (const b of levy) {
      const tents = r.s.slices.land.places[b.from!]!.households;
      expect(b.men).toBeGreaterThanOrEqual(Math.floor(tents * 0.29));
      expect([b.kit!.lots.reduce((n, x) => n + x.men, 0), b.kit!.bows <= b.men, b.kit!.arrows > b.men]).toEqual([b.men, true, true]);
    }
  });
});

describe('A day by the hour', () => {
  const morning = (r: Reign): Reign => { r.until((Math.floor(r.now / DAY) + 1) * DAY + 360); return r; };
  it('has five things you can tell a captain, and lets him watch for what the others do', () => {
    const r = called(), f = r.form('shout', (x) => x.aims.includes('shoot'));
    expect(f.aims).toEqual(['hold', 'shoot', 'draw', 'wait', 'take']);
    expect(new Set(f.goals!.sign!.map((g) => g.that))).toEqual(new Set(['breaks', 'moves', 'follows', 'wavers']));
  });
  it('shows you what each part does, and your captains say how many arrows they have', () => {
    const r = morning(called()), at = r.now, scene = () => { const { scene: x } = r.view; if (x.kind !== 'field') throw new Error('The field is gone.'); return x; }, had = scene().told[0]!;
    r.do('stand'); r.do('stand');
    expect((r.now - at) % 60).toBe(0);
    expect(scene().see.filter((x) => x.how === 'saw').every((x) => x.does !== undefined)).toBe(true);
    expect(scene().told[0]!.men).toBe(had.men);
    expect([had.arrows! > 15, scene().told[0]!.arrows! <= had.arrows!, scene().told[0]!.fell! >= 0]).toEqual([true, true, true]);
    expect(['dry', 'rain', 'storm']).toContain(scene().weather);
  });
  it('costs arrows and rested horses, and whoever wins has what the others left behind', () => {
    const r = morning(called()), before = own(r).reduce((n, b) => n + b.kit!.arrows, 0);
    while (r.view.scene.kind === 'field') r.do('stand');
    const [won] = r.made('field.won'), [shared] = r.made('spoils.shared');
    expect(won!.data.of).toBe('w:you');
    expect(own(r).reduce((n, b) => n + b.kit!.arrows, 0)).toBeLessThan(before);
    expect(own(r).some((b) => b.kit!.worn > 0)).toBe(true);
    expect(shared!.data).toMatchObject({ of: 'w:you', from: won!.data.over, rule: 'each-keeps', broken: false });
    expect(shared!.data.horses).toBeGreaterThan(0);
    expect(shared!.data.to.map((x) => x.who)).toContain(GUARD);
    for (const b of r.bands) if (b.kit) expect([b.id, b.kit.lots.reduce((n, x) => n + x.men, 0), b.kit.bows <= b.men]).toEqual([b.id, b.men, true]);
  });
  it('can have a rule for the spoils, which is no task for anybody', () => {
    const r = called(), plan = () => PARTS.map((p) => r.s.slices.war.field!.parts[0][p].told), before = structuredClone(plan()), f = r.form('order', (x) => x.aims.includes('one-heap'));
    r.play({ by: YOU, verb: 'order', to: f.to, venue: f.venue, at: f.at, before: [], about: f.about[0]!, say: say({ aim: 'one-heap', about: f.about[0]! }), give: [], want: [], until: null });
    expect(r.made('spoils.rule').map((x) => x.data)).toEqual([{ of: 'w:you', rule: 'one-heap' }]);
    expect(plan()).toEqual(before);
    expect(r.view.can.some((x) => x.aims.includes('one-heap'))).toBe(false);
  });
});
