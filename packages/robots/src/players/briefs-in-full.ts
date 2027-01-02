import { chores, inTurn, plays } from '../habit.ts';

export const player = plays('briefs-in-full', 'briefs everybody in full: why, one thing not to do, one thing to do if matters change', (l) => {
  if (!l.home || l.talk) return null;
  const all = l.mine;
  return inTurn(l, 7, 'brief', chores(l), (task, nth) => (all.length > 0 ? l.do('order', { to: all[nth % all.length]!, ...task, inFull: true, by: l.now + 30 * 1440 }) : null));
});
