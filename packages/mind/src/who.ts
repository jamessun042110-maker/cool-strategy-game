/** Looking people up: their code, their state, what they hold about somebody, and how near two of them are. */
import type {
  Act, Band, Card, Code, Fact, FactId, Fn, Inner, Int, Letter, Minute, PersonId, Place, PlaceId, Post, PowerId, Ref, Slices, Stance, State, Venue,
} from '@holds/contracts';
import { fresh, parse, placeOf, type Psyche } from './shs/rules.ts';

export const DAY = 1440, MONTH = 43200, QUARTER = 90 * DAY, YEAR = 518400;
/** What is said within four hours is said in one sitting. */
export const SITTING = 4 * 60;
export type S = Readonly<State>;

export const clamp = (x: Int, low: Int, high: Int): Int => Math.max(low, Math.min(high, x));
export const some = <X>(x: X | null | undefined): x is X => x !== null && x !== undefined;
export const isPerson = (r: Ref | null | undefined): r is PersonId => !!r && r.startsWith('p:');
export const isPlace = (r: Ref | null | undefined): r is PlaceId => !!r && r.startsWith('l:');
export const isFact = (r: unknown): r is FactId => typeof r === 'string' && r.startsWith('f:');
/** "l:two-ovens/gate" lies in "l:two-ovens". */
export const placeIn = (at: PlaceId): PlaceId => at.split('/')[0] as PlaceId;
export const within = (inner: Ref, outer: Ref): boolean => inner === outer || inner.startsWith(`${outer}/`);

// ------------------------------------------------------------------ one person

/** Remembers what parse() gives, and nothing else. */
const parsed = new Map<Code, Psyche>();
export function read(code: Code): Psyche {
  let c = parsed.get(code);
  if (!c) parsed.set(code, c = parse(code));
  return c;
}
/** A function and where it stands in somebody: "T5". Lines are found by it. */
export const seat = (c: Pick<Psyche, 'type'>, fn: Fn): string => fn + placeOf(c.type, fn);
export const write = (c: Pick<Psyche, 'type' | 'order' | 'accent'>): Code => `${c.type}-${c.order.join('')}${c.accent ? `-${c.accent}` : ''}`;
/** Null for the leader, and for somebody nobody has dealt. */
export function codeOf(who: PersonId, s: S): Psyche | null {
  const { code = null } = s.slices.court.people[who] ?? {};
  return code ? read(code) : null;
}
export const ageOf = (who: PersonId, s: S): Int => Math.floor((s.slices.time.now - (s.slices.court.people[who]?.born ?? -40 * YEAR)) / YEAR);
/** Under sixteen the second letter is silent, and the first speaks at every distance. */
export const early = (c: Psyche): Psyche => ({ ...c, order: [c.order[0], c.order[0], c.order[0], c.order[0]] });
/** The code as it can be heard: that of a child speaks with one letter. */
export function voiceOf(who: PersonId, s: S): Psyche | null {
  const c = codeOf(who, s);
  return c && ageOf(who, s) < 16 ? early(c) : c;
}
export const innerOf = (who: PersonId, s: S): Inner => s.slices.mind.inner[who] ?? fresh();
export const letterOf = (who: PersonId, s: S): Letter | null => codeOf(who, s)?.order[0] ?? null;
export const leaderOf = (s: S): PersonId => s.slices.court.leader;
/** Somebody without a card wants, fears and refuses nothing we know of. */
const nobody: Card = {
  want: { that: 'gets', who: 't:rest', what: null }, settlesFor: { that: 'gets', who: 't:rest', what: null }, fear: { that: 'loses', who: 't:rest', what: null },
  line: { that: 'loses', who: 't:rest', what: null }, protects: null, believesWrongly: null, elsewhere: [], ownDate: null, talksTo: [], trusts: [],
  caresFor: [], watches: [], rolls: { pro: 0, con: 0, silence: 0 }, goodLeader: 0, cannotRespect: 0,
};
export const cardOf = (who: PersonId, s: S): Card => s.slices.mind.cards[who] ?? nobody;

const none = (): Record<Fn, Int> => ({ F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 });
export const stranger = (about: PersonId): Stance => ({
  about, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], picture: { far: none(), near: none() }, pleased: {},
});
export const stanceOf = (who: PersonId, about: PersonId, s: S): Stance => s.slices.mind.stances[who]?.find((x) => x.about === about) ?? stranger(about);
export const openInjury = (x: Stance): FactId | null => x.injuries.find((i) => !i.repairedBy)?.fact ?? null;
export const thinksWell = (x: Stance): -1 | 0 | 1 => (x.sentence.line.endsWith('.good') ? 1 : x.sentence.line.endsWith('.bad') ? -1 : 0);

