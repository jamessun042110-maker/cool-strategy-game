/** The battle joined to the game: a call, a march, an evening, a day and what is left of it, played with stand-ins for everybody but War and Mind. */
import type { Act, PersonId, PlaceId, State } from '@holds/contracts';
import { anything } from '@holds/whole/robot';
import { diceOf } from '@holds/whole';
import { describe, expect, it } from 'vitest';
import { DAY, Reign, say, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', KITCHEN: PlaceId = 'l:cold-kitchen', ACRE: PersonId = 'p:holder-thin-acre', GUARD: PersonId = 'p:captain-you';
const men = (s: State): Record<string, number> => Object.fromEntries(Object.values(s.slices.war.bands).filter((b) => b.of === 'w:you').map((b) => [b.id, b.men]));

/** You have called your neighbour, and everybody has come. */
function gathered(goal: PlaceId = KITCHEN, seed = 1): Reign {
  const r = new Reign(undefined, seed);
  r.until(2 * DAY);
  r.do('call', { about: goal, to: [ACRE], say: say({ aim: 'take', about: goal }) });
  r.until(r.now + 12 * DAY);
  return r;
}
/** And you have marched against a place. */
function before(goal: PlaceId = KITCHEN): Reign {
  const r = gathered(goal), bands = r.bands.filter((b) => b.of === 'w:you').map((b) => b.id);
  r.do('go', { at: goal, say: say({ aim: 'take', about: goal, means: { stock: {}, bands, people: [] } }) }, (f) => f.aims.includes('take'));
  while (r.view.at !== goal) r.do('wait', { until: r.now + 60 });
  return r;
}
const field = (r: Reign) => { const { scene } = r.view; if (scene.kind !== 'field') throw new Error(`This is a ${scene.kind}.`); return scene; };
const morning = (r: Reign): Reign => { r.until((Math.floor(r.now / DAY) + 1) * DAY + 360); return r; };
const fight = (r: Reign, each: (r: Reign) => Partial<Act> & Pick<Act, 'verb'> = () => ({ verb: 'stand' })): Reign => {
  while (r.view.scene.kind === 'field') { const { verb, ...more } = each(r); r.do(verb, more); }
  return r;
};

describe('A call', () => {
  it('brings a third of the hands of everybody who comes, and of your own town', () => {
    const r = gathered();
    expect(men(r.s)).toEqual({ 'b:guard-you': 60, 'b:levy-thin-acre': 70, 'b:levy-two-ovens': 140 });
    expect(r.made('mustered')[0]!.who).toEqual([GUARD, ACRE]);
  });
  it('ends, and everybody is at home again', () => {
    const r = gathered();
    r.until(60 * DAY);
    expect(Object.keys(men(r.s))).toEqual(['b:guard-you']);
    expect(r.s.slices.time.bodies[ACRE]!.at).toBe('l:thin-acre');
  });
});

describe('A march', () => {
  it('takes every captain along with his own men, and they are there together', () => {
    const r = before(), here = r.made('band.arrived').filter((f) => f.where === KITCHEN);
    expect(here.map((f) => [f.data.band, f.by]).sort()).toEqual([['b:guard-you', GUARD], ['b:levy-thin-acre', ACRE], ['b:levy-two-ovens', GUARD]]);
    expect(new Set(here.map((f) => f.at)).size).toBe(1);
  });
  it('is seen once, a day before it arrives', () => {
    const r = before(), seen = r.made('enemy-in-sight').filter((f) => f.data.of === 'w:you'), came = r.made('band.arrived').find((f) => f.where === KITCHEN)!;
    expect(seen.map((f) => [f.where, f.data.men])).toEqual([[KITCHEN, 270]]);
    expect(came.at - seen[0]!.at).toBeLessThanOrEqual(DAY);
  });
});

describe('The evening before', () => {
  it('has a plan, and what you say to a captain changes it', () => {
    const r = before(), eve = field(r);
    expect([eve.phase, eve.breath, eve.mine]).toEqual(['eve', 0, 'middle']);
    expect(eve.told.map((t) => [t.part, t.captain, t.say?.aim])).toEqual([['middle', GUARD, 'take'], ['reserve', GUARD, 'hold']]);
    r.do('shout', { to: [GUARD], about: 'x:middle', say: say({ aim: 'hold', doNot: { aim: 'chase', about: null } }) });
    expect(field(r).told.find((t) => t.part === 'middle')!.say).toMatchObject({ aim: 'hold', doNot: { aim: 'chase' } });
    morning(r);
    expect(field(r)).toMatchObject({ phase: 'day', breath: 1 });
    expect(field(r).told.find((t) => t.part === 'middle')!.say).toMatchObject({ aim: 'hold', doNot: { aim: 'chase' } });
  });
  it('is the last chance to go home without a fight', () => {
    const r = before();
    r.do('break-off', { about: HOME });
    r.until(r.now + 5 * DAY);
    expect(r.made('field.refused')).toHaveLength(1);
    expect(r.made('field.breath', 'field.lost', 'gate.opened')).toEqual([]);
    expect(r.view.at).toBe(HOME);
    expect(r.bands.find((b) => b.id === 'b:guard-you')!.at).toBe(HOME);
  });
});

describe('The day', () => {
  it('moves by one breath for each thing you do', () => {
    const r = morning(before()), from = r.now;
    r.do('stand');
    expect([field(r).breath, r.now - from]).toEqual([2, 30]);
    // In the front you see your own part and the one facing it. Nobody ever stood behind theirs. Your reserve sends word, and it is a breath old.
    expect(field(r).see.map((x) => [x.part, x.side, x.how, r.now - x.asOf])).toEqual([['middle', 'ours', 'saw', 0], ['middle', 'theirs', 'saw', 0], ['reserve', 'ours', 'told', 30]]);
    r.do('ride', { about: 'x:reserve' });
    expect(field(r).mine).toBe('reserve');
  });
  it('ends with a place taken, and with dead who stay dead', () => {
    const r = fight(morning(before())), [won] = r.made('field.won'), [gate] = r.made('gate.opened');
    expect(won!.data).toMatchObject({ of: 'w:you', over: null, men: [270, 130] });
    expect(gate!.cause).toContain(won!.id);
    expect(r.s.slices.land.places[KITCHEN]!.answersTo).toBe('w:you');
    expect(Object.values(men(r.s)).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(270 - won!.data.lost);
    expect(r.s.slices.war.field).toBeNull();
  });
  it('if it is lost, it says which part went and why', () => {
    const r = fight(morning(before('l:grey-stairs'))), [lost] = r.made('field.lost');
    expect(lost!.data.of).toBe('w:you');
    const why = lost!.cause.map((id) => r.s.facts[id]!).filter((f) => f.kind === 'nerve.lost');
    expect(why.length).toBeGreaterThan(0);
    for (const f of why) expect([(f.data as { side: number }).side, f.because![0].line.startsWith('because.nerve.')]).toEqual([0, true]);
    r.until(r.now + 6 * DAY);
    expect(r.bands.filter((b) => b.of === 'w:you' && b.at === 'l:grey-stairs')).toEqual([]);
  });
  it('is fought without you as well, by whoever says yes to going', () => {
    let fought = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const r = gathered(KITCHEN, seed), bands = r.bands.filter((b) => b.of === 'w:you').map((b) => b.id);
      if (bands.length < 2) continue;
      r.do('order', { to: [GUARD], say: say({ aim: 'take', about: 'l:red-ford', means: { stock: {}, bands, people: [] } }) });
      r.until(r.now + 8 * DAY);
      expect(r.made('field.breath')).toEqual([]);
      const ends = r.made('field.won', 'field.lost').filter((f) => f.where === 'l:red-ford');
      if (ends.length > 0) { fought++; expect(ends.map((f) => f.kind).sort()).toEqual(['field.lost', 'field.won']); }
    }
    expect(fought).toBeGreaterThan(0);
  });
});

describe('Whatever somebody does', () => {
  it.each([1, 2, 3])('the world goes on (seed %i)', (seed) => {
    const r = new Reign(undefined, seed);
    for (let i = 0; i < 250 && !r.s.slices.chronicle.end; i++) r.play(anything.choose(r.view, diceOf(seed * 1000 + i)));
    for (const b of r.bands) expect(b.men).toBeGreaterThan(0);
    expect(r.s.slices.war.bands).toEqual(JSON.parse(JSON.stringify(r.s.slices.war.bands)));
    expect(YOU).toBe('p:you');
  }, 20_000);
});
