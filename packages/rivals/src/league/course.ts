/** What becomes of a league: envoys are seen, the answers come in, members think again, and one day it is over, for one of five reasons. */
import type { Act, Band, Due, Fact, FactId, FactKind, Goal, Json, Minute, NewFact, PersonId, PlaceId, PowerId, Reason, VowId } from '@holds/contracts';
import { base, DAY, due, goal, join, MONTH, nothing, sentence, turnNow, type C, type Out } from '../half.ts';
import { convene, haggle } from './convene.ts';
import { bowed } from './lesser.ts';
import { everybody, isPeace, leagueFact, leagues, madeBy, pacts, price, shareOf, type League, type Pact } from './pacts.ts';
import { alive, because, knows, lately, made, may, NUMBERS, openDays, powerOf, present, refusal, row, rules, turned, YES, type Ended } from './words.ts';

interface Of { by: PersonId; against: PowerId }
const find = (c: C, x: Of): League | undefined => leagues(c).find((l) => l.convener === x.by && l.against === x.against);
const as = <T>(d: Json): T => d as unknown as T;
const json = (x: object): Json => x as unknown as Json;
type State = 'kept' | 'broken' | 'released';
/** `by` is whoever left, or did not hand over what was promised. */
/** Court closes this vow in the same minute. */
export const ends = (c: C, vow: VowId, state: State, cause: FactId[], by: PersonId | null = null): Due => ({ at: c.s.slices.time.now, to: 'court', what: 'vow.ends', data: { vow, state, cause, by } });

// ------------------------------------------------------------------ on the calendar

export function onDue(d: Due, c: C): Out {
  switch (d.what) {
    case 'league.seen': return seen(as(d.data), c);
    case 'league.gather': return gather(as(d.data), c);
    case 'league.look': return look(as<{ league: FactId }>(d.data).league, c);
    case 'league.over': return isOver(as<{ league: FactId; cause: FactId }>(d.data), c);
    case 'league.leave': {
      const { vow, who, cause } = as<Leaving>(d.data), p = pacts(c).find((x) => x.vow === vow);
      if (p && c.s.slices.war.taken[who]) return { ...nothing(c), dues: [due('league.leave', c.s.slices.time.now + 5 * DAY, d.data)] };
      return p && alive(c, who) ? leave(c, p, who, cause) : nothing(c);
    }
    case 'league.pay': return pay(as<{ vow: VowId }>(d.data).vow, c);
    case 'league.price': {
      const { answer, left } = as<{ answer: FactId; left: number }>(d.data), f = c.s.facts[answer], me = f?.act ? powerOf(c, f.act.by) : null;
      return f?.kind === 'answered' && me ? haggle(c, me, f, left) : nothing(c);
    }
    case 'league.rest': return { ...nothing(c), dues: rest(c, as<{ league: FactId }>(d.data).league, null) };
    default: return nothing(c);
  }
}

/** Two or three riders on the same road within some days: whoever lives there puts it together. */
function seen(x: Of, c: C): Out {
  const asked = [...lately(c, x.by, c.s.slices.time.now - 10 * DAY)].filter((f) => isOffer(f) && f.by === x.by && f.act!.about === x.against), at = powerOf(c, x.by)?.seat;
  return asked.length < 2 || !at ? nothing(c) : { ...nothing(c), facts: [sign(c, 'sign.league.envoys', at, asked.map((f) => f.id), x.by)] };
}
const sign = (c: C, line: string, at: PlaceId, cause: FactId[], not: PersonId): NewFact<'sign'> =>
  ({ kind: 'sign', at: c.s.slices.time.now, where: at, by: null, who: [], act: null, data: { line }, charges: [], cause, seenBy: present(c, at).filter((p) => p !== not) });

