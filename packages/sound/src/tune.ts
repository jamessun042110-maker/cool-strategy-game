/**
 * What a person brings to the table: five notes, dealt at birth, that they keep all their life. Whoever takes their seat has others.
 * The seat says on what and in which rhythm they are played, so the same person sounds different at the other end of the table and is
 * still the same.
 */
import { hand, pick } from './chance.ts';

/** Ratios to the root. Notes are counted upwards through them: 0 is the root, 3 the fifth, 5 the octave. */
export const SCALES = [
  [1, 9 / 8, 4 / 3, 3 / 2, 16 / 9],
  [1, 6 / 5, 4 / 3, 3 / 2, 9 / 5],
  [1, 9 / 8, 4 / 3, 3 / 2, 5 / 3],
] as const;
export const pitchOf = (root: number, scale: number, note: number): number => root * SCALES[scale]![((note % 5) + 5) % 5]! * 2 ** Math.floor(note / 5);
/** The two notes on which something can end and which may be held against the drone: root and fifth. */
export const isHome = (note: number): boolean => { const n = ((note % 5) + 5) % 5; return n === 0 || n === 3; };

/** All rows of five that go by steps with one leap at most, stay within an octave, end at home and do not hang between two notes. */
export const TUNES: readonly (readonly number[])[] = (() => {
  const all: number[][] = [];
  const go = (row: number[], leaps: number) => {
    if (row.length === 5) { if (isHome(row[4]!) && new Set(row).size >= (leaps ? 4 : 3)) all.push(row); return; }
    for (const by of [-2, -1, 1, 2]) { const next = row[row.length - 1]! + by, more = leaps + (Math.abs(by) > 1 ? 1 : 0); if (next >= 0 && next <= 5 && more <= 1) go([...row, next], more); }
  };
  for (let from = 0; from <= 5; from++) go([from], 0);
  return all;
})();
const STEPS = TUNES.filter((row) => row.every((n, i) => i === 0 || Math.abs(n - row[i - 1]!) === 1));
/** Two people in five have a tune without any leap. */
export function tuneOf(who: string): readonly number[] { const h = hand(`tune/${who}`); return pick(h, h() < 0.4 ? STEPS : TUNES); }
