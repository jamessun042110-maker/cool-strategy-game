import { call, march, plays } from '../habit.ts';

export const player = plays('attacks-the-weakest', 'attacks whoever looks weakest', (l) => {
  if (!l.home || l.talk) return null;
  const weakest = l.others.filter((p) => l.days(l.seat!, p.id) <= 6).sort((a, b) => l.strength(a) - l.strength(b))[0];
  return weakest ? march(l, weakest.id, 'take', l.strength(weakest)) ?? call(l, weakest.id, 'take') : null;
});
