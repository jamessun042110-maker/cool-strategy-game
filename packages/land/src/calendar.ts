import type { Int, Minute, Season } from '@holds/contracts';

/** Lengths of time in minutes. Minute 0 is midnight on the first day of spring. */
export const DAY = 1440, MONTH = 43200, YEAR = 518400;

/** What the deal made older than the game has negative minutes, so a plain remainder will not do. */
const within = (at: Minute, length: Int): Int => ((at % length) + length) % length;

export const dayOf = (at: Minute): Int => Math.floor(at / DAY);
/** 1 to 12. Sowing is month 1, the first hay month 4, the cut month 7. */
export const monthOf = (at: Minute): Int => Math.floor(within(at, YEAR) / MONTH) + 1;
export const yearOf = (at: Minute): Int => Math.floor(at / YEAR);
export const isWinter = (at: Minute): boolean => monthOf(at) >= 10;

const SEASONS: readonly Season[] = ['spring', 'summer', 'harvest', 'winter'];
export const seasonOf = (at: Minute): Season => SEASONS[Math.floor((monthOf(at) - 1) / 3)]!;
