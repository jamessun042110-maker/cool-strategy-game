/**
 * Saltby has swallowed two neighbours, broken three oaths and keeps more men than all others together, and each of the others wants something it holds.
 * If nobody ever calls a league here, nobody will anywhere.
 */
import { expect } from 'vitest';
import type { Act, Fact, FactOf, PersonId } from '@holds/contracts';
import { causes, DAY, dies, houseOf, once, proof, rulerAt, seeds, Stage, type Options } from './stage.ts';

const YEARS = 3, N = 5;
const under = (seed: number, more: Partial<Options> = {}): Stage => new Stage({ seed, giant: 'w:saltby', ...more }).until(YEARS * 360);
const feared = once((seed: number) => under(seed));
/** All leagues of these worlds. Without one there is nothing to look at, and then the test says so. */
function sure(): { x: Stage; f: FactOf<'league.made'> }[] {
  const all = seeds(N).flatMap((seed) => feared(seed).facts('league.made').map((f) => ({ x: feared(seed), f })));
  expect(all.length, `no league in ${N} worlds of ${YEARS} years, under a giant`).toBeGreaterThan(0);
  return all;
}
const caller = (f: FactOf<'league.made'>): PersonId | null => f.by ?? f.act?.by ?? null;

// Rivals 13: whoever calls one feels threatened and has something to gain by it. From 8 points it is a threat, and this one has at least 9 for whoever lives
// within six days of it, whatever "unseated" may mean.
proof('four small rulers beside a giant that breaks its word call a league sooner or later', () => { sure(); });

// PLAN 2.8: every ruler plays by your rules. Rivals 13 rates every ruler, and makes no exception for the player.
proof('and they do the same if the giant is you', () => {
  const all = seeds(N).flatMap((seed) => under(seed, { giant: 'w:you' }).facts('league.made'));
  expect(all.map((f) => f.data.against), 'you may swallow whom you like').toContain('w:you');
});

// Rivals 13 again, from the other side. With no word broken and nobody unseated, two of the four brackets are empty, and of the other two none counts double
// for these people, so 6 is the most, and 8 is needed.
proof('nobody calls a league against neighbours who have broken no word and taken nothing', () => {
  sure();
  for (const seed of seeds(4)) {
    const x = new Stage({ seed }).until(360), harm = x.facts('place.left', 'gate.opened', 'vow.broken', 'field.lost', 'field.won', 'raid.done').filter((f) => f.at >= 0);
    const early = x.facts('league.made').filter((f) => !harm.some((h) => h.at <= f.at));
    expect(early.map((f) => `on day ${Math.floor(f.at / DAY)} against ${f.data.against}`)).toEqual([]);
  }
});

// PLAN 2.8 and Rivals 13: a league needs a person behind it, an aim, a commander and a date.
proof('a league has somebody who called it, an aim that was said, a commander and a last day', () => {
  for (const { x, f } of sure()) {
    const { people, vows } = x.s.slices.court, { against, leads, until } = f.data, by = caller(f);
    expect(by && x.rulers.has(by), `${by} has called it and rules nothing`).toBe(true);
    expect(people[leads]?.dead === null || people[leads]!.dead! >= f.at, `${leads} was dead when they were to lead`).toBe(true);
    expect(until).toBeGreaterThan(f.at);
    expect(against in x.s.slices.rivals.powers).toBe(true);
    expect([by, leads], 'whoever it is against has called it').not.toContain(rulerAt(against));
    // The plan has the aim in the vow. As long as nobody can make a vow of that kind, it may stand in the act, or in the words that led to it.
    const words: (Act | null | undefined)[] = [f.act, ...f.data.vows.map((v) => vows[v]?.words), ...causes(x, f).map((c) => c.act)];
    expect(words.some((a) => a?.say || (a?.want.length ?? 0) + (a?.give.length ?? 0) > 0), 'nobody can say what it is for').toBe(true);
  }
});

