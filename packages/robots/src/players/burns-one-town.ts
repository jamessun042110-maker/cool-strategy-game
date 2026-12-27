import { call, march, plays } from '../habit.ts';

export const player = plays('burns-one-town', 'burns one town as a warning, and lets everybody else know', (l) => {
  if (!l.home || l.talk) return null;
  const near = l.others[0], burnt = l.mem.notes.get('burnt');
  if (!burnt && near) {
    const go = march(l, near.id, 'burn', l.strength(near));
    if (go) l.mem.notes.set('burnt', near.id);
    return go ?? call(l, near.id, 'raid');
  }
  return l.each(180, 'warn', [...l.rulers, ...l.neighbours], (p) => l.do('threaten', { to: p, venue: 'letter' }));
});
