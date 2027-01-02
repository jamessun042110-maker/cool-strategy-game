/** The two customs about what somebody owes: content/world/customs.md, Mind, `decide`. */
import { describe, expect, it } from 'vitest';
import type { Fact } from '@holds/contracts';
import { stanceOf } from '../../src/who.ts';
import { DAY, goal, YOU } from '../world.ts';
import { ANN, FERRY, guard, HOUR, Village, YEAR } from './village.ts';

/** They would rather not: what is asked is the last thing they would do. */
const unwilling = (...ids: string[]): Village => {
  const w = new Village(...ids);
  w.lives(ANN, 'ILE-CNDH', {}, { want: goal('gets', ANN, 's:grain'), fear: goal('is-asked', ANN), settlesFor: goal('gets', ANN, 't:health'), elsewhere: ['w:other'] });
  return w;
};
/** They have been given something and owe it, whatever their nature makes of presents. */
const debt = (w: Village): Fact => {
  const f = w.gives(ANN), x = stanceOf(ANN, YOU, w.s), rest = (w.s.slices.mind.stances[ANN] ?? []).filter((y) => y !== x);
  if (w.owes(ANN).length === 0) w.s.slices.mind.stances[ANN] = [...rest, { ...x, owes: [{ fact: f.id, size: 2 }] }];
  expect(w.owes(ANN)).toEqual([f.id]);
  return f;
};

describe('even hands', () => {
  it('grants whatever the creditor asks for, once', () => {
    const w = unwilling('even-hands'), plain = unwilling();
    for (const v of [w, plain]) { v.hurts(ANN, YOU, 3); debt(v); v.now += 5 * DAY; }
    expect(plain.asks(ANN, guard).does).not.toBe('own-way');
    const d = w.asks(ANN, guard);
    expect(d.does).toBe('own-way');
    expect(d.because[0].kind).toBe('owed');
    expect(w.owes(ANN)).toEqual([]);
    w.now += DAY;
    expect(w.asks(ANN, guard).does).not.toBe('own-way');
  });
  it('is even as well if they would have done it anyway', () => {
    const w = new Village('even-hands');
    w.lives(ANN, 'ILE-CNDH', {}, { want: goal('holds', YOU, FERRY) });
    debt(w);
    w.now += DAY;
    expect(['as-you-would', 'own-way', 'usual']).toContain(w.asks(ANN, guard).does);
    expect(w.owes(ANN)).toEqual([]);
  });
  it('never makes them do what they would never do', () => {
    const w = new Village('even-hands');
    w.lives(ANN, 'ILE-CNDH', {}, { line: goal('is-asked', ANN) });
    debt(w);
    w.now += DAY;
    expect(w.asks(ANN, guard).does).toBe('refuses');
    expect(w.owes(ANN)).toHaveLength(1);
  });
  it('is over after a season: they have given it back in some other shape', () => {
    const w = unwilling('even-hands').begin() as Village;
    w.hurts(ANN, YOU, 3);
    debt(w);
    w.pass(80);
    expect(w.owes(ANN)).toHaveLength(1);
    w.pass(20);
    expect(w.owes(ANN)).toEqual([]);
    expect(w.asks(ANN, guard).does).not.toBe('own-way');
  });
  it('is broken by a second gift: it makes no debt, it hurts, and whoever has a store sends it back', () => {
    const w = new Village('even-hands');
    w.lives(ANN);
    w.place('l:hill', { holder: ANN });
    const first = debt(w);
    expect(w.signs('custom.even-hands.told')).toHaveLength(1);
    w.now += 3 * DAY;
    const second = w.gives(ANN);
    expect(w.owes(ANN)).toEqual([first.id]);
    expect(w.signs('custom.even-hands.broken').map((f) => f.cause)).toEqual([[second.id]]);
    const [back] = w.acts;
    expect(back).toMatchObject({ by: ANN, verb: 'share', to: [YOU], give: [{ who: YOU, what: 's:grain', n: 200 }], cause: [second.id] });
    // Bread for one day is no gift, and what comes back from them to you is none either.
    w.now += DAY;
    w.gives(ANN, 1);
    expect(w.signs('custom.even-hands.broken')).toHaveLength(1);
  });
  it('is nothing to a people that does not have it', () => {
    const w = new Village('even-hands');
    w.lives(ANN, 'ILE-CNDH', { people: 'n:salt' }, { want: goal('gets', ANN, 's:grain') });
    debt(w);
    w.now += 3 * DAY;
    w.gives(ANN);
    expect(w.owes(ANN)).toHaveLength(1);
    expect(w.made).toEqual([]);
  });
});

describe('seven names', () => {
  /** Born so that they take a new name at the beginning of the second year. */
  const born = { born: -34 * YEAR + 20 * DAY };
  const owing = (...ids: string[]): Village => { const w = unwilling(...ids); Object.assign(w.s.slices.court.people[ANN]!, born); return w; };
  it('ends every debt on the first day of a year in seven, and says so', () => {
    const w = owing('seven-names').begin() as Village, plain = owing().begin() as Village;
    for (const v of [w, plain]) { v.now = 300 * DAY + 11 * HOUR; v.dues = []; v.begin(); debt(v); v.pass(50); expect(v.owes(ANN)).toHaveLength(1); v.pass(20); }
    expect(plain.owes(ANN)).toHaveLength(1);
    expect(w.owes(ANN)).toEqual([]);
    expect(w.signs('custom.seven-names.told')).toHaveLength(1);
  });
  it('leaves injuries as they are', () => {
    const w = owing('seven-names');
    w.now = 350 * DAY;
    const f = w.hurts(ANN, YOU, 3);
    w.now = 362 * DAY;
    expect(w.wounds(ANN)).toEqual([f.id]);
  });
  it('is broken by calling in an old debt, and not by asking for something else', () => {
    const w = owing('seven-names');
    w.now = 350 * DAY;
    const old = debt(w);
    w.now = 362 * DAY + 11 * HOUR;
    const other = w.asks(ANN, guard);
    expect(other.because.map((r) => r.kind)).not.toContain('owed');
    expect(w.signs('custom.seven-names.broken')).toEqual([]);
    w.now += DAY;
    const d = w.asks(ANN, { ...guard, cause: [old.id] });
    expect(d.because[0].line).toBe('custom.seven-names.broken');
    expect(w.signs('custom.seven-names.broken')).toHaveLength(1);
  });
  it('holds in the same year for whoever has another name to come', () => {
    const w = owing('seven-names');
    Object.assign(w.s.slices.court.people[ANN]!, { born: -30 * YEAR });
    w.now = 350 * DAY;
    debt(w);
    w.now = 362 * DAY;
    // Your own name counts too, if you are of this people. You were born forty years before.
    expect(w.asks(ANN, guard).because.map((r) => r.kind)).toContain('owed');
  });
});
