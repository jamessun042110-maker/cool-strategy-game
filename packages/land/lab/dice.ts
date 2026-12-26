import type { Dice, Int } from '@holds/contracts';

/** Keyed dice for the lab and the tests, so that a proof does not wait for the kernel. */
export function diceOf(seed: Int): Dice {
  const roll = (key: readonly string[]): number => {
    let a = 0x811c9dc5 ^ seed, b = 0x9e3779b9 + seed;
    for (const word of key) for (let i = 0; i <= word.length; i++) {
      const c = i < word.length ? word.charCodeAt(i) : 124;
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x5bd1e995);
      b ^= b >>> 13;
    }
    a ^= b >>> 15;
    a = Math.imul(a ^ (a >>> 16), 0x85ebca6b);
    a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35);
    return (a ^ (a >>> 16)) >>> 0;
  };
  const int = (low: Int, high: Int, ...key: string[]): Int => low + (roll(key) % (high - low + 1));
  return {
    int,
    chance: (perMille, ...key) => int(0, 999, ...key) < perMille,
    pick: (from, ...key) => from[int(0, from.length - 1, ...key)]!,
  };
}
