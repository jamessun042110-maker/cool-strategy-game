/** What does not show in twelve scenes: what a post costs somebody, and what two people become to each other. */
import type { Code, Fn, Int, Letter, State } from '@holds/contracts';
import { DAY, YOU, day, mind, postKind, stage } from './stage.ts';
import type { Mind, Pair } from './stage.ts';

export interface InPost { job: string; cost: Int; neglects: Fn; frets: Fn; gap: Letter | null; says: Int }
/** One post for each kind of work that differs most, the captain of the scenes first. */
export const JOBS = ['side_captain', 'quartermaster', 'doorkeeper', 'envoy', 'judge', 'works'] as const;
export function inPosts(code: Code, m: Mind = mind()): InPost[] {
  const who = stage({ 'p:who': { code } }).slices.court.people['p:who']!;
  return JOBS.map((job) => {
    const { loadPerSeason, neglects, frets, gap, says } = m.api.fit(who, postKind(job));
    return { job, cost: loadPerSeason, neglects, frets, gap, says };
  });
}

/** How the first takes to the second and the other way round, −8 to 8, and what one job done together costs in time, in per cent. */
export interface Between { when: 'met' | 'months' | 'hardship' | 'turned'; there: Int; back: Int; pace: Int }
export function between(a: Code, b: Code, m: Mind = mind()): Between[] {
  const now = day(2000), old = (years: Int): Int => now - years * 360 * DAY;
  const at = (when: Between['when'], pair: Partial<Pair>, near: boolean): Between => {
    const s: State = stage({
      [YOU]: {}, 'p:one': { code: a, pair: { 'p:two': pair }, near: near ? ['p:two'] : [] }, 'p:two': { code: b },
    }, { now });
    return { when, there: m.api.contact('p:one', 'p:two', s), back: m.api.contact('p:two', 'p:one', s), pace: m.api.pace('p:one', 'p:two', s) };
  };
  return [
    at('met', { since: now - 7 * DAY }, false),
    at('months', { since: old(1) }, false),
    at('hardship', { since: old(1) }, true),
    at('turned', { since: old(3) - 6 * 30 * DAY, flipsAt: 40 }, true),
  ];
}
