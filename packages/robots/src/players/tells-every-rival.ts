import { plays } from '../habit.ts';

/** That a place is held, that it is coming, what they would lose. It says all of it to everybody, true or not. */
export const player = plays('tells-every-rival', 'tells every rival whatever would stop them', (l) => {
  if (!l.home || l.talk) return null;
  const claims = l.form('tell', (f) => f.venue === 'letter')?.goals?.claim ?? [];
  return l.each(30, 'stop', l.rulers, (p) => {
    const claim = claims[l.times(`stop ${p}`) % Math.max(1, claims.length)];
    return l.do('tell', { to: p, venue: 'letter', ...(claim ? { claims: claim } : {}) });
  }) ?? l.each(90, 'threat', l.rulers, (p) => l.do('threaten', { to: p, venue: 'letter' }));
});
