import { plays } from '../habit.ts';

export const player = plays('same-letter', 'writes the same letter to everybody every month', (l) => {
  if (!l.home || l.talk) return null;
  return l.each(30, 'letter', [...new Set([...l.holders, ...l.neighbours, ...l.rulers])], (p) =>
    l.do('offer', { to: p, venue: 'letter', give: { what: 's:grain', n: 10 }, want: { who: p } }) ?? l.do('promise', { to: p, venue: 'letter', give: { what: 's:grain', n: 10 } }) ?? l.do('tell', { to: p, venue: 'letter' }));
});
