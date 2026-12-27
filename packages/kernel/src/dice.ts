import type { Dice, Int } from '@holds/contracts';

/** A roll is a hash of the seed and its key, so one team's roll never moves another's, and nobody has to remember where a stream stood. */
export function diceOf(seed: Int): Dice {
  const roll = (key: readonly string[]): number => {
    if (key.length === 0) throw new Error('A roll needs a key. Without one, every such roll in the game would come out the same.');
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
    pick(from, ...key) {
      if (from.length === 0) throw new Error(`There is nothing to pick from. Key: ${key.join(' ')}`);
      return from[int(0, from.length - 1, ...key)]!;
    },
  };
}
