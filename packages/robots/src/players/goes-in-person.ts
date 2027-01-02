import { inTurn, plays } from '../habit.ts';

export const player = plays('goes-in-person', 'always goes in person and never sends anybody', (l) => {
  if (l.talk) return null;
  const matter = l.v.matters.find((m) => m.at && !l.isHere(m.at));
  if (matter?.at) return l.every(3, `matter ${matter.about}`, () => l.do('go', { at: matter.at! }));
  if (l.here && !l.home) return l.every(10, `look ${l.here}`, () => l.do('go', { at: l.here!, aim: 'find-out' }));
  return inTurn(l, 12, 'ride', l.v.places.map((p) => p.id), (at) => (at === l.here ? null : l.do('go', { at })));
}, { never: [(a) => a.verb === 'order'] });
