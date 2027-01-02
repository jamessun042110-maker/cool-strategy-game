/** A call, from both ends. It goes out with riders, whoever it reaches decides in that minute, and what they answer is not always what they do. War.md, section 3. */
import type { Act, Aim, Band, BandId, Call, Fact, FactId, FactOf, Form, Goal, Heard, Int, Minute, PersonId, Place, PlaceId, PowerId, Ref } from '@holds/contracts';
import { inSaddle, outfit, rides } from './riders.ts';
import {
  act, also, bandsOf, base, byId, type C, DAWN, dawnAfter, DAY, due, form, handsAt, here, isFree, lately, nothing, type Out, placeAt, placeOf, powerOf, present, reach, say, type S, seatOf, standsAt, under, YEAR,
} from './world.ts';

export const SERVICE = 40 * DAY;
const MUSTER = 10 * DAY, CUT = 180 * DAY, NEAR = 3 * DAY;
/** One man of how many who are at home. */
const FULL = 3, KEEN = 2, SHORT = 6;
/** Where everybody rides, every tent owes a rider, and hardly anybody stays at home if the call is heeded. Out of a hundred. */
const RIDE: Record<Int, Int> = { [KEEN]: 95, [FULL]: 80, [SHORT]: 30 };
const coming = (hands: Int, part: Int, ride: boolean): Int => (ride ? Math.floor((hands * RIDE[part]!) / 100) : Math.floor(hands / part));

// ------------------------------------------------------------------ what a call says

export const callOf = (x: Pick<Call, 'fact'>, c: C): FactOf<'war.called'> | null => { const f = c.s.facts[x.fact]; return f?.kind === 'war.called' && f.act ? f : null; };
/** Where they meet, and on which morning. */
export const placeIn = (a: Act): PlaceId => base(a.say?.at ?? a.at);
const morning = (at: Minute): Minute => Math.floor(at / DAY) * DAY + DAWN;
export const dayIn = (a: Act, since: Minute): Minute => morning(Math.min(since + 30 * DAY, Math.max(since + 2 * DAY, a.say?.by ?? since + MUSTER)));
/** The first morning of month 7, when everybody is wanted at home. */
export const cutAfter = (now: Minute): Minute => { const cut = Math.floor(now / YEAR) * YEAR + CUT + DAWN; return cut > now ? cut : cut + YEAR; };

export const call = (a: Act, c: C): Out => ({ ...nothing(c), facts: [{ ...here(c.s, a.at, a.by, a.cause ?? [], { who: a.to, act: a, charges: c.ask.mind.charge(a, c.s), seenBy: [a.by, ...a.before] }), kind: 'war.called', data: null }] });

export function called(f: FactOf<'war.called'>, c: C): Out {
  const a = f.act, out = nothing(c), last = c.mine.calls.find((y) => y.by === f.by);
  if (!a) return out;
  const x: Call = { fact: f.id, by: a.by, say: a.say ?? say({ aim: 'hold' }), answers: {} }, own = powerOf(a.by, c.s), seat = own && placeAt(own.seat, c.s);
  c.mine.calls = [...c.mine.calls.filter((y) => y !== last), x];
  out.dues.push(due('mustered', dayIn(a, f.at), f.id));
  // Whoever came the last time and is not asked now hears of it.
  for (const who in last?.answers) if (last!.answers[who as PersonId] !== 'excuse' && last!.answers[who as PersonId] !== 'silent' && !a.to.includes(who as PersonId) && isFree(who as PersonId, c.s)) {
    const way = c.ask.land.travel(a.at, placeOf(who as PersonId, c.s) ?? c.s.slices.court.people[who as PersonId]!.home, 'rider', f.at, c.s);
    if (way) out.dues.push(due('not-asked', f.at + way.minutes, { who, call: f.id }));
  }
  // Your own town answers through its voice, because you are its holder. If nobody speaks for it, the captain of your guard leads them.
  if (!seat || !own || seat.holder !== a.by) return out;
  const voice = seat.voice !== a.by && isFree(seat.voice, c.s) && placeOf(seat.voice, c.s) === seat.id ? seat.voice : null, captain = voice ?? guardian(own.id, c);
  return captain ? also(out, brings(captain, seat, own.id, voice ? decides(voice, f, x, c, seat.id, SHORT).part : FULL, f, c)) : out;
}
const guardian = (of: PowerId, c: C): PersonId | null => bandsOf(c, (b) => b.of === of && b.from === null && isFree(b.captain, c.s))[0]?.captain ?? null;
export function notAsked(who: PersonId, id: FactId, c: C): Out {
  const f = c.s.facts[id];
  return f && isFree(who, c.s) ? { ...nothing(c), facts: [{ ...here(c.s, placeOf(who, c.s), f.by, [id], { who: [who], seenBy: [who] }), kind: 'call.not-asked', data: null }] } : nothing(c);
}

