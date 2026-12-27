import { chores, next, plays } from '../habit.ts';

export const player = plays('briefs-in-full', 'briefs everybody in full: why, one thing not to do, one thing to do if matters change', (l) => {
  if (!l.home || l.talk) return null;
  const task = next(l, 'brief', chores(l)), who = next(l, 'brief', l.mine);
  return task && who ? l.every(7, 'brief', () => l.do('order', { to: who, ...task, inFull: true, by: l.now + 30 * 1440 })) : null;
});