/** The first yes came ten days ago. Whoever the convener has heard from by now is in it, and from here on people speak of a league. */
function gather(x: Of, c: C): Out {
  const l = find(c, x), { now } = c.s.slices.time;
  if (!l || l.made) return nothing(c);
  const again = { ...nothing(c), dues: [due('league.gather', now + 5 * DAY, json(x))] };
  if (c.s.slices.war.taken[x.by]) return again;
  // Nothing is left to be done, or there is nobody to do it for. Then the promises lapse without a word.
  if (!rules(c, x.by) || bowed(c, x.by, [x.against], l.since) || bows(c, l) || isMet(c, l) || now >= l.until) return { ...nothing(c), dues: l.members.map((m) => ends(c, m.vow, 'released', [])) };
  const out = lapsed(c, l, []), there = l.members.filter((m) => !out.some((d) => (d.data as { vow: VowId }).vow === m.vow)).flatMap((m) => { const f = madeBy(c, m); return f && knows(c, x.by, f) ? [{ m, f }] : []; });
  if (there.length === 0) return { ...again, dues: [...out, ...again.dues] };
  const seat = powerOf(c, x.by)!.seat, lead = there.some(({ m }) => m.with === l.leads) ? l.leads : x.by;
  return {
    ...nothing(c),
    // What each was promised stays between the two of them, so no act stands here.
    facts: [made('league.made', { against: l.against, vows: there.map(({ m }) => m.vow), leads: lead, until: l.until }, {
      at: now, where: seat, by: x.by, who: there.map(({ m }) => m.with), cause: there.map(({ f }) => f.id), because: [why(c, there[0]!.m.act)], seenBy: [...new Set([x.by, ...present(c, seat)])],
    })],
    dues: out,
  };
}
/** What the convener would say if somebody asked why: the newest thing the enemy did that moved them to it. */
const why = (c: C, act: Act): Reason => because('fear', 3, act.cause?.find((id) => c.s.facts[id]) ?? null);

// ------------------------------------------------------------------ every month

