/** The year on the steppe: who rides when, and what it costs at home. */
import { describe, expect, it } from 'vitest';
import type { Goal, PlaceId, Queued } from '@holds/contracts';
import { nothing, type C, type Half } from '../../src/half.ts';
import { plan } from '../../src/plan/index.ts';
import { tryOut, ways } from '../../src/plan/forward.ts';
import { look, type Idea, type Known } from '../../src/plan/know.ts';
import { plans, type Plan } from '../../src/plan/make.ts';
import { price } from '../../src/plan/search.ts';
import { busy, thin, toAutumn, toGreen } from '../../src/plan/year.ts';
import { DAY, HEAD, HOME, NEIGHBOUR, withRulers, World } from '../play.ts';

const YEAR = 360, NOTHING: Goal = { that: 'dies', who: HEAD, what: null };
/** Days of the year: 1 March is day 0. */
const APRIL = 35, JUNE = 100, JULY = 130, OCTOBER = 215, JANUARY = 310;

it('the horses are weak until the grass is green, in every year', () => {
  for (const y of [0, 1, 7]) {
    expect([0, APRIL, 74].map((d) => thin((y * YEAR + d) * DAY))).toEqual([true, true, true]);
    expect([75, JULY, OCTOBER, JANUARY].map((d) => thin((y * YEAR + d) * DAY))).toEqual([false, false, false, false]);
    expect([0, 74, 75, JANUARY].map((d) => toGreen((y * YEAR + d) * DAY))).toEqual([75, 1, 0, 0]);
    expect([0, JULY, 190, JANUARY].map((d) => toAutumn((y * YEAR + d) * DAY))).toEqual([190, 60, 0, 0]);
  }
});
it('every hand is needed at home from May to the middle of September, and a long way may run into it', () => {
  expect(busy(JULY * DAY, 40)).toBe(40);
  expect(busy(JANUARY * DAY, 40)).toBe(0);
  expect(busy(180 * DAY, 40)).toBe(15);
  expect(busy(195 * DAY, 40)).toBe(0);
  expect(busy(APRIL * DAY, 40)).toBe(15);
  // From October for eight months: nothing until May, and then twenty days of it.
  expect(busy(OCTOBER * DAY, 225)).toBe(20);
  expect(busy(0, YEAR)).toBe(135);
});

let ask: (c: C) => unknown = () => null, got: unknown;
/** Nobody plans, and the test can ask something inside the rules. */
const quiet: Half = { ...plan, due(d, c) { if (d.what === 'test.asks') got = ask(c); return nothing(c); } };
function inside<T>(w: World, f: (c: C) => T): T {
  const t = w.s.slices.time, item: Queued = { at: t.now + 1, lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: { at: t.now + 1, to: 'rivals', what: 'test.asks', data: null } } };
  ask = f;
  t.queue.unshift(item);
  w.until(t.now + 2);
  return got as T;
}

describe('a ruler who knows the same and looks on another day of the year', () => {
  const w = new World(withRulers({}, { plan: quiet })).wants(HEAD, NOTHING, NOTHING), set = w.s.slices.land.places;
  /** What they could do about this place from that day on, with so many of their own men at home and so many more who would come. */
  const on = (day: number, kind: 'take' | 'raid', at: PlaceId, { days, men, levy, guard }: { days: number; men: number; levy: number; guard: number }): { p: Plan | undefined; worth: number } => inside(w, (c) => {
    const k = look(c, c.mine.powers[NEIGHBOUR]!)!, i: Idea = { ...k.of(at)!, days, men, wall: 0, whose: 'w:you', counted: true };
    const then: Known = { ...k, now: day * DAY, levy, called: false, of: (x) => (x === at ? i : k.of(x)), near: k.near.map((x) => (x.id === at ? i : x)), troops: k.troops.map((t) => (t.id === 'b:guard-grey-stairs' ? { ...t, men: guard } : t)) };
    const p = plans(kind, i, then, c)[0];
    return { p, worth: p ? tryOut(p, [], then, c, ways(then, c)) : -Infinity };
  });
  const big = { days: 5, men: 200, levy: 900, guard: 60 }, blow = (day: number, p: Plan): number => (day + p.ready) % YEAR;
  it('there is such a place', () => expect(set[HOME]).toBeDefined());
  it('calls everybody up for autumn, and not for the summer', () => {
    for (const day of [APRIL, JUNE, JULY]) expect(blow(day, on(day, 'take', HOME, big).p!)).toBeGreaterThanOrEqual(180);
    // Once it is autumn there is no reason to wait.
    expect(on(OCTOBER, 'take', HOME, big).p!.ready).toBeLessThan(40);
  });
  it('pays for a summer war with the hands that are missing at home', () => {
    const fights = (day: number): Plan => on(day, 'take', HOME, big).p!;
    expect(fights(OCTOBER).hands).toBe(0);
    expect(price({ ...fights(OCTOBER), hands: Math.floor((900 * busy(JULY * DAY, 45)) / 30) })).toBeGreaterThan(price(fights(JULY)));
  });
  it('rides in summer with the guard alone, because nobody is missing then', () => {
    const p = on(JUNE, 'take', HOME, { days: 5, men: 10, levy: 900, guard: 400 }).p!;
    expect([p.call, p.hands]).toEqual([false, 0]);
    expect(p.ready).toBeLessThan(40);
  });
  it('doesn\'t trust weak horses with a long way', () => {
    // Just enough men: in April a third of them would not arrive, so they wait for the grass.
    const near = on(APRIL, 'take', HOME, { days: 2, men: 10, levy: 0, guard: 120 }), far = on(APRIL, 'take', HOME, { days: 5, men: 10, levy: 0, guard: 120 });
    expect(blow(APRIL, near.p!)).toBeLessThan(75);
    expect(blow(APRIL, far.p!)).toBeGreaterThanOrEqual(75);
  });
  it('raids in spring only what is near, and it hurts more', () => {
    const there = { men: 5, levy: 0, guard: 200 };
    expect(on(APRIL, 'raid', HOME, { ...there, days: 4 }).p).toBeUndefined();
    expect(on(OCTOBER, 'raid', HOME, { ...there, days: 4 }).p).toBeDefined();
    expect(on(APRIL, 'raid', HOME, { ...there, days: 2 }).p).toBeDefined();
  });
});
