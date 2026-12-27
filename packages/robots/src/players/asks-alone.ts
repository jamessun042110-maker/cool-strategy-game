import { plays } from '../habit.ts';

/** With each of them it goes on asking until they want to leave. */
export const player = plays('asks-alone', 'sees everybody alone every month and asks', (l) => {
  if (l.talk && l.talk.who.length === 1 && !l.talk.leaving) {
    const about = l.form('ask')?.about.find((x) => !l.mem.last.has(`about ${x} ${l.talk!.who[0]} ${l.times('see')}`));
    if (about) { l.did(`about ${about} ${l.talk.who[0]} ${l.times('see')}`); return l.do('ask', { to: l.talk.who, about }); }
  }
  return l.home && !l.talk ? l.each(30, 'alone', l.company, (p) => l.do('see', { to: p, venue: 'table' })) : null;
});
