import { plays } from '../habit.ts';

/** Whoever was visited longest ago comes next. It sits down with the holder, asks one thing, and rides on. */
export const player = plays('rides-a-round', 'rides from place to place without stopping', (l) => {
  if (l.talk || !l.here) return null;
  const host = l.place(l.here)?.holder?.value;
  if (host && host !== l.me) { const visit = l.every(6, `host ${l.here}`, () => l.do('see', { to: host })); if (visit) return visit; }
  l.did(`been ${l.here}`);
  const been = (at: string): number => l.mem.last.get(`been ${at}`) ?? -1;
  const to = l.v.places.filter((p) => p.id !== l.here && l.days(l.here!, p.id) < 999).sort((a, b) => been(a.id) - been(b.id) || l.days(l.here!, a.id) - l.days(l.here!, b.id))[0];
  return to ? l.do('go', { at: to.id }) : null;
}, { without: ['door', 'home'] });