// ------------------------------------------------------------------ where people stand

export const homeOf = (who: PersonId, s: S): PlaceId | null => s.slices.court.people[who]?.home ?? null;
export function whereIs(who: PersonId, s: S): PlaceId | null {
  const at = s.slices.time.bodies[who]?.at;
  return typeof at === 'string' ? at : at ? null : homeOf(who, s);
}
export const placeAt = (at: PlaceId | null, s: S): Place | null => (at ? s.slices.land.places[placeIn(at)] ?? null : null);
export const postsOf = (who: PersonId, s: S): Post[] => {
  const out: Post[] = [];
  for (const id in s.slices.court.posts) { const p = s.slices.court.posts[id as Post['id']]!; if (p.who === who) out.push(p); }
  return out;
};
export const bandsOf = (who: PersonId, s: S): Band[] => {
  const out: Band[] = [];
  for (const id in s.slices.war.bands) { const b = s.slices.war.bands[id as Band['id']]!; if (b.captain === who) out.push(b); }
  return out;
};
export const holds = (who: PersonId, s: S): Place[] => {
  const out: Place[] = [];
  for (const id in s.slices.land.places) { const p = s.slices.land.places[id as PlaceId]!; if (p.holder === who) out.push(p); }
  return out;
};
/** The power somebody heads, else the one they serve, else the one their home answers to. */
export function powerOf(who: PersonId, s: S): PowerId | null {
  const powers = s.slices.rivals.powers;
  for (const id in powers) if (powers[id as PowerId]!.head === who) return id as PowerId;
  return bandsOf(who, s)[0]?.of ?? postsOf(who, s)[0]?.of ?? placeAt(homeOf(who, s), s)?.answersTo ?? null;
}
/** Whether somebody eats at this person's table or holds a post they gave. */
export function serves(who: PersonId, whom: PersonId, s: S): boolean {
  if (who === whom) return false;
  if (whom === leaderOf(s) && (s.slices.court.seats.includes(who) || s.slices.court.doorkeeper === who)) return true;
  const own = powerOf(whom, s);
  return postsOf(who, s).some((p) => p.givenBy === whom || (own !== null && p.of === own)) || bandsOf(who, s).some((b) => own !== null && b.of === own);
}

// ------------------------------------------------------------------ two people

export const pairKey = (a: PersonId, b: PersonId): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const pairOf = (a: PersonId, b: PersonId, s: S): Slices['mind']['pairs'][string] | null => s.slices.mind.pairs[pairKey(a, b)] ?? null;
const wholeMonths = (s: S, since: Minute): Int => Math.floor((s.slices.time.now - since) / MONTH);
/** For how many months the two have had to do with each other. */
export const monthsOf = (a: PersonId, b: PersonId, s: S): Int => {
  const pair = pairOf(a, b, s);
  return pair ? Math.max(0, wholeMonths(s, pair.since)) : 0;
};
export const isKin = (a: PersonId, b: PersonId, s: S): boolean =>
  !!s.slices.court.people[a]?.kin.some((k) => k.who === b) || !!s.slices.court.people[b]?.kin.some((k) => k.who === a);

