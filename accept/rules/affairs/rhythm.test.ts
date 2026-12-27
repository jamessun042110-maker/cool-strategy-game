/** Card 7 and sections 6, 7, 11 and 12 of docs/plan/time-and-trouble.md: is there a rhythm, and does shaping keep its limits? */
import { describe, expect, it } from 'vitest';
import type { Act, Affair, Fact, FactId, Int, Kernel, Minute, Peg, Played, State, View } from '@holds/contracts';
import { empty, form } from '@holds/contracts/canned/parts/say';
import {
  AUTHORS, DAY, SEEDS, SETUP, TIMEOUT, YEAR, campaign, campaigns, dullRunning, hasBeenDone, kernelWith, knots, long, nextMorning, played, share, starting, wait,
  watchDates, withKnobs, type Campaign, type Knot, type Move, type Seen,
} from './helper.ts';

// ------------------------------------------------------------------ section 11, the table

interface Row { of: string; pass: [from: number | null, to: number | null]; fail: [under: number | null, over: number | null] }
const row = (of: string, pass: Row['pass'], fail: Row['fail']): Row => ({ of, pass, fail });
const TABLE = {
  opening: row('Demands in days 1 to 60 of year one', [5, 9], [3, null]),
  knots: row('Knots a year', [2, 3], [1.5, 4]),
  unshaped: row('Knots a year without shaping', [1.5, null], [1, null]),
  size: row('Per cent of knots with four to seven demands', [80, null], [60, null]),
  breadth: row('Per cent of knots touching place, person and word', [50, null], [30, null]),
  done: row('Per cent of demands where somebody has done something', [50, null], [35, null]),
  dull: row('Per cent of campaigns with more than two dull stretches running', [null, 5], [null, 15]),
  lasting: row('Per cent of knots longer than six days', [null, 5], [null, 15]),
  stops: row('Stops in Run outside knots, a year', [6, 8], [3, 14]),
  watches: row('Watches played in watch gear, a year', [14, 30], [null, 45]),
  kind: row('Per cent of demands that are of the commonest kind', [null, 8], [null, 15]),
  lead: row('Lead in per cent of filling every watch over going to what closes first', [null, 10], [null, 25]),
  idle: row('Robots that start nothing keep up, 1 for yes', [null, 0], [null, 0]),
  // The last row, protections broken, is door.test.ts.
};
/** `pass`, or a message that names the number and on which side it fell. A share of nothing is no number, and that fails. */
function judge(r: Row, value: number): string {
  const [from, to] = r.pass, [under, over] = r.fail;
  if ((from === null || value >= from) && (to === null || value <= to)) return 'pass';
  const lost = Number.isNaN(value) || (under !== null && value < under) || (over !== null && value > over);
  const say = (low: number | null, a: string, high: number | null, b: string) => [low === null ? '' : `${a} ${low}`, high === null ? '' : `${b} ${high}`].filter(Boolean).join(', ');
  return `${lost ? 'FAIL' : 'BETWEEN'}: ${r.of} is ${Math.round(value * 100) / 100}. Pass is ${say(from, 'from', to, 'to')}. Fail is ${say(under, 'under', over, 'over')}.`;
}

