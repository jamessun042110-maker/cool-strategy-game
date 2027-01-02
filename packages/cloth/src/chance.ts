/** Unevenness that is always the same: the same key gives the same row of numbers. Never use it for anything a rule decides. */

export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}
/** A hand that is never quite steady. Each call gives the next number from 0 to 1. */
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
/** A number from 0 to 1 that belongs to a place: the same place always has the same, whatever is drawn before it. */
export function dice(x: number, y: number): number {
  let h = Math.imul(Math.round(x * 4) + 0x3d4d, 0x01000193) ^ Math.imul(Math.round(y * 4) + 0x51ed, 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Between −by and by, rarely at the ends. */
export const about = (h: Hand, by: number): number => (h() + h() - 1) * by;
