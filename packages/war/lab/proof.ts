/**
 * The questions of war.md, section 16, asked of the real rules. `node packages/war/lab/proof.ts [--days=4000]`
 * Captains, ground, nerve and plans are dealt anew for every day. Shares are in per cent.
 */
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import type { Int, Part } from '@holds/contracts';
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
/** In how many days of a hundred somebody else holds the field if something is changed. */
export function changed(n: Int, small: boolean, twist: (w: World, i: number) => Twist, seed = 2, leaderAt?: Part): Int {
  let other = 0;
  for (let i = 0; i < n; i++) {
    const dice = diceOf(seed * 100003 + i), base = small ? 200 : 2000, more = Math.floor((base * dice.int(80, 125, 'more')) / 100), w = world(dice, [base, more], small, 'w');
    const mine = randomPlan(dice, small, 'a'), plans: [Plan, Plan] = [leaderAt ? { ...mine, at: leaderAt } : mine, randomPlan(dice, small, 'b')], a = day(w, plans), b = day(w, plans, twist(w, i));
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
/** Somebody comes on who believes that he has five men to four, or three to two against a bank, and the first letter D in one leader of four at even numbers. */
const comes = (bank: boolean): Deal => ({
  small: true, men: (d) => [200, 2 * d.int(d.int(0, 3, 'letter') === 0 ? 105 : bank ? 150 : 125, bank ? 190 : 160, 'more')], ground: (w) => ({ ...w, wet: [], banks: [bank ? ['middle'] : [], []] }),
});
/** The harder question: everybody comes on, whatever he believes. */
export const flat = comes(false), dugIn = comes(true), anybody: Deal = { ...flat, men: (d) => [200, 2 * d.int(105, 160, 'more')] };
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
/**
 * How often each plan is played when somebody who comes for the place and somebody who holds it have learned to answer each other. (If both may hold, both do, and
 * nobody fights.) Both begin with one plan, look for the best answer among all of theirs, add it and learn again, until nothing answers better.
 */
export function mixture(n: Int, more: Int, seed = 7): { comes: Played[]; keeps: Played[] } {
  const all = standing(true), plans = [all.filter((p) => p.aims.middle === 'take'), all.filter((p) => p.aims.middle === 'hold')] as const, known = new Map<string, number>();
  const worlds = Array.from({ length: n }, (_, i): World => ({ ...world(diceOf(seed * 100003 + i), [2 * more, 200], true, 'w'), wet: [], banks: [[], []] }));
  const pay = (a: number, b: number): number => {
    let v = known.get(`${a}/${b}`);
    if (v === undefined) known.set(`${a}/${b}`, v = worlds.reduce((sum, w) => { const r = day(w, [plans[0][a]!, plans[1][b]!]).end.holds; return sum + (r === 0 ? 1 : r === 1 ? -1 : 0); }, 0));
    return v;
  };
  const lists: [number[], number[]] = [[0], [0]], rounds = 20000;
  for (let played = [[rounds], [rounds]]; ;) {
    const answer = [0, 1].map((side) => {
      const worth = plans[side as 0 | 1].map((_, i) => lists[1 - side as 0 | 1].reduce((sum, x, k) => sum + (played[1 - side]![k]! > 100 ? played[1 - side]![k]! * (side === 0 ? pay(i, x) : -pay(x, i)) : 0), 0));
      return worth.indexOf(Math.max(...worth));
    });
    const fresh = [0, 1].filter((side) => !lists[side]!.includes(answer[side]!));
    if (fresh.length === 0 || lists[0].length + lists[1].length > 50) {
      const said = (side: 0 | 1): Played[] => lists[side].map((x, k) => ({ share: of(played[side]![k]!, rounds), plan: plans[side][x]! })).filter((x) => x.share > 1).sort((x, y) => y.share - x.share);
      return { comes: said(0), keeps: said(1) };
    }
    for (const side of fresh) lists[side]!.push(answer[side]!);
    const [mine, theirs] = lists, rows = mine.map(() => 0), columns = theirs.map(() => 0);
    played = [mine.map(() => 0), theirs.map(() => 0)];
    for (let r = 0, a = 0, b = 0; r < rounds; r++) {
      played[0]![a]!++; played[1]![b]!++;
      mine.forEach((x, i) => (rows[i]! += pay(x, theirs[b]!)));
      theirs.forEach((x, i) => (columns[i]! -= pay(mine[a]!, x)));
      a = rows.indexOf(Math.max(...rows)); b = columns.indexOf(Math.max(...columns));
    }
  }
}
export interface Played { share: Int; plan: Plan }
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

const words = ({ shape, aims, at, loose, to }: Plan): string => `${Object.values(shape).join('/')} ${Object.values(aims).join(' ')}, leader ${at}, reserve ${loose === null ? 'never' : loose === 'need' ? 'when a captain needs it' : loose === 'wait' ? 'round a side once theirs is spent' : `at ${loose} ${to}`}`;
const best = (list: Ranked[]): string => list.slice(0, 3).map(({ plan, score }) => `${score.won} to ${score.lost} ${words(plan)}`).join('\n    ');
const front = (n: Int, at: Part, twist: Parameters<typeof changed>[2]): Int => changed(n, true, twist, 2, at);
const letter = (w: World, i: number): Twist => ({ codes: [{ middle: otherLetter(w.hosts[0].codes.middle, i) }, {}] }), mild = (): Twist => ({ mild: true });
const learned = (m: ReturnType<typeof mixture>): string => (['comes', 'keeps'] as const).map((side) => `${side}: ${m[side].map((x) => `${x.share} in 100 ${words(x.plan)}`).join('\n      ')}`).join('\n    ');
/** Each question by itself, so that they can run side by side. */
const QUESTIONS: Record<string, (n: Int) => unknown> = {
  'three fronts, 1.05 to 1.6 men against one': (n) => shares(n, 105, 160, false),
  'three fronts, two men against one': (n) => shares(n, 200, 200, false),
  'everybody is the mild person, and another first letter in one middle captain': (n) => [changed(n, false, mild), changed(n, false, letter)],
  'riding to the left at breath 4: how often the middle goes': (n) => riding(n),
  'one front, 200 men against 210 to 320': (n) => shares(n, 105, 160, true),
  'one front: when and where the reserve goes changes the end': (n) => matters(Math.floor(n / 4)),
  'one front: everybody is the mild person, with the leader in the front and with the reserve': (n) => [front(n, 'middle', mild), front(n, 'reserve', mild)],
  'one front: another first letter in its captain, with the leader there and with the reserve': (n) => [front(n, 'middle', letter), front(n, 'reserve', letter)],
  'one front, outnumbered, flat: the best standing plans': (n) => best(rank(comesOn, flat, 300, n)),
  'one front, outnumbered, dug in: the best standing plans': (n) => best(rank(comesOn, dugIn, 300, n)),
  'one front, outnumbered, flat, and everybody comes on': (n) => best(rank(comesOn, anybody, 300, n)),
  'one front, equal men on flat ground: the best mixtures': (n) => learned(mixture(Math.floor(n / 20), 100)),
  'one front, five men come against four on flat ground: the best mixtures': (n) => learned(mixture(Math.floor(n / 20), 125)),
  'three fronts, equal men: the best standing plans, the best answer to the first, a planner against six': (n) => {
    const top = rank(random(false), equal, 40, Math.floor(n / 6)).slice(0, 6), answers = rank(() => top[0]!.plan, equal, 40, Math.floor(n / 6));
    return `${best(top)}\n  answer: ${best(answers.slice(0, 1))}\n  planner: ${JSON.stringify(planner(150, top.map((x) => x.plan)))}`;
  },
};
if (process.argv[1]?.endsWith('lab/proof.ts')) {
  const n = Number(process.argv.find((a) => a.startsWith('--days='))?.slice(7) ?? 6000), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
  if (only) { const said = QUESTIONS[only]!(n); console.log(`${only}\n    ${typeof said === 'string' ? said : JSON.stringify(said)}`); }
  else {
    const left = Object.keys(QUESTIONS).reverse(), run = promisify(execFile);
    await Promise.all(Array.from({ length: availableParallelism() }, async () => {
      for (let q = left.shift(); q; q = left.shift()) console.log((await run(process.execPath, [process.argv[1]!, `--days=${n}`, `--only=${q}`])).stdout.trimEnd());
    }));
  }
}
