import { plays } from '../habit.ts';

/** Of all that waits for it, it always goes to what is over first. */
export const player = plays('rides-to-the-first', 'always goes to the demand that closes first', (l) => {
  if (l.talk) return null;
  const first = [...l.v.matters].filter((m) => m.at && m.due && m.due.value > l.now).sort((a, b) => a.due!.value - b.due!.value)[0];
  if (!first?.at) return null;
  if (!l.isHere(first.at)) return l.do('go', { at: first.at });
  return l.every(1, `there ${first.about}`, () => l.do('see', { about: first.about }) ?? l.do('go', { at: first.at!, about: first.at!, aim: 'find-out' }));
});