// ------------------------------------------------------------------ what comes back

/** Somebody has heard that they are called. The player answers with an act of their own, and nobody decides for them. */
export function reaches(who: PersonId, h: Heard, c: C): Out {
  const f = c.s.facts[h.fact], x = f && c.mine.calls.find((y) => y.fact === f.id), of = under(who, c.s), own = powerOf(who, c.s);
  if (f?.kind !== 'war.called' || !x || !f.act?.to.includes(who) || f.by === who || who === c.s.slices.court.leader || x.answers[who] || !of) return nothing(c);
  const place = placeAt(own?.seat ?? c.s.slices.court.people[who]?.home ?? 'l:', c.s);
  if (!place) return nothing(c);
  const { does, part, asks } = decides(who, f, x, c, place.id, 0), out = brings(who, place, of, part, f, c), a = f.act;
  const letter = (verb: Act['verb'], more: Partial<Act>): Act => act({ by: who, verb, venue: placeOf(who, c.s) === placeOf(a.by, c.s) ? 'hall' : 'letter', to: [a.by], at: placeOf(who, c.s) ?? place.id, about: f.id, cause: [f.id], ...more });
  if (part > 0) out.acts.push(letter('promise', { say: say({ aim: 'promise', by: dayIn(a, f.at) }), give: [{ that: 'comes', who, what: placeIn(a) }] }));
  else if (does === 'asks-for' && asks) out.acts.push(letter('ask', { want: [asks] }));
  else if (x.answers[who] === 'excuse') out.acts.push(letter('refuse', {}));
  return also(out, warns(who, f, c));
}
/** What they have made up their mind to. Nobody brings more than their place would bear. */
function decides(who: PersonId, f: FactOf<'war.called'>, x: Call, c: C, at: PlaceId, least: Int): { does: string; part: Int; asks: Act['want'][number] | null } {
  const a = f.act!, { does, because, asksFor } = c.ask.mind.decide(who, a, c.s), { holder, voice } = c.ask.land.margins(at, c.s), low = least > 0 ? voice : Math.min(holder, voice);
  const keen = does === 'as-you-would' && (because[0].kind === 'want' || because[0].kind === 'fear');
  const home = placeAt(at, c.s), none = !home || term(home, f, c) === null;
  let part = none ? 0 : keen ? KEEN : does === 'as-you-would' || does === 'own-way' ? FULL : does === 'usual' ? (isNear(at, a, f.at, c) ? FULL : SHORT) : does === 'says-yes-does-little' ? SHORT : 0;
  if (part > 0 && low < 1) part = low === 0 ? SHORT : least;
  if (part > 0 || none || does !== 'asks-for') x.answers[who] = part === SHORT ? 'short' : part > 0 ? 'full' : does === 'stalls' || does === 'leaves' ? 'silent' : 'excuse';
  return { does, part, asks: none ? null : asksFor };
}
/** Three days on foot, and forty days of service. Whoever is asked for more comes with fewer. */
const isNear = (at: PlaceId, a: Act, now: Minute, c: C): boolean =>
  (c.ask.land.travel(at, placeIn(a), 'foot', now, c.s)?.minutes ?? Infinity) <= NEAR && (typeof a.until !== 'number' || a.until - now <= SERVICE);