let kept: { c: Omit<Campaign, 'stops'>; knots: Knot[]; stops: Int; watches: Int }[] | undefined;
/** Every campaign once, without its stops. An author who fills every watch for twelve years makes too many to keep. */
const all = () => (kept ??= Array.from(campaigns(), ({ stops, ...c }) => {
  const ks = knots(c.demands);
  return { c, knots: ks, stops: outside(stops, ks), watches: watchesPlayed(stops) };
}));
const allKnots = () => all().flatMap((x) => x.knots);
const real = (c: Pick<Campaign, 'demands'>): Seen[] => c.demands.filter((d) => !d.own);
const sum = (ns: readonly number[]): number => ns.reduce((a, b) => a + b, 0);
const aYear = (count: number): number => (count * YEAR) / sum(all().map((x) => x.c.end));
const households = (which: (c: Omit<Campaign, 'stops'>) => boolean): number => sum(all().filter((x) => which(x.c)).map((x) => x.c.households));
const fits = (k: Knot): boolean => k.has.length >= 4 && k.has.length <= 7;
const outside = (stops: Campaign['stops'], ks: readonly Knot[]): Int => stops.filter((s) => s.gear === 'run' && s.cut && !ks.some((k) => s.at >= k.from && s.at < k.to)).length;
const watchesPlayed = (stops: Campaign['stops']): Int => new Set(stops.filter((s) => s.gear === 'watch').map((s) => Math.floor((s.from - 120) / 240))).size;
/** Per cent of the largest among them. */
function commonest(kinds: readonly string[]): number {
  const count = new Map<string, Int>();
  for (const k of kinds) count.set(k, (count.get(k) ?? 0) + 1);
  return (100 * Math.max(...count.values())) / kinds.length;
}
const VALUES: Record<keyof typeof TABLE, () => number> = {
  opening: () => sum(all().map((x) => real(x.c).filter((d) => d.opens >= DAY && d.opens < 61 * DAY).length)) / all().length,
  knots: () => aYear(allKnots().length),
  unshaped: () => {
    const cs = Array.from(campaigns(undefined, kernelWith({ 'shape.moves': 0 })), (c) => ({ end: c.end, knots: knots(c.demands).length }));
    return (sum(cs.map((c) => c.knots)) * YEAR) / sum(cs.map((c) => c.end));
  },
  size: () => share(allKnots(), fits),
  breadth: () => share(allKnots(), (k) => new Set(k.has.map((d) => d.hurts)).size === 3),
  done: () => share(all().flatMap((x) => real(x.c)), (d) => d.done),
  dull: () => share(all(), (x) => dullRunning(x.c.demands.map((d) => d.opens), x.c.end) > 2),
  lasting: () => share(allKnots(), (k) => k.to - k.from > 6 * DAY),
  stops: () => aYear(sum(all().map((x) => x.stops))),
  watches: () => aYear(sum(all().map((x) => x.watches))),
  kind: () => commonest(all().flatMap((x) => real(x.c).flatMap((d) => d.kind ?? []))),
  lead: () => (100 * households((c) => c.by === 'fills')) / households((c) => c.by === 'goes') - 100,
  idle: () => (households((c) => !c.starts) >= households((c) => c.starts) ? 1 : 0),
};
describe('the table of section 11', () => {
  const slow: string[] = ['unshaped', 'lead', 'idle'];
  for (const name of Object.keys(TABLE) as (keyof typeof TABLE)[])
    (slow.includes(name) ? long : played)(TABLE[name].of, () => expect(judge(TABLE[name], VALUES[name]())).toBe('pass'), TIMEOUT);
});

describe('card 7', () => {
  played('a year has two to three knots with four to seven demands each', () => {
    expect(judge(row('Knots a year with four to seven demands', [2, 3], [1.5, 4]), aYear(allKnots().filter(fits).length))).toBe('pass');
  }, TIMEOUT);
  played('no demand slips past whoever counts them', () => expect(all().flatMap((x) => x.c.missed)).toEqual([]), TIMEOUT);
});

/** What a campaign did that section 6 forbids `shape()` to do. */
function badMoves(moves: readonly Move[]): string[] {
  const bad = moves.filter((m) => Math.abs(m.by) > 10 * DAY || m.times > 1 || m.fixed).map((m) => `${m.affair} by ${m.by} at ${m.at}, time ${m.times}${m.fixed ? ', on the strip or after its sign' : ''}`);
  const crowd = (length: Minute, most: Int, name: string) => [...new Set(moves.map((m) => Math.floor(m.at / length)))]
    .map((n) => ({ n, many: moves.filter((m) => Math.floor(m.at / length) === n).length })).filter((x) => x.many > most).map((x) => `${x.many} in ${name} ${x.n}`);
  return [...bad, ...crowd(YEAR, 8, 'year'), ...crowd(DAY, 1, 'day')];
}
describe('shaping, section 6', () => {
  played('moves a step once, by ten days at most, one a morning and eight a year', () => expect(all().flatMap((x) => badMoves(x.c.moves))).toEqual([]), TIMEOUT);
  played('changes no date that somebody has said', () => expect(all().flatMap((x) => x.c.pegsMoved)).toEqual([]), TIMEOUT);
});

