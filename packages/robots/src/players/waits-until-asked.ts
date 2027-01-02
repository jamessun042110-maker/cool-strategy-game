import { plays } from '../habit.ts';

/** Says yes to the first thing anybody could mean, and does not think of it again. */
export const player = plays('waits-until-asked', 'waits until somebody asks, and says yes', (l) => {
  if (!l.talk) return null;
  const who = l.talk.who.find((p) => !l.mem.last.has(`yes ${p} ${l.times('see')}`));
  if (!who) return null;
  l.did(`yes ${who} ${l.times('see')}`);
  return l.do('promise', { to: who, give: { what: 's:grain', n: 20 } }) ?? l.do('promise', { to: who });
}, { without: ['posts', 'bread'] });
