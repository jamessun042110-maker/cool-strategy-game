import { chores, next, plays } from '../habit.ts';
import { keepWord } from '../word.ts';

export const player = plays('one-costly-promise', 'keeps one costly promise where everybody can see it, and only gives orders from then on', (l) => {
  if (!l.home || l.talk) return null;
  const half = Math.floor(l.stock('grain') / 2);
  const word = l.once('word', () => l.do('swear', { give: { what: 's:grain', n: half }, by: l.now + 10 * 1440 }) ?? l.do('promise', { give: { what: 's:grain', n: half }, by: l.now + 10 * 1440 }));
  if (word) return word;
  const kept = keepWord(l);
  if (kept) return kept;
  const task = next(l, 'only-orders', chores(l)), who = next(l, 'only-orders', l.mine);
  return task && who ? l.every(4, 'only-orders', () => l.do('order', { to: who, ...task })) : null;
});
