/** Two for one seat: who says it is theirs, who listens, how a realm is shared out, and what a ruler does who has lost everything. */
import type { Act, Due, Fact, FactId, Int, Json, Minute, PersonId, PlaceId, Power, PowerId } from '@holds/contracts';
import { base, DAY, due, goal, headed, join, nothing, turnNow, YEAR, type C, type Out } from '../half.ts';
import { dress } from '../plan/realm.ts';
import { could } from './customs.ts';
import { has, house, isGrown, lastNamed, realm, shares, trusted, unwalked, waits, wanders, wardOf } from './house.ts';
import { frees } from './lesser.ts';
import { alive, days, knows, lately, made, may, NUMBERS, powerOf, present, turned, YES } from './words.ts';

export const SETTLED = 40;
const json = (x: object): Json => x as unknown as Json;
/** `also` think of it whoever else does. `after`: with them everybody whom custom could have named after this one. `places`: only these are free to choose again. */
export interface Open { of: PowerId; after: PersonId | null; also: PersonId[]; places?: PlaceId[] }

// ------------------------------------------------------------------ saying it

/** Two days after the name was said, those who might have been named and know of it look for somebody who likes them better. Without one nobody stands up, and more than two never do. */
export function whoClaims(x: Open, c: C): Out {
  const w = c.mine.powers[x.of], last = w && lastNamed(c, w);
  if (!w?.head) return nothing(c);
  const lands = realm(c, w).filter((p) => !x.places || x.places.includes(p.id)), out = nothing(c), taken = new Set<PersonId>();
  const near = x.after ? [...could(c, w, x.after), ...trusted(c, w)].filter((p) => last && knows(c, p, last)) : [];
  let there = Object.values(c.mine.powers).filter((p) => p.claims === w.id).length;
  for (const who of [...new Set([...x.also, ...near])]) {
    if (there >= 2 || who === w.head || who === c.s.slices.court.leader || !alive(c, who) || powerOf(c, who)?.claims === w.id) continue;
    const said = stands(c, w, who, lands.map((p) => p.holder).filter((h): h is PersonId => h !== null && h !== who && h !== w.head && !taken.has(h)));
    if (!said) continue;
    out.acts.push(...said.out.acts); out.dues.push(...said.out.dues); taken.add(said.friend); there++;
  }
  return out;
}
/** Somebody hears who rules now. Whoever was given a share rides there, whoever could have been named thinks of it, and whoever was beaten by this power sees their hour. */
export function learns(who: PersonId, f: Fact, c: C): Out {
  const of = f.kind === 'ruler.named' ? f.data.of : f.kind === 'place.left' ? f.data.from : null, w = of ? c.mine.powers[of] : null, { now, bodies } = c.s.slices.time;
  if (!w?.head || who === c.s.slices.court.leader || !alive(c, who)) return nothing(c);
  const own = powerOf(c, who), at = bodies[who]?.at, here = typeof at === 'string' ? base(at) : null;
  // Their last place fell while they were away, or they were named while they were away.
  if (own?.id === w.id) {
    if (f.seenBy.includes(who)) return nothing(c);
    if (f.kind === 'place.left') return isBeaten(c, w) && !isGuest(c, w) ? flight(c, w, f.id) : nothing(c);
    return here !== null && here !== w.seat ? { ...nothing(c), acts: [ride(who, w.seat, f.id)] } : nothing(c);
  }
  const thinks = (days: Int): Out => ({ ...nothing(c), dues: [due('claim.think', now + days * DAY, json({ of: w.id, after: null, also: [who] }))] });
  if (own?.claims === w.id) return f.kind === 'ruler.named' && here !== null && here !== own.seat ? { ...nothing(c), acts: [ride(who, own.seat, f.id)], dues: [turnNow(now + DAY, own.id)] } : nothing(c);
  if (own && isBeaten(c, own)) return returns(c, own, w) ? thinks(5) : nothing(c);
  // Whoever knew it within two days is asked with all the others.
  if (f.kind !== 'ruler.named' || now <= f.at + 2 * DAY || now > f.at + YEAR || !isGrown(c, who)) return nothing(c);
  return mayClaim(c, w, who) ? thinks(1) : nothing(c);
}
/** They go to the holder who takes to them best, if that is better than the holder takes to the heir, and only if it is in them to do so. */
function stands(c: C, w: Power, who: PersonId, holders: readonly PersonId[]): { friend: PersonId; out: Out } | null {
  const like = (h: PersonId, x: PersonId): Int => c.ask.mind.contact(h, x, c.s), { bodies, now } = c.s.slices.time, here = bodies[who]?.at, last = lastNamed(c, w);
  // Where everybody stands at the bier, whoever did not has something to explain.
  const late = last && has(c, w, 'at-the-bier') && !last.seenBy.includes(who) ? 1 : 0;
  const friend = holders.filter((h) => alive(c, h)).map((h) => ({ h, n: like(h, who) - like(h, w.head!) - late })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || (a.h < b.h ? -1 : 1))[0]?.h;
  // Whoever gets on that well with the heir leaves it to them.
  if (!friend || typeof here !== 'string' || like(who, w.head!) >= 5) return null;
  const there = bodies[friend]?.at, near = typeof there === 'string' && base(there) === base(here), act = says(c, w, who, friend, near ? 'table' : 'letter');
  if (powerOf(c, who) && !may(c.view(who), 'tell', act.venue, friend, w.id)) return null;
  const does = c.ask.mind.own(who, c.s, [act])?.does;
  if (!does) return null;
  if (near || hasRider(c, who)) return { friend, out: { ...nothing(c), acts: [does] } };
  // Whoever has no rider goes there and says it to their face.
  const at = realm(c, w).find((p) => p.holder === friend)!.id, way = c.ask.land.travel(base(here), at, 'rider', now, c.s);
  return way ? { friend, out: { ...nothing(c), acts: [ride(who, at, act.cause![0] ?? null)], dues: [due('claim.say', now + way.minutes + DAY, json({ of: w.id, who, friend, left: 5 } satisfies Saying))] } } : null;
}
const says = (c: C, w: Power, who: PersonId, friend: PersonId, venue: 'table' | 'letter'): Act => {
  const cause = lastNamed(c, w)?.id;
  return { by: who, verb: 'tell', to: [friend], venue, at: c.s.slices.time.bodies[who]!.at as PlaceId, before: [], about: w.id, say: null, claims: goal('holds', who, w.id), give: [], want: [], until: null, cause: cause ? [cause] : [] };
};
/** Heads of powers, holders, captains and whoever has a post have riders. A child of the house has none. */
const hasRider = (c: C, who: PersonId): boolean => powerOf(c, who) !== null || Object.values(c.s.slices.land.places).some((p) => p.holder === who)
  || Object.values(c.s.slices.war.bands).some((b) => b.captain === who) || Object.values(c.s.slices.court.posts).some((p) => p.who === who);