/** Waits until that minute, however often somebody interrupts. */
function waitUntil(k: Kernel, s: State, until: Minute): State {
  for (let i = 0; s.slices.time.now < until; i++) {
    if (i > 5000) throw new Error(`Waiting until minute ${until} never ends. It stands at ${s.slices.time.now}.`);
    s = k.play(s, wait(k.view(s, s.slices.court.leader), until)).state;
  }
  return s;
}
describe('waiting', () => {
  played('30 days gives the same hash as 10 and then 20', () => {
    const k = kernelWith();
    for (const seed of SEEDS) for (const from of [3, 47, 160]) {
      const after = (...days: Int[]) => k.hash([from, ...days.map((d) => from + d)].reduce((s, d) => waitUntil(k, s, d * DAY + 360), k.begin(seed, SETUP)));
      expect(after(10, 30), `world ${seed}, from day ${from}`).toBe(after(30));
    }
  }, TIMEOUT);
  // Section 12: the player only ever waits. A leader dies in year 24 at the latest. What the scene `end` shows after that is Chronicle's.
  long('and nothing else still brings a reign to its end', () => {
    const k = kernelWith();
    for (const seed of SEEDS.slice(0, 10)) expect(campaign(k, seed, AUTHORS.waits(), { until: 25 * YEAR }).ended, `world ${seed}`).toBe(true);
  }, TIMEOUT);
});

// ------------------------------------------------------------------ the measures themselves, on small lists made by hand

const demand = (known: number | null, closes: number, more: Partial<Seen> = {}): Seen =>
  ({ id: `f:${known}-${closes}`, known: known === null ? null : known * DAY, opens: (known ?? 0) * DAY, closes: closes * DAY, hurts: 'place', kind: null, own: false, done: false, ...more });
const FOUR = [demand(10, 12), demand(11, 13), demand(12, 14), demand(13, 15)];

describe('a knot', () => {
  const days = (ds: Seen[]) => knots(ds).map((k) => [k.from / DAY, k.to / DAY, k.has.length]);
  it('is four demands in four days, two of which close, and ends two days after the last that came', () => expect(days(FOUR)).toEqual([[10, 15, 4]]));
  it('needs the fourth, and you have to know of it', () => {
    expect(days(FOUR.slice(1))).toEqual([]);
    expect(days([...FOUR.slice(1), demand(null, 13)])).toEqual([]);
    expect(days([...FOUR.slice(1), demand(12, 13, { own: true })])).toEqual([]);
    expect(days([demand(10, 10.4), demand(11, 13), demand(12, 14), demand(14.5, 16)])).toEqual([]);
  });
  it('needs two that close inside', () => expect(days([demand(10, 12), demand(11, 18), demand(12, 19), demand(13, 20)])).toEqual([]));
  it('counts what came long before, if it is still open', () => expect(days([demand(1, 13), ...FOUR.slice(1)]).map((k) => k[2])).toEqual([4]));
  it('lasts longer than six days only if more keep coming', () => {
    expect(days([...FOUR, demand(14.5, 16), demand(16, 18)])).toEqual([[10, 18, 6]]);
    expect(days([...FOUR, demand(30, 32), demand(31, 33), demand(32, 34), demand(33, 35)])).toHaveLength(2);
  });
  it('is there on day 162 of section 10: the oath, the mill, Vennick and the count', () => {
    const [k] = knots([demand(160, 162.75, { hurts: 'word' }), demand(161.75, 162.9), demand(162.25, 163.25, { hurts: 'person' }), demand(161, 165)]);
    expect(k?.has).toHaveLength(4);
    expect(k!.from <= 162.25 * DAY && k!.to >= 163.25 * DAY).toBe(true);
  });
});