// Rivals 13: at most four others join, and each is asked through mind.decide.
proof('nobody is in a league who would not have it: if every other house says no, there is none', () => {
  sure();
  const alone = seeds(N).flatMap((seed) => under(seed, { says: (who, a, s) => (houseOf(who, s) !== houseOf(a.by, s) ? 'refuses' : null) }).facts('league.made'));
  expect(alone).toEqual([]);
});

// Rivals 11, the table: three envoys in ten days are the sign of it. Rivals 13: envoys can be seen. PLAN 2.8: you can see them forming.
proof('a league can be seen coming, and not only by those who are asked to join', () => {
  for (const { x, f } of sure()) {
    const { vows } = x.s.slices.court, by = caller(f)!, w = x.rulers.get(by)!, joined = f.data.vows.flatMap((v) => [vows[v]?.by, ...(vows[v]?.to ?? [])]);
    const inOnIt = new Set([by, f.data.leads, ...f.who, ...joined, ...(x.sat.get(w) ?? [])]);
    /** It comes from the house of whoever calls the league, and somebody has seen it who neither calls, joins nor was written to. */
    const shows = (e: Fact): boolean => e.seenBy.some((p) => !inOnIt.has(p) && !(e.act?.venue === 'letter' && e.act.to.includes(p)))
      && ((e.where !== null && x.houses(e.where).has(w)) || [e.by, ...e.who, e.act?.by].some((p) => p && x.houses(p).has(w)));
    const seen = x.facts('sign', 'set-out', 'came', 'asked', 'order.given').filter((e) => e.at <= f.at && e.at >= f.at - 120 * DAY && shows(e));
    expect(seen.length, `the league of day ${Math.floor(f.at / DAY)} came out of nothing`).toBeGreaterThan(0);
  }
});

// Rivals 13: the aim met, the date, the commander's death, or 60 days of nothing. Card 16: for reasons on record.
proof('no league outlives the day that was named when it was made, and each ends once, for a known reason', () => {
  sure();
  const ways: readonly string[] = ['aim-met', 'date', 'leader-gone', 'idle', 'split'];
  for (const seed of seeds(N)) {
    const x = feared(seed), dates = x.facts('league.made').map((f) => Math.ceil(f.data.until / DAY) + 1).filter((d) => d < 6 * 360),
      y = x.twin().until(Math.max(x.day, ...dates));
    const made = y.facts('league.made'), ended = y.facts('league.ended');
    for (const e of ended) {
      const f = made.find((m) => m.id === e.data.league);
      expect(f, 'a league ended that nobody had made').toBeDefined();
      expect(e.at).toBeGreaterThanOrEqual(f!.at);
      expect(e.at).toBeLessThanOrEqual(f!.data.until + DAY);
      expect(ways).toContain(e.data.how);
      expect(e.cause.length, `ended by "${e.data.how}", and nothing led to it`).toBeGreaterThan(0);
    }
    expect(new Set(ended.map((e) => e.data.league)).size).toBe(ended.length);
    const late = made.filter((f) => f.data.until < y.now - DAY && !ended.some((e) => e.data.league === f.id));
    expect(late.map((f) => `the one of day ${Math.floor(f.at / DAY)} in world ${seed}`)).toEqual([]);
  }
});

// Rivals 13: when the commander dies.
proof('a league ends when its commander dies', () => {
  let tried = 0;
  for (const seed of seeds(N)) {
    const first = feared(seed).facts('league.made')[0];
    if (!first) continue;
    const day = Math.floor(first.at / DAY) + 1, x = new Stage({ seed, giant: 'w:saltby' }).until(day), { leads } = first.data;
    if (!x.facts('league.made').some((f) => f.id === first.id) || x.facts('league.ended').length > 0) continue;
    dies(x.s, day + 2, leads);
    x.until(day + 45);
    tried++;
    const ends = x.facts('league.ended').filter((e) => e.data.league === first.id);
    expect(ends.map((e) => e.data.how), `${leads} is dead, and the league of seed ${seed} goes on without a commander`).toEqual(['leader-gone']);
  }
  expect(tried, 'there was no league to try it on').toBeGreaterThan(0);
});
