import { plays } from '../habit.ts';
import { keepWord } from '../word.ts';

export const player = plays('keeps-every-promise', 'promises whoever asks and every neighbour something small, and keeps all of it', (l) => {
  const kept = keepWord(l);
  if (kept) return kept;
  const by = l.now + 30 * 1440, small = { give: { what: 's:grain' as const, n: 10 }, by };
  if (l.talk) return l.each(30, 'word', l.talk.who, (p) => l.do('promise', { to: p, ...small }));
  return l.home ? l.each(120, 'word', [...l.holders, ...l.neighbours], (p) => l.do('promise', { to: p, venue: 'letter', ...small })) : null;
});
