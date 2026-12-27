import { able, BY } from '../skills.ts';

/** The ruler with the most places it knows of. */
export const player = able('way-hand', 'serves the greatest ruler, and grows inside that realm', (a) => (l) => {
  if (l.talk) return null;
  const size = (id: string): number => l.v.places.filter((p) => p.whose.value === id).length, great = l.v.powers.filter((p) => p.head !== l.me).sort((x, y) => size(y.id) - size(x.id))[0];
  if (great?.head && size(great.id) > 1) {
    const to = great.head, bow = l.once('bow', () => l.do('yield', { to }) ?? l.do('swear', { to }) ?? l.do('offer', { to })) ?? l.every(90, 'report', () => l.do('tell', { to, venue: 'letter' }));
    if (bow) return bow;
  }
  for (const p of l.others.filter((x) => x.whose.value !== great?.id).slice(0, 4)) { const act = BY.office(l, a, p) ?? BY.force(l, a, p); if (act) return act; }
  return null;
});
