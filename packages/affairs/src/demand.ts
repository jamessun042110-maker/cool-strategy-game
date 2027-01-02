/** From something that has happened to something that needs the leader (time-and-trouble.md, sections 6 and 7). */
import type { Act, Affair, BandId, Demand, Fact, FactId, FactKind, Goal, PersonId, PlaceId, PostId, Ref, VowId } from '@holds/contracts';
import { isDeed, isHostile } from './act.ts';
import { act, alive, base, type C, DAY, headed, WATCH, isPlace, onRoad, rollOf, sentence, sort, whereIs } from './look.ts';
import { goesOn, isNight } from './night.ts';
import { due, fact, type Out, seatOfLeader } from './out.ts';
import { carrier, isOf, present, result } from './step.ts';

export const boss = (c: C): PersonId => c.s.slices.court.leader;
/** Land, whoever guards it, a road and a people hurt a place. People, their posts and what somebody is said to be hurt a person. All else is a word. */
export function hurtsOf(about: Ref): Demand['hurts'] {
  const s = sort(about);
  return s === 'l' || s === 'b' || s === 'r' || s === 'n' ? 'place' : s === 'p' || s === 'j' || s === 't' ? 'person' : 'word';
}
/** A place, a person, a band, a post or a vow that is the leader's. */
export function theirs(ref: Ref | null | undefined, c: C): boolean {
  const leader = boss(c), own = headed(leader, c.s);
  if (!ref) return false;
  if (ref === leader || ref === own) return true;
  switch (sort(ref)) {
    case 'l': { const x = c.s.slices.land.places[base(ref as PlaceId)]; return !!x && (x.holder === leader || (own !== null && x.answersTo === own)); }
    case 'p': return c.s.slices.court.seats.includes(ref as PersonId) || !!c.s.slices.court.people[leader]?.kin.some((x) => x.who === ref)
      || c.ask.court.post(ref as PersonId, c.s).some((j) => j.of === own) || (c.s.slices.court.people[ref as PersonId]?.home !== undefined && base((c.s.slices.court.people[ref as PersonId] as { home: PlaceId }).home) === seatOfLeader(c));
    case 'b': return c.s.slices.war.bands[ref as BandId]?.of === own;
    case 'j': return c.s.slices.court.posts[ref as PostId]?.of === own;
    case 'v': { const v = c.s.slices.court.vows[ref as VowId]; return !!v && (v.by === leader || v.to.includes(leader)); }
    default: return false;
  }
}
export interface Touch { hurts: Demand['hurts']; about: Ref }
/** Does this act, by somebody else, need the leader? Either it is said to them, or it is done to something of theirs. */
export function touches(a: Act, c: C): Touch | null {
  const leader = boss(c);
  if (a.by === leader) return null;
  const about = a.about ?? a.want[0]?.what ?? a.by;
  if (a.to.includes(leader)) return { hurts: hurtsOf(about), about };
  if (!isDeed(a)) return null;
  // What people of yours do without a word to you is your business too, and so is what anybody does at a place of yours.
  if (isHostile(a) && theirs(about, c)) return { hurts: hurtsOf(about), about };
  if (theirs(a.by, c)) return a.at !== whereIs(a.by, c.s) && !isHostile(a) && a.about !== a.by ? { hurts: hurtsOf(a.by), about: a.by } : { hurts: hurtsOf(about), about };
  return a.verb === 'go' && theirs(a.at, c) ? { hurts: 'place', about: a.at } : null;
}

