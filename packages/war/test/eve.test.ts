/** The evening before a battle: fires, ground, a ditch, a letter to the other side, and a way back that is shut. */
import type { Decision, FieldPart, Form, Make, Part, PersonId, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import { closed, wary } from '../src/day/eve.ts';
import { betweenOf } from '../src/day/kept.ts';
import { make } from '../src/system.ts';
import { DAY, Reign, say, world, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', MARSH: PlaceId = 'l:long-marsh', THEM = 'p:captain-grey-stairs' as PersonId, HEAD = 'p:head-grey-stairs' as PersonId;
const minded = (does: Decision['does']): Make<'mind'> => (kit) => { const real = stubs.mind(kit); return { ...real, api: { ...real.api, decide: (who, asked, s) => { const d = real.api.decide(who, asked, s); return asked.say?.aim === 'leave' ? { ...d, does } : d; } } }; };
/** Two hosts at the long marsh on one evening, and you with yours. */
function evening(does: Decision['does'] = 'refuses', food = 10): Reign {
  const r = new Reign(world({ instead: { mind: minded(does) } }));
  r.until(3 * DAY + 600);
  const { bands } = r.s.slices.war, { bodies } = r.s.slices.time;
  for (const [who, at] of [[THEM, MARSH], [HEAD, MARSH]] as const) bodies[who]!.at = at;
  bands['b:guard-you']!.men = 260; bands['b:guard-you']!.food = food * 260;
  Object.assign(bands['b:guard-grey-stairs']!, { men: 240, at: MARSH, food: 2400 });
  bands['b:hired' as never] = { ...bands['b:guard-grey-stairs']!, id: 'b:hired', captain: HEAD, men: 100, food: 1000, from: 'l:grey-stairs' } as never;
  Object.assign(r.s.slices.land.places[MARSH]!, { answersTo: 'w:grey-stairs', wall: 0 });
  r.do('go', { at: MARSH, say: say({ aim: 'take', about: MARSH, means: { stock: {}, bands: ['b:guard-you'], people: [] } }) }, (f) => f.aims.includes('take'));
  for (let i = 0; i < 40 && r.view.scene.kind !== 'field'; i++) r.do('wait', { until: r.now + 60 });
  return r;
}
const mine = (r: Reign, p: Part = 'middle'): FieldPart => r.s.slices.war.field!.parts[betweenOf(r.s.slices.war.field)!.leads[0] === YOU ? 0 : 1][p];
const offers = (r: Reign, fits: (f: Form) => boolean): boolean => r.view.can.some(fits);

describe('The evening', () => {
  it('finds you at a field before the morning', () => {
    const r = evening();
    expect(r.view.scene).toMatchObject({ kind: 'field', phase: 'eve' });
  });
  it('gives heart to one part, if you sit at its fires, and to one only', () => {
    const r = evening(), before = mine(r).nerve;
    r.do('stand', { about: 'x:middle' });
    expect(mine(r).nerve).toBe(Math.min(5, before + 1));
    expect(offers(r, (f) => f.verb === 'stand')).toBe(false);
  });
  it('lets one part dig: it stands as on a bank, tired', () => {
    const r = evening(), before = mine(r).nerve;
    r.do('shout', { about: 'x:middle', to: ['p:captain-you'], say: say({ aim: 'build', about: 'x:middle' }) }, (f) => f.aims.includes('build'));
    expect(mine(r)).toMatchObject({ ground: 150, nerve: Math.max(2, before - 1) });
    expect(mine(r).told!.aim).toBe('hold');
    r.until((Math.floor(r.now / DAY) + 1) * DAY + 360);
    expect(mine(r).ground).toBe(150);
  });
  it('shows you the ground, if you walk it', () => {
    const r = evening();
    r.do('go', { at: MARSH, about: null, say: say({ aim: 'find-out', about: 'x:middle' }) }, (f) => f.aims.includes('find-out') && f.about.includes('x:middle'));
    r.until(r.now + 10);
    expect(r.made('sign').filter((f) => f.data.line.startsWith('sign.ground.')).length).toBeGreaterThan(0);
    expect(offers(r, (f) => f.verb === 'go' && f.about.includes('x:middle'))).toBe(false);
  });
  it('carries a letter to a captain of theirs, who goes in the night if he has a reason', () => {
    for (const [does, men] of [['as-you-would', 100], ['refuses', 340]] as const) {
      const r = evening(does);
      expect(offers(r, (f) => f.verb === 'offer' && f.to.includes(THEM))).toBe(true);
      r.do('offer', { to: [THEM], about: MARSH, say: say({ aim: 'leave', about: MARSH }) }, (f) => f.aims.includes('leave'));
      r.until((Math.floor(r.now / DAY) + 1) * DAY + 365);
      expect(Object.values(r.s.slices.war.bands).filter((b) => b.of === 'w:grey-stairs' && b.at === MARSH).reduce((n, b) => n + b.men, 0)).toBe(men);
    }
  });
  it('shows whoever comes on a bank, and he waits there with less than three men to two', () => {
    const r = evening(), field = r.s.slices.war.field!, b = betweenOf(field)!;
    // For once it is he who comes, with a few men more.
    b.leads.reverse(); field.parts.reverse();
    Object.assign(field.parts[0].middle, { men: 300, told: say({ aim: 'take' }) });
    Object.assign(field.parts[1].middle, { men: 250, ground: 125 });
    const ctx = { s: r.s, mine: r.s.slices.war } as unknown as Parameters<typeof wary>[2];
    wary(field, b, ctx);
    expect(field.parts[0].middle.told!.aim).toBe('take');
    field.parts[1].middle.ground = 150;
    wary(field, b, ctx);
    expect(field.parts[0].middle.told!.aim).toBe('hold');
  });
  it('ends with nobody beaten, if nobody has gone forward in the morning', () => {
    const r = evening();
    // He has nobody behind his line who could come round a side.
    delete r.s.slices.war.bands['b:hired' as never];
    r.do('shout', { about: 'x:middle', to: ['p:captain-you'], say: say({ aim: 'hold', about: 'x:middle' }) }, (f) => f.aims.includes('hold'));
    r.until((Math.floor(r.now / DAY) + 1) * DAY + 360);
    for (let i = 0; i < 10 && r.view.scene.kind === 'field'; i++) r.do('stand');
    expect(r.made('field.breath')).toHaveLength(4);
    expect(r.made('field.won', 'field.lost')).toEqual([]);
    expect(r.made('field.none').map((f) => [f.where, f.who.includes(YOU), f.who.includes(HEAD)])).toEqual([[MARSH, true, true]]);
  });
  it('is over if you set out with everybody, and both hosts have seen it', () => {
    const r = evening();
    r.do('go', { at: HOME, say: say({ aim: 'hold', about: HOME, means: { stock: {}, bands: ['b:guard-you'], people: [] } }) }, (f) => (f.means?.bands.length ?? 0) > 0);
    expect(r.view.scene.kind).not.toBe('field');
    r.until((Math.floor(r.now / DAY) + 1) * DAY + 400);
    expect(r.made('field.refused').map((f) => [f.by, f.seenBy.includes(HEAD)])).toEqual([[YOU, true]]);
    expect(r.made('field.breath', 'field.won', 'field.lost')).toEqual([]);
  });
  it('costs the silver you offered, if he goes', () => {
    for (const does of ['as-you-would', 'refuses'] as const) {
      const r = evening(does);
      r.s.slices.land.places[HOME]!.stock.silver = 300;
      const f = r.form('offer', (x) => x.to.includes(THEM) && x.aims.includes('leave')), give = { ...f.goals!.give!.find((g) => g.who === THEM)!, n: 200 };
      r.play({ by: YOU, verb: 'offer', to: [THEM], venue: f.venue, at: f.at, before: [], about: MARSH, say: say({ aim: 'leave', about: MARSH }), give: [give], want: [], until: null });
      r.until((Math.floor(r.now / DAY) + 1) * DAY + 365);
      expect(r.made('stock.drawn').some((x) => x.data.stock === 'silver' && x.data.n === 200 && x.data.from === HOME && x.who.includes(THEM))).toBe(does === 'as-you-would');
    }
  });
  it('leaves somebody who leads two parts where he is, whichever of them you name', () => {
    const r = evening(), b = betweenOf(r.s.slices.war.field)!, side = b.leads.indexOf(YOU), parts = r.s.slices.war.field!.parts[side as 0 | 1];
    Object.assign(parts.reserve, { ...structuredClone(parts.middle), men: 90 });
    parts.middle.men = 170;
    r.do('shout', { about: 'x:reserve', to: ['p:captain-you'], say: say({ aim: 'hold', about: 'x:reserve' }) }, (f) => f.aims.includes('hold'));
    expect([mine(r).men, mine(r).told!.aim, mine(r, 'reserve').men]).toEqual([170, 'take', 90]);
  });
  it('cannot be left with your men if there is no way back, and they wait for the morning without you', () => {
    const r = evening();
    betweenOf(r.s.slices.war.field)!.shut = 'roads';
    r.do('go', { at: HOME, say: say({ aim: 'hold', about: HOME, means: { stock: {}, bands: ['b:guard-you'], people: [] } }) }, (f) => (f.means?.bands.length ?? 0) > 0);
    r.until((Math.floor(r.now / DAY) + 2) * DAY);
    expect([r.view.at, r.made('field.refused'), r.made('field.won', 'field.lost').length]).toEqual([HOME, [], 2]);
  });
  it('shows you the other host by eye, and your own to the man', () => {
    const r = evening(), men = (id: string) => r.view.bands.find((b) => b.id === id)!.men;
    expect([men('b:guard-you').how, men('b:guard-you').value]).toEqual(['counted', 260]);
    expect([men('b:guard-grey-stairs').how, men('b:guard-grey-stairs').value]).toEqual(['guessed', 250]);
  });
  it('has a way back, unless you would starve on it', () => {
    const r = evening();
    expect(r.form('break-off').blocked).toBeUndefined();
    r.do('break-off', { about: HOME });
    expect(r.made('field.refused')).toHaveLength(1);
    const far = evening(), { places } = far.s.slices.land;
    // Nothing within half a day, and everything answers to them.
    Object.values(places).forEach((p) => { if (p.id !== MARSH) p.answersTo = 'w:grey-stairs'; });
    const field = far.s.slices.war.field!;
    expect(closed(field, betweenOf(field)!, { s: far.s, mine: far.s.slices.war, ask: { land: { travel: () => ({ minutes: 1440 }) } } } as unknown as Parameters<typeof closed>[2])).toBe('bread');
  });
});

describe('In somebody else\'s line', () => {
  const KITCHEN: PlaceId = 'l:cold-kitchen', ACRE = 'p:holder-thin-acre' as PersonId;
  /** He has called, and you have come and wait before the open place. On the fourth morning he sets out against it. */
  const his: Make<'war'> = (kit) => {
    const real = make(kit);
    return { ...real, system: { ...real.system, due: (d, c) => {
      const out = real.system.due(d, c);
      if (d.what !== 'day' || Math.floor(c.s.slices.time.now / DAY) !== 4) return out;
      return { ...out, acts: [...out.acts, { by: HEAD, verb: 'go', to: [], venue: 'road', at: KITCHEN, before: [], about: KITCHEN, say: say({ aim: 'take', about: KITCHEN, means: { stock: {}, bands: ['b:guard-grey-stairs'], people: [] } }), give: [], want: [], until: null, cause: [] }] };
    } } };
  };
  function beside(): Reign {
    const r = new Reign(world({ instead: { war: his } }));
    r.until(2 * DAY);
    r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
    const f = r.made('war.called').at(-1)!, { war, land, time } = r.s.slices;
    Object.assign(f, { by: HEAD, act: { ...f.act!, by: HEAD, to: [YOU] } });
    war.calls = [{ fact: f.id, by: HEAD, say: f.act!.say!, answers: { [YOU]: 'full' } }];
    Object.assign(war.bands['b:guard-grey-stairs']!, { men: 200, food: 4000 });
    Object.assign(war.bands['b:guard-you']!, { men: 100, food: 2000, at: KITCHEN });
    Object.assign(land.places[KITCHEN]!, { wall: 0, households: 200 });
    for (const who of [YOU, 'p:captain-you' as PersonId]) time.bodies[who]!.at = KITCHEN;
    for (let i = 0; i < 80 && r.view.scene.kind !== 'field'; i++) r.do('wait', { until: r.now + 240 });
    return r;
  }
  it('you see your own part, and speak to your own men', () => {
    const r = beside();
    expect(r.view.scene).toMatchObject({ kind: 'field', phase: 'eve' });
    expect(betweenOf(r.s.slices.war.field)!.leads[0]).toBe(HEAD);
    r.until((Math.floor(r.now / DAY) + 1) * DAY + 360);
    expect(r.view.scene).toMatchObject({ kind: 'field', phase: 'day' });
    const own = r.view.can.filter((f) => f.verb === 'shout' || f.verb === 'stand' || f.verb === 'loose' || f.verb === 'send-rider').map((f) => f.verb);
    // His men stand behind the others, and can go in without being asked.
    expect((r.view.scene as { mine: Part }).mine).toBe('reserve');
    expect(own).toEqual(['stand', 'loose', 'send-rider']);
    r.do('loose', { about: 'x:middle' });
    expect((r.view.scene as { mine: Part }).mine).toBe('middle');
    expect(r.view.can.some((f) => f.verb === 'shout')).toBe(true);
    r.do('break-off', { about: HOME });
    for (let i = 0; i < 14 && r.view.scene.kind === 'field'; i++) r.do(r.view.can.some((f) => f.verb === 'yield' && f.at === KITCHEN && r.view.scene.kind === 'field' && r.view.can.some((x) => x.verb === 'ride')) ? 'ride' : 'stand');
    expect(r.view.scene.kind).not.toBe('field');
    expect(r.made('field.won', 'field.lost').filter((f) => f.where === KITCHEN)[0]).toMatchObject({ by: HEAD });
  });
});