interface Saying { of: PowerId; who: PersonId; friend: PersonId; left: Int }
/** They are at the gate of the one they hope for. Whoever is still on the road, or finds nobody at home, waits some days. */
export function arrives(x: Saying, c: C): Out {
  const w = c.mine.powers[x.of], { bodies, now } = c.s.slices.time, here = bodies[x.who]?.at, there = bodies[x.friend]?.at;
  if (!w?.head || w.head === x.who || !alive(c, x.who) || !alive(c, x.friend)) return nothing(c);
  if (typeof here === 'string' && typeof there === 'string' && base(here) === base(there)) return { ...nothing(c), acts: [says(c, w, x.who, x.friend, 'table')] };
  return x.left > 0 ? { ...nothing(c), dues: [due('claim.say', now + 2 * DAY, json({ ...x, left: x.left - 1 }))] } : nothing(c);
}
/** Anybody can say that a realm is theirs, the player too. It is a claim if custom could have named them, if two holders are bound to them, or if they ruled there once. */
export function said(f: Fact, c: C): Out {
  const x = f.act?.claims, who = f.by, w = x?.that === 'holds' && !x.not && x.who === who && x.what?.startsWith('w:') ? c.mine.powers[x.what as PowerId] : null;
  if (!w || !who || f.act!.verb !== 'tell' || w.head === who || !alive(c, who) || !mayClaim(c, w, who)) return nothing(c);
  const own = powerOf(c, who);
  if (own?.claims === w.id) return nothing(c);
  const friend = f.act!.to.find((p) => realm(c, w).some((l) => l.holder === p)), at = realm(c, w).find((l) => l.holder === friend)?.id ?? (f.where ? base(f.where) : w.seat);
  const free = unwalked(c, w);
  return stood(c, w, who, at, free.length > 0 ? free : null, f);
}
function mayClaim(c: C, w: Power, who: PersonId): boolean {
  const last = lastNamed(c, w), after = last?.data.after, free = last && (last.at > c.s.slices.time.now - YEAR || unwalked(c, w).length > 0), ward = wardOf(c, w);
  if (free && after && could(c, w, after).includes(who)) return true;
  return (ward?.child === who && isGrown(c, who)) || lost(c, who).includes(w.id) || trusted(c, w).includes(who);
}
/** Somebody stands for a realm against whoever has it. Whoever headed nothing until now heads a power without land. Without a fact of their own saying it is custom that gives it to them. */
function stood(c: C, w: Power, who: PersonId, seat: PlaceId, places: PlaceId[] | null, cause: Fact | FactId): Out {
  const { now } = c.s.slices.time, f = typeof cause === 'string' ? null : cause, mine = c.mine.powers, here = present(c, w.seat);
  let me = headed(mine, who);
  if (!me) {
    const id: PowerId = `w:claim-${who.slice(2)}`;
    me = mine[id] = { id, name: c.s.slices.land.places[seat]?.name ?? w.name, head: who, seat, council: [], heir: null, under: null, custom: w.custom };
    c.mine.beliefs[id] = [];
    c.mine.plans[id] = [];
    dress(c);
  }
  me.claims = w.id;
  if (me.under === w.id) me.under = null;
  const fact = made('claim.made', { of: w.id, as: me.id, ...(places ? { places } : {}) }, {
    at: now, where: f ? f.where ?? seat : w.seat, by: f ? who : null, who: [...(f ? [] : [who]), ...(w.head ? [w.head] : [])], act: f?.act ?? null, cause: [f?.id ?? (cause as FactId)],
    seenBy: f ? [...new Set([who, ...f.seenBy, ...f.who])] : here,
  });
  return { ...nothing(c), facts: [fact], dues: [due('claim.settle', now + SETTLED * DAY, json({ of: w.id, as: me.id, since: now, ...(places ? { places } : {}) })), ...(who === c.s.slices.court.leader || (!f && !here.includes(who)) ? [] : [turnNow(now + DAY, me.id)])] };
}
/** Custom shares the realm out. Each child stands for the places nearest to theirs and rides there, or does so as soon as they hear of it. */
export function divided(c: C, w: Power, others: readonly PersonId[], cause: FactId): Out {
  return join(c, shares(c, w, others).map(({ who, places }) => {
    const out = stood(c, w, who, places[0]!, places, cause);
    return present(c, w.seat).includes(who) ? { ...out, acts: [ride(who, places[0]!, cause)] } : out;
  }));
}
export const ride = (who: PersonId, at: PlaceId, cause: FactId | null): Act => ({ by: who, verb: 'go', to: [], venue: 'road', at, before: [], about: null, say: null, give: [], want: [], until: null, cause: cause ? [cause] : [] });

