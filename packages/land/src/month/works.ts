/** Works that take months or years, and somebody in charge. A finished one stays in the list with nothing left to do, and that means it stands. */
import type { Int, Kit, Place, Road, Work } from '@holds/contracts';
import { recent } from '../ties/asking.ts';
import { alive, both, plain, present, type C, type Month, type MonthNumbers } from './common.ts';

export const finished = (p: Place, what: Work['what']): boolean => p.works.some((w) => w.what === what && w.left === 0);

const NAMES: Partial<Record<Work['what'], string>> = { granary: 'granary', bank: 'bank', bridge: 'bridge', 'stone-wall': 'wall' };
/** Months of one hand, and silver. Null for what nobody can build yet. */
export function priceOf(what: Work['what'], tune: Kit['tune']): { hands: Int; silver: Int } | null {
  const name = NAMES[what];
  return name ? { hands: tune(`land.${name}Hands`), silver: tune(`land.${name}Silver`) } : null;
}

/** Every link of this place is a day shorter, summer and winter. A new list, because distances are kept by the list. */
function bridge(roads: Road[], p: Place): Road[] {
  const less = (days: Int): Int => Math.max(1, days - 1);
  return roads.map((r) => (r.a === p.id || r.b === p.id ? { ...r, days: { summer: less(r.days.summer), winter: r.days.winter === null ? null : less(r.days.winter) } } : r));
}
function stands(c: C, p: Place, what: Work['what']): void {
  if (what === 'bank' && p.wall < 1) p.wall = 1;
  if (what === 'stone-wall') p.wall = 2;
  if (what === 'bridge') c.mine.roads = bridge(c.mine.roads, p);
}

/** Sowing and the cut leave nobody free. In all other months a third of the hands at home work on the first unfinished work that somebody is in charge of. */
const underWay = (p: Place, month: Int): Work | undefined => (month === 1 || month === 7 ? undefined : p.works.find((x) => x.left > 0 && x.inCharge !== null));
/** How many of the hands at home are on a work here. They eat at home, and nobody can call them. */
export const handsOn = (p: Place, month: Int, n: Pick<MonthNumbers, 'workHands'>): Int => (underWay(p, month) ? Math.floor(p.stock.hands / n.workHands) : 0);

export function works(m: Month, places: Place[], month: Int): void {
  const { c, n, facts } = m;
  for (const p of places) {
    for (const w of p.works) {
      if (w.left === 0 || w.inCharge === null || alive(c.s, w.inCharge)) continue;
      const death = recent(c.s, w.inCharge, w.since, 'person.died').find((f) => f.who.includes(w.inCharge!));
      facts.push({ ...plain(m, p), kind: 'work.stopped', who: [w.inCharge], data: { what: w.what }, cause: death ? [death.id] : [] });
      // So that it is told once.
      w.inCharge = null;
    }
    const w = underWay(p, month), by = w?.inCharge;
    if (!w || !by) continue;
    w.left = Math.max(0, w.left - handsOn(p, month, n));
    if (w.left > 0) continue;
    // What was only mended has stood all the time.
    if (p.works.some((x) => x !== w && x.what === w.what && x.left === 0)) p.works = p.works.filter((x) => x === w || x.what !== w.what || x.left > 0);
    else stands(c, p, w.what);
    const order = recent(c.s, p.id, w.since, 'order.done').find((f) => f.at === w.since && f.data.aim === 'build')?.id ?? null;
    facts.push({
      ...plain(m, p), kind: 'work.done', by, who: [by], data: { what: w.what }, seenBy: present(c.s, p, [...both(p), by]), cause: order ? [order] : [],
      because: [{ kind: 'order', weight: 1, fact: order, fn: null, line: 'because.order' }],
    });
  }
}