const ASKS: readonly FactKind[] = ['asked', 'vow.made', 'said', 'shown', 'war.called', 'named', 'answered'];
/** A deed shows when it is done, and somebody who simply leaves shows when they go. */
const shows = (f: Fact): boolean => !!f.act && isDeed(f.act) && !['cannot', 'answered'].includes(f.kind) && (f.kind !== 'set-out' || f.act.say === null);
/** Things that no affair has to be behind. `who` waits for an answer: whoever holds or speaks for the place, or whom it happened to. */
const HARM: readonly FactKind[] = [
  'raid.done', 'fire', 'store.short', 'siege.set', 'place.split', 'place.left', 'tie.ending', 'person.taken', 'place.burned', 'starved', 'vow.broken', 'post.empty', 'claim.made',
  'office', 'league.made', 'war.called', 'broke-down', 'quarrel', 'sky.flood',
];
const NOT_BY_ITSELF = new Set<FactKind>(['answered', 'said', 'shown', 'named']);
export const affairOf = (f: Fact, c: C): Affair | null => {
  if (f.act) for (const a of Object.values(c.mine.open)) if (isOf(a, f, c)) return a;
  return null;
};

/** Null if it needs nobody, or if it only goes on with something that waits for the leader already. */
export function opens(f: Fact, c: C): (Touch & { from: AffairIdOrNull; who: PersonId | null; at: PlaceId; say: string }) | null {
  const leader = boss(c);
  if (f.by === leader || f.act?.by === leader) return null;
  const from = affairOf(f, c), spoken = !!f.act?.to.includes(leader) && ASKS.includes(f.kind);
  if (from && c.mine.demands.some((d) => d.from === from.id && d.opens > from.moved - 1 && d.closes > f.at)) return null;
  const at = f.where ?? seatOfLeader(c);
  if (from) {
    if (from.of === leader) return null;
    const t = f.act && (spoken || shows(f)) ? touches(f.act, c) : null;
    return t && { ...t, from: from.id, who: carrier(from), at, say: `door.${from.kind}` };
  }
  const work = f.act?.about?.startsWith('a:') ? c.mine.open[f.act.about as `a:${string}`] : undefined;
  // Whoever is in charge of something the leader has begun comes to ask for what it takes.
  if (spoken && work?.kind === 'undertaking' && f.by) return { hurts: hurtsOf(work.wish.what ?? work.wish.who), about: work.wish.what ?? work.wish.who, from: work.id, who: f.by, at, say: 'door.undertaking' };
  if (spoken && !NOT_BY_ITSELF.has(f.kind) && f.by) {
    const about = f.act?.about ?? f.by;
    return { hurts: hurtsOf(about), about, from: null, who: f.by, at, say: `tell.${f.kind}` };
  }
  if (!HARM.includes(f.kind)) return null;
  const hit = [f.where, ...f.who, f.act?.about].find((x) => theirs(x, c));
  if (!hit) return null;
  const here = isPlace(hit) ? c.s.slices.land.places[base(hit)] : undefined;
  const who = [here?.holder, here?.voice, ...f.who, f.by].find((x) => !!x && x !== leader && alive(x, c.s)) ?? null;
  return { hurts: hurtsOf(hit), about: hit, from: null, who, at: isPlace(hit) ? hit : at, say: `tell.${f.kind}` };
}
type AffairIdOrNull = Demand['from'];

/** The leader's way to a place on a horse. */
const ride = (at: PlaceId, c: C): number => {
  const from = c.s.slices.time.bodies[boss(c)]?.at ?? seatOfLeader(c);
  return (typeof from === 'string' && base(from) === base(at) ? 0 : c.ask.land.travel(typeof from === 'string' ? base(from) : from, base(at), 'rider', c.s.slices.time.now, c.s)?.minutes) ?? 2 * DAY;
};
export const isLetter = (d: Demand, c: C): boolean => c.s.facts[d.id]?.act?.venue === 'letter';
/**
 * Opens it. Somebody who only asks waits for days. Whoever has begun a deed is through with it a watch or two after the leader could be there, so a
 * crowd of deeds cannot be visited in turn. An answer to a letter has time to come back.
 */
