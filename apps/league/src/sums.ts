/** The arithmetic of the table: how sure a number is, and what follows from it for its target. Everything in thousandths. */
import type { Int } from '@holds/contracts';
import { diceOf } from '@holds/whole';

/** What the plan wants: at least so much, at most so much, in thousandths. */
export interface Target { least?: Int; most?: Int }
export interface Finding {
  /** What was counted, as a sentence that the number answers. */
  says: string;
  /** Null: there was nothing to count. */
  value: Int | null;
  /** In 95 of 100 such nights the truth lies between these two. */
  low: Int;
  high: Int;
  /** How many worlds, pairs or battles it rests on. */
  of: Int;
  wants: Target;
}
export type Verdict = 'holds' | 'does not hold' | 'too close to say' | 'too few to say';
/** Under so many it says nothing either way. */
export const FEW = 20;

/** A share, with Wilson's interval, which also behaves near nothing and near all. */
export function share(says: string, yes: Int, of: Int, wants: Target): Finding {
  if (of === 0) return { says, value: null, low: 0, high: 1000, of, wants };
  const z = 1.96, p = yes / of, base = 1 + (z * z) / of, mid = (p + (z * z) / (2 * of)) / base, half = (z * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of))) / base;
  return { says, value: Math.round(p * 1000), low: Math.max(0, Math.round((mid - half) * 1000)), high: Math.min(1000, Math.round((mid + half) * 1000)), of, wants };
}
/** All of the first, divided by all of the second. The interval comes from dealing the same worlds again and again. */
export function ratio(says: string, pairs: readonly (readonly [Int, Int])[], wants: Target): Finding {
  const of = pairs.length, all = (at: 0 | 1, from: readonly (readonly [Int, Int])[]): Int => from.reduce((n, p) => n + p[at], 0);
  if (of === 0 || all(1, pairs) <= 0) return { says, value: null, low: 0, high: 1000, of: 0, wants };
  const dice = diceOf(of * 7919 + 1), tries: Int[] = [];
  for (let t = 0; t < 400; t++) {
    const dealt = pairs.map((_, i) => pairs[dice.int(0, of - 1, String(t), String(i))]!), under = all(1, dealt);
    if (under > 0) tries.push(Math.round((1000 * all(0, dealt)) / under));
  }
  tries.sort((a, b) => a - b);
  return { says, value: Math.round((1000 * all(0, pairs)) / all(1, pairs)), low: tries[Math.floor(tries.length * 0.025)]!, high: tries[Math.ceil(tries.length * 0.975) - 1]!, of, wants };
}

export function verdict({ value, low, high, of, wants: { least = -Infinity, most = Infinity } }: Finding): Verdict {
  if (value === null || of < FEW) return 'too few to say';
  if (high < least || low > most) return 'does not hold';
  return low >= least && high <= most ? 'holds' : 'too close to say';
}
const ORDER: readonly Verdict[] = ['does not hold', 'too few to say', 'too close to say', 'holds'];
/** A question holds only if all of it holds. */
export const worst = (all: readonly Finding[]): Verdict => ORDER.find((v) => all.some((f) => verdict(f) === v)) ?? 'too few to say';
