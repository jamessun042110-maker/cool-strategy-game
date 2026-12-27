/**
 * The questions of war.md, section 16, asked of the real rules. `node packages/war/lab/proof.ts [--days=4000]`
 * Captains, ground, nerve and plans are dealt anew for every day. Shares are in per cent.
 */
import type { Int } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import { LETTERS } from './captains.ts';
import { day, placed, type Plan, randomPlan, standing, type Twist, world, type World } from './model.ts';
import { FRONTS } from '../src/field/shape.ts';

const of = (n: number, all: number): Int => (all === 0 ? 0 : Math.round((100 * n) / all));
export interface Shares { lighter: Int; caused: Int; nobody: Int; long: Int; mean: Int; took: Int; decided: Int }

/** The first side has 1,000 parts of men, the second between `low` and `high` hundredths of that. */
export function shares(n: Int, low: Int, high: Int, small: boolean, seed = 1): Shares {
  let light = 0, nobody = 0, long = 0, caused = 0, sum = 0, took = 0;
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), base = small ? 200 : 2000, more = Math.floor((base * dice.int(low, high, 'more')) / 100), w = world(dice, [base, more], small, 'w');
    const r = day(w, [randomPlan(dice, small, 'a'), randomPlan(dice, small, 'b')]);
    sum += r.breaths;
    if (r.breaths >= 6) long++;
    if (r.end.holds === null) nobody++;
    if (r.end.holds === 0) {
      light++;
      if (r.own[1] || r.lost.some((l) => l.side === 1 && l.why !== 'even-fight' && l.why !== 'outweighed')) caused++;
      if (r.took[1]) took++;
    }
  }
  return { lighter: of(light, n - nobody), caused: of(caused, light), nobody: of(nobody, n), long: of(long, n), mean: Math.round((10 * sum) / n), took: of(took, light), decided: n - nobody };
}
/** In how many days of a hundred the end is another one if something is changed. `end`: who holds the field. */
export function changed(n: Int, small: boolean, twist: (w: World, i: number) => Twist, seed = 2): Int {
  let other = 0;
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), base = small ? 200 : 2000, more = Math.floor((base * dice.int(80, 125, 'more')) / 100), w = world(dice, [base, more], small, 'w');
    const plans: [Plan, Plan] = [randomPlan(dice, small, 'a'), randomPlan(dice, small, 'b')], a = day(w, plans), b = day(w, plans, twist(w, i));
    if (a.end.holds !== b.end.holds) other++;
  }
  return of(other, n);
}
export const otherLetter = (code: string, i: number): string => `${code.slice(0, 4)}${LETTERS[(LETTERS.indexOf(code[4] as 'D') + 1 + (i % 3)) % 4]}`;
/** How often the middle goes when its leader rides to the left in breath 4: without a word, having told them, and not at all. */
export function riding(n: Int, seed = 3): { untold: Int; told: Int; never: Int } {
  const went = { untold: 0, told: 0, never: 0 };
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), w = world(dice, [2000, Math.floor(20 * dice.int(80, 125, 'more'))], false, 'w'), mine: Plan = { ...randomPlan(dice, false, 'a'), at: 'middle', noChase: false };
    const plans: [Plan, Plan] = [mine, randomPlan(dice, false, 'b')], ride = { at: 4, to: 'left' as const };
    if (day(w, plans, { ride: { ...ride, told: false } }).middle === 'went') went.untold++;
    if (day(w, plans, { ride: { ...ride, told: true } }).middle === 'went') went.told++;
    if (day(w, plans).middle === 'went') went.never++;
  }
  return { untold: of(went.untold, n), told: of(went.told, n), never: of(went.never, n) };
}
export interface Score { won: Int; lost: Int }
export function against(a: Plan, foes: (i: number, dice: ReturnType<typeof diceOf>) => Plan, n: Int, small: boolean, seed: number): Score {
  let won = 0, lost = 0;
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), w = world(dice, small ? [200, 200] : [2000, 2000], small, 'w'), r = day(w, [a, foes(i, dice)]);
    if (r.end.holds === 0) won++;
    if (r.end.holds === 1) lost++;
  }
  return { won: of(won, n), lost: of(lost, n) };
}
/** The best of all standing plans against random ones, and then the plan that beats it. */
export function best(small: boolean, rough: Int, fine: Int, seed = 4): { all: Int; top: { plan: Plan; score: Score }[]; answer: { plan: Plan; score: Score } } {
  const all = standing(small), rank = (foe: (i: number, d: ReturnType<typeof diceOf>) => Plan): { plan: Plan; score: Score }[] => {
    const some = all.map((plan) => ({ plan, score: against(plan, foe, rough, small, seed) })).sort((x, y) => y.score.won - y.score.lost - x.score.won + x.score.lost).slice(0, 24);
    return some.map(({ plan }) => ({ plan, score: against(plan, foe, fine, small, seed + 1) })).sort((x, y) => y.score.won - y.score.lost - x.score.won + x.score.lost);
  };
  const top = rank((i, d) => randomPlan(d, small, `foe${i}`)).slice(0, 6), [first] = top;
  return { all: all.length, top, answer: rank(() => first!.plan)[0]! };
}
export function planner(n: Int, top: readonly Plan[], seed = 6): { blind: Score; told: Score; plain: Score } {
  const s = { blind: [0, 0], told: [0, 0], plain: [0, 0] };
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), w = world(dice, [2000, 2000], false, 'w'), foe = top[i % top.length]!;
    const a = placed(w, top, top, null, dice), b = placed(w, top, top, foe, dice);
    for (const [k, r] of [['blind', day(a.world, [a.plan, foe])], ['told', day(b.world, [b.plan, foe])], ['plain', day(w, [top[(i + 1 + Math.floor(i / top.length)) % top.length]!, foe])]] as const) {
      if (r.end.holds === 0) s[k][0]!++;
      if (r.end.holds === 1) s[k][1]!++;
    }
  }
  const score = ([won, lost]: number[]): Score => ({ won: of(won!, n), lost: of(lost!, n) });
  return { blind: score(s.blind), told: score(s.told), plain: score(s.plain) };
}
void FRONTS;

if (process.argv[1]?.endsWith('lab/proof.ts')) {
  const n = Number(process.argv.find((a) => a.startsWith('--days='))?.slice(7) ?? 4000), show = (label: string, x: unknown): void => console.log(label.padEnd(64), typeof x === 'object' ? JSON.stringify(x) : x);
  console.time('all');
  show('three fronts, 1.05 to 1.6 men against one', shares(n, 105, 160, false));
  show('three fronts, two men against one', shares(n, 200, 200, false));
  show('one front, 200 men against 210 to 320', shares(n, 105, 160, true));
  show('everybody is the mild person, three fronts', changed(n, false, () => ({ mild: true })));
  show('another first letter in one middle captain, three fronts', changed(n, false, (w, i) => ({ codes: [{ middle: otherLetter(w.hosts[0].codes.middle, i) }, {}] })));
  show('everybody is the mild person, one front', changed(n, true, () => ({ mild: true })));
  show('another first letter in the captain of the front', changed(n, true, (w, i) => ({ codes: [{ middle: otherLetter(w.hosts[0].codes.middle, i) }, {}] })));
  show('riding to the left at breath 4: how often the middle goes', riding(n));
  console.timeEnd('all');
  const b = best(false, 150, 2000);
  show(`the best of ${b.all} standing plans against random ones`, b.top.slice(0, 3));
  show('its best answer', b.answer);
  show('a planner against the strongest standing plans', planner(300, b.top.map((x) => x.plan)));
  console.timeEnd('all');
}
