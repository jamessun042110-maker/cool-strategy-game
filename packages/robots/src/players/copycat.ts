import { again, winner, type Step } from '../copy.ts';
import { DAY } from '../campaign.ts';
import { plays } from '../habit.ts';

let steps: Step[] | null = null;
/** Does what somebody did who won elsewhere, on the same days, with whoever stands in the same role here. */
export const player = plays('copycat', "repeats a winner's acts from another world by role", (l) => {
  steps ??= winner();
  if (!steps) throw new Error('Nobody has won yet: HOLDS_WINNER names no file.');
  if (l.talk || !l.here) return null;
  const today = Math.floor(l.now / DAY);
  for (let n = l.times('step'); n < steps.length && steps[n]!.day <= today; n++) {
    l.did('step');
    const act = again(l, steps[n]!);
    if (act) return act;
  }
  // On the same days as the winner, and not whenever somebody happens to come.
  const then = steps[l.times('step')];
  if (then) l.until = then.day * DAY;
  return null;
}, { without: ['home'] });
