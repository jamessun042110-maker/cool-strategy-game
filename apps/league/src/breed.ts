/**
 * Looks for a recipe the way a whole forum would: many short lists of rules, the better half has children, the rest is forgotten, night after night.
 * Every generation meets worlds nobody in it has seen, so that a list cannot win by fitting one of them. A list is as good as the number of worlds
 * in which it beats Attentive, because that is what the table asks. One huge realm makes up for no world lost.
 */
import type { Int } from '@holds/contracts';
import { child, inWords, random, type BredRule } from '@holds/robots';
import { diceOf } from '@holds/whole';
import type { Job, Told } from './jobs.ts';

/** `worth`: summed over all the worlds it has been in, see `duel`. A child begins with nothing. */
export interface Bred { rules: BredRule[]; worth: number; worlds: Int }
/** `world`: the next one that nobody has seen. */
export interface Herd { generation: Int; world: Int; lists: Bred[]; best: BredRule[]; words: string }
type Play = (jobs: Job[]) => Promise<Told[]>;
const MANY = 16, WORLDS = 3, FINALS = 4;
/** Far above every world of the table and of the copycat's winners, in all nights to come. */
export const FAR = 1_000_000_000;

const born = (rules: BredRule[]): Bred => ({ rules, worth: 0, worlds: 0 });
export function begin(seed: Int): Herd {
  const dice = diceOf(seed), lists = Array.from({ length: MANY }, (_, i) => born(Array.from({ length: dice.int(2, 5, 'long', String(i)) }, (_x, n) => random(dice, 'first', String(i), String(n)))));
  return { generation: 0, world: FAR, lists, best: lists[0]!.rules, words: inWords(lists[0]!.rules) };
}
/** 1 for a world won and -1 for one lost, and at most one more for how clearly, so that two that win as often can be told apart. */
export const duel = (mine: Int, theirs: Int): number => Math.sign(mine - theirs) + (mine - theirs) / Math.max(1, mine + theirs);
/** Few worlds prove little, so whoever has seen few is taken for as good as the herd is on average. */
function inOrder(lists: readonly Bred[]): Bred[] {
  const seen = lists.reduce((n, x) => n + x.worlds, 0), usual = seen > 0 ? lists.reduce((n, x) => n + x.worth, 0) / seen : 0, about = (x: Bred): number => (x.worth + WORLDS * usual) / (x.worlds + WORLDS);
  return [...lists].sort((a, b) => about(b) - about(a));
}
/** The best quarter lives on as it is, with all it has shown so far, and the rest are children of the better half. */
export function next(herd: Herd, seed: Int): Herd {
  const dice = diceOf(seed ^ (herd.generation + 1)), order = inOrder(herd.lists), half = order.slice(0, order.length / 2).map((x) => x.rules);
  const keep = order.slice(0, order.length / 4), young = Array.from({ length: order.length - keep.length }, (_, i) => born(child(dice.pick(half, 'a', String(i)), dice.pick(half, 'b', String(i)), dice, `child ${i}`)));
  return { ...herd, generation: herd.generation + 1, lists: [...keep, ...young] };
}
/** All of them and Attentive in the same new worlds. A world that somebody did not finish counts for nobody. */
async function meet(herd: Herd, lists: readonly Bred[], play: Play): Promise<Herd> {
  const worlds = Array.from({ length: WORLDS }, (_, i) => herd.world + i), each = lists.length + 1;
  const told = await play(worlds.flatMap((seed): Job[] => [{ what: 'reign', seed, player: 'attentive' }, ...lists.map(({ rules }): Job => ({ what: 'trial', seed, player: 'bred', list: rules }))]));
  const shown = lists.map((x, i) => worlds.reduce<Bred>((sum, _w, k) => {
    const theirs = told[k * each], mine = told[k * each + 1 + i];
    return theirs?.ok && theirs.reign && mine?.ok && mine.households !== undefined ? { ...sum, worth: sum.worth + duel(mine.households, theirs.reign.after.households), worlds: sum.worlds + 1 } : sum;
  }, x));
  return { ...herd, world: herd.world + WORLDS, lists: herd.lists.map((x) => shown[lists.indexOf(x)] ?? x) };
}
/**
 * As many generations as the time allows, one at least. Then the best few meet in new worlds until the time for that is up as well, or until each has
 * seen thirty of them, and only then is one called the best. `play` plays all jobs at once.
 */
export async function breed(from: Herd | null, seed: Int, until: () => boolean, play: Play, done: () => boolean = until): Promise<Herd> {
  let herd = from ?? begin(seed);
  do herd = next(await meet(herd, herd.lists, play), seed); while (!until());
  // The first of the herd are those who have lived on.
  let last = herd.lists.slice(0, FINALS).map((x) => ({ ...x }));
  herd = { ...herd, lists: [...last, ...herd.lists.slice(FINALS)] };
  do { herd = await meet(herd, last, play); last = herd.lists.slice(0, FINALS); } while (!done() && last.some((x) => x.worlds < 30));
  const best = inOrder(last)[0]!.rules;
  return { ...herd, best, words: inWords(best) };
}
