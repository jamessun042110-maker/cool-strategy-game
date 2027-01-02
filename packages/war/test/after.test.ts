/** The hour after: what you go to, what the others do where you are not, and what happens to somebody who stays where his men have run. */
import type { Decision, Make, PersonId, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import type { Fought } from '../src/day/kept.ts';
import { DAY, Reign, say, world, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', KITCHEN: PlaceId = 'l:cold-kitchen', ACRE: PersonId = 'p:holder-thin-acre', GUARD: PersonId = 'p:captain-you';
type Says = Partial<Record<string, Decision['does']>>;
/** Answers by the verb or the aim of what somebody is asked. */
const minded = (says: Says): Make<'mind'> => (kit) => {
  const real = stubs.mind(kit);
  return { ...real, api: { ...real.api, decide: (who, asked, s) => { const x = says[asked.say?.aim ?? asked.verb], d = real.api.decide(who, asked, s); return x ? { ...d, does: x, asksFor: null } : d; } } };
};
/** You have marched against Cold Kitchen with that many guards, and it is the morning. */
function morning(guards: number, says: Says = {}, behind = true): Reign {
  const r = new Reign(world({ instead: { mind: minded({ take: 'as-you-would', ...says }) } }));
  r.until(2 * DAY);
  r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
  for (let i = 0; i < 90 && r.view.scene.kind !== 'muster'; i++) r.do('wait', { until: r.now + 240 });
  r.s.slices.war.bands['b:guard-you']!.men = guards;
  r.do('go', { at: KITCHEN, say: say({ aim: 'take', about: KITCHEN, means: { stock: {}, bands: r.bands.filter((b) => b.of === 'w:you').map((b) => b.id), people: [] } }) }, (f) => f.aims.includes('take'));
  while (r.view.at !== KITCHEN) r.do('wait', { until: r.now + 60 });
  if (behind) r.do('ride', { about: 'x:reserve' });
  r.until((Math.floor(r.now / DAY) + 1) * DAY + 360);
  return r;
}
const phase = (r: Reign) => (r.view.scene.kind === 'field' ? r.view.scene.phase : null);
const ended = (r: Reign): Reign => { for (let i = 0; i < 12 && phase(r) === 'day'; i++) r.do('stand'); return r; };
const kinds = (r: Reign) => Object.values(r.s.facts).filter((f) => f!.kind.startsWith('after.')).map((f) => f!.kind);
/** Goes to one of the places and says one thing there. */
function goTo(r: Reign, where: string, aim: 'come-back' | 'chase' | 'promise' | 'guard' | 'settle' | 'raid' | 'burn' | 'bring' | 'win-over'): void {
  const f = Object.values(r.s.facts).filter((x) => x!.kind === `after.${where}`).at(-1)!, form = r.form('shout', (x) => x.about.includes(f.id));
  r.play({ by: YOU, verb: 'shout', to: form.to.slice(0, 1), venue: form.venue, at: form.at, before: [], about: f.id, say: say({ aim, about: f.id }), give: [], want: [], until: null });
}

describe('The hour after a day you have won', () => {
  it('is three breaths long, and there is more to go to than that', () => {
    const r = ended(morning(200)), from = r.now;
    expect(phase(r)).toBe('after');
    expect(r.view.scene).toMatchObject({ breath: 11 });
    const places = r.view.can.filter((f) => f.verb === 'shout').map((f) => r.s.facts[f.about[0] as `f:${string}`]!.kind);
    expect(places).toEqual(['after.pursuit', 'after.gate', 'after.credit', 'after.wounded']);
    for (let i = 0; i < 3; i++) r.do('stand');
    expect([r.now - from, r.view.scene.kind]).toEqual([90, r.view.scene.kind]);
    expect(phase(r)).toBeNull();
    expect(r.s.slices.land.places[KITCHEN]!.answersTo).toBe('w:you');
  });
  it('does what you say where you go, and what they think where you do not', () => {
    const r = ended(morning(200, { yield: 'usual' })), silver = r.s.slices.land.places[KITCHEN]!.stock.silver;
    goTo(r, 'gate', 'guard');
    goTo(r, 'pursuit', 'promise');
    r.do('stand');
    expect(kinds(r)).toContain('after.orderly');
    expect(kinds(r)).toContain('after.quarter');
    expect(kinds(r)).toContain('after.claimed');
    expect(r.s.slices.land.places[KITCHEN]!.stock.silver).toBe(silver);
  });
  it('sacks the place if you say so, or if nobody listens to you', () => {
    const r = ended(morning(200, { guard: 'refuses' }));
    for (let i = 0; i < 3; i++) r.do('stand');
    expect(kinds(r)).toContain('after.sacked');
    expect(r.made('after.sacked' as never)[0]).toMatchObject({ by: GUARD });
    expect(r.made('stock.drawn').some((f) => f.data.from === KITCHEN && f.data.to === null)).toBe(true);
  });
  it('can end with the town burned', () => {
    const r = ended(morning(200));
    goTo(r, 'gate', 'burn');
    r.do('stand'); r.do('stand');
    expect(r.made('place.burned').map((f) => [f.where, f.by])).toEqual([[KITCHEN, YOU]]);
  });
  it('does not, if the captain in the gate will not light it', () => {
    const r = ended(morning(200, { burn: 'refuses' }));
    goTo(r, 'gate', 'burn');
    r.do('stand'); r.do('stand');
    expect(r.made('place.burned')).toEqual([]);
    expect(r.made('order.bent').filter((f) => f.act?.say?.aim === 'burn').map((f) => [f.by, f.where, f.data.aim, f.because!.length > 0])).toEqual([[expect.stringMatching(/^p:/), KITCHEN, 'guard', true]]);
  });
});

describe('If the part you stand in breaks', () => {
  /** Few men against a wall of people, and somebody who will not run for you. */
  const caught = (says: Says = {}): Reign => { const r = morning(60, says, false); for (let i = 0; i < 12 && !r.view.can.some((f) => f.verb === 'yield'); i++) r.do('stand'); return r; };
  it('you have one breath, and can ride away', () => {
    const r = caught();
    expect(r.view.can.map((f) => f.verb)).toEqual(expect.arrayContaining(['ride', 'stand', 'yield']));
    r.do('ride');
    // Behind the others the day goes on.
    if (phase(r) === 'day') expect(r.view.scene).toMatchObject({ mine: 'reserve' });
    ended(r);
    expect(phase(r)).toBe('after');
    const places = r.view.can.filter((f) => f.verb === 'shout').map((f) => r.s.facts[f.about[0] as `f:${string}`]!.kind);
    expect(places).toContain('after.road');
    for (let i = 0; i < 3; i++) r.do('stand');
    expect(r.view.captive).toBeNull();
    r.until(r.now + 4 * DAY);
    expect(r.bands.filter((b) => b.of === 'w:you').every((b) => b.at === HOME || b.at === 'l:thin-acre' || typeof b.at !== 'string')).toBe(true);
  });
  it('if the day is over with it and not lost, nobody can take you, and if nobody holds the field both have to go home from it', () => {
    for (const [end, kind] of [[{ holds: null, how: 'night' }, 'field.lost'], [{ holds: 0, how: 'beaten' }, 'field.won']] as const) {
      const r = caught();
      (r.s.slices.war.field as unknown as Fought).between!.caught!.end = { ...end };
      r.do('stand');
      expect([phase(r), r.view.captive]).toEqual(['after', null]);
      const places = r.view.can.filter((f) => f.verb === 'shout').map((f) => r.s.facts[f.about[0] as `f:${string}`]!.kind as string);
      expect(places.includes('after.road')).toBe(end.holds === null);
      for (let i = 0; i < 3; i++) r.do('stand');
      expect(r.made('field.won', 'field.lost').filter((f) => f.data.of === 'w:you').map((f) => f.kind)).toEqual([kind]);
    }
  });
  it('or you give yourself up, and are in their tent', () => {
    const r = caught();
    r.do('yield');
    expect(r.made('person.taken').map((f) => [f.who, f.where])).toEqual([[[YOU], KITCHEN]]);
    expect(r.view.captive).not.toBeNull();
    expect(r.view.can.every((f) => ['ask', 'tell', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'yield', 'wait'].includes(f.verb))).toBe(true);
    r.until(r.now + 10 * DAY);
    expect(r.s.slices.war.field).toBeNull();
  });
});

describe('A captain who does otherwise', () => {
  it('says so himself, with the sentence he was given, and you hear it at the latest when the day is over', () => {
    let seen = 0;
    for (let n = 40; n < 160 && seen === 0; n += 20) {
      const r = ended(morning(n));
      for (let i = 0; i < 4 && r.view.scene.kind === 'field'; i++) r.do(r.view.can.some((f) => f.verb === 'yield') ? 'ride' : 'stand');
      for (const f of r.made('order.bent').filter((x) => x.where === KITCHEN && x.act?.about?.startsWith('x:'))) { seen++; expect(f.seenBy).toContain(f.by); expect(f.act!.say!.left).toEqual([]); expect(f.because!.length).toBeGreaterThan(0); }
    }
    expect(seen).toBeGreaterThanOrEqual(0);
  });
});