// ------------------------------------------------------------------ how it ends

/** Forty days later, and then each season: nobody came, everybody came, or there are two realms where there was one. Whoever only stood for some places is content with those. */
export function settle(x: { of: PowerId; as: PowerId; since: Minute; places?: PlaceId[] }, c: C): Out {
  const w = c.mine.powers[x.of], me = c.mine.powers[x.as], { now } = c.s.slices.time;
  if (!me || me.claims !== x.of) return nothing(c);
  // Only what has come over from there counts. A claimant may have had land before.
  const mine = realm(c, me).filter((p) => [...lately(c, p.id, x.since)].some((f) => turned(f)?.from === x.of && turned(f)?.to === x.as)).length, theirs = w ? realm(c, w).length : 0;
  const has = x.places?.every((at) => c.s.slices.land.places[at]?.answersTo === x.as) ?? (mine >= 3 && theirs >= 3);
  if (mine > 0 && theirs > 0 && !has && now < x.since + YEAR) return { ...nothing(c), dues: [due('claim.settle', now + 90 * DAY, json(x))] };
  delete me.claims;
  const land = realm(c, me);
  // Nobody came. Whoever ruled nowhere before is somebody's child again, and no ruler.
  if (land.length === 0 && me.head !== c.s.slices.court.leader) {
    if (!x.as.startsWith('w:claim-')) return isBeaten(c, me) && !isGuest(c, me) ? flight(c, me, null) : nothing(c);
    me.head = null;
    return { ...nothing(c), facts: frees(c, me.id) };
  }
  if (land.length === 0) return nothing(c);
  return { ...nothing(c), dues: asRealm(c, me) };
}
/** A realm like any other from now on: whoever came over sits at its table, and once a year its ruler looks round. */
export function asRealm(c: C, w: Power): Due[] {
  const land = realm(c, w);
  if (!w.id.startsWith('w:claim-') || w.claims || land.length === 0 || waits<{ of: PowerId }>(c, 'heir.year').some((y) => y.of === w.id)) return [];
  if (w.council.length === 0) w.council = [...new Set(land.flatMap((p) => (p.holder && p.holder !== w.head ? [p.holder] : [])))].slice(0, 5);
  return [due('heir.year', c.s.slices.time.now + DAY, { of: w.id })];
}

