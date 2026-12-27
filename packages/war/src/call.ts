/** A call goes out with riders. Whoever it reaches decides in that minute, and comes with the men of their place or does not. */
import type { Act, BandId, Call, FactOf, Form, Heard, Int, PersonId, Place, PlaceId, PowerId } from '@holds/contracts';
import { act, also, bandsOf, base, byId, type C, DAY, due, form, handsAt, here, isFree, nothing, type Out, placeAt, placeOf, powerOf, present, say, seatOf, standsAt, type S, under } from './world.ts';

const SERVICE = 40 * DAY, MUSTER = 10 * DAY;

export function call(a: Act, c: C): Out {
  return { ...nothing(c), facts: [{ ...here(c.s, a.at, a.by, a.cause ?? [], { who: a.to, act: a, charges: c.ask.mind.charge(a, c.s), seenBy: [a.by, ...a.before] }), kind: 'war.called', data: null }] };
}
export function called(f: FactOf<'war.called'>, c: C): Out {
  const a = f.act, out = nothing(c);
  if (!a) return out;
  const x: Call = { fact: f.id, by: a.by, say: a.say ?? say({ aim: 'hold' }), answers: {} }, own = powerOf(a.by, c.s), seat = own && placeAt(own.seat, c.s);
  c.mine.calls = [...c.mine.calls.filter((y) => y.by !== f.by), x];
  out.dues.push(due('mustered', f.at + MUSTER, null, a));
  // Your own town answers through its voice, because you are its holder. If nobody speaks for it, the captain of your guard leads them.
  if (!seat || !own || seat.holder !== a.by) return out;
  const voice = seat.voice !== a.by && isFree(seat.voice, c.s) && placeOf(seat.voice, c.s) === seat.id ? seat.voice : null, captain = voice ?? bandsOf(c, (b) => b.of === own.id && b.from === null && isFree(b.captain, c.s))[0]?.captain ?? null;
  return captain ? also(out, brings(captain, seat, own.id, voice ? answers(voice, a, x, c, seat.id, 6) : 3, f, a, c)) : out;
}
/** They answer with what they do, and not with a letter. */
export function reaches(who: PersonId, h: Heard, c: C): Out {
  const f = c.s.facts[h.fact];
  if (f?.kind !== 'war.called' || !f.act || !f.act.to.includes(who) || f.by === who) return nothing(c);
  const x = c.mine.calls.find((y) => y.fact === f.id), place = placeAt(c.s.slices.court.people[who]?.home ?? 'l:', c.s), of = under(who, c.s);
  return x && place && of && !x.answers[who] ? brings(who, place, of, answers(who, f.act, x, c, place.id), f, f.act, c) : nothing(c);
}
/** One man of how many who are at home, by what they have made up their mind to. Nobody does more than their place would bear. */
function answers(who: PersonId, a: Act, x: Call, c: C, at: PlaceId, least = 0): Int {
  const { does, because } = c.ask.mind.decide(who, a, c.s), { holder, voice } = c.ask.land.margins(at, c.s), low = least > 0 ? voice : Math.min(holder, voice);
  const wants = share(does, because[0].kind), part = low >= 1 || wants === 0 ? wants : low === 0 ? 6 : least;
  x.answers[who] = part === 0 ? (does === 'stalls' || does === 'leaves' ? 'silent' : 'excuse') : part === 6 ? 'short' : 'full';
  return part;
}
function brings(who: PersonId, place: Place, of: PowerId, part: Int, f: FactOf<'war.called'>, a: Act, c: C): Out {
  const out = nothing(c), id: BandId = `b:levy-${place.id.slice(2)}`, men = part === 0 ? 0 : Math.floor(handsAt(place, c.mine.bands) / part), { now } = c.s.slices.time;
  if (men < 1 || c.mine.bands[id]) return out;
  c.mine.bands[id] = { id, of, captain: who, from: place.id, men, mounted: false, at: place.id, homeBy: now + SERVICE, food: 10 * men, unpaid: 0 };
  if (base(a.at) !== place.id) out.acts.push(act({ by: who, verb: 'go', venue: 'road', at: a.at, about: a.about, cause: [f.id], say: say({ aim: 'hold', at: base(a.at), means: { stock: {}, bands: [id], people: [] } }) }));
  out.dues.push(due('home', now + SERVICE, id));
  return out;
}
/** One man of how many who are at home. Whoever wants the thing himself, or is afraid of what comes, brings half. */
function share(does: string, first: string): Int {
  if (does === 'as-you-would') return first === 'want' || first === 'fear' ? 2 : 3;
  if (does === 'own-way' || does === 'usual') return 3;
  return does === 'says-yes-does-little' ? 6 : 0;
}
export function mustered(a: Act, c: C): Out {
  const x = c.mine.calls.find((y) => y.by === a.by), of = under(a.by, c.s);
  if (!x || !of) return nothing(c);
  const came = bandsOf(c, (b) => b.of === of && b.from !== null && standsAt(b) === base(a.at)).map((b) => b.captain);
  return { ...nothing(c), facts: [{ ...here(c.s, a.at, a.by, [x.fact]), kind: 'mustered', who: came, data: null }] };
}
/** The call goes out from home, to everybody who holds a place of theirs. */
export function can(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s);
  if (!own || at !== own.seat || c.s.slices.affairs.meeting || c.mine.field) return [];
  const places = Object.values(c.s.slices.land.places).sort(byId), to = places.filter((p) => p.answersTo === own.id && p.holder && p.holder !== who).map((p) => p.holder!), goals = places.filter((p) => p.answersTo !== own.id).map((p) => p.id);
  if (to.length === 0 || goals.length === 0) return [];
  return [form({ verb: 'call', at, to, upTo: to.length, venue: 'hall', about: goals, aims: ['take', 'raid', 'hold'], parts: ['aim', 'about'], seenBy: present(at, c.s).filter((p) => p !== who && !to.includes(p)) })];
}
/** What a ruler can expect: a third of the hands of every place that has somebody to lead them. */
export const wouldCome = (power: PowerId, s: S): { who: PersonId; men: Int }[] =>
  Object.values(s.slices.land.places).filter((p) => p.answersTo === power && isFree(p.holder, s) && seatOf(power, s) !== p.id).sort(byId).map((p) => ({ who: p.holder!, men: Math.floor(handsAt(p, s.slices.war.bands) / 3) }));
