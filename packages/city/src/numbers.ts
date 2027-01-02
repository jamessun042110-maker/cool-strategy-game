import type { Int } from '@holds/contracts';
import type { Month, News, Why } from './types.ts';

export const div = (a: Int, b: Int): Int => Math.floor(a / b);
/** A share, rounded up: whoever needs half a hide cuts a whole one. */
export const up = (a: Int, b: Int): Int => Math.ceil(a / b);
export const between = (x: Int, low: Int, high: Int): Int => Math.max(low, Math.min(high, x));
export const sum = (xs: readonly Int[]): Int => xs.reduce((a, b) => a + b, 0);
/** Ids in an order that no machine can change. */
export const sorted = <T extends { id: string }>(xs: Record<string, T>): T[] => Object.values(xs).sort((a, b) => (a.id < b.id ? -1 : 1));

/** Tells something and gives back its reasons as a chain: itself, and behind it the longest of the chains it came from. */
export function tell(m: Month, n: Omit<News, 'because'>, ...from: (Why | undefined)[]): Why {
  const whys = from.filter((w): w is Why => w !== undefined && w.length > 0), long = whys.reduce<Why>((a, b) => (b.length > a.length ? b : a), []);
  const id = m.tell({ ...n, because: [...new Set(whys.map((w) => w[0]!))].slice(0, 3) });
  return id ? [id, ...long].slice(0, 5) : long;
}