function look(id: FactId, c: C): Out {
  const f = c.s.facts[id], data = row(f, 'league.made'), { now } = c.s.slices.time;
  if (!f?.by || !data || leagueFact(c, f.by, data.against) !== id) return nothing(c);
  const how = ending(c, f);
  if (how) return end(c, id, how, null);
  const l = find(c, { by: f.by, against: data.against })!, out = { ...nothing(c), dues: [due('league.look', now + MONTH, { league: id }), ...lapsed(c, l, [])] };
  return join(c, [out, handsOver(c, l), Math.floor((now - f.at) / MONTH) % 3 === 0 ? thinkAgain(c, l) : undefined]);
}
/** The prize is won, and one of them sits on what another was to have. They are asked for it in their own mind, and most who can let go of it do. */
function handsOver(c: C, l: League): Out {
  const out = nothing(c), all = everybody(l);
  if (!isMet(c, l)) return out;
  for (const x of parts(c, l)) {
    const has = owed(c, l.against, all, x, l.since);
    if (!has || has === 'foe' || !alive(c, has) || !alive(c, x.who)) continue;
    // Nobody decides for the player, and nobody hands over what they do not know was promised. Whoever was to have it writes to them, once.
    const act = has === c.s.slices.court.leader || !canKnow(c, has, x, l.convener, l.made) ? asksFor(c, has, x, l) : letsGo(c, has, x);
    if (act) out.acts.push(act);
  }
  return out;
}
const wish = (x: Part): Goal => goal('gets', x.who, x.at);
/** The same goal, if the form has it, and otherwise the place alone. */
const within = (list: readonly Goal[] | undefined, x: Part): Goal[] => (list?.some((g) => g.that === 'gets' && g.who === x.who && g.what === x.at) ? [wish(x)] : []);
function asksFor(c: C, has: PersonId, x: Part, l: League): Act | null {
  if (x.who === c.s.slices.court.leader || wasAsked(c, has, x, l.since)) return null;
  const v = c.view(x.who), f = may(v, 'ask', 'table', has, x.at) ?? may(v, 'ask', 'letter', has, x.at);
  // They may not have heard yet who sits there.
  if (!f || v.places.find((p) => p.id === x.at)?.whose.value !== powerOf(c, has)!.id) return null;
  return { by: x.who, verb: 'ask', to: [has], venue: f.venue, at: f.at, before: [], about: x.at, say: null, give: [], want: within(f.goals?.want, x), until: null, cause: [x.cause] };
}
function letsGo(c: C, has: PersonId, x: Part): Act | null {
  const v = c.view(has), f = may(v, 'yield', 'table', x.who, x.at) ?? may(v, 'yield', 'letter', x.who, x.at);
  if (!f || !YES.includes(c.ask.mind.decide(has, { by: x.who, verb: 'ask', to: [has], venue: f.venue, at: f.at, before: [], about: x.at, say: null, give: [], want: [wish(x)], until: null, cause: [x.cause] }, c.s).does)) return null;
  return { by: has, verb: 'yield', to: [x.who], venue: f.venue, at: f.at, before: [], about: x.at, say: null, give: within(f.goals?.give, x), want: [], until: null, cause: [x.cause] };
}
const wasAsked = (c: C, who: PersonId, x: Part, since: Minute): boolean => [...lately(c, who, since)].some((f) => f.kind === 'asked' && f.by === x.who && f.act?.verb === 'ask' && f.act.about === x.at && f.act.to.includes(who));
/** Something has happened that may have ended it. Several dues can come in one minute, and only the first finds it still open. */
function isOver(x: { league: FactId; cause: FactId }, c: C): Out {
  const f = c.s.facts[x.league], data = row(f, 'league.made');
  if (!f?.by || !data || leagueFact(c, f.by, data.against) !== x.league) return nothing(c);
  const how = ending(c, f), l = find(c, { by: f.by, against: data.against });
  return how ? end(c, x.league, how, x.cause) : { ...nothing(c), dues: l ? lapsed(c, l, [x.cause]) : [] };
}
/** Whether it is over, and why. */
function ending(c: C, f: Fact): Ended | null {
  const data = row(f, 'league.made')!, by = f.by!, { now } = c.s.slices.time, l = find(c, { by, against: data.against }), { vows } = c.s.slices.court;
  // A commander who left has given the command back. One who died has not.
  const gaveIn = (v: VowId): boolean => [...lately(c, data.leads, f.at)].some((e) => e.kind === 'vow.released' && e.data.vow === v && e.cause.some((id) => c.s.facts[id]?.kind === 'yielded'));
  const left = data.vows.some((v) => vows[v]?.to.includes(data.leads) && (vows[v].state === 'broken' || gaveIn(v)));
  if (!rules(c, by) || bowed(c, by, [data.against], l?.since ?? f.at) || (!left && !rules(c, data.leads))) return 'leader-gone';
  if (!l) return 'split';
  if (bows(c, l)) return 'aim-met';
  const open = parts(c, l).map((x) => ({ x, has: owed(c, l.against, everybody(l), x, l.since) })), sits = open.filter((y) => y.has !== null && y.has !== 'foe'), idle = l.aim === 'take' && openDays(Math.max(f.at, lastStir(c, l)), now) >= NUMBERS.idleDays;
  if (isMet(c, l)) {
    // Whoever sits on what another was to have gets their sixty days from when it last changed hands, whatever the day.
    if (sits.length > 0 && now < Math.max(...[l.place, ...sits.map((y) => y.x.at)].map((at) => lastTurn(c, at, l.since))) + NUMBERS.sharesDays * DAY) return null;
    return open.some((y) => y.has === 'foe') && now < l.until && !idle ? null : 'aim-met';
  }
  return now >= l.until ? 'date' : idle ? 'idle' : null;
}
const holds = (c: C, at: PlaceId): PowerId | null => c.s.slices.land.places[at]?.answersTo ?? null;
/** The enemy has lost what the league was for, or everything. A seat that waits for an heir is no victory. */
export function isMet(c: C, l: League): boolean {
  if (!Object.values(c.s.slices.land.places).some((p) => p.answersTo === l.against)) return true;
  return l.aim === 'take' && l.place !== null && holds(c, l.place) !== l.against;
}
/** The enemy has given in to one of them. */
const bows = (c: C, l: League): boolean => bowed(c, c.mine.powers[l.against]?.head ?? null, everybody(l).map((x) => powerOf(c, x)?.id), l.since);
/** What each was to have in the end: the members what they were offered, and whoever called them together the prize itself. */
interface Part { who: PersonId; at: PlaceId; cause: FactId }
const partOf = (c: C, p: Pact): Part[] => { const at = shareOf(p), made = madeBy(c, p); return at && made ? [{ who: p.with, at, cause: made.id }] : []; };
const goesFor = (a: Act): PlaceId | null => { const at = a.say?.aim === 'take' ? a.say.about ?? a.say.at : null; return at?.startsWith('l:') ? (at as PlaceId) : null; };
/** The prize, unless one of the members was promised it. */
const prizeOf = (p: Pact, cause: FactId, all: readonly Pick<Pact, 'act' | 'with'>[]): Part[] => { const at = goesFor(p.act); return at && !all.some((x) => shareOf(x) === at) ? [{ who: p.by, at, cause }] : []; };
const parts = (c: C, l: League): Part[] => [...l.members.flatMap((p) => partOf(c, p)), ...(l.made ? prizeOf(l.members[0]!, l.made, l.members) : [])];
/** Whether somebody may keep this place: it was promised to them, or they called a league for it themselves and promised it to nobody. A word that has ended since this league was made counts too, unless it was broken. */
function mayKeep(c: C, who: PersonId, foe: PowerId, at: PlaceId, since: Minute): boolean {
  const stood = Object.values(c.s.slices.court.vows).filter((v) => v.kind === 'treaty' && v.words.about === foe && (v.by === who || v.to[0] === who) && v.state !== 'broken' && (v.state === 'open' || [...lately(c, v.by, since)].some((f) => (f.kind === 'vow.kept' || f.kind === 'vow.released') && f.data.vow === v.id)));
  const gets = (v: typeof stood[number]): PlaceId | null => shareOf({ act: v.words, with: v.to[0]! }), mine = stood.filter((v) => v.by === who);
  return stood.some((v) => v.to[0] === who && gets(v) === at) || (mine.some((v) => goesFor(v.words) === at) && !mine.some((v) => gets(v) === at));
}
/** Who stands between somebody and what they were to have: the enemy still, or somebody who sat in the league with them. */
function owed(c: C, foe: PowerId, all: readonly PersonId[], { who, at }: Part, since: Minute): 'foe' | PersonId | null {
  const now = holds(c, at);
  if (!now || now === powerOf(c, who)?.id) return null;
  if (now === foe) return 'foe';
  const has = all.find((x) => powerOf(c, x)?.id === now);
  return has && !mayKeep(c, has, foe, at, since) ? has : null;
}
const lastTurn = (c: C, at: PlaceId | null, since: Minute): Minute => { for (const f of at ? lately(c, at, since) : []) if (turned(f)) return f.at; return since; };
/** Nobody can be asked for what a promise says that they have never heard of. The prize stood in every letter. */
const canKnow = (c: C, has: PersonId, x: Part, by: PersonId, league: FactId | null): boolean => x.cause === league || has === by || knows(c, has, c.s.facts[x.cause]!) || wasAsked(c, has, x, c.s.facts[x.cause]!.at);
/** Members who rule nothing any more or have come under the enemy cannot keep their word. */
const lapsed = (c: C, l: League, cause: FactId[]): Due[] => l.members.filter((m) => !c.s.slices.war.taken[m.with] && (!rules(c, m.with) || bowed(c, m.with, [l.against], madeBy(c, m)?.at ?? l.since))).map((m) => ends(c, m.vow, 'released', cause));