/** The day on which the men of a place would go home again, if anybody can come at all: they are not out for something else, and it is worth the way before the cut. */
function term(place: Place, f: FactOf<'war.called'>, c: C): Minute | null {
  const a = f.act!, to = placeIn(a), { now } = c.s.slices.time, back = c.ask.land.travel(to, place.id, 'foot', now, c.s)?.minutes ?? DAY;
  const homeBy = Math.min(morning(typeof a.until === 'number' ? a.until : now + SERVICE), cutAfter(now) - back);
  const old = c.mine.bands[levyOf(place)], goal = old && (standsAt(old) ?? c.s.slices.time.bodies[old.captain]?.doing?.act.at ?? null);
  // Whoever is there already stays, if he is still there on that morning.
  if (old) return goal && base(goal) === to && old.homeBy !== null && old.homeBy > dayIn(a, f.at) ? old.homeBy : null;
  return handsAt(place, c.mine) < SHORT || homeBy < now + back + DAY ? null : homeBy;
}
const levyOf = (place: Place): BandId => `b:levy-${place.id.slice(2)}`;
/** The men of one place set out under somebody, with bread for ten days. If he is not at home, its voice leads them to him, or he fetches them. */
function brings(who: PersonId, place: Place, of: PowerId, part: Int, f: FactOf<'war.called'>, c: C): Out {
  const out = nothing(c), to = placeIn(f.act!), id = levyOf(place), men = part === 0 ? 0 : coming(handsAt(place, c.mine), part, rides(c)), { now } = c.s.slices.time, homeBy = term(place, f, c);
  if (men < 1 || homeBy === null || c.mine.bands[id]) return out;
  const { voice } = place, captain = placeOf(who, c.s) !== place.id && voice !== c.s.slices.court.leader && isFree(voice, c.s) && placeOf(voice, c.s) === place.id ? voice : who;
  const kit = outfit(place, of, men, false, c);
  c.mine.bands[id] = { id, of, captain, from: place.id, men, ...(kit ? { kit } : { mounted: false }), at: place.id, homeBy, food: 10 * men, unpaid: 0 };
  // It takes until the morning to get them out of their houses.
  if (to !== place.id) out.dues.push(due('leaves', dawnAfter(now), id, act({ by: captain, verb: 'go', venue: 'road', at: to, about: to, cause: [f.id], say: say({ aim: 'hold', about: to, means: { stock: {}, bands: [id], people: [] } }) })));
  return out;
}

/** Who heads the other side, if the call is against somebody. */
function foeIn(f: FactOf<'war.called'>, c: C): PersonId | null {
  const goal = f.act!.about, foe = goal?.startsWith('w:') ? (goal as PowerId) : goal?.startsWith('l:') ? placeAt(goal as PlaceId, c.s)?.answersTo : goal?.startsWith('p:') ? powerOf(goal as PersonId, c.s)?.id : null;
  return (foe && c.s.slices.rivals.powers[foe]?.head) || null;
}
/** Whoever has a door to the enemy, or had his envoy in the house, may let him know. That is a second act, whatever the first one was. */
function warns(who: PersonId, f: FactOf<'war.called'>, c: C): Out {
  const goal = f.act!.about, out = nothing(c), { powers } = c.s.slices.rivals, head = foeIn(f, c), foe = head && powerOf(head, c.s)?.id;
  if (!foe || head === f.by || head === who || foe === under(who, c.s)) return out;
  const envoy = (): boolean => { for (const e of lately(c.s, who, c.s.slices.time.now - 60 * DAY, 'asked', 'said', 'shown', 'vow.made')) if (e.act?.by === head) return true; return false; };
  if (!c.ask.land.doors(who, c.s).includes(foe) && !envoy()) return out;
  const { does } = c.ask.mind.decide(who, act({ by: head, verb: 'ask', venue: 'letter', to: [who], at: powers[foe]!.seat, about: goal, want: [{ that: 'learns', who: head, what: f.id }], cause: [f.id] }), c.s);
  if (does === 'as-you-would' || does === 'usual' || does === 'own-way') out.acts.push(act({ by: who, verb: 'tell', venue: 'letter', to: [head], at: placeOf(who, c.s) ?? seatOf(foe, c.s)!, about: f.id, cause: [f.id] }));
  return out;
}

