import { next, plays } from '../habit.ts';

/** A little force, a little bread, a word, a post and a name for each of them in turn. */
export const player = plays('spreads-its-ties', 'gives every place a little of each of the five ties', (l) => {
  if (!l.home || l.talk) return null;
  const place = next(l, 'tie', [...l.places.filter((p) => p.id !== l.seat), ...l.others.slice(0, 3)]), who = place?.holder?.value;
  if (!place || !who) return null;
  const kinds = Math.floor(l.times('tie') / Math.max(1, l.places.length + 2)) % 5, by = l.now + 60 * 1440;
  return l.every(10, 'tie', () => [
    () => l.do('order', { about: place.id, aim: 'guard', bands: 'all' }),
    () => l.do('share', { to: who, give: { what: 's:grain', n: 40 } }) ?? l.do('order', { about: place.id, aim: 'feed', stock: { grain: 40 } }),
    () => l.do('promise', { to: who, venue: 'letter', give: { what: 's:grain', n: 40 }, by }),
    () => l.do('appoint', { to: who }) ?? l.do('order', { about: place.id, aim: 'govern' }),
    () => l.do('name') ?? l.do('tell', { to: who, venue: 'letter' }),
  ][kinds]!() ?? l.do('order', { about: place.id, aim: 'find-out' }));
});
