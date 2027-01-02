/**
 * A move against the ruler in their own town: docs/plan/land-and-rivals.md, section 19. The voice stands in the yard at the next six in the morning. Whoever has
 * more people there at the end of the watch has the town, unless the voice has thought better of it by then.
 */
import type { Ctx, Due, FactId, Hold, Int, Kit, Minute, NewFact, Outcome, PersonId, Place, PowerId } from '@holds/contracts';
import { DAY } from './calendar.ts';
import { homeOf } from './travel.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
const WATCH = 240, DAWN = 360;

/** The end of the watch that begins at the next six in the morning. */
export const yardAt = (now: Minute): Minute => Math.floor((now + DAY - DAWN) / DAY) * DAY + DAWN + WATCH;

/** Hands in the yard: the voice's own, and as many for each family at the ruler's table that thinks the same. Behind the ruler stand the guard and the other families. */
export function hands(c: C, p: Place, power: PowerId, voice: PersonId, thinks: (who: PersonId) => Hold | null, family: Int): { voice: Int; ruler: Int } {
  const { rivals, court, war } = c.s.slices, head = rivals.powers[power]!.head, got = { voice: family, ruler: 0 };
  for (const id in war.bands) {
    const b = war.bands[id as `b:${string}`]!;
    if (b.of === power && b.at === p.id) got.ruler += b.men;
  }
  const table = new Set(Object.values(court.posts).flatMap((j) => (j.of === power && j.who && j.who !== voice && j.who !== head && homeOf(c.s, j.who) === p.id && court.people[j.who]!.dead === null ? [j.who] : [])));
  for (const who of table) got[(thinks(who)?.margin ?? 0) < 0 ? 'voice' : 'ruler'] += family;
  return got;
}

/** What the watch in the yard has come to. `next`: whoever of the voice's house will hold the town from now on. */
export function yard(d: Due, c: C, kit: Kit, thinks: (who: PersonId, p: Place) => Hold | null, next: (p: Place, voice: PersonId) => PersonId): Out {
  const { who, at, of, news } = d.data as { who: PersonId; at: Place['id']; of: PowerId; news: FactId | null }, out: Out = { mine: c.mine, facts: [], dues: [], acts: [] };
  const p = c.mine.places[at], power = c.s.slices.rivals.powers[of], hold = p && p.voice === who && p.answersTo === of && power?.head && p.holder === power.head ? thinks(who, p) : null;
  if (!p || !power || !hold || hold.margin >= 0) return out;
  const there = hands(c, p, of, who, (x) => thinks(x, p), kit.tune('land.yardHands')), wins = there.voice > there.ruler;
  const both = [p.holder!, who], fact = { at: d.at, where: p.id, by: who, who: both, act: null, charges: [], cause: news && c.s.facts[news] ? [news] : [], seenBy: c.ask.court.under(p.id, c.s), because: hold.because };
  if (!wins) return { ...out, facts: [{ ...fact, kind: 'place.split', data: null } as unknown as NewFact<'place.split'>] };
  const to = power.under && c.s.slices.rivals.powers[power.under]?.head ? power.under : null, data = { from: of, to };
  p.holder = next(p, who);
  p.answersTo = to;
  const left = { ...fact, kind: 'place.left', data } as unknown as NewFact<'place.left'>;
  return { ...out, facts: to ? [left, { ...left, kind: 'place.joined', cause: [...fact.cause, 0] } as unknown as NewFact<'place.joined'>] : [left] };
}
