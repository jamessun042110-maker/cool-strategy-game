/**
 * Looks for a recipe the way a whole forum would: many short lists of rules, the better half has children, the rest is forgotten, night after night.
 * Every generation meets worlds nobody in it has seen, so that a list cannot win by fitting one of them.
 */
import type { Int } from '@holds/contracts';
import { child, inWords, random, type BredRule } from '@holds/robots';
import { diceOf } from '@holds/whole';
import type { Job, Told } from './jobs.ts';

export interface Herd { generation: Int; lists: BredRule[][]; best: BredRule[]; words: string }
const MANY = 16, WORLDS = 3;

export function begin(seed: Int): Herd {
  const dice = diceOf(seed), lists = Array.from({ length: MANY }, (_, i) => Array.from({ length: dice.int(2, 5, 'long', String(i)) }, (_x, n) => random(dice, 'first', String(i), String(n))));
  return { generation: 0, lists, best: lists[0]!, words: inWords(lists[0]!) };
}
/** From what each list came to, summed over the same worlds. The best quarter lives on as it is, and the rest are children of the better half. */
export function next(herd: Herd, sums: readonly Int[], seed: Int): Herd {
  const dice = diceOf(seed ^ (herd.generation + 1)), order = herd.lists.map((list, i) => ({ list, n: sums[i] ?? 0 })).sort((a, b) => b.n - a.n).map((x) => x.list), half = order.slice(0, order.length / 2);
  const keep = order.slice(0, order.length / 4), young = Array.from({ length: order.length - keep.length }, (_, i) => child(dice.pick(half, 'a', String(i)), dice.pick(half, 'b', String(i)), dice, `child ${i}`));
  return { generation: herd.generation + 1, lists: [...keep, ...young], best: order[0]!, words: inWords(order[0]!) };
}
/** As many generations as the time allows, one at least. `play` plays all jobs at once. */
export async function breed(from: Herd | null, seed: Int, until: () => boolean, play: (jobs: Job[]) => Promise<Told[]>): Promise<Herd> {
  let herd = from ?? begin(seed), world = seed;
  do {
    const worlds = Array.from({ length: WORLDS }, () => world++);
    const told = await play(worlds.flatMap((w) => herd.lists.map((list): Job => ({ what: 'trial', seed: w, player: 'bred', list }))));
    herd = next(herd, herd.lists.map((_, i) => worlds.reduce((n, _w, k) => { const t = told[k * herd.lists.length + i]; return n + (t?.ok ? t.households ?? 0 : 0); }, 0)), seed);
  } while (!until());
  return herd;
}
