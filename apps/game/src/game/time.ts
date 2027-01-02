/** The one clock, taken apart. Words for it stand in words.ts. */
import type { Minute } from '@holds/contracts';
import { DAY, WATCH } from '../numbers.ts';

/** The four parts of the waking day and the two of the night, in the order in which they come. */
export const PARTS = ['morning', 'midday', 'afternoon', 'evening', 'night', 'late'] as const;
export type PartOfDay = (typeof PARTS)[number];

const mod = (a: number, b: number) => ((a % b) + b) % b;
/** Watches begin at 06:00, 10:00, 14:00, 18:00, 22:00 and 02:00. */
export const partOfDay = (at: Minute): PartOfDay => PARTS[mod(Math.floor((at - 360) / WATCH), 6)]!;
export const watchEnd = (at: Minute): Minute => at + WATCH - mod(at - 120, WATCH);
/** The watch began within the last quarter of an hour, so an act of its length takes all of it and not a rest. */
export const watchFresh = (at: Minute): boolean => mod(at - 120, WATCH) < 60;
/** The first night lasts from the minute in which the reign opened until the next six in the morning. Older reigns opened at ten on the first evening. */
export const firstNight = (v: { now: Minute; opened?: Minute }): { from: Minute; to: Minute } | null => { const from = v.opened ?? 1320, to = Math.floor((from - 360) / DAY + 1) * DAY + 360; return v.now < to ? { from, to } : null; };
export const isNight = (at: Minute): boolean => ['night', 'late'].includes(partOfDay(at));

/** Counted from 0. A day begins at midnight. */
export const dayOf = (at: Minute): number => Math.floor(at / DAY);
export const dayOfMonth = (at: Minute): number => mod(dayOf(at), 30) + 1;
export const monthOf = (at: Minute): number => mod(Math.floor(dayOf(at) / 30), 12) + 1;
export const yearOf = (at: Minute): number => Math.floor(dayOf(at) / 360) + 1;
/** The night after midnight still belongs to the evening before, as people speak of it. */
export const morningOf = (day: number): Minute => day * DAY + 360;
