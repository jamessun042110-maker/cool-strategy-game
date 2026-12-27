/**
 * The seven parts, one for each seat. Each has an instrument, a length of its own and three or four forms of its phrase. No two lengths
 * have a divisor in common that matters, so the whole does not come round while anybody plays (docs/taste/sound.md). A phrase has
 * three to seven notes, ends at home, and is followed by a rest at least as long.
 */
import type { ReedName } from './reed.ts';
import type { StringName } from './string.ts';

/** Which of the five notes, in order. They are always neighbours, so the tune keeps its steps. */
const ALL = [0, 1, 2, 3, 4], HEAD = [0, 1, 2], TAIL = [2, 3, 4], LAST = [1, 2, 3, 4], BACK = [4, 3, 2, 1, 0];
/** `at`: when each note begins, in beats. For a reed also how long the last one is held. */
export interface Form { of: readonly number[]; at: readonly number[]; held?: number }
export interface Part {
  plays: { does: 'pluck'; on: StringName } | { does: 'blow'; on: ReedName } | { does: 'drum' } | { does: 'rim' };
  every: number;
  /** Where the tune lies: 5 is an octave. */
  up: number;
  forms: readonly Form[];
  /** How many of a hundred repeats are silent. */
  rests: number;
  /** In dB, and from left to right. */
  gain: number;
  pan: number;
}
export const PARTS: readonly Part[] = [
  {
    plays: { does: 'pluck', on: 'low' }, every: 8, up: 0, rests: 18, gain: -19, pan: -0.5,
    forms: [{ of: HEAD, at: [0, 1.5, 3] }, { of: TAIL, at: [0, 2, 3.5] }, { of: LAST, at: [0, 1, 2.5, 4] }],
  },
  {
    plays: { does: 'drum' }, every: 7, up: 0, rests: 30, gain: -8, pan: -0.34,
    forms: [{ of: HEAD, at: [0, 1.5, 2] }, { of: TAIL, at: [0, 0.5, 2.5] }, { of: LAST, at: [0, 1, 1.5, 3] }],
  },
  {
    plays: { does: 'blow', on: 'low' }, every: 17, up: 5, rests: 22, gain: -21.5, pan: -0.17,
    forms: [{ of: ALL, at: [0, 2, 3, 4.5, 5.5], held: 2.5 }, { of: TAIL, at: [0, 3, 4.5], held: 3 }, { of: HEAD, at: [0, 1.5, 3], held: 3.5 }, { of: BACK, at: [0, 1, 3, 4, 5.5], held: 2.5 }],
  },
  {
    plays: { does: 'pluck', on: 'middle' }, every: 13, up: 5, rests: 22, gain: -18.5, pan: 0,
    forms: [{ of: ALL, at: [0, 1, 1.5, 3, 4.5] }, { of: TAIL, at: [0, 0.5, 2] }, { of: LAST, at: [0, 1.5, 2.5, 5] }, { of: BACK, at: [0, 1, 2, 3.5, 5] }],
  },
  {
    plays: { does: 'blow', on: 'high' }, every: 23, up: 8, rests: 25, gain: -21.5, pan: 0.17,
    forms: [{ of: ALL, at: [0, 3, 4, 5.5, 7], held: 3.5 }, { of: TAIL, at: [0, 2, 4], held: 4.5 }, { of: HEAD, at: [0, 3.5, 4.5], held: 4 }, { of: LAST, at: [0, 1.5, 4.5, 6], held: 3.5 }, { of: BACK, at: [0, 1.5, 3, 5, 6.5], held: 4 }],
  },
  {
    plays: { does: 'rim' }, every: 5, up: 0, rests: 45, gain: -7.5, pan: 0.34,
    forms: [{ of: HEAD, at: [0.5, 1.5, 2] }, { of: TAIL, at: [0.5, 1, 2.5] }, { of: HEAD, at: [1.5, 2, 3] }],
  },
  {
    plays: { does: 'pluck', on: 'high' }, every: 45, up: 10, rests: 8, gain: -18.5, pan: 0.5,
    forms: [{ of: ALL, at: [0, 1.5, 2, 3.5, 5] }, { of: BACK, at: [0, 0.5, 2, 3, 4.5] }, { of: LAST, at: [0, 2, 2.5, 4] }],
  },
];
/** The highest string has so long a repeat that it answers itself in the middle of it. */
export const ANSWERS = 22;
export const SEATS = PARTS.length;