/** A word that settles an open call: the player answers one, or somebody is given what they asked for. */
export function settles(f: Fact, c: C): Out {
  const a = f.act;
  if (!a || f.by !== a.by || !SETTLE.includes(a.verb) || (f.kind !== 'vow.made' && f.kind !== 'said' && f.kind !== 'asked')) return nothing(c);
  for (const x of c.mine.calls) {
    const call = callOf(x, c);
    if (!call) continue;
    if (a.to.includes(x.by) && call.act!.to.includes(a.by) && !x.answers[a.by] && a.by === c.s.slices.court.leader && (a.about === x.fact || a.about === call.act!.about)) {
      const own = powerOf(a.by, c.s), seat = own && placeAt(own.seat, c.s), captain = a.say?.means.people.find((p) => isFree(p, c.s)) ?? (own ? guardian(own.id, c) : null);
      x.answers[a.by] = a.verb === 'refuse' ? 'excuse' : a.verb === 'offer' ? 'short' : 'full';
      return seat && own && captain && a.verb !== 'refuse' ? brings(captain, seat, own.id, a.verb === 'offer' ? SHORT : FULL, call, c) : nothing(c);
    }
    if (a.by !== x.by || a.verb === 'refuse' || a.give.length === 0) continue;
    for (const who of a.to) if (call.act!.to.includes(who) && !x.answers[who]) {
      const wish = wishOf(who, x, c), place = placeAt(powerOf(who, c.s)?.seat ?? c.s.slices.court.people[who]?.home ?? 'l:', c.s), of = under(who, c.s);
      if (!wish || !place || !of || !a.give.some((g) => g.that === wish.that && g.what === wish.what)) continue;
      x.answers[who] = term(place, call, c) === null ? 'excuse' : 'full';
      return brings(who, place, of, FULL, call, c);
    }
  }
  return nothing(c);
}
const SETTLE: readonly Act['verb'][] = ['promise', 'swear', 'offer', 'refuse'];
function wishOf(who: PersonId, x: Call, c: C): Act['want'][number] | null {
  for (const f of lately(c.s, who, callOf(x, c)?.at ?? 0, 'asked')) if (f.by === who && f.act?.cause?.includes(x.fact)) return f.act.want[0] ?? null;
  return null;
}

/** Somebody who rules has been called, by an ally or by a league. They say what they will do to whoever called, and can let the other side know. */
function answers(who: PersonId, at: PlaceId, c: C): Form[] {
  const me = c.s.slices.court.leader, heard = c.s.slices.court.heard[who] ?? [], list: Form[] = [], { now } = c.s.slices.time;
  for (const x of c.mine.calls) {
    const f = callOf(x, c), a = f?.act, own = powerOf(who, c.s);
    if (!f || !a || !own || !a.to.includes(who) || !isFree(x.by, c.s) || now > dayIn(a, f.at) || (who === me && !heard.some((h) => h.fact === f.id))) continue;
    const about: Ref[] = [f.id, ...(a.about ? [a.about] : [])], comes: Goal = { that: 'comes', who: (who === me ? guardian(own.id, c) : null) ?? who, what: placeIn(a) }, head = foeIn(f, c), chest = placeAt(own.seat, c.s)?.stock.silver ?? 0;
    // The leader answers once. Of the others the letter is on its way when they have made up their mind.
    if (who !== me || !x.answers[who]) for (const more of [
      { verb: 'promise', aims: ['promise'], parts: ['by'], goals: { give: [comes] } }, { verb: 'offer', goals: { give: [comes] } }, { verb: 'refuse' },
      { verb: 'ask', goals: { want: [...wishes(who, x.by, chest, c), ...(who === me ? [] : asked(who, f, c))] } },
    ] satisfies (Pick<Form, 'verb'> & Partial<Form>)[]) list.push(...reach(who, [x.by], at, c, (to) => ({ ...more, to, about })));
    if (head && head !== who && head !== x.by) list.push(...reach(who, [head], at, c, (to) => ({ verb: 'tell', to, about })));
  }
  return list;
}
/** What somebody could want for coming: silver, or a place of theirs. */
const wishes = (who: PersonId, by: PersonId, n: Int, c: C): Goal[] => [
  { that: 'gets', who, what: 's:silver', n: Math.max(1, n, placeAt(powerOf(by, c.s)?.seat ?? 'l:', c.s)?.stock.silver ?? 0) },
  ...Object.values(c.s.slices.land.places).filter((p) => p.answersTo === powerOf(by, c.s)?.id && p.id !== powerOf(by, c.s)?.seat).sort(byId).map((p): Goal => ({ that: 'gets', who, what: p.id })),
];
/** What Mind would have them ask for in this minute. */
const asked = (who: PersonId, f: FactOf<'war.called'>, c: C): Goal[] => { const { asksFor } = c.ask.mind.decide(who, f.act!, c.s); return asksFor ? [asksFor] : []; };