const STIRS: readonly FactKind[] = ['band.arrived', 'raid.done', 'siege.set', 'gate.opened', 'field.won', 'field.lost', 'place.burned', 'place.left', 'place.joined'];
/** When one of them last did something against the enemy: called for it, or stood where the enemy is or was. */
function lastStir(c: C, l: League): Minute {
  let last = l.since;
  const all = everybody(l), ids: (string | null | undefined)[] = all.flatMap((x) => powerOf(c, x)?.id ?? []);
  const theirs = new Set(Object.values(c.s.slices.land.places).filter((p) => p.answersTo === l.against).map((p) => p.id));
  for (const at of [l.place, ...l.members.map(shareOf)]) if (at) theirs.add(at);
  // Whoever lies before a town or stands in the enemy's country is not idle, however long it takes.
  const { bands, sieges } = c.s.slices.war, lies = (at: Band['at']): boolean => typeof at === 'string' && holds(c, base(at)) === l.against;
  if (sieges.some((x) => ids.includes(x.by) && lies(x.at)) || Object.values(bands).some((b) => ids.includes(b.of) && lies(b.at))) return c.s.slices.time.now;
  for (const x of all) for (const f of lately(c, x, last + 1)) {
    const goal = f.kind === 'war.called' && f.by === x ? f.act?.say?.at ?? f.act?.say?.about : null;
    if (goal === l.against || (goal?.startsWith('l:') && theirs.has(base(goal as PlaceId)))) { last = f.at; break; }
  }
  for (const at of theirs) for (const f of lately(c, at, last + 1)) {
    if (!STIRS.includes(f.kind)) continue;
    const captain = f.by && Object.values(bands).find((b) => b.captain === f.by)?.of;
    if ([...Object.values(f.data ?? {}), captain, f.by && powerOf(c, f.by)?.id].some((x) => typeof x === 'string' && ids.includes(x))) { last = f.at; break; }
  }
  return last;
}

