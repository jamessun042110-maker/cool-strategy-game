import { inTurn, plays } from '../habit.ts';
import { keepWord, pledge } from '../word.ts';

/** A little force, a little bread, a word, a post and a name for each of them in turn. */
export const player = plays('spreads-its-ties', 'gives every place a little of each of the five ties', (l) => {
  if (!l.home || l.talk) return null;
  const kept = keepWord(l), all = [...l.places.filter((p) => p.id !== l.seat), ...l.others.slice(0, 3)], kind = Math.floor(l.times('tie') / Math.max(1, all.length)) % 5;
  if (kept) return kept;
  return inTurn(l, 10, 'tie', all, (place) => {
    const who = place.holder?.value;
    return [
      () => l.do('order', { about: place.id, aim: 'guard', bands: 'all' }),
      () => (who ? l.do('share', { to: who, give: { what: 's:grain', n: 40 } }) : null) ?? l.do('order', { about: place.id, aim: 'feed', stock: { grain: 40 } }),
      () => (who ? pledge(l, 'promise', who, 40, 60, 'letter') : null),
      () => (who ? l.do('appoint', { to: who }) : null) ?? l.do('order', { about: place.id, aim: 'govern' }),
      () => l.do('name') ?? (who ? l.do('tell', { to: who, venue: 'letter' }) : null),
    ][kind]!() ?? l.do('order', { about: place.id, aim: 'find-out' });
  });
});
