import { plays } from '../habit.ts';

export const player = plays('one-kindness-early', 'buys everybody one kindness in the first spring', (l) => {
  if (l.v.date.year > 1 || l.v.date.month > 2 || l.talk || !l.home) return null;
  const to = [...new Set(l.v.can.filter((f) => f.verb === 'share').flatMap((f) => f.to))];
  return l.each(1000, 'kind', to, (p) => l.do('share', { to: p, give: { what: 's:silver', n: 4 } }));
});
