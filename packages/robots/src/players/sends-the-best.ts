import type { PersonId } from '@holds/contracts';
import { chores, next, plays } from '../habit.ts';
import type { Look } from '../look.ts';

/** How many days somebody was out, on average. Whoever has not been tried comes first. */
const took = (l: Look, who: PersonId): number => Number(l.mem.notes.get(`took ${who}`) ?? -1);

/** Tries everybody once, and from then on sends whoever was back the soonest, for everything and for ever. */
export const player = plays('sends-the-best', 'always sends the best person', (l) => {
  for (const p of l.mine) {
    const out = l.mem.notes.get(`out ${p}`);
    if (!out || Number(out) === l.now) continue;
    const days = Math.floor((l.now - Number(out)) / 1440), n = l.times(`sent ${p}`);
    l.mem.notes.set(`took ${p}`, String(Math.floor((Math.max(0, took(l, p)) * (n - 1) + days) / n)));
    l.mem.notes.delete(`out ${p}`);
  }
  if (!l.home || l.talk) return null;
  const best = l.mine.filter((p) => !l.mem.notes.has(`out ${p}`)).sort((a, b) => took(l, a) - took(l, b))[0], known = [...l.mem.notes.keys()].filter((k) => k.startsWith('out ')).length;
  const task = next(l, 'send', chores(l));
  // Once everybody has been tried, nobody else goes while the best is out.
  if (!best || !task || (took(l, best) >= 0 && known > 0)) return null;
  return l.every(5, 'send', () => {
    const act = l.do('order', { to: best, ...task });
    if (act) { l.did(`sent ${best}`); l.mem.notes.set(`out ${best}`, String(l.now)); }
    return act;
  });
});
