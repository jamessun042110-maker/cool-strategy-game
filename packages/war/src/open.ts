/** A camp whose army is away, and a captain with a sentence in hand who is near enough to hear of it. Whether they keep to it is Mind's to say. people.md, section 7. */
import type { Aim, Band, FactId, FactOf, Int, PersonId, PlaceId } from '@holds/contracts';
import { friendsOf } from './call.ts';
import { atWar } from './near.ts';
import { act, bandsOf, base, type C, DAY, here, isFree, lately, leaderOf, menIn, NOBODY, nothing, type Out, placeAt, placeOf, powerOf, say, standsAt } from './world.ts';

const FEW: Int = 10, LONG = 180 * DAY, FORBIDDEN: readonly Aim[] = ['take', 'raid', 'burn', 'chase'], STAYS: readonly Aim[] = ['hold', 'guard'];

/** What a captain was told last and has not finished. Whoever has come to the ford he was to hold still holds it. */
function jobOf(who: PersonId, c: C): FactOf<'order.given'> | null {
  for (const f of lately(c.s, who, c.s.slices.time.now - LONG, 'order.given', 'order.done', 'order.bent')) {
    if (f.kind !== 'order.given') { if (f.by === who && (f.kind === 'order.bent' || !STAYS.includes(f.data.aim))) return null; continue; }
    if (f.who.includes(who) && f.act?.say) return f;
  }
  return null;
}
/** A seat or a fort in which nobody stands under arms. */
const isOpen = (at: PlaceId, c: C): boolean => {
  const p = placeAt(at, c.s), of = p?.answersTo ?? NOBODY;
  return !!p && of !== NOBODY && (p.kind === 'camp' || p.kind === 'fort' || c.s.slices.rivals.powers[of]?.seat === p.id) && menIn(bandsOf(c, (b) => standsAt(b) === p.id)) < FEW;
};
/** The way from one place to the next, if it takes a day at most. */
const link = (a: PlaceId, b: PlaceId, c: C) => {
  const road = c.s.slices.land.roads.find((r) => (base(r.a) === a && base(r.b) === b) || (base(r.a) === b && base(r.b) === a)), way = road && c.ask.land.travel(a, b, 'foot', c.s.slices.time.now, c.s);
  return road && way && way.minutes <= DAY ? road : null;
};
/** One captain, one open place. They go only if it is stronger in them than the sentence, the reason they were given and what they have seen done to others. */
function tempts(b: Band, at: PlaceId, cause: FactId, c: C): Out {
  const out = nothing(c), who = b.captain, from = standsAt(b), job = jobOf(who, c), told = job?.act?.say, foe = placeAt(at, c.s)?.answersTo;
  if (!job || !told || !from || !foe || who === leaderOf(c.s) || powerOf(who, c.s) || !isFree(who, c.s) || placeOf(who, c.s) !== from || friendsOf(b.of, c).includes(foe)) return out;
  // Nobody rides at people with whom there is peace, unless the sentence was about them.
  const named = [told.about, told.at, told.doNot?.about].some((x) => !!x && (x === foe || placeAt(x as PlaceId, c.s)?.answersTo === foe));
  const road = link(from, at, c);
  if (!road || (!named && !atWar(b.of, foe, c))) return out;
  const not = told.doNot, over = !not?.about || not.about === foe || base(not.about as PlaceId) === at, banned = not && over && (FORBIDDEN.includes(not.aim) || (not.aim === 'cross' && road.kind === 'river')) ? not.aim : null;
  const deed = (aim: Aim) => act({ by: who, verb: 'go', venue: 'road', at, about: at, cause: [job.id, cause], say: say({ aim, about: at, at, means: { stock: {}, bands: bandsOf(c, (x) => x.captain === who && standsAt(x) === from).map((x) => x.id), people: [] } }) });
  const does = c.ask.mind.own(who, c.s, [deed(banned ?? 'raid')]);
  if (!does) return out;
  const goes = deed('raid');
  return { ...out, facts: [{ ...here(c.s, from, who, [job.id, cause], { act: goes }), kind: 'order.bent', data: { aim: told.aim }, because: does.because }], acts: [goes] };
}
/** Men have left their seat. Whoever stands one day away with a sentence in hand hears of it. */
export function opens(f: FactOf<'set-out'>, c: C): Out {
  const at = f.where && base(f.where);
  return at && (f.act?.say?.means.bands.length ?? 0) > 0 && isOpen(at, c) ? sum(bandsOf(c, (b) => link(standsAt(b) ?? 'l:', at, c) !== null).map((b) => tempts(b, at, f.id, c)), c) : nothing(c);
}
/** A captain has settled where they were sent, and the next place lies open. */
export function finds(f: FactOf<'order.done'>, c: C): Out {
  if (!STAYS.includes(f.data.aim)) return nothing(c);
  const here = f.where && base(f.where), bands = here ? bandsOf(c, (b) => b.captain === f.by && standsAt(b) === here) : [];
  if (!here || !bands[0]) return nothing(c);
  const next = c.s.slices.land.roads.flatMap((r) => (base(r.a) === here ? [base(r.b)] : base(r.b) === here ? [base(r.a)] : [])).filter((x) => isOpen(x, c)).sort();
  for (const at of next) { const out = tempts(bands[0], at, f.id, c); if (out.acts.length > 0) return out; }
  return nothing(c);
}
/** Each of them goes once, and two captains may both go. */
const sum = (list: Out[], c: C): Out => {
  const out = nothing(c), gone = new Set<PersonId>();
  for (const x of list) { const who = x.acts[0]?.by; if (!who || gone.has(who)) continue; gone.add(who); out.facts.push(...x.facts); out.acts.push(...x.acts); }
  return out;
};
