import { chores, inTurn, plays } from '../habit.ts';
import { keepWord } from '../word.ts';

export const player = plays('one-costly-promise', 'keeps one costly promise where everybody can see it, and only gives orders from then on', (l) => {
  if (!l.home || l.talk) return null;
  const half = Math.floor(l.stock('grain') / 2);
  const word = l.once('word', () => l.do('swear', { give: { what: 's:grain', n: half }, by: l.now + 10 * 1440 }) ?? l.do('promise', { give: { what: 's:grain', n: half }, by: l.now + 10 * 1440 }));
  if (word) return word;
  const kept = keepWord(l);
  if (kept) return kept;
  const all = l.mine;
  return inTurn(l, 4, 'only-orders', chores(l), (task, nth) => (all.length > 0 ? l.do('order', { to: all[nth % all.length]!, ...task }) : null));
});
