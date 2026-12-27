import { able, BY } from '../skills.ts';

export const player = able('way-broker', 'lives between two great rulers, and is of use to both', (a) => (l) => {
  if (l.talk) return null;
  const size = (id: string): number => l.v.places.filter((p) => p.whose.value === id).length;
  const two = l.v.powers.filter((p) => p.head && p.head !== l.me).sort((x, y) => size(y.id) - size(x.id)).slice(0, 2).map((p) => p.head!);
  const act = l.each(60, 'both', two, (to) => l.do('offer', { to, venue: 'letter', want: { who: to } }) ?? l.do('tell', { to, venue: 'letter' })) ?? l.each(180, 'pledge', two, (to) => l.do('promise', { to, venue: 'letter' }));
  if (act) return act;
  for (const p of l.others.filter((x) => x.whose.value === null).slice(0, 3)) { const more = BY.trade(l, a, p) ?? BY.talk(l, a, p); if (more) return more; }
  return null;
});