/** Each season the members ask themselves whether they would still say yes. Whoever would not writes and says so. */
function thinkAgain(c: C, l: League): Out {
  const parts: Out[] = [];
  for (const p of l.members) {
    if (p.with === c.s.slices.court.leader || !alive(c, p.with)) continue;
    // Nobody marches for silver that never came.
    if (inVain(c, p)) { parts.push(leave(c, p, p.with, [madeBy(c, p)!.id])); continue; }
    const now = c.ask.mind.decide(p.with, p.act, c.s);
    if (now.does === 'refuses' || now.does === 'leaves') parts.push(leave(c, p, p.with, now.because.flatMap((r) => r.fact ?? [])));
  }
  return join(c, parts);
}
/** What was promised for coming is sent as soon as they hear of the yes. The player sends theirs, or does not. */
function pay(vow: VowId, c: C): Out {
  const p = pacts(c).find((x) => x.vow === vow), due_ = p ? price(c, p) : [];
  if (!p || due_.length === 0 || p.by === c.s.slices.court.leader) return nothing(c);
  const yes = madeBy(c, p)!, knew = knows(c, p.by, yes), again = { ...nothing(c), dues: [due('league.pay', c.s.slices.time.now + (knew ? 10 : 1) * DAY, { vow })] };
  // Whoever is a prisoner sends it when they are let go.
  if (!knew || !alive(c, p.by)) return again;
  const v = c.view(p.by);
  const f = may(v, 'share', 'letter', p.with, null) ?? may(v, 'share', 'table', p.with, null);
  return f ? { ...again, acts: [{ by: p.by, verb: 'share', to: [p.with], venue: f.venue, at: f.at, before: [], about: null, say: null, give: due_, want: [], until: null, cause: [yes.id] }] } : again;
}
/** They were promised goods for coming and have waited long enough. The word was broken by whoever did not send them. */
const inVain = (c: C, p: Pact): boolean => (madeBy(c, p)?.at ?? c.s.slices.time.now) < c.s.slices.time.now - NUMBERS.sharesDays * DAY && price(c, p).length > 0;
interface Leaving { vow: VowId; who: PersonId; cause: FactId[] }
/** Leaving is said to somebody's face or written to them, like everything else. Whoever is on the road or has no rider left does it as soon as they can. */
function leave(c: C, p: Pact, who: PersonId, cause: FactId[]): Out {
  if (who === c.s.slices.court.leader) return nothing(c);
  const act = refusal(c.view(who), who, who === p.by ? p.with : p.by, p.about, cause);
  return act ? { ...nothing(c), acts: [act] } : { ...nothing(c), dues: [due('league.leave', c.s.slices.time.now + DAY, json({ vow: p.vow, who, cause } satisfies Leaving))] };
}

