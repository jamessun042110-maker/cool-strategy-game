/** Why a place answers to whom it does, in one line, as far as somebody knows. Its firmest tie says it, and where nobody knows of any, that is said too. */
import type { Ctx, FactId, KnownPlace, LandApi, Line, PersonId, Place, Tie } from '@holds/contracts';

/** Whatever can be seen from the road goes last, because everybody knows it already. */
const ORDER: readonly Tie['kind'][] = ['word', 'name', 'office', 'need', 'force'];

export function stays(c: Ctx<'land'>, api: Pick<LandApi, 'ties'>, knower: PersonId, seen: Pick<KnownPlace, 'whose'>, p: Place): Line | null {
  const { powers } = c.s.slices.rivals, whose = seen.whose.value, power = whose ? powers[whose] : undefined;
  // A seat stays with whoever sits in it, and of one that has turned since they last heard they know nothing.
  if (!power?.head || p.answersTo !== whose || p.holder === power.head) return null;
  const both = [...new Set([p.holder, p.voice])].filter((who): who is PersonId => who !== null), ties = both.flatMap((who) => api.ties(who, power.id, c.s, knower));
  const best = ties.sort((a, b) => b.firm - a.firm || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))[0];
  const key = `stays.${best?.kind ?? 'habit'}`, fact: FactId | null = best?.rests[0] ?? null;
  // What it hangs on is somebody, or a place on the way to market.
  const slots = { place: p.id, who: best?.carrier ?? power.head };
  return { who: null, key, fact, text: c.ask.voice.text({ at: c.s.slices.time.now, who: null, key, slots, fact, because: null }, c.s) };
}
