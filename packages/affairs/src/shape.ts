/**
 * The one small piece of code that may shift a step to shape the rhythm (time-and-trouble.md, section 6). It is handed dates and nothing else, so it
 * cannot know what it moves, and it returns at most one new date. It never invents, cancels or changes a step.
 */
import type { Demand, Minute } from '@holds/contracts';
import { DAY, day } from './look.ts';

export interface Coming { id: string; at: Minute; hurts: Demand['hurts'] | null; /** On the strip, already seen coming, moved before, or waiting for the leader to be busy. */ fixed: boolean }
export interface Past { opens: Minute; closes: Minute; hurts: Demand['hurts'] }

/** Four or more in four days, and two of them close in it. */
export function isKnot(all: readonly Past[], d: number): boolean {
  let open = 0, close = 0;
  for (const x of all) if (day(x.opens) < d + 4 && day(x.closes) >= d) { open++; if (day(x.closes) < d + 4) close++; }
  return open >= 4 && close >= 2;
}
/** The last day in the `back` days before today that belonged to a knot, or null. */
export function lastKnot(all: readonly Past[], today: number, back: number): number | null {
  for (let d = today; d >= today - back; d--) if (isKnot(all, d)) return d;
  return null;
}

export function shape(now: Minute, known: readonly Past[], ahead: readonly Coming[], far: number): { id: string; to: Minute } | null {
  const today = day(now);
  const open = known.filter((x) => x.opens <= now && x.closes > now);
  const free = ahead.filter((x) => !x.fixed && x.at > now).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const within = (list: readonly Coming[], days: number) => list.filter((x) => x.at > now && x.at < now + days * DAY);
  const soon = within(ahead, 4);
  /** Never by more than `far` days, never to a day before tomorrow. */
  const move = (x: Coming | undefined, to: Minute) => {
    if (!x) return null;
    const least = now + 2 * DAY, kept = Math.max(least, Math.max(x.at - far * DAY, Math.min(x.at + far * DAY, to)));
    return Math.abs(kept - x.at) >= DAY ? { id: x.id, to: kept } : null;
  };

  if (open.length + soon.length > 7) return move(within(free, 4).at(-1), (within(free, 4).at(-1)?.at ?? now) + 6 * DAY);

  const falling = soon.length + open.filter((x) => x.closes < now + 4 * DAY).length;
  if (falling >= 2 && falling <= 4 && lastKnot(known, today, 60) === null) {
    const have = new Set([...open.map((x) => x.hurts), ...soon.map((x) => x.hurts)]);
    const next = within(free, 14).filter((x) => x.at >= now + 4 * DAY);
    const best = next.find((x) => x.hurts !== null && !have.has(x.hurts)) ?? next[0];
    return move(best, now + 3 * DAY);
  }

  const last = known.reduce((m, x) => Math.max(m, x.opens), 0);
  if (now - last >= 35 * DAY && within(ahead, 10).length === 0) return move(free[0], now + 2 * DAY);
  return null;
}
