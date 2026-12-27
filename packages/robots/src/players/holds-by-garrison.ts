import { call, plays } from '../habit.ts';

export const player = plays('holds-by-garrison', 'holds every place by soldiers and by nothing else', (l) => {
  if (!l.home || l.talk) return null;
  const bands = l.form('order', (f) => f.aims.includes('hold') && f.parts.includes('means'))?.means?.bands ?? [];
  const bare = l.places.filter((p) => p.id !== l.seat && l.men(p.id) === 0), captains = l.mine;
  const sent = l.each(30, 'garrison', bare.map((p) => p.id), (at) => {
    const n = bare.findIndex((p) => p.id === at), band = bands[n % Math.max(1, bands.length)], who = captains[n % Math.max(1, captains.length)];
    return band && who ? l.do('order', { to: who, about: at, aim: 'hold', bands: [band] }) : null;
  });
  return sent ?? (l.others[0] ? call(l, l.others[0].id, 'hold', 45) : null);
});
