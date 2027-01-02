import type { Int, Minute, View } from '@holds/contracts';

export const BREATH = 5, FIELD_BREATH = 30, WATCH = 240, DAY = 1440, WEEK = 7 * DAY, MONTH = 30 * DAY, YEAR = 360 * DAY;
/** The dealt country opens at 22:00 of day 0. A real one says itself when. */
export const OPENS = 1320;
/** The first night is over at 06:00, and until 22:00 of that day time goes in watches. */
export const firstMorning = (opens: Minute): Minute => morning(opens + 1);
export const firstDayOver = (opens: Minute): Minute => firstMorning(opens) + 960;
export const MIDWINTER = 315;

const within = (at: Minute, length: Int): Int => ((at % length) + length) % length;
export const clockOf = (at: Minute): Int => within(at, DAY);
export const dayOf = (at: Minute): Int => Math.floor(at / DAY);
export const isNight = (at: Minute): boolean => clockOf(at) >= 1320 || clockOf(at) < 360;
export const isWinter = (at: Minute): boolean => within(at, YEAR) >= 9 * MONTH;
/** The minute in which accounts are read: 06:00 on day 315 of a year. */
export const isMidwinter = (at: Minute): boolean => within(at, YEAR) === MIDWINTER * DAY + 360;

/** Watches begin at 06:00, 10:00, 14:00, 18:00, 22:00 and 02:00. */
const intoWatch = (at: Minute): Int => within(at - 120, WATCH);
export const isWatchStart = (at: Minute): boolean => intoWatch(at) === 0;
export const nextWatch = (at: Minute): Minute => at + WATCH - intoWatch(at);
/** An act of a watch ends with the present one if 120 minutes of it are left, otherwise with the next. */
export const watchEnd = (at: Minute): Minute => nextWatch(at) + (WATCH - intoWatch(at) >= 120 ? 0 : WATCH);
/** The next 06:00, or now if it is that. */
export const morning = (at: Minute): Minute => at + within(360 - clockOf(at), DAY);

const SEASONS = ['spring', 'summer', 'harvest', 'winter'] as const;
/** `begins`: the month and year of minute 0, in a country that exists. There the year on the page changes with January. */
export function dateOf(now: Minute, begins?: { year: Int; month: Int }): View['date'] {
  const day = dayOf(now), month = Math.floor(within(day, 360) / 30);
  const date = { year: 1 + Math.floor(day / 360), season: SEASONS[Math.floor(month / 3)]!, month: 1 + month, day: 1 + within(day, 30) };
  if (!begins) return date;
  const months = Math.floor(day / 30) + begins.month - 1;
  return { ...date, real: { year: begins.year + Math.floor(months / 12), month: 1 + within(months, 12), day: date.day } };
}
