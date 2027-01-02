/**
 * What the needle does when one View follows another: which things are sewn, which are unpicked, when each begins and how long it takes.
 * Seconds. Nothing here draws, and nothing waits for it: the words are on the page from the first frame.
 */
import type { PlaceId } from '@holds/contracts';
import type { Item } from './items.ts';

/** A town takes this long, and the next begins so much later, in the order in which the news arrived. */
export const PULL = { town: 0.9, next: 0.6, wave: 5.5 } as const;
/** The thread that was pulled out is still running away when the place is bare: so many times as long as the pulling. */
export const TAIL = 1.35;
export const SEW = { least: 0.5, most: 4, stitches: 420 } as const;

export interface Job {
  id: string;
  does: 'sew' | 'unpick';
  from: number;
  lasts: number;
}
export interface Change {
  jobs: Job[];
  /** The places that leave a ruler or burn, first to last. */
  leaving: PlaceId[];
  /** Everything that must be painted anew, also what changes without a needle. */
  touched: string[];
  /** The houses, mark and standard of a place that leaves: they change in the second when the new thread comes, and not before. */
  waits: Map<string, number>;
}

/** Thread that somebody pulls out: another ruler has the place, or nobody has it any more because it burned. */
const leaves = (old: Item, item: Item): boolean => old.held !== undefined && item.held !== undefined && old.held.whose !== null && old.held.as !== 'burned' && (old.held.whose !== item.held.whose || item.held.as === 'burned');
/** Things that belong to a place and vanish or come with its ruler. */
export const placeOf = (id: string): string => id.slice(id.indexOf(' ') + 1);

export function change(before: ReadonlyMap<string, Item>, after: ReadonlyMap<string, Item>): Change {
  const touched: string[] = [], fresh: Item[] = [], gone: Item[] = [];
  for (const [id, item] of after) {
    const old = before.get(id);
    if (old?.sig === item.sig) continue;
    touched.push(id);
    if (old && leaves(old, item)) gone.push(item);
    else if (!old || (old.held && item.held && old.held.as !== item.held.as)) fresh.push(item);
  }
  for (const id of before.keys()) if (!after.has(id)) touched.push(id);

  gone.sort((a, b) => a.held!.asOf - b.held!.asOf || (a.id < b.id ? -1 : 1));
  // Six tenths of a second apart, and closer together when a wave would otherwise last too long.
  const step = gone.length < 2 ? 0 : Math.min(PULL.next, (PULL.wave - PULL.town * TAIL) / (gone.length - 1));
  const jobs: Job[] = [], begins = new Map<string, number>();
  gone.forEach((item, i) => {
    const from = i * step;
    jobs.push({ id: item.id, does: 'unpick', from, lasts: PULL.town });
    // The new thread follows the old one out. The last one has to hurry.
    const sew = from + PULL.town * 0.55;
    begins.set(placeOf(item.id), sew);
    if (item.held!.as !== 'burned' && (item.held!.whose !== null || item.held!.as === 'free')) jobs.push({ id: item.id, does: 'sew', from: sew, lasts: Math.min(PULL.town, Math.max(0.3, PULL.wave - sew)) });
  });
  fresh.forEach((item) => {
    // A mark or a standard comes with the new ruler. Everything else that is new is sewn at once, side by side.
    const from = begins.get(placeOf(item.id)) ?? 0, most = from > 0 ? PULL.wave - from : SEW.most;
    jobs.push({ id: item.id, does: 'sew', from, lasts: Math.min(most, Math.max(SEW.least, 0.9)) });
  });
  const waits = new Map(touched.filter((id) => begins.has(placeOf(id)) && !id.startsWith('patch ')).map((id) => [id, begins.get(placeOf(id))!]));
  return { jobs, leaving: gone.map((item) => item.held!.place), touched, waits };
}

/** How much of a job is done, 0 to 1. A thread comes out slowly at first and then runs. */
export function progress(job: Job, seconds: number): number {
  const t = Math.min(1, Math.max(0, (seconds - job.from) / job.lasts));
  return job.does === 'unpick' ? t * t * (1.6 - 0.6 * t) : t;
}
/** The second in which nothing of a job moves any more. */
export const over = (j: Job): number => j.from + j.lasts * (j.does === 'unpick' ? TAIL : 1);
export const ends = (jobs: readonly Job[]): number => jobs.reduce((last, j) => Math.max(last, over(j)), 0);
