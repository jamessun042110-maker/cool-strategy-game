import { plays } from '../habit.ts';

export const player = plays('hoards-grain', 'fetches grain from everywhere and never gives any away', (l) => {
  if (!l.home || l.talk) return null;
  return l.each(60, 'fetch', l.places.filter((p) => p.id !== l.seat).map((p) => p.id), (at) => l.do('order', { about: at, aim: 'collect', stock: { grain: 400 } }))
    ?? l.every(720, 'granary', () => l.do('order', { about: l.seat!, aim: 'build' }));
}, { without: ['bread'], never: [(a) => a.verb === 'share' || a.say?.aim === 'feed' || a.give.some((g) => g.what === 's:grain')] });