export function open(f: Fact, c: C, o: Out): Demand | null {
  if (c.mine.demands.some((d) => d.id === f.id)) return null;
  const t = opens(f, c);
  if (!t) return null;
  const { now } = c.s.slices.time, a = f.act, asked = a?.say?.by ?? null, spoken = !!a?.to.includes(boss(c)) && !isDeed(a);
  const roll = (least: string, most: string): number => c.dice.int(c.tune(least), c.tune(most), 'closes', rollOf(f));
  const closes = asked !== null && asked > now + WATCH ? (f.kind === 'war.called' ? lastMorning(asked, a?.say?.at ?? t.at, c) : Math.min(asked, now + 30 * DAY))
    : a?.venue === 'letter' ? now + ride(t.at, c) + roll('demand.letter-least', 'demand.letter-most') * DAY
      : spoken ? now + roll('demand.least', 'demand.most') * DAY
        : now + ride(t.at, c) + roll('demand.deed-least', 'demand.deed-most') * WATCH;
  const d: Demand = { id: f.id, from: t.from, who: t.who, at: t.at, about: t.about, hurts: t.hurts, opens: now, closes, told: null, nearest: null, state: 'open', say: t.say };
  // They have gone on to something else, so what they asked for before is over.
  if (d.from) for (const x of c.mine.demands) if (x.from === d.from && isOpen(x) && x.closes > now) { x.closes = now; due(o, now, 'demand.close', x.id); }
  c.mine.demands.push(d);
  ends(d, c, o);
  assign(c);
  return d;
}
/** The last morning from which their men can still be there on the day they are called for. */
function lastMorning(day: number, at: PlaceId, c: C): number {
  const { now } = c.s.slices.time, way = c.ask.land.travel(seatOfLeader(c), base(at), 'foot', now, c.s)?.minutes ?? 2 * DAY;
  return Math.max(now + WATCH, Math.floor((day - way) / DAY) * DAY + 6 * 60);
}
function ends(d: Demand, c: C, o: Out): void {
  due(o, Math.max(c.s.slices.time.now, d.closes - WATCH), 'demand.last', d.id);
  due(o, d.closes, 'demand.close', d.id);
}
/** The doorkeeper keeps a letter back: the days for an answer run from the last day on which it will be handed over. */
export function putOff(id: FactId, until: number, c: C, o: Out): void {
  const d = c.mine.demands.find((x) => x.id === id);
  if (d && isLetter(d, c)) { d.closes += until - c.s.slices.time.now; ends(d, c, o); }
}
export const isOpen = (d: Demand): boolean => d.state === 'open' || d.state === 'sent';
export const knows = (who: PersonId, id: FactId, c: C): boolean => c.ask.court.knows(who, id, c.s) !== null;

/** The free person who could be there first, each for one matter, in order of closing. */
export function assign(c: C): void {
  const { now } = c.s.slices.time, taken = new Set<PersonId>(), leader = boss(c), own = headed(leader, c.s);
  const list = c.mine.demands.filter((d) => isOpen(d) && d.closes > now).sort((a, b) => a.closes - b.closes || (a.id < b.id ? -1 : 1));
  if (list.length === 0) return;
  const staff = new Set<PersonId>([...c.ask.court.under(seatOfLeader(c), c.s), ...Object.values(c.s.slices.court.posts).filter((j) => j.of === own && j.who).map((j) => j.who as PersonId)]);
  staff.delete(leader);
  const free = [...staff].filter((x) => alive(x, c.s) && !c.s.slices.war.taken[x] && !onRoad(x, c.s) && !c.s.slices.time.bodies[x]?.doing).sort();
  for (const d of list) {
    let best: PersonId | null = null, least = Number.MAX_SAFE_INTEGER;
    for (const x of free) {
      if (taken.has(x) || x === d.who || x === d.about) continue;
      const here = whereIs(x, c.s), far = !here ? null : here === base(d.at) ? 0 : (c.ask.land.travel(here, base(d.at), 'rider', now, c.s)?.minutes ?? null);
      if (far !== null && far < least) { best = x; least = far; }
    }
    d.nearest = best;
    if (best) taken.add(best);
  }
}

