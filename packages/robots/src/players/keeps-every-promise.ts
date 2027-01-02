import { plays } from '../habit.ts';
import { keepWord, pledge } from '../word.ts';

export const player = plays('keeps-every-promise', 'promises whoever asks and every neighbour something small, and keeps all of it', (l) => {
  const kept = keepWord(l);
  if (kept) return kept;
  if (l.talk) return l.each(30, 'word', l.talk.who, (p) => pledge(l, 'promise', p, 10, 30));
  return l.home ? l.each(120, 'word', [...l.holders, ...l.neighbours], (p) => pledge(l, 'promise', p, 10, 60, 'letter')) : null;
});
