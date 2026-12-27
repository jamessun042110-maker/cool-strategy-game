/** Unevenness that is always the same: one key gives one row of numbers. So a test measures the very note that a player hears. Rules never use it. */

export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
/** Each call gives the next number from 0 to 1. */
export type Hand = () => number;
export function hand(key: string): Hand {
  let a = hash(key);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (h: Hand, low: number, high: number): number => low + h() * (high - low);
/** Between -by and by, rarely at the ends. */
export const about = (h: Hand, by: number): number => (h() + h() - 1) * by;
export const pick = <T>(h: Hand, from: readonly T[]): T => from[Math.floor(h() * from.length)]!;

/** A line that wanders and never repeats. It turns about `perUnit` times for each 1 in `x` and stays between -1 and 1. */
export function wander(key: string, perUnit: number): (x: number) => number {
  const seed = hash(key);
  const at = (i: number) => {
    let t = Math.imul(i ^ seed, 0x9e3779b1);
    t = Math.imul(t ^ (t >>> 15), 0x85ebca6b);
    return ((t ^ (t >>> 13)) >>> 0) / 2147483648 - 1;
  };
  return (x) => {
    const p = x * perUnit, i = Math.floor(p), f = p - i, s = f * f * (3 - 2 * f);
    return at(i) * (1 - s) + at(i + 1) * s;
  };
}
/**
 * How far a player is off the beat: slow drift with grain on it. Each error resembles the one before, and that is how the time of
 * real players behaves. A fresh number for every note would sound like a fault.
 */
export function sway(key: string): (beat: number) => number {
  const lines = [[0.011, 5], [0.04, 4], [0.15, 3], [0.6, 2]].map(([speed, size]) => ({ line: wander(`${key}/${speed}`, speed!), size: size! }));
  return (beat) => lines.reduce((sum, l) => sum + l.line(beat) * l.size, 0) / 14;
}
