import { call, march, plays } from '../habit.ts';

export const player = plays('attacks-the-weakest', 'attacks whoever looks weakest', (l) => {
  if (!l.home || l.talk) return null;
  // Old news can say of a place what is no longer so. Then the next weakest has to do.
  for (const p of l.others.filter((x) => l.days(l.seat!, x.id) <= 6).sort((a, b) => l.strength(a) - l.strength(b))) { const act = march(l, p.id, 'take', l.strength(p)) ?? call(l, p.id, 'take'); if (act) return act; }
  return null;
});
