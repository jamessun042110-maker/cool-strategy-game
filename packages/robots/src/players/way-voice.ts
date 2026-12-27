import { able, BY } from '../skills.ts';

/** Only places of its own people, wherever they lie. The seat says which people that is. */
export const player = able('way-voice', 'speaks for one people under many rulers', (a) => (l) => {
  if (l.talk) return null;
  const mine = l.v.me.people;
  for (const p of l.others.filter((x) => x.people === mine).slice(0, 6)) { const act = BY.name(l, a, p) ?? BY.talk(l, a, p); if (act) return act; }
  return null;
});