// ------------------------------------------------------------------ what others do

const isOffer = (f: Fact): boolean => f.kind === 'asked' && f.act?.verb === 'offer' && (f.act.about?.startsWith('w:') ?? false);

export function onFact(f: Fact, c: C): Out {
  switch (f.kind) {
    case 'asked': return { ...nothing(c), facts: received(f, c) };
    case 'vow.made': return agreed(f, c);
    case 'said': return f.act?.verb === 'refuse' && f.by ? { ...nothing(c), dues: between(c, f.by, f.act.to, f.act.about).map((p) => ends(c, p.vow, 'broken', [f.id], inVain(c, p) ? p.by : f.by)) } : nothing(c);
    case 'answered': {
      // Somebody was offered something for breaking a treaty, and has taken it.
      const vow = f.act?.want.find((g) => g.that === 'breaks' && g.who === f.by)?.what, p = vow && f.by && YES.includes(f.data.does) ? pacts(c).find((x) => x.vow === vow && (x.by === f.by || x.with === f.by)) : null;
      return p ? leave(c, p, f.by!, [f.id]) : nothing(c);
    }
    case 'league.made': return { ...nothing(c), dues: [due('league.look', f.at + MONTH, { league: f.id }), due('league.look', row(f, 'league.made')!.until, { league: f.id })] };
    case 'vow.broken': case 'vow.released': case 'person.died': case 'person.taken': case 'place.left': case 'place.joined': case 'yielded': return touched(f, c);
    default: return nothing(c);
  }
}
/** A letter has come to a ruler. Whoever is there sees the horses, and the horses are from somewhere. */
function received(f: Fact, c: C): NewFact<'sign'>[] {
  const to = f.act?.to[0], home = to && powerOf(c, to), from = f.by && powerOf(c, f.by), at = to === c.s.slices.court.leader ? home?.seat : to && c.s.slices.time.bodies[to]?.at;
  if (!isOffer(f) || f.act!.venue !== 'letter' || !home || !from || f.act!.about === home.id || f.act!.about === from.id || typeof at !== 'string') return [];
  return [sign(c, 'sign.league.received', base(at), [f.id], to)];
}
/**
 * Two have given each other their word. Nobody can be sworn to somebody and to their enemy at once, so whatever stood against it before is broken by
 * whoever has just agreed. But a yes to an old letter does not undo what its writer has sworn since: then it is the letter that no longer counts.
 */
function agreed(f: Extract<Fact, { kind: 'vow.made' }>, c: C): Out {
  const all = pacts(c), p = all.find((x) => x.vow === f.data.vow);
  if (!p) return nothing(c);
  const dues: Due[] = [], peace = isPeace(c, p), foe = peace ? null : c.s.slices.rivals.powers[p.about]?.head, wrote = written(c, p, f);
  for (const x of all) {
    if (x.vow === p.vow) continue;
    const breaks = ([[p.by, p.with], [p.with, p.by]] as const).find(([me, other]) => (x.by === me || x.with === me) && ((!isPeace(c, x) && x.about === powerOf(c, other)?.id) || (foe && (x.by === foe || x.with === foe))))?.[0];
    if (breaks === p.by && (madeBy(c, x)?.at ?? 0) > wrote) return { ...nothing(c), dues: [ends(c, p.vow, 'released', [f.id])] };
    if (breaks) dues.push(ends(c, x.vow, 'broken', [f.id], breaks));
  }
  if (!peace && bowed(c, p.by, [p.about], wrote)) return { ...nothing(c), dues: [ends(c, p.vow, 'released', [f.id])] };
  if (!peace && price(c, p).length > 0) dues.push(due('league.pay', f.at, { vow: p.vow }));
  if (!peace) dues.push(due('league.gather', f.at + NUMBERS.gatherDays * DAY, json({ by: p.by, against: p.about } satisfies Of)));
  return { ...nothing(c), dues };
}
/** When the letter was written to which this is the yes. */
function written(c: C, p: Pact, yes: Fact): Minute {
  const f = [...lately(c, p.by, 0)].find((x) => x.at <= yes.at && isOffer(x) && x.act!.about === p.about && x.act!.to.includes(p.with)), to = powerOf(c, p.with)?.seat;
  const way = f?.act!.venue === 'letter' && to ? c.ask.land.travel(base(f.act!.at), to, 'rider', f.at, c.s) : null;
  return f ? f.at - (way?.minutes ?? 0) : yes.at;
}
const between = (c: C, a: PersonId, to: readonly PersonId[], about: string | null): Pact[] => pacts(c).filter((p) => p.about === about && ((p.by === a && to.includes(p.with)) || (p.with === a && to.includes(p.by))));