it('counts dull stretches that follow each other, and leaves out the unfinished one', () => {
  expect(dullRunning([44 * DAY, 181 * DAY], 225 * DAY)).toBe(3);
  expect(dullRunning([44, 89, 134, 179, 224].map((d) => d * DAY), 260 * DAY)).toBe(0);
});

it('tells a deed from a request', () => {
  const by = (verb: Act['verb'], to: Act['to']) => hasBeenDone({ kind: 'came', act: { verb, to } as Act }, 'p:you');
  expect([by('ask', ['p:you']), by('offer', ['p:you']), by('ask', ['p:other']), by('go', []), by('refuse', ['p:you'])]).toEqual([false, false, true, true, true]);
  expect([hasBeenDone({ kind: 'raid.done', act: null }, 'p:you'), hasBeenDone({ kind: 'asked', act: null }, 'p:you')]).toEqual([true, false]);
});

it('says which side a number fell on', () => {
  expect([2, 2.4, 3].map((n) => judge(TABLE.knots, n))).toEqual(['pass', 'pass', 'pass']);
  expect(judge(TABLE.knots, 1.7)).toBe('BETWEEN: Knots a year is 1.7. Pass is from 2, to 3. Fail is under 1.5, over 4.');
  expect(judge(TABLE.knots, 4.2)).toMatch(/^FAIL: .* 4\.2\./);
  expect(judge(TABLE.size, share([], () => true))).toMatch(/^FAIL/);
  expect([judge(TABLE.idle, 0), judge(TABLE.idle, 1).slice(0, 4), commonest(['a', 'b', 'a', 'c'])]).toEqual(['pass', 'FAIL', 50]);
});

it('counts the stops of a run outside knots, and the watches in which something was chosen', () => {
  const stop = (gear: 'run' | 'watch', day: number, cut = true): Campaign['stops'][number] => ({ from: day * DAY + 360, at: day * DAY + 400, gear, verb: 'wait', cut });
  const stops = [stop('run', 1), stop('run', 2, false), stop('run', 9), stop('watch', 3), stop('watch', 3.01), stop('watch', 3.5)];
  expect([outside(stops, [{ from: 8 * DAY, to: 12 * DAY, has: [] }]), watchesPlayed(stops)]).toEqual([1, 2]);
});

it('sees a step or a peg that was moved, and none that was not', () => {
  const affair = (day: number, more: Partial<Affair> = {}) => ({ 'a:1': { id: 'a:1', tried: [], next: { verb: 'go', to: [], at: 'l:mill' }, notBefore: day * DAY, ...more } as unknown as Affair });
  const peg = (day: number, saidBy: Peg['saidBy'] = 'p:one', what: Peg['what'] = 'v:1'): Peg => ({ at: day * DAY, what, saidBy, sure: 'told' });
  const w = watchDates();
  w.look(1 * DAY, affair(50), [peg(20)]);
  w.look(2 * DAY, affair(50), [peg(20), peg(22, 'p:two')]);
  w.look(3 * DAY, affair(58), [peg(20), peg(22, 'p:two'), peg(58, null, 'a:1')]);
  expect([w.pegsMoved, badMoves(w.moves)]).toEqual([[], []]);
  w.look(4 * DAY, affair(45), [peg(25)]);
  expect(w.pegsMoved).toEqual([peg(20)]);
  expect(badMoves(w.moves)).toEqual([`a:1 by ${-13 * DAY} at ${4 * DAY}, time 2, on the strip or after its sign`]);
  w.look(5 * DAY, affair(90, { tried: ['f:1'], signed: true }), [peg(25)]);
  expect(w.moves).toHaveLength(2);
  w.look(26 * DAY, affair(91, { tried: ['f:1'], signed: true }), [peg(40)]);
  expect(w.pegsMoved).toHaveLength(1);
  expect(badMoves(w.moves.slice(2))).toEqual([`a:1 by ${DAY} at ${26 * DAY}, time 1, on the strip or after its sign`]);
  const many = (n: Int, apart: Minute, more: Partial<Move> = {}) => Array.from({ length: n }, (_, i): Move => ({ affair: `a:${i}`, at: i * apart, by: 10 * DAY, times: 1, fixed: false, ...more }));
  expect([many(1, 0, { by: -10 * DAY - 1 }), many(1, 0, { times: 2 })].map((moves) => badMoves(moves).length)).toEqual([1, 1]);
  expect([badMoves(many(8, DAY)), badMoves(many(9, DAY)), badMoves(many(2, 0))]).toEqual([[], ['9 in year 0'], ['2 in day 0']]);
});

