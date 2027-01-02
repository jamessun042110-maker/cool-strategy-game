import type { PersonId } from '@holds/contracts';
import { chores, inTurn, plays } from '../habit.ts';
import type { Look } from '../look.ts';

/** How many days somebody was out, on average. Whoever has not been tried comes first. */
const took = (l: Look, who: PersonId): number => Number(l.mem.notes.get(`took ${who}`) ?? -1);
function back(l: Look, who: PersonId, out: string): void {
  const days = Math.floor((l.now - Number(out)) / 1440), n = l.times(`errand ${who}`);
  l.mem.notes.set(`took ${who}`, String(Math.floor((Math.max(0, took(l, who)) * (n - 1) + days) / n)));
  l.mem.notes.delete(`out ${who}`);
}

/** Tries everybody once, and from then on sends whoever was back the soonest, for everything and for ever. */
export const player = plays('sends-the-best', 'always sends the best person', (l) => {
  const here = l.mine;
  // Whoever has not come back after two months is counted out, and somebody else may go.
  for (const [note, out] of [...l.mem.notes]) {
    const who = note.slice('out '.length) as PersonId;
    if (note.startsWith('out ') && Number(out) !== l.now && (here.includes(who) || l.now - Number(out) > 60 * 1440)) back(l, who, out);
  }
  if (!l.home || l.talk) return null;
  const best = here.filter((p) => !l.mem.notes.has(`out ${p}`)).sort((a, b) => took(l, a) - took(l, b))[0], known = [...l.mem.notes.keys()].filter((k) => k.startsWith('out ')).length;
  // Once everybody has been tried, nobody else goes while the best is out.
  if (!best || (took(l, best) >= 0 && known > 0)) return null;
  return inTurn(l, 5, 'send', chores(l), (task) => {
    const act = l.do('order', { to: best, ...task });
    if (act) { l.did(`errand ${best}`); l.mem.notes.set(`out ${best}`, String(l.now)); }
    return act;
  });
});