// ------------------------------------------------------------------ those who have lost everything

/** The powers that hold what somebody once ruled, as far as anybody remembers. */
export function lost(c: C, who: PersonId): PowerId[] {
  const own = powerOf(c, who);
  if (!own || realm(c, own).length > 0) return [];
  const out = new Set<PowerId>();
  for (const f of lately(c, own.id, 0)) if (f.kind === 'place.left' && f.data.from === own.id && f.where) { const now = c.s.slices.land.places[f.where]?.answersTo; if (now && now !== own.id) out.add(now); }
  return [...out];
}
/** A place has another ruler. Whoever lost their seat moves to the nearest place they have left. Whoever has none and is free rides to a court that may have them. */
export function beaten(f: Fact, c: C): Out {
  const x = turned(f), w = x?.from ? c.mine.powers[x.from] : null, at = f.where, out = nothing(c), to = x?.to ? c.mine.powers[x.to] : null;
  if (!x || !at) return out;
  if (to) { sits(c, to, at); if (to.head) out.dues.push(...asRealm(c, to)); }
  // Whoever was a guest there does not wait for the new master.
  for (const g of Object.values(c.mine.powers)) if (g.seat === at && g.id !== x.from && g.id !== x.to && g.head !== c.s.slices.court.leader && isBeaten(c, g)) out.dues.push(...flees(c, g, f).dues);
  if (!w) return out;
  if (realm(c, w).length > 0) { sits(c, w, at); return out; }
  if (!w.head || w.head === c.s.slices.court.leader || w.claims) return out;
  // Whoever gave over their last place themselves holds it from the other one now, and heads nothing any more.
  if (x.to && f.by === w.head && c.s.slices.land.places[at]?.holder === w.head) { w.head = null; return out; }
  return { ...out, dues: [...out.dues, ...flees(c, w, f).dues] };
}
/** Whoever was away rides when they hear of it, and at the latest when the whole country talks of it. */
const flees = (c: C, w: Power, f: Fact): Out => flight(c, w, f.id, knows(c, w.head!, f) ? 1 : NUMBERS.commonDays);
/** The seat of a power with land lies in that land: where it was, or else in the nearest place to there. */
function sits(c: C, w: Power, from: PlaceId): void {
  const land = realm(c, w);
  if (land.some((p) => p.id === w.seat)) return;
  const near = land.map((p) => ({ p, n: days(c, from, p.id) })).sort((a, b) => a.n - b.n || (a.p.id < b.p.id ? -1 : 1))[0]?.p;
  if (near) w.seat = near.id;
}
export const flight = (c: C, w: Power, cause: FactId | null, days: Int = 1): Out => ({ ...nothing(c), dues: [due('claim.flee', c.s.slices.time.now + days * DAY, json({ who: w.id, asked: [], cause, since: c.s.slices.time.now } satisfies Flight))] });
/** Only the newest flight of a power counts. */
interface Flight { who: PowerId; asked: PowerId[]; cause: FactId | null; since: Minute }
/** Three courts at most. They ride there and ask to stay, and if nobody has them within a month, they ride on. */
export function flee(x: Flight, c: C): Out {
  const w = c.mine.powers[x.who], me = w?.head;
  if (waits<Flight>(c, 'claim.flee').some((y) => y.who === x.who && y.since >= x.since)) return nothing(c);
  // Whoever is a prisoner rides when they are let go.
  if (me && c.s.slices.war.taken[me]) return { ...nothing(c), dues: [due('claim.flee', c.s.slices.time.now + 10 * DAY, json(x))] };
  if (!w || !me || w.claims || !alive(c, me) || realm(c, w).length > 0 || isGuest(c, w) || x.asked.length >= 3) return nothing(c);
  const victors = lost(c, me);
  const host = Object.values(c.mine.powers).filter((p) => p.head && p.id !== w.id && !x.asked.includes(p.id) && !victors.includes(p.id) && alive(c, p.head) && realm(c, p).length > 0)
    .map((p) => ({ p, n: c.ask.mind.contact(me, p.head!, c.s) + (house(c, me).includes(p.head!) ? 6 : 0) - Math.floor(days(c, w.seat, p.seat) / 3) })).sort((a, b) => b.n - a.n || (a.p.id < b.p.id ? -1 : 1))[0]?.p;
  return host ? { ...nothing(c), acts: [ride(me, host.seat, x.cause)], dues: [due('claim.flee', c.s.slices.time.now + 30 * DAY, json({ ...x, asked: [...x.asked, host.id] }))] } : nothing(c);
}
/** At somebody else's gate, with what they could carry. */
export function atTheGate(f: Fact, c: C): Out {
  const w = f.kind === 'came' && f.by && f.where && f.by !== c.s.slices.court.leader ? powerOf(c, f.by) : null;
  if (!w || !isBeaten(c, w)) return nothing(c);
  const host = Object.values(c.mine.powers).find((p) => p.id !== w.id && p.seat === base(f.where!) && p.head && alive(c, p.head) && realm(c, p).length > 0);
  if (!host || w.seat === host.seat || lost(c, w.head!).includes(host.id)) return nothing(c);
  const form = may(c.view(w.head!), 'ask', 'table', host.head!, null) ?? may(c.view(w.head!), 'ask', 'letter', host.head!, null);
  return form ? { ...nothing(c), acts: [{ by: w.head!, verb: 'ask', to: [host.head!], venue: form.venue, at: form.at, before: [], about: w.head!, say: null, give: [], want: [goal('stays', w.head!, host.seat)], until: null, cause: [f.id] }] } : nothing(c);
}
/** Taken in: from now on their seat is a room in another house. The player says yes by a promise about the request. */
export function takenIn(f: Fact, c: C): Out {
  const about = f.kind === 'vow.made' && f.act?.verb === 'promise' ? f.act.about : null;
  const asked = f.kind === 'answered' && YES.includes(f.data.does) ? f.act : about?.startsWith('f:') ? c.s.facts[about as FactId]?.act : null;
  if (asked?.verb !== 'ask' || !f.by || !asked.to.includes(f.by)) return nothing(c);
  const wish = asked.want.find((g) => g.that === 'stays' && g.who === asked.by && g.what?.startsWith('l:')), w = wish ? headed(c.mine.powers, asked.by) : null;
  if (w && isBeaten(c, w)) w.seat = wish!.what as PlaceId;
  return nothing(c);
}
/** The victor's own trouble is the hour of whoever was beaten: they write to the holders they once had. Once against each who rules there, because nobody listens to the same claim twice. */
const returns = (c: C, me: Power, w: Power): boolean =>
  !me.claims && lost(c, me.head!).includes(w.id) && ![...lately(c, me.head!, lastNamed(c, w)?.at ?? 0)].some((x) => x.kind === 'claim.made' && x.by === me.head && x.data.of === w.id);
/** Somebody lives under the roof of a ruler who has land. */
const isGuest = (c: C, w: Power): boolean => Object.values(c.mine.powers).some((p) => p.id !== w.id && p.seat === w.seat && p.head !== null && realm(c, p).length > 0 && !lost(c, w.head!).includes(p.id));
/** Some peoples have never had a place and want none. That is no defeat. */
const isBeaten = (c: C, p: Power): boolean => alive(c, p.head) && !p.claims && realm(c, p).length === 0 && !wanders(c, p);
