/**
 * The questions of war.md, section 16, asked of the real rules. `node packages/war/lab/proof.ts [--days=4000]`
 * Captains, ground, nerve and plans are dealt anew for every day. Shares are in per cent.
 */
import type { Int } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import { LETTERS } from './captains.ts';
import { day, placed, type Plan, randomPlan, standing, type Twist, world, type World } from './model.ts';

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
type Foe = (i: number, dice: ReturnType<typeof diceOf>) => Plan;
/** How a duel of two plans is dealt: how many men on either side, and what is done to the ground. */
export interface Deal { small: boolean; men(dice: ReturnType<typeof diceOf>): [Int, Int]; ground?(w: World): World }
export const equal: Deal = { small: false, men: () => [2000, 2000] };
const outnumbered = (ground: Deal['ground']): Deal => ({ small: true, men: (d) => [200, 2 * d.int(105, 160, 'more')], ...(ground ? { ground } : {}) });
export const flat = outnumbered((w) => ({ ...w, wet: [], banks: [[], []] })), dugIn = outnumbered((w) => ({ ...w, wet: [], banks: [['middle'], []] }));
export function against(a: Plan, foes: Foe, n: Int, deal: Deal, seed: number): Score {
  let won = 0, lost = 0;
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), dealtWorld = world(dice, deal.men(dice), deal.small, 'w'), r = day(deal.ground?.(dealtWorld) ?? dealtWorld, [a, foes(i, dice)]);
    if (r.end.holds === 0) won++;
    if (r.end.holds === 1) lost++;
  }
  return { won: of(won, n), lost: of(lost, n) };
}
export interface Ranked { plan: Plan; score: Score }
/** All standing plans against somebody, the best first. */
export function rank(foe: Foe, deal: Deal, rough: Int, fine: Int, seed = 4): Ranked[] {
  const by = (x: Ranked, y: Ranked): number => y.score.won - y.score.lost - x.score.won + x.score.lost;
  const some = standing(deal.small).map((plan) => ({ plan, score: against(plan, foe, rough, deal, seed) })).sort(by).slice(0, 24);
  return some.map(({ plan }) => ({ plan, score: against(plan, foe, fine, deal, seed + 1) })).sort(by);
}
export const random = (small: boolean): Foe => (i, d) => randomPlan(d, small, `foe${i}`);
/** Somebody who has more men and comes on, and does with the reserve what the rules say. */
export const comesOn: Foe = () => ({ shape: { middle: 70, reserve: 30 }, aims: { middle: 'take' }, noChase: false, at: 'middle', loose: 'need', to: 'middle' });
/** In how many days of a hundred it matters when and where the reserve is loosed, with everything else the same. */
export function matters(n: Int, seed = 5): Int {
  let differ = 0;
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), w = world(dice, [200, dice.int(160, 250, 'more')], true, 'w'), mine = randomPlan(dice, true, 'a'), foe = randomPlan(dice, true, 'b'), ends = new Set<string>();
    for (const loose of [2, 3, 4, 5, 6, null] as const) for (const to of ['middle', 'left'] as const) ends.add(String(day(w, [{ ...mine, loose, to }, foe]).end.holds));
    if (ends.size > 1) differ++;
  }
  return of(differ, n);
}
/** How often the commonest plan is played when both sides have learned to answer each other. Each round both play what would have been best against all rounds before. */
export function mixture(n: Int, rounds: Int, seed = 7): { share: Int; plan: Plan } {
  const all = standing(true), worlds = Array.from({ length: n }, (_, i) => world(diceOf(seed * 100003 + i), [200, 200], true, 'w'));
  const pays = all.map((a) => all.map((b) => worlds.reduce((sum, w) => { const r = day(w, [a, b]).end.holds; return sum + (r === 0 ? 1 : r === 1 ? -1 : 0); }, 0)));
  const row = all.map(() => 0), col = all.map(() => 0), played = all.map(() => 0);
  let a = 0, b = 0;
  for (let r = 0; r < rounds; r++) {
    played[a]!++;
    for (let i = 0; i < all.length; i++) { row[i]! += pays[i]![b]!; col[i]! -= pays[a]![i]!; }
    a = row.indexOf(Math.max(...row));
    b = col.indexOf(Math.max(...col));
  }
  const most = Math.max(...played);
  return { share: of(most, rounds), plan: all[played.indexOf(most)]! };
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

if (process.argv[1]?.endsWith('lab/proof.ts')) {
  const n = Number(process.argv.find((a) => a.startsWith('--days='))?.slice(7) ?? 6000), from = performance.now();
  const short = ({ plan: p, score }: Ranked): string => `${Object.values(p.shape).join('/')} ${Object.values(p.aims).join(' ')} leader ${p.at} loose ${p.loose} ${p.to}: ${score.won} to ${score.lost}`;
  const show = (label: string, x: unknown): void => console.log(label.padEnd(72), typeof x === 'object' ? JSON.stringify(x) : x);
  show('three fronts, 1.05 to 1.6 men against one', shares(n, 105, 160, false));
  show('three fronts, two men against one', shares(n, 200, 200, false));
  show('everybody is the mild person', changed(n, false, () => ({ mild: true })));
  show('another first letter in one middle captain', changed(n, false, (w, i) => ({ codes: [{ middle: otherLetter(w.hosts[0].codes.middle, i) }, {}] })));
  show('riding to the left at breath 4: how often the middle goes', riding(n));
  show('one front, 200 men against 210 to 320', shares(n, 105, 160, true));
  show('one front: when and where the reserve goes changes the end', matters(n / 4));
  show('one front: everybody is the mild person', changed(n, true, () => ({ mild: true })));
  show('one front: another first letter in the captain of the front', changed(n, true, (w, i) => ({ codes: [{ middle: otherLetter(w.hosts[0].codes.middle, i) }, {}] })));
  for (const [label, deal] of [['flat', flat], ['dug in', dugIn]] as const) for (const x of rank(comesOn, deal, 300, 4000).slice(0, 4)) show(`one front, outnumbered, ${label}: the best standing plans`, short(x));
  show('one front, equal men: the commonest plan of the best mixture', mixture(300, 20000));
  const best = rank(random(false), equal, 150, 3000).slice(0, 6), answers = rank(() => best[0]!.plan, equal, 150, 3000);
  for (const x of best.slice(0, 3)) show(`${standing(false).length} standing plans against random ones: the best`, short(x));
  show('the best answer to the first of them', short(answers[0]!));
  show('a planner against these six', planner(400, best.map((x) => x.plan)));
  console.log(`${Math.round((performance.now() - from) / 1000)} s`);
}
