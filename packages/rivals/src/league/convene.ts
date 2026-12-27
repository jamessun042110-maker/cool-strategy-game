/** A ruler calls others together against somebody: whom they ask, what they offer each, who shall command. It leaves as letters, one for each. */
import type { Act, Goal, Int, Minute, PersonId, PlaceId, Power, PowerId, Sentence, View } from '@holds/contracts';
import { byId, DAY, due, goal, nothing, sentence, YEAR, type C, type Out } from '../half.ts';
import { allies } from './pacts.ts';
import { bondKnown, menOf, rated } from './threat.ts';
import { days, lately, may, NUMBERS, knows } from './words.ts';

/** `say` is what the ruler has decided: `bring` about the enemy, `at` the place they want for themselves, `by` the last day, all but the enemy open. */
export function convene(c: C, me: Power, say: Sentence): Out {
  const out = nothing(c), who = me.head, { now } = c.s.slices.time;
  if (!who || !say.about?.startsWith('w:')) return out;
  const foe = say.about as PowerId, v = c.view(who), friends = allies(c, me);
  const asked = whom(c, me, foe, v).filter((w) => !friends.includes(w.id)).slice(0, NUMBERS.asked), terms = plan(c, me, foe, say, asked, v);
  for (const x of asked) {
    const act = letter(c, me, x, foe, terms, v);
    if (act) out.acts.push(act);
  }
  if (out.acts.length > 1) out.dues.push(due('league.seen', now + 3 * DAY, { by: who, against: foe }));
  return out;
}

interface Terms { aim: 'take' | 'guard'; place: PlaceId | null; by: Minute; leads: PersonId; shares: Map<PowerId, PlaceId>; why: Sentence['why']; cause: NonNullable<Act['cause']> }
function plan(c: C, me: Power, foe: PowerId, say: Sentence, asked: Power[], v: View): Terms {
  const { now } = c.s.slices.time, theirs = v.places.filter((p) => p.whose.value === foe).map((p) => p.id), card = c.s.slices.mind.cards[me.head!];
  const wished = [say.at, card?.want.what, card?.settlesFor.what].find((x) => theirs.includes(x as PlaceId)) as PlaceId | undefined;
  const threat = rated(c, me, v).find((t) => t.of === foe), men = (w: Power): Int => menOf(c, w.id, v, () => true);
  // Whoever brings far more men than the convener will not march under them. To be offered the command is also a reason to come.
  const strongest = asked.map((w) => ({ id: w.id, w, men: men(w) })).sort((a, b) => b.men - a.men || byId(a, b))[0];
  return {
    aim: wished ? 'take' : 'guard', place: wished ?? null, by: say.by ?? now + NUMBERS.lastsDays * DAY, shares: new Map(),
    leads: strongest && 2 * strongest.men > 3 * men(me) ? strongest.w.head! : me.head!,
    why: say.why, cause: threat?.rests.slice(0, 3) ?? [],
  };
}

/** Whoever has the same enemy: near to them, hurt by them, not bound to them, and nobody I am at war with myself. The likeliest first. */
export function whom(c: C, me: Power, foe: PowerId, v: View): Power[] {
  const { powers } = c.s.slices.rivals, who = me.head!, head = powers[foe]?.head ?? null, since = c.s.slices.time.now - 3 * YEAR;
  const theirs = v.places.filter((p) => p.whose.value === foe).map((p) => p.id), rows: { w: Power; id: PowerId; sum: Int }[] = [];
  const fear = new Map(rated(c, me, v).map((t) => [t.of, t.size])), worst = fear.get(foe) ?? 0;
  for (const w of Object.values(powers).sort(byId)) {
    const known = v.powers.find((p) => p.id === w.id);
    if (w.id === me.id || w.id === foe || !w.head || known?.head !== w.head || w.under === foe || v.places.every((p) => p.whose.value !== w.id)) continue;
    // Nobody calls in somebody whom they fear as much.
    if ((head && bondKnown(c, who, w.head, head)) || (worst > 0 && fear.get(w.id)! >= worst)) continue;
    const beside = theirs.reduce((n, at) => Math.min(n, days(c, w.seat, at)), 999);
    if (beside > NUMBERS.askedDays) continue;
    let hurt = 0, mine = false;
    for (const f of lately(c, w.id, since)) {
      if (!['place.left', 'raid.done', 'field.won', 'field.lost', 'place.burned'].includes(f.kind) || !knows(c, who, f)) continue;
      const named = Object.values(f.data ?? {}) as unknown[];
      if (named.includes(foe)) hurt++;
      if (named.includes(me.id) && f.at > c.s.slices.time.now - YEAR) mine = true;
    }
    if (mine) continue;
    const sum = (beside <= 4 ? 3 : beside <= NUMBERS.reachDays ? 2 : 0) + Math.min(3, hurt) + Math.min(3, Math.floor(menOf(c, w.id, v, () => true) / 200));
    rows.push({ w, id: w.id, sum });
  }
  return rows.sort((a, b) => b.sum - a.sum || byId(a, b)).map((x) => x.w);
}

/** What each is offered: the enemy's place nearest to them that nobody else has been promised. If there is none, or if the league is only for defence, my own men. */
function letter(c: C, me: Power, to: Power, foe: PowerId, t: Terms, v: View): Act | null {
  const who = me.head!, other = to.head!;
  const f = may(v, 'offer', 'letter', other, foe, (x) => x.aims.includes(t.aim));
  if (!f) return null;
  const gives = f.goals?.give ?? [], has = (g: Goal): boolean => gives.some((x) => x.that === g.that && x.who === g.who && x.what === g.what);
  const free = t.aim === 'guard' ? [] : v.places.filter((p) => p.whose.value === foe && p.id !== t.place && ![...t.shares.values()].includes(p.id) && has(goal('gets', other, p.id)));
  const share = free.map((p) => ({ id: p.id, n: days(c, to.seat, p.id) })).filter((p) => p.n <= NUMBERS.reachDays).sort((a, b) => a.n - b.n || byId(a, b))[0];
  if (share) t.shares.set(to.id, share.id);
  const give = share ? goal('gets', other, share.id) : goal('stays', who, to.id);
  const say = sentence({
    aim: t.aim, about: t.place, by: f.parts.includes('by') ? t.by : null, why: t.why && f.goals?.why?.some((x) => x === t.why) ? t.why : null,
    means: { stock: {}, bands: [], people: f.means?.people.includes(t.leads) ? [t.leads] : [] },
  });
  return { by: who, verb: 'offer', to: [other], venue: 'letter', at: f.at, before: [], about: foe, say, give: has(give) ? [give] : [], want: [goal('stays', other, me.id)], until: null, cause: t.cause };
}
