/** Keeping what was promised, for the players who do. */
import type { Act, PlaceId } from '@holds/contracts';
import { DAY } from './campaign.ts';
import type { Look } from './look.ts';

/** Does the next thing that a promise of mine with a date asks for, ten days before the date at the latest. */
export function keepWord(l: Look): Act | null {
  if (l.talk) return null;
  for (const { vow, state } of l.v.vows) {
    if (vow.by !== l.me || state.value !== 'open' || vow.due === null || vow.due < l.now || vow.kind === 'threat') continue;
    const goal = vow.words.give[0], key = `keep ${vow.id}`;
    if (!goal || vow.due - l.now > 10 * DAY || l.mem.last.has(key)) continue;
    if (goal.that === 'gets' && goal.what?.startsWith('s:')) {
      if (!l.home) return l.seat && l.here ? l.do('go', { at: l.seat }) : null;
      return l.once(key, () => l.do('share', { to: vow.to[0]!, give: { what: goal.what, n: goal.n ?? 1 } }));
    }
    if (goal.that === 'comes' && goal.what?.startsWith('l:') && !l.isHere(goal.what as PlaceId)) return l.do('go', { at: goal.what as PlaceId });
  }
  return null;
}