/** Which leagues this may have ended. They are looked at one after the other in the same minute, so none ends twice. */
function touched(f: Fact, c: C): Out {
  const vow = f.kind === 'vow.broken' || f.kind === 'vow.released' ? c.s.slices.court.vows[f.data.vow] : null, people = f.kind.startsWith('person.') ? f.who : f.kind === 'yielded' && f.by ? [f.by] : [];
  const place = turned(f), foes = f.kind === 'yielded' && f.by ? [powerOf(c, f.by)?.id] : place ? [place.from, place.to] : vow?.kind === 'treaty' ? [vow.words.about as PowerId] : [], out = new Set<FactId>();
  const open = (id: FactId): void => { const x = c.s.facts[id], data = row(x, 'league.made'); if (x?.by && data && leagueFact(c, x.by, data.against) === id) out.add(id); };
  for (const x of [...foes, ...people]) for (const id of x ? c.s.about[x] ?? [] : []) if (c.s.facts[id]?.kind === 'league.made') open(id);
  // A place lost can also have been the last one of somebody who sits in one.
  const loser = place?.from ? c.s.slices.rivals.powers[place.from]?.head : null;
  for (const id of loser ? c.s.about[loser] ?? [] : []) if (c.s.facts[id]?.kind === 'league.made') open(id);
  return { ...nothing(c), dues: [...out].map((league) => due('league.over', f.at, { league, cause: f.id })) };
}