/** What the leader has done about it since it opened: whom they sent, what they let them know, and whether they said why. */
export function done(d: Demand, c: C): { sent: PersonId | null; word: FactId | null; toldWhy: FactId | null } {
  const found: ReturnType<typeof done> = { sent: null, word: null, toldWhy: null };
  const there = new Set<Ref>([d.about, d.at, base(d.at), ...(d.who ? [d.who] : [])]);
  const ids = c.s.about[boss(c)] ?? [];
  for (let i = ids.length - 1; i >= 0; i--) {
    const f = c.s.facts[ids[i] as FactId];
    if (!f) continue;
    if (f.at < d.opens) break;
    if (f.act?.by !== boss(c) || f.by !== boss(c)) continue;
    const { act: a } = f;
    if (f.kind === 'order.given' && a.to[0] && a.say && (there.has(a.say.about as Ref) || there.has(a.say.at as Ref) || there.has(a.about as Ref))) found.sent = a.to[0];
    if (d.who && a.to.includes(d.who) && knows(d.who, f.id, c)) { found.word = f.id; if (a.say?.why) found.toldWhy = f.id; }
  }
  return found;
}

const unpeg = (d: Demand, c: C): void => { c.mine.pegs = c.mine.pegs.filter((p) => p.what !== d.id); };
/** The leader is there: they have opened a meeting, or have ridden to the place. */
export function went(d: Demand, c: C, o: Out): void { if (isOpen(d)) { d.state = 'went'; unpeg(d, c); c.mine.waiting = c.mine.waiting.filter((x) => x.about !== d.id && x.who !== d.who); assign(c); void o; } }

const ANSWERS = new Set(['promise', 'offer', 'refuse', 'judge', 'share']);
/** What the leader says to somebody who waits. In the affair behind it, it is the answer. */
export function answer(f: Fact, c: C, o: Out): void {
  const a = f.act;
  if (!a || a.by !== boss(c) || f.by !== a.by) return;
  for (const d of c.mine.demands) {
    if (!d.who || !a.to.includes(d.who) || d.state === 'past') continue;
    if (isOpen(d) && (a.venue !== 'letter' || (isLetter(d, c) && ANSWERS.has(a.verb)))) went(d, c, o);
    const x = d.from ? c.mine.open[d.from] : undefined;
    if (x && x.moved >= x.notBefore && x.next && ['refuse', 'threaten', 'judge', 'dismiss'].includes(a.verb)) result(x, 'no', null, c, o);
  }
}