/** The facts that name both, the newest first. */
export function* between(a: PersonId, b: PersonId, s: S): Generator<Fact> {
  const mine = s.about[a] ?? [], yours = s.about[b] ?? [], [list, other] = mine.length <= yours.length ? [mine, b] : [yours, a];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (f && (f.by === other || f.who.includes(other))) yield f;
  }
}
/** An evening belongs to whoever was asked first. Those beside them were only company. */
export const eveningOf = (a: PersonId, b: PersonId, f: Fact, s: S): boolean => {
  if (f.kind !== 'met' || !f.act || !isPrivate(f.act.venue)) return false;
  const [first] = f.act.to, theirs = (first === a && f.act.by === b) || (first === b && f.act.by === a);
  return theirs && (f.data?.evening ?? !spentBefore(f, s));
};
/** One evening in seven days is the leader's own. Where nothing says whether this was it, whoever they had met in the week before has had it. */
function spentBefore(f: Fact, s: S): boolean {
  const you = leaderOf(s), mine = s.about[you] ?? [];
  if (f.by !== you) return false;
  for (let i = mine.length - 1; i >= 0; i--) {
    const x = s.facts[mine[i]!];
    if (!x || x.at >= f.at) continue;
    if (f.at - x.at >= 7 * DAY) return false;
    if (x.kind === 'met' && x.by === you && x.act && isPrivate(x.act.venue)) return true;
  }
  return false;
}
/** Kin, two evenings together, a hardship shared, or a quarter of a year under one roof. It does not fade. */
export function near(a: PersonId, b: PersonId, s: S): boolean {
  if (isKin(a, b, s)) return true;
  const pair = pairOf(a, b, s), now = s.slices.time.now;
  if (pair?.hardship) return true;
  const home = homeOf(a, s);
  if (pair && home && home.includes('/') && home === homeOf(b, s) && now - pair.since >= QUARTER) return true;
  let met = 0;
  for (const f of between(a, b, s)) {
    if (f.at < now && eveningOf(a, b, f, s) && ++met >= 2) return true;
  }
  return false;
}
/** Whoever holds a place that answers to this person, or speaks for one. */
export function reports(who: PersonId, to: PersonId, s: S): boolean {
  const own = Object.values(s.slices.rivals.powers).find((p) => p.head === to)?.id;
  return Object.values(s.slices.land.places).some((p) => (p.holder === who || p.voice === who) && (p.holder === to || (!!own && p.answersTo === own)));
}
/** They want an evening of the leader's, and have had none for sixty days, at a table or on a road: then they no longer come by themselves. */
export function distant(who: PersonId, s: S): boolean {
  const you = leaderOf(s), now = s.slices.time.now, since = now - 60 * DAY, { seats, people } = s.slices.court;
  // `as` says what the named person is to the owner of the list, so a child of yours has you down as a parent.
  const wants = seats.includes(who) || !!people[who]?.kin.some((k) => k.who === you && k.as !== 'child' && k.as !== 'sibling') || reports(who, you, s);
  if (!wants || (pairOf(who, you, s)?.since ?? now) > since) return false;
  for (const f of between(who, you, s)) {
    if (f.at < since) break;
    if (eveningOf(who, you, f, s)) return false;
  }
  return true;
}
/** When somebody of theirs died, if they have heard it within so many days. */
export function mourns(who: PersonId, s: S, days: Int = 7): Minute | null {
  const heard = s.slices.court.heard[who] ?? [], now = s.slices.time.now, loved = cardOf(who, s).caresFor;
  for (let i = heard.length - 1; i >= 0 && now - heard[i]!.at < days * DAY; i--) {
    const f = s.facts[heard[i]!.fact];
    if (f?.kind === 'person.died' && f.who.some((x) => isKin(who, x, s) || loved.includes(x))) return heard[i]!.at;
  }
  return null;
}
export const isPrivate = (venue: Venue): boolean => venue === 'table' || venue === 'road';
/** In a private talk with the leader: the second breath, or the leader has given a straight answer to what they asked. */
export function turned(who: PersonId, s: S): boolean {
  const m = s.slices.affairs.meeting;
  if (!m || !m.who.includes(who) || !isPrivate(m.venue)) return false;
  if (m.breath >= 2) return true;
  let asked = false;
  for (const id of m.said) {
    const f = s.facts[id];
    if (f?.by === who && f.act?.verb === 'ask') asked = true;
    else if (asked && f?.by === leaderOf(s) && f.act && ANSWERS.has(f.act.verb)) return true;
  }
  return false;
}
const ANSWERS = new Set<Act['verb']>(['tell', 'show', 'promise', 'swear', 'offer', 'order', 'appoint', 'share', 'yield', 'refuse']);
/** The room is `venue`. What answers is a layer, and that hangs on how near the two are. */
export function distance(who: PersonId, other: PersonId, venue: Venue, s: S): Venue {
  if (!isPrivate(venue) || near(who, other, s)) return venue;
  return (other === leaderOf(s) || who === leaderOf(s)) && turned(who === leaderOf(s) ? other : who, s) ? venue : 'hall';
}
/** What a fact is, for the dice. Its number shifts with everything else that happens, and then a choice seems to matter that did not. */
export const marks = (f: Fact | undefined): string[] => (f ? [f.kind, f.by ?? '', f.where ?? '', String(f.at)] : []);