// ------------------------------------------------------------------ calling

/** The call goes out from home: against somebody, or to keep what is yours. Whoever leads a league calls its other heads, for what the league is about. */
export function can(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s), { now } = c.s.slices.time;
  if (!own || !at || c.mine.field) return [];
  const replies = answers(who, at, c);
  if (at !== own.seat || c.s.slices.affairs.meeting) return replies;
  const places = Object.values(c.s.slices.land.places).sort(byId), mine = places.filter((p) => p.answersTo === own.id), to = mine.filter((p) => p.holder && p.holder !== who && isFree(p.holder, c.s)).map((p) => p.holder!);
  const make = (list: PersonId[], more: Pick<Form, 'about' | 'aims'>): Form[] => (list.length > 0 && more.about.length > 0 ? [form({ verb: 'call', at, to: list, upTo: list.length, venue: 'hall', parts: ['aim', 'about', 'by'], untils: [morning(now + SERVICE), cutAfter(now)], seenBy: present(at, c.s).filter((p) => p !== who && !list.includes(p)), ...more })] : []);
  const theirs: Ref[] = places.filter((p) => p.answersTo !== own.id).map((p) => p.id), rulers = Object.values(c.s.slices.rivals.powers).filter((w) => w.id !== own.id && w.head).sort(byId).map((w) => w.id);
  return [
    ...replies, ...make(to, { about: theirs, aims: ['take', 'raid', 'hold'] }), ...make(to, { about: rulers, aims: ['take'] }), ...make(to, { about: mine.map((p) => p.id), aims: ['hold'] }),
    ...leaguesOf(who, c).flatMap((l) => make([...new Set([...to, ...l.members])], { about: l.place ? [l.place] : places.filter((p) => p.answersTo === l.against).map((p) => p.id), aims: [l.aim] })),
  ];
}
interface League { against: PowerId; members: PersonId[]; aim: 'take' | 'hold'; place: PlaceId | null }
/** Open treaties about a third power are a league. The one who is named in them commands, and otherwise whoever offered them. */
export function leaguesOf(who: PersonId, c: C): League[] {
  const found = new Map<string, League & { leads: PersonId }>();
  for (const v of Object.values(c.s.slices.court.vows)) {
    const against = v.words.about as PowerId | null, s = v.words.say;
    if (v.kind !== 'treaty' || v.state !== 'open' || !against?.startsWith('w:') || [v.by, ...v.to].some((p) => powerOf(p, c.s)?.id === against)) continue;
    const key = `${v.by} ${against}`, l = found.get(key) ?? { against, members: [v.by], leads: v.by, aim: s?.aim === 'take' ? 'take' : 'hold', place: s?.about?.startsWith('l:') ? (s.about as PlaceId) : s?.at ?? null };
    l.members.push(...v.to);
    if (s?.means.people[0]) l.leads = s.means.people[0];
    found.set(key, l);
  }
  return [...found.values()].filter((l) => l.leads === who).map(({ leads, ...l }) => ({ ...l, members: [...new Set(l.members)].filter((p) => p !== leads && isFree(p, c.s)).sort() }));
}

