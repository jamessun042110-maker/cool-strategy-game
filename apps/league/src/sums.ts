/** The arithmetic of the table: how sure a number is, and what follows from it for its target. Everything in thousandths. */
import type { Int } from '@holds/contracts';
import { diceOf } from '@holds/whole';

/** What the plan wants: at least so much, at most so much, in thousandths. */
export interface Target { least?: Int; most?: Int; /** It is enough that it has happened. */ once?: true }
export interface Finding {
  /** What was counted, as a sentence that the number answers. */
  says: string;
  /** Null: there was nothing to count. */
  value: Int | null;
  /** In 95 of 100 such nights the truth lies between these two. */
  low: Int;
  high: Int;
  /** How many worlds it rests on. */
  of: Int;
  /** Missing: one in each world. */
  counted?: Int;
  wants: Target;
}
export type Verdict = 'holds' | 'does not hold' | 'too close to say' | 'too few to say';
/** Under so many it says nothing either way. */
export const FEW = 20;

/** Wilson's interval, which also behaves near nothing and near all. `n` need not be whole. */
function between(p: number, n: number): { low: Int; high: Int } {
  const z = 1.96, base = 1 + (z * z) / n, mid = (p + (z * z) / (2 * n)) / base, half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / base;
  return { low: Math.max(0, Math.round((mid - half) * 1000)), high: Math.min(1000, Math.round((mid + half) * 1000)) };
}
/** What has happened even once is never shown as nothing. */
const thousandths = (yes: Int, of: Int): Int => (yes > 0 ? Math.max(1, Math.round((yes / of) * 1000)) : 0);
/** Of so many worlds, those in which it was so. */
export function share(says: string, yes: Int, of: Int, wants: Target): Finding {
  return of === 0 ? { says, value: null, low: 0, high: 1000, of, wants } : { says, value: thousandths(yes, of), ...between(yes / of, of), of, wants };
}
/**
 * The same with several counts in each world, [so many, of so many]. What happens in one world hangs together, so twelve pairs of one reign say
 * less than twelve reigns. How much less is read off the worlds themselves, and it never counts for less than one a world.
 */
export function shareIn(says: string, worlds: readonly (readonly [yes: Int, of: Int])[], wants: Target): Finding {
  const all = worlds.filter(([, n]) => n > 0), m = all.length, yes = all.reduce((n, w) => n + w[0], 0), counted = all.reduce((n, w) => n + w[1], 0);
  if (m === 0) return { says, value: null, low: 0, high: 1000, of: 0, wants };
  const p = yes / counted, spread = m < 2 ? 0 : (all.reduce((n, [y, of]) => n + (y - p * of) ** 2, 0) * m) / (m - 1) / counted ** 2;
  return { says, value: thousandths(yes, counted), ...between(p, spread > 0 ? Math.min(counted, Math.max(m, (p * (1 - p)) / spread)) : m), of: m, counted, wants };
}
/** More than anything that can be printed: something against nothing. */
export const BEYOND = 99_999;
const quotient = (a: Int, b: Int): Int | null => (b > 0 ? Math.min(BEYOND, Math.round((1000 * a) / b)) : a > 0 ? BEYOND : a === 0 && b === 0 ? 1000 : null);
/** All of the first, divided by all of the second. The interval comes from dealing the same worlds again and again. Null if the second side is below nothing and the first no better. */
export function ratio(says: string, pairs: readonly (readonly [Int, Int])[], wants: Target): Finding {
  const of = pairs.length, all = (from: readonly (readonly [Int, Int])[]): Int | null => quotient(from.reduce((n, p) => n + p[0], 0), from.reduce((n, p) => n + p[1], 0));
  const value = of === 0 ? null : all(pairs);
  if (value === null) return { says, value, low: 0, high: 1000, of, wants };
  const dice = diceOf(of * 7919 + 1), tries: Int[] = [];
  for (let t = 0; t < 400; t++) { const q = all(pairs.map((_, i) => pairs[dice.int(0, of - 1, String(t), String(i))]!)); if (q !== null) tries.push(q); }
  tries.sort((a, b) => a - b);
  // Dealing few worlds again makes the range too narrow, by about a tenth with twenty of them.
  const wider = of < 2 ? 1 : (1 + 1.25 / of) * Math.sqrt(of / (of - 1)), from = (end: Int): Int => Math.min(BEYOND, Math.round(value + (end - value) * wider));
  return { says, value, low: from(tries[Math.floor(tries.length * 0.025)]!), high: from(tries[Math.ceil(tries.length * 0.975) - 1]!), of, wants };
}

export function verdict({ value, low, high, of, wants: { least = -Infinity, most = Infinity, once } }: Finding): Verdict {
  if (once) return value ? 'holds' : 'too few to say';
  if (value === null || of < FEW) return 'too few to say';
  if (high < least || low > most) return 'does not hold';
  return low >= least && high <= most ? 'holds' : 'too close to say';
}
const ORDER: readonly Verdict[] = ['does not hold', 'too few to say', 'too close to say', 'holds'];
/** A question holds only if all of it holds. */
export const worst = (all: readonly Finding[]): Verdict => ORDER.find((v) => all.some((f) => verdict(f) === v)) ?? 'too few to say';
