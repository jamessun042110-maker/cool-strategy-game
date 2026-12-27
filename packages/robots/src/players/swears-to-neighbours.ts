import { plays } from '../habit.ts';
import { keepWord } from '../word.ts';

/** Rides to every place that is not its own, the nearest first, and swears to whoever holds it and whoever speaks for it. */
export const player = plays('swears-to-neighbours', 'swears to the holder and the voice of every neighbour', (l) => {
  const kept = keepWord(l);
  if (kept) return kept;
  if (l.talk) return l.each(300, 'oath', l.talk.who.filter((p) => l.neighbours.includes(p)), (p) => l.do('swear', { to: p, give: { what: 's:grain', n: 20 }, by: l.now + 60 * 1440 }) ?? l.do('swear', { to: p }));
  if (l.here && !l.home) {
    const heads = [l.place(l.here)?.holder?.value, l.place(l.here)?.voice?.value].filter((p) => p && p !== l.me) as `p:${string}`[];
    const oath = l.each(300, 'oath', heads, (p) => l.do('swear', { to: p, give: { what: 's:grain', n: 20 }, by: l.now + 60 * 1440 }) ?? l.do('swear', { to: p }));
    if (oath) return oath;
  }
  return l.each(300, 'visit', l.others.filter((p) => !l.isHere(p.id)).map((p) => p.id), (at) => l.do('go', { at }));
});