/** Whoever has answered the same call stands on the same side. */
export function friendsOf(power: PowerId, c: C): PowerId[] {
  const found = new Set([power]), head = c.s.slices.rivals.powers[power]?.head;
  for (const x of c.mine.calls) {
    const f = callOf(x, c), came = Object.keys(x.answers).filter((p) => x.answers[p as PersonId] === 'full' || x.answers[p as PersonId] === 'short') as PersonId[];
    if (f && f.at > c.s.slices.time.now - 120 * DAY && head && [x.by, ...came].includes(head)) for (const p of [x.by, ...came]) { const w = powerOf(p, c.s); if (w) found.add(w.id); }
  }
  return [...found];
}
/** The last call of a power's head, if it was for this and not long ago. */
function callFor(of: PowerId, goal: Ref, c: C): { x: Call; f: FactOf<'war.called'> } | null {
  const head = c.s.slices.rivals.powers[of]?.head, x = c.mine.calls.find((y) => y.by === head), f = x && callOf(x, c), about = f?.act!.about;
  return x && f && f.at > c.s.slices.time.now - 120 * DAY && about && (about === goal || placeAt(goal as PlaceId, c.s)?.answersTo === about) ? { x, f } : null;
}
/** Who called them out, on either side. Whoever turns the corner of a lost day wants to read it. */
export const callsFor = (sides: readonly PowerId[], goal: PlaceId, c: C): FactId[] => sides.flatMap((w) => callFor(w, goal, c)?.f.id ?? []);
/** What a host may be sent out for with those who have come to keep a place, or to raid one. To take one they go with everybody. */
const SERVES: Partial<Record<Aim, readonly Aim[]>> = { hold: ['hold', 'guard'], raid: ['raid'] };
/** Those who have come to a call for this under their own captains and stand here. They go along when the host goes, and nobody has to name them. */
export function comers(of: PowerId, goal: Ref, at: PlaceId, aim: Aim, c: C): Band[] {
  const found = callFor(of, goal, c), x = found && (aim === 'take' || SERVES[found.f.act!.say?.aim ?? 'hold']?.includes(aim)) ? found.x : null, came = Object.keys(x?.answers ?? {}).filter((p) => x!.answers[p as PersonId] === 'full' || x!.answers[p as PersonId] === 'short').flatMap((p) => powerOf(p as PersonId, c.s)?.id ?? []);
  return bandsOf(c, (b) => b.of !== of && came.includes(b.of) && standsAt(b) === base(at));
}
/** What a ruler expects: a third of the hands of every place that has somebody to lead them, and less from whoever did not come the last time. */
export function wouldCome(power: PowerId, s: S): { who: PersonId; men: Int }[] {
  const head = s.slices.rivals.powers[power]?.head, call = s.slices.war.calls.find((x) => x.by === head), last = call && (s.facts[call.fact]?.at ?? 0) > s.slices.time.now - YEAR ? call.answers : {};
  return Object.values(s.slices.land.places).filter((p) => p.answersTo === power && isFree(p.holder, s) && p.holder !== head).sort(byId)
    .map((p) => ({ who: p.holder!, men: coming(handsAt(p, s.slices.war), last[p.holder!] === 'short' ? SHORT : FULL, inSaddle(s.slices.war)) })).filter((x) => last[x.who] !== 'silent' && last[x.who] !== 'excuse');
}

// ------------------------------------------------------------------ after a death

/** Somebody lays claim to a power, or custom has named a ruler. Each captain answers for his own band, and goes over only to whoever holds him better. */
export function chooses(from: PowerId, to: PowerId, cause: FactId, c: C): Out {
  const out = nothing(c), { land, mind } = c.ask, seat = seatOf(to, c.s), margin = (who: PersonId, w: PowerId): Int => mind.hold(who, w, land.ties(who, w, c.s), land.burdens(who, w, c.s), land.doors(who, c.s), [], c.s).margin;
  for (const b of bandsOf(c, (x) => x.of === from && x.captain !== c.s.slices.court.leader && isFree(x.captain, c.s))) {
    if (powerOf(b.captain, c.s) || margin(b.captain, to) < Math.max(1, margin(b.captain, from) + 1)) continue;
    b.of = to;
    const at = placeOf(b.captain, c.s);
    // Nobody stays among the men of the other one.
    if (seat && at && at !== seat && standsAt(b) === at && placeAt(at, c.s)?.answersTo !== to) out.acts.push(act({ by: b.captain, verb: 'go', venue: 'road', at: seat, about: seat, cause: [cause], say: say({ aim: 'come-back', about: seat, means: { stock: {}, bands: [b.id], people: [] } }) }));
  }
  return out;
}