/** People speak of the end where it happened, and each member is free once they have heard of it. */
function end(c: C, id: FactId, how: Ended, cause: FactId | null): Out {
  const f = c.s.facts[id]!, { now } = c.s.slices.time, at = (cause && c.s.facts[cause]?.where) ?? powerOf(c, f.by!)?.seat ?? f.where, why = cause ? [cause] : [];
  // Whoever joined later is in it as much as the first ones.
  const late = pacts(c).filter((p) => p.by === f.by && p.about === row(f, 'league.made')!.against).map((p) => p.with);
  const kind = how === 'leader-gone' ? 'cannot' : how === 'split' ? 'broken-word' : how === 'aim-met' ? 'kept-word' : 'season';
  return {
    ...nothing(c),
    facts: [made('league.ended', { league: id, how }, { at: now, where: at, by: null, who: [...new Set([f.by!, ...f.who, ...late])], cause: [id, ...why], because: [because(kind, 1, cause ?? id)], seenBy: at ? present(c, base(at)) : [] })],
    dues: [due('league.rest', now + 2 * MONTH, { league: id })],
  };
}
/** The vows that a league leaves behind, all of them or those of one member. */
function rest(c: C, id: FactId, who: PersonId | null): Due[] {
  const f = c.s.facts[id], data = row(f, 'league.made'), over = f?.by ? [...lately(c, f.by, f.at)].find((x) => row(x, 'league.ended')?.league === id) : undefined, how = row(over, 'league.ended')?.how;
  if (!f?.by || !data || !over || leagueFact(c, f.by, data.against)) return [];
  const mine = pacts(c).filter((p) => p.by === f.by && p.about === data.against && (who === null || p.with === who));
  // Whoever left before the end had no more part in it.
  const left = (x: PersonId): boolean => { const list = [...lately(c, x, f.at)]; return list.slice(list.indexOf(over) + 1).some((e) => (e.kind === 'vow.broken' || e.kind === 'vow.released') && c.s.slices.court.vows[e.data.vow]?.to.includes(x) && c.s.slices.court.vows[e.data.vow]!.words.about === data.against); };
  const all = [f.by, ...over.who.filter((x) => x !== f.by && !left(x))];
  // Members hear of the end on different days, so the words of those who have heard already count too.
  const words = Object.values(c.s.slices.court.vows).flatMap((v) => (v.kind === 'treaty' && v.by === f.by && v.words.about === data.against && all.includes(v.to[0]!) && (data.vows.includes(v.id) || (madeBy(c, { vow: v.id, by: v.by })?.at ?? 0) >= f.at) ? [{ act: v.words, with: v.to[0]! }] : []));
  return mine.map((p) => {
    // Nobody breaks a word they could not know of, or as a prisoner.
    const could = (y: Part, x: PersonId): boolean => canKnow(c, x, y, f.by!, id) && !c.s.slices.war.taken[x] && ![...lately(c, x, lastTurn(c, y.at, f.at))].some((e) => e.kind === 'person.taken' && e.who.includes(x));
    const has = ([y]: Part[]): ReturnType<typeof owed> => { const x = y ? owed(c, data.against, all, y, f.at) : null; return y && x && x !== 'foe' && !could(y, x) ? 'foe' : x; }, share = has(partOf(c, p)), prize = has(prizeOf(p, id, words));
    // Whoever promised one place to two has broken the word they gave to the second.
    const at = shareOf(p), twice = at !== null && words.some((y) => y.with !== p.with && shareOf(y) === at && powerOf(c, y.with)?.id === holds(c, at));
    // Whoever kept what the other was to have has broken their word, and a member who kept the prize as much as a convener who kept a share.
    const x = price(c, p).length > 0 ? p.by : how !== 'aim-met' ? 'foe' : twice ? p.by : share && share !== 'foe' ? share : prize === p.with ? prize : share;
    return x === null ? ends(c, p.vow, 'kept', [over.id]) : x === 'foe' ? ends(c, p.vow, 'released', [over.id]) : ends(c, p.vow, 'broken', [over.id], x);
  });
}

// ------------------------------------------------------------------ what is heard

export function onNews(who: PersonId, f: Fact, c: C): Out {
  const { now } = c.s.slices.time, isLeader = who === c.s.slices.court.leader, me = powerOf(c, who);
  if (f.kind === 'league.ended') return f.who.includes(who) && me ? { ...nothing(c), dues: [...rest(c, f.data.league, who), ...(isLeader ? [] : [turnNow(now + DAY, me.id)])] } : nothing(c);
  // Prices are looked at one after the other, so that nobody promises the same silver twice in one minute.
  if (f.kind === 'answered') return me && !isLeader && f.act?.by === who && f.act.verb === 'offer' && f.data.does === 'asks-for' ? { ...nothing(c), dues: [due('league.price', now, { answer: f.id, left: 10 })] } : nothing(c);
  // Whoever follows a member is asked again. Nobody inherits a promise.
  if (f.kind !== 'ruler.named' || isLeader || !me || !f.data.after) return nothing(c);
  return join(c, leagues(c).filter((l) => l.convener === who && l.made && sat(c, l, f.data.after!)).map((l) => convene(c, me, sentence({ aim: 'bring', about: l.against }))));
}
/** Somebody sat in this league until they died, from the first day or later. */
function sat(c: C, l: League, who: PersonId): boolean {
  const made = c.s.facts[l.made!]!, first = row(made, 'league.made')!.vows;
  return Object.values(c.s.slices.court.vows).some((v) => v.kind === 'treaty' && v.by === l.convener && v.words.about === l.against && v.to.includes(who) && v.state === 'released' && (first.includes(v.id) || (madeBy(c, { vow: v.id, by: v.by })?.at ?? 0) >= made.at));
}
