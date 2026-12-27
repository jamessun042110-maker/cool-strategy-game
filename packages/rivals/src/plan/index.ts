/** What rulers believe, want and do. */
import { nothing, type Half } from '../half.ts';
import { begin } from './realm.ts';

export { see } from './realm.ts';

export const plan: Half = {
  begin,
  hear(f, c) {
    // Until the league half names an heir, whoever is `heir` follows at once.
    if (f.kind === 'person.died') for (const w of Object.values(c.mine.powers)) if (w.head !== null && f.who.includes(w.head)) { w.head = w.heir; w.heir = null; }
    if (f.kind === 'place.left' && f.data.from && f.where) {
      const w = c.mine.powers[f.data.from], left = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === f.data.from && p.id !== f.where).map((p) => p.id).sort()[0];
      if (w && w.seat === f.where) { if (left) w.seat = left; else if (w.head !== c.s.slices.court.leader) w.head = null; }
    }
    return nothing(c);
  },
};
