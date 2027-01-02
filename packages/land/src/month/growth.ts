/** Once a year. Young families stay where they were born, or go to the seat of a ruler whom their place answers in full. */
import type { Int, Place, PlaceId } from '@holds/contracts';
import { YEAR } from '../calendar.ts';
import { recent } from '../ties/asking.ts';
import { daysBetween, ways } from '../ways.ts';
import { living, move, settle, type Month } from './common.ts';
import { custom, seatOf } from './fields.ts';

export function growth(m: Month, tenths: (at: PlaceId) => Int): void {
  const { c, at, n, facts } = m, w = ways(c.mine);
  const now = new Set(facts.filter((f) => f.kind === 'store.short').map((f) => f.where));
  const wentShort = (p: Place): boolean => now.has(p.id) || recent(c.s, p.id, at - YEAR + 1, 'store.short').length > 0;
  // First everybody counts, then families move, or a place late in the row would grow by what has just arrived.
  const born = living(c).filter((p) => !wentShort(p)).map((p) => ({ p, households: Math.round((p.households * n.growth) / 100) }));
  for (const { p, households } of born) {
    settle(p, households);
    const seat = households > 0 ? seatOf(c, p) : null;
    if (seat && daysBetween(w, p.id, seat.id) <= n.growthDays && tenths(p.id) >= 10 && !wentShort(seat)) move(m, p, seat, households, custom(m, p, p.answersTo!));
  }
}