it('sets a knob for an experiment, and names one that does not exist', () => {
  const c = { knobs: [{ id: 'a.b', value: 8, min: 0, max: 9, unit: '', why: '' }] } as unknown as Parameters<typeof withKnobs>[0];
  expect([withKnobs(c, { 'a.b': 0 }).knobs[0]?.value, c.knobs[0]?.value]).toEqual([0, 8]);
  expect(() => withKnobs(c, { 'a.c': 0 })).toThrow('no knob "a.c"');
});

/** A world in which a raid wakes you every twenty days, from day 10 on. It would close after two days and then takes a third. Day 45 is midwinter. */
const toy = {
  begin: () => ({ facts: {}, slices: { time: { now: 1320 }, court: { leader: 'p:you' }, affairs: { open: {}, pegs: [], demands: [] } } }) as unknown as State,
  view: ({ slices: { time: { now }, affairs } }: State): View => ({
    ...empty(now, { id: 'p:you' } as unknown as View['me'], 'l:home'), gear: 'run', pause: Math.floor(now / DAY) === 45 ? 'midwinter' : null,
    matters: affairs.demands.filter((d) => d.closes > now).map((d) => ({ about: d.id, at: d.at, line: {} as View['matters'][number]['line'], due: null, nearest: null })),
    can: [form('wait', 'l:home', 'hall', [], 0), form('order', 'l:home', 'table', ['p:one'], 0, { seenBy: ['p:two'], goals: { want: [{ that: 'gets', who: 'p:you', what: 'l:mill' }] } })],
  }),
  *run(s: State, act: Act): Generator<View, Played, boolean> {
    for (const done = { state: s, happened: [], act }; ;) {
      if (act.verb !== 'wait') return done;
      const now = (s.slices.time.now = nextMorning(s.slices.time.now)), day = Math.floor(now / DAY), id: FactId = `f:${day}`;
      if (day % 20 === 11) for (const d of s.slices.affairs.demands) d.closes += DAY;
      if (day === 45) return done;
      if (day % 20 === 10) {
        s.facts[id] = { id, kind: day === 50 ? 'unattended' : 'raid.done', act: null, data: { demand: 'f:never' } } as unknown as Fact;
        s.slices.affairs.demands = [{ id, from: null, who: null, at: 'l:mill', about: 'l:mill', hurts: 'place', opens: now, closes: now + 2 * DAY, nearest: null, state: 'open' }];
        return done;
      }
      if ((typeof act.until === 'number' && now >= act.until) || (yield toy.view(s, 'p:you'))) return done;
    }
  },
} as unknown as Kernel;
it('plays a campaign and remembers what it saw', () => {
  const c = campaign(toy, 1, AUTHORS.waits(), { until: 85 * DAY });
  expect(c.demands.map((d) => [d.known! / DAY - 0.25, (d.closes - d.opens) / DAY, d.done])).toEqual([[10, 3, true], [30, 3, true], [50, 3, true], [70, 3, true]]);
  expect(c.stops.map((s) => s.cut)).toEqual([true, true, false, true, true, false]);
  expect([c.missed, c.end]).toEqual([['f:never'], 85 * DAY]);
  expect(outside(c.stops, [])).toBe(4);
  expect(campaign(toy, 1, starting(AUTHORS.goes()), { until: 85 * DAY }).stops.map((a) => a.verb)).toEqual(['order', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait']);
});
