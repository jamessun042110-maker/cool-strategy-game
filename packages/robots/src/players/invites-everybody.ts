import { plays } from '../habit.ts';

export const player = plays('invites-everybody', 'has everybody to supper at once and never sees one alone', (l) => {
  if (!l.home || l.talk) return null;
  const f = l.form('see', (x) => x.venue === 'table' && l.isHere(x.at));
  return f ? l.every(7, 'supper', () => l.do('see', { to: f.to.slice(0, f.upTo ?? 1), venue: 'table' })) : null;
}, { never: [(a, l) => a.verb === 'see' && a.venue === 'table' && a.to.length === 1 && l.company.length > 1] });