const HELP: Record<Demand['hurts'], Goal['that']> = { place: 'holds', person: 'stays', word: 'is-asked' };
/** The last watch before it closes. If nobody was sent and the leader is not on it, whoever is nearest does what seems right to them. */
export function lastWatch(id: FactId, c: C, o: Out): void {
  const d = c.mine.demands.find((x) => x.id === id), { now } = c.s.slices.time;
  if (!d || d.state !== 'open' || d.closes > now + WATCH || !knows(boss(c), id, c) || onIt(d, c)) return;
  if (done(d, c).sent) { d.state = 'sent'; return; }
  assign(c);
  if (!d.nearest || !alive(d.nearest, c.s)) return;
  const by = d.nearest, about = d.about, aims = d.hurts === 'place' ? (['hold', 'find-out'] as const) : d.hurts === 'person' ? (['settle', 'find-out'] as const) : (['settle', 'send-word'] as const);
  const could = aims.map((aim) => act({ by, verb: 'go', at: base(d.at), venue: 'road', about, say: sentence(aim, about, base(d.at)), want: [{ that: HELP[d.hurts], who: boss(c), what: null }], cause: [d.id] }));
  const own = c.ask.mind.own(by, c.s, could);
  if (own) o.acts.push(own.does);
}
export const LOOKS: readonly string[] = ['find-out', 'count'];
/** Something is going on there that one can look into. Whoever has come to ask wants an answer and not an inspection. */
export const canBeSeen = (d: Demand, c: C): boolean => { const a = c.s.facts[d.id]?.act; return isOpen(d) && (!a || isDeed(a)); };
/** They have begun to look into it, in the very place. */
export function looksInto(d: Demand, c: C): boolean {
  const body = c.s.slices.time.bodies[boss(c)], a = body?.doing?.act;
  return canBeSeen(d, c) && a?.verb === 'go' && LOOKS.includes(a.say?.aim ?? '') && base(a.at) === base(d.at) && typeof body?.at === 'string' && base(body.at) === base(d.at);
}
/** On the way there, or in the same room. */
function onIt(d: Demand, c: C): boolean {
  const a = c.s.slices.time.bodies[boss(c)]?.doing?.act, meet = c.mine.meeting;
  return (a?.verb === 'go' && base(a.at) === base(d.at)) || (!!meet && !!d.who && meet.who.includes(d.who));
}
/** Its time is over. It never closes while the leader sits with them. */
export function close(id: FactId, c: C, o: Out): void {
  const d = c.mine.demands.find((x) => x.id === id), { now } = c.s.slices.time;
  // Its day may have been moved since. Only the last one counts.
  if (!d || d.closes !== now || d.state === 'past') return;
  const meet = c.mine.meeting;
  if (meet && (base(meet.at) === base(d.at) || (d.who && meet.who.includes(d.who)))) { d.closes = now + WATCH; due(o, d.closes, 'demand.close', id); return; }
  if (looksInto(d, c)) went(d, c, o);
  home(d, c, o);
  unpeg(d, c);
  if (d.state === 'went') { d.state = 'past'; return; }
  d.state = d.state === 'open' ? 'past' : 'sent';
  if (isNight(d) && d.state === 'past') goesOn(d, c, o);
  due(o, now + c.tune('demand.word') * DAY, 'demand.charge', id);
}
/** Whoever stood in the yard goes home again. */
function home(d: Demand, c: C, o: Out): void {
  c.mine.waiting = c.mine.waiting.filter((x) => x.about !== d.id);
  const { who } = d, there = who && c.s.slices.court.people[who]?.home;
  if (!who || !there || !alive(who, c.s) || theirs(who, c) || c.s.slices.time.bodies[who]?.doing || whereIs(who, c.s) === base(there) || whereIs(who, c.s) !== seatOfLeader(c)) return;
  o.acts.push(act({ by: who, verb: 'go', at: base(there), venue: 'road', about: base(there), cause: [d.id] }));
}

/** Three days later a word from the leader no longer counts. */
export function charge(id: FactId, c: C, o: Out): void {
  const d = c.mine.demands.find((x) => x.id === id);
  if (!d || d.state === 'went') return;
  const { sent, word, toldWhy } = done(d, c), nobody = !sent && !word, waits = d.who && alive(d.who, c.s) ? d.who : null;
  d.state = 'past';
  const keeper = c.mine.held.find((h) => h.news === d.id)?.by;
  const n = fact(o, c, 'unattended', {
    where: d.at, by: boss(c), who: [...(waits ? [waits] : []), ...(keeper ? [keeper] : [])], data: { demand: d.id, waited: d.closes - d.opens, sent, word, toldWhy },
    charges: waits ? [{ fn: 'T', size: 2, sign: 1, mode: 'asked', on: [waits], act: 'kept_waiting', ...(nobody ? { harm: true as const } : {}) }] : [],
    cause: [d.id], seenBy: waits ? [waits] : present(d.at, c).slice(0, 3),
  });
  void n;
  const x = d.from ? c.mine.open[d.from] : undefined;
  if (x) result(x, 'no', null, c, o);
}
/** Half a year is enough for the rhythm and for the back of the cloth. */
export function forget(c: C): void { const old = c.s.slices.time.now - 180 * DAY; c.mine.demands = c.mine.demands.filter((d) => d.closes > old || isOpen(d)); }
