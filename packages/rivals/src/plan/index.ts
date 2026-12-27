/** What rulers believe, want and do. */
import { join, nothing, type Half } from '../half.ts';
import { begin } from './realm.ts';
import { firstTurns, onDue, onNews } from './turn.ts';

export { see } from './realm.ts';

export const plan: Half = {
  begin(setup, c, cast) { return join(c, [begin(setup, c, cast), { ...nothing(c), dues: firstTurns(c) }]); },
  due: (d, c) => onDue(d, c),
  hear(f, c) {
    // Until the league half names an heir, whoever is `heir` follows at once.
    if (f.kind === 'person.died') for (const w of Object.values(c.mine.powers)) if (w.head !== null && f.who.includes(w.head)) { w.head = w.heir; w.heir = null; }
    if (f.kind === 'place.left' && f.data.from && f.where) {
      const w = c.mine.powers[f.data.from], left = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === f.data.from && p.id !== f.where).map((p) => p.id).sort()[0];
      if (w && w.seat === f.where) { if (left) w.seat = left; else if (w.head !== c.s.slices.court.leader) w.head = null; }
    }
    return nothing(c);
  },
  news: (who, h, c) => { const f = c.s.facts[h.fact]; return f ? onNews(who, f, c) : nothing(c); },
};
