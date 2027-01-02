/**
 * What somebody does when nobody asked them for anything. The function an act speaks through decides what each of them reaches for: what is strained in
 * them, then their tool, then what they lead with, and never their brake. The first letter decides in which manner they do it.
 */
import type { Act, Aim, Band, Because, Fact, FactId, Fn, Goal, Int, Kit, PersonId, Place, PlaceId, Ref, Sentence } from '@holds/contracts';
import { fit, leans, type Psyche, placeOf } from '../shs/rules.ts';
import {
  bandsOf, cardOf, codeOf, DAY, holds, homeOf, innerOf, isKin, isPerson, isPlace, leaderOf, placeAt, placeIn, postsOf, type S, SITTING, whereIs, within, YEAR,
} from '../who.ts';
import { AIM, charge, louder } from './charge.ts';
import { couldGive, effects, flip, nearer, outcome } from './goals.ts';
import { because, reason } from './reasons.ts';
import { jobOf, relation } from '../between/contact.ts';
import { inHand, jobOf as jobInHand, temptation } from './fill.ts';
import { beside, colleagues, rubs } from '../between/seasons.ts';
import { after, moment } from './moments.ts';
import { honours, impact } from './read.ts';

const REACH: Partial<Record<Int, Int>> = { 1: 1, 2: 2, 7: -3, 8: -1 };
/** Through which function an act speaks, whatever it is about. */
export function speaks(act: Act, s: S): Fn {
  if (act.say && ['go', 'order', 'send-rider', 'call'].includes(act.verb)) return AIM[act.say.aim][0][0];
  if (act.verb === 'see') return /\/(store|book|tablet)/.test(act.about ?? '') ? 'L' : 'R';
  if (act.verb === 'wait') return 'T';
  if (act.verb === 'offer') return 'I';
  if (act.verb === 'ask' && !act.say) return isPerson(act.about) ? 'R' : 'L';
  if (act.verb === 'tell') return act.before.length > 0 ? 'E' : 'T';
  const [first] = charge(act, s).filter((c) => c.on.length > 0).sort((a, b) => (louder(a, b) ? -1 : louder(b, a) ? 1 : 0));
  return first?.fn ?? 'E';
}
const weightOf = (act: Act, s: S): Int => charge(act, s).reduce((n, c) => n + c.size, 0);

interface Scored { act: Act; sum: Int; why: Because; helps: boolean }
function score(who: PersonId, c: Psyche, act: Act, s: S): Scored {
  const card = cardOf(who, s), fn = speaks(act, s), does = effects(act, s), wants = nearer(card.want, does), calms = nearer(flip(card.fear), does);
  const reach = c.accent === fn ? 3 : REACH[placeOf(c.type, fn)] ?? 0;
  const plain = reason(who, 'habit', reach, act.cause?.[0] ?? null, s);
  const why = because([...(wants ? [reason(who, 'want', 2, act.cause?.[0] ?? null, s)] : calms ? [reason(who, 'fear', 2, act.cause?.[0] ?? null, s)] : []), plain], plain);
  return { act, sum: reach + (wants || calms ? 2 : 0), why, helps: wants || calms };
}
/** The best of what could be done, and null if all of it goes against them and none of it helps. */
function choose(who: PersonId, c: Psyche, could: readonly Act[], s: S): { does: Act; because: Because } | null {
  const line = cardOf(who, s).line, all = could.filter((a) => !nearer(line, effects(a, s))).map((a) => score(who, c, a, s)), helping = all.filter((x) => x.helps);
  if (helping.length > 0) helping.reduce((a, b) => (weightOf(b.act, s) < weightOf(a.act, s) ? b : a)).sum += 1;
  const best = all.reduce<Scored | null>((a, b) => (a === null || b.sum > a.sum ? b : a), null);
  return best && (best.sum > -3 || best.helps) ? { does: best.act, because: best.why } : null;
}

/** What has moved somebody to do something, and what it is about. */
interface Stir { fact: FactId | null; about: Ref; kind: 'want' | 'fear' | 'loved' | 'honoured' | 'date' | 'load' | 'quarrel' | 'customer' }
const LATELY = 30 * DAY, REST = 120 * DAY;
/** What nobody has to be told: it follows from something else, or it is the weather of every day. */
const DULL = new Set<Fact['kind']>(['set-out', 'came', 'answered', 'order.done', 'wake', 'met', 'told', 'held', 'waited', 'sign', 'cannot']);
/** `days`: how far back they look, which is as long as nobody has asked them. */
export function stirred(who: PersonId, s: S, days: Int = LATELY): Stir | null {
  // What their customer begins before their eyes they take up at once, whatever they did last week.
  const latest = s.slices.court.heard[who]?.at(-1), begun = latest?.at === s.slices.time.now ? s.facts[latest.fact] : undefined;
  if (begun && carries(who, begun, s)) return { fact: begun.id, about: begun.act!.say!.about ?? begun.where ?? 'l:nowhere', kind: 'customer' };
  const now = s.slices.time.now, card = cardOf(who, s), home = homeOf(who, s) ?? 'l:nowhere', heard = s.slices.court.heard[who] ?? [], own = s.about[who] ?? [];
  const c = codeOf(who, s), starts = c ? leans(c, 'begin') : 0, rest = starts >= 2 ? REST / 2 : REST;
  // Somebody who has done something of their own accord lets it work before they do the next.
  for (let i = own.length - 1; i >= 0; i--) {
    const f = s.facts[own[i]!];
    if (!f || f.at < now - rest) break;
    if (f.by === who && f.act && unasked(f, who, s)) return null;
  }
  for (let i = heard.length - 1; i >= 0; i--) {
    const h = heard[i]!, f = s.facts[h.fact];
    if (!f || h.at < now - days) break;
    if (f.by === who || DULL.has(f.kind)) continue;
    if (f.kind === 'quarrel' && f.who.includes(who) && f.by) return { fact: f.id, about: f.by, kind: 'quarrel' };
    const does = outcome(f, s), about = isPlace(f.where) ? placeIn(f.where) : f.by ?? home;
    if (nearer(card.fear, does)) return { fact: f.id, about, kind: 'fear' };
    // Some never begin anything for themselves. For somebody they love, or out of fear, they do.
    if (starts > -2 && (nearer(flip(card.want), does) || nearer(card.want, does))) return { fact: f.id, about: card.want.what ?? card.want.who, kind: 'want' };
    const hurt = f.charges.flatMap((c) => (c.harm ? c.on : [])).find((x) => card.caresFor.includes(x) || x === card.protects);
    if (hurt) return { fact: f.id, about: hurt, kind: 'loved' };
    if (card.protects && f.charges.some((c) => c.harm) && f.where && within(f.where, card.protects)) return { fact: f.id, about: card.protects, kind: 'loved' };
    if (card.protects && f.by && honours(who, f, s)) return { fact: f.id, about: card.protects, kind: 'honoured' };
  }
  if (starts > -2 && card.ownDate && card.ownDate.at >= now && card.ownDate.at <= now + days) return { fact: null, about: card.ownDate.what, kind: 'date' };
  if (innerOf(who, s).load >= (starts > -2 ? 4 : 7)) return { fact: null, about: card.want.what ?? card.want.who, kind: 'load' };
  return null;
}
const ASKED = new Set<Fact['kind']>(['order.given', 'asked', 'unattended', 'war.called']);
/** What weighed on them last, and of one sitting the heaviest. It is named as a cause only where weight is what moves them, because whatever merely came before explains nothing. */
function weighing(k: Kit, who: PersonId, c: Psyche, s: S): FactId[] {
  const last = s.slices.mind.landed[who], f = last && s.facts[last.fact], heard = s.slices.court.heard[who] ?? [];
  if (!f || (last.load ?? 0) <= 0 || s.slices.time.now - f.at >= 60 * DAY) return [];
  let most: { id: FactId; load: Int } | null = null;
  for (let i = heard.length - 1; i >= 0; i--) {
    const h = heard[i]!, x = s.facts[h.fact];
    if (!x || h.at < f.at - SITTING) break;
    if (x.by !== f.by || h.at > f.at + SITTING || ASKED.has(x.kind)) continue;
    const { load } = impact(k, who, c, x, undefined, s);
    if (load > (most?.load ?? 0)) most = { id: x.id, load };
  }
  return most ? [most.id] : [];
}
/** What only follows from a deed. The deed itself has a fact of its own. */
const FOLLOWS = new Set<Fact['kind']>(['set-out', 'came', 'answered', 'wake', 'told', 'held', 'waited', 'sign']);
/** Done of their own accord, or tried: nobody had ordered it, asked for it or waited for it. To go home is nothing. */
export const unasked = (f: Fact, who: PersonId, s: S): boolean =>
  !FOLLOWS.has(f.kind) && !!f.act && f.act.say?.aim !== 'come-back' && ![...f.cause, ...(f.act.cause ?? [])].some((id) => { const x = s.facts[id]; return !!x && ASKED.has(x.kind); }) && f.act.by === who;
/** Their customer has begun something they saw. */
export const carries = (who: PersonId, f: Fact, s: S): boolean =>
  !!f.by && !!f.act?.say && f.act.by === f.by && (f.kind === 'order.given' || f.kind === 'work.done') && !f.who.includes(who) && f.seenBy.includes(who) && f.act.say.aim !== 'decide-yourself'
  && f.act.say.tellMe === null && f.act.say.doNot === null && relation(who, f.by, s) === 'customer';

const HELPS: Record<'F' | 'S' | 'I' | 'P', Aim> = { F: 'guard', S: 'feed', I: 'open', P: 'collect' };
export const sentence = (aim: Aim, about: Ref, at: PlaceId, more: Partial<Sentence>): Sentence =>
  ({ aim, about, at, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...more });
/** Where somebody stands, whom they could turn to, and the two ways of doing something: with others, or by a deed. */
export interface Desk {
  out: Act[]; here: PlaceId; at: PlaceId; place: Place | null; hall: PersonId | null; boss: PersonId | null; close: boolean; mine: boolean; aims: readonly Aim[]; near: PersonId[]; people: PersonId[];
  band: Band | undefined;
  alive(x: PersonId | null | undefined): x is PersonId;
  put(a: Partial<Act> & Pick<Act, 'verb'>): void;
  deed(aim: Aim, about: Ref, means?: Partial<Sentence['means']>): void;
}
export function desk(k: Kit, who: PersonId, c: Psyche, cause: FactId[], s: S): Desk | null {
  const now = s.slices.time.now, here = whereIs(who, s), card = cardOf(who, s), leader = leaderOf(s), out: Act[] = [];
  if (!here) return null;
  const at = placeIn(here), place = placeAt(at, s), hall = place?.holder && place.holder !== who ? place.holder : place?.voice && place.voice !== who ? place.voice : null;
  const lead = whereIs(leader, s), close = lead !== null && placeIn(lead) === at, mine = holds(who, s).some((p) => p.id === at), first = c.order[0];
  // The work of a post is done where the post is.
  const aims = postsOf(who, s).filter((p) => p.at.some((x) => placeIn(x) === at)).flatMap((p) => k.content.posts.find((x) => x.id === p.job)?.aims ?? []);
  const alive = (x: PersonId | null | undefined): x is PersonId => !!x && x !== who && s.slices.court.people[x]?.dead === null;
  const near = [...card.talksTo, ...card.trusts].filter((x) => { const w = alive(x) ? whereIs(x, s) : null; return w !== null && placeIn(w) === at; });
  const people = Object.keys(s.slices.time.bodies).filter((x) => { const w = s.slices.time.bodies[x as PersonId]!.at; return x !== who && typeof w === 'string' && placeIn(w) === at; }) as PersonId[];
  const put = (a: Partial<Act> & Pick<Act, 'verb'>): void => { out.push({ by: who, to: [], venue: 'hall', at: here, before: [], about: null, say: null, give: [], want: [], until: null, cause, ...a }); };
  /** The first letter gives a deed to somebody, does it at once, does it by a date, or has it done by somebody they trust. */
  const deed = (aim: Aim, about: Ref, means: Partial<Sentence['means']> = {}): void => {
    const say = sentence(aim, about, isPlace(about) ? about : at, { means: { stock: {}, bands: [], people: [], ...means }, ...(first === 'N' ? { by: now + 7 * DAY, tellMe: 'on-the-day' as const } : {}) });
    const other = near[0];
    if (first === 'D' && other && mine) put({ verb: 'order', to: [other], say, about });
    else if (first === 'H' && other) put({ verb: 'ask', to: [other], say, about, venue: 'table' });
    else put({ verb: 'go', say, about, at: isPlace(about) ? placeIn(about) : at });
  };
  const band = bandsOf(who, s).find((b) => typeof b.at === 'string' && placeIn(b.at) === at), boss = close ? leader : alive(hall) ? hall : null;
  return { out, here, at, place: place ?? null, hall, boss, close, mine, aims, near, people, band, alive, put, deed };
}
/** What each function would do about it, as far as this person can. Nobody touches what is not theirs to touch. */
function proposals(k: Kit, who: PersonId, c: Psyche, stir: Stir, s: S): Act[] {
  const d = desk(k, who, c, stir.fact ? [stir.fact] : stir.kind === 'load' ? weighing(k, who, c, s) : [], s), card = cardOf(who, s), leader = leaderOf(s);
  if (!d) return [];
  const { out, at, place, hall, boss, close, mine, aims, near, people, band, alive, put, deed } = d;
  if (band || mine || aims.includes('guard')) deed(HELPS.F, `${at}/gate`, band ? { bands: [band.id] } : {});
  else if (stir.kind === 'loved' || stir.kind === 'fear') {
    // Whoever commands nobody can still stand beside somebody.
    const dear = [isPerson(stir.about) ? stir.about : null, ...card.caresFor].find((x) => alive(x) && samePlace(x, at, s));
    if (dear) put({ verb: 'go', say: sentence('guard', dear, at, {}), about: dear });
  }
  if (mine || aims.includes('feed')) deed(HELPS.S, `${at}/store`, { stock: { grain: Math.max(2, Math.floor((place?.households ?? 100) / 50)) } });
  else if (near[0]) put({ verb: 'see', to: [near[0]], venue: 'table' });
  if (boss && stir.fact) put({ verb: 'tell', to: [boss], about: stir.fact, before: people.filter((x) => x !== boss).slice(0, 12) });
  const other = stir.kind === 'quarrel' && isPerson(stir.about) ? stir.about : [...card.caresFor, ...card.trusts].find((x) => alive(x) && x !== leader);
  if (alive(other)) { const w = whereIs(other, s); if (w) put({ verb: 'see', to: [other], venue: 'table', at: w, about: stir.kind === 'loved' && stir.fact ? stir.fact : null }); }
  if (mine || aims.includes('open')) deed(HELPS.I, `${at}/market`);
  else if (stir.kind === 'honoured' && stir.fact) {
    // Whoever has nothing to give away opens a way: people come and go, as they never did before.
    const by = s.facts[stir.fact]!.by;
    if (alive(by)) put({ verb: 'offer', to: [by], venue: samePlace(by, at, s) ? 'table' : 'letter', about: at, say: sentence('open', at, `${at}/gate`, {}), give: [{ that: 'gets', who: at, what: 't:freedom' }] });
  } else { const rich = card.watches.find(alive); if (rich && theirsToGive(rich, card.want, s) && theirsToGive(who, instead(card.settlesFor, rich), s)) put({ verb: 'offer', to: [rich], venue: samePlace(rich, at, s) ? 'table' : 'letter', give: [instead(card.settlesFor, rich)], want: [card.want] }); }
  if (boss && stir.fact) put({ verb: 'tell', to: [boss], about: stir.fact, venue: 'table' });
  if (mine || aims.includes('collect')) deed(HELPS.P, at);
  else if (aims.includes('build') && place) deed('build', at);
  else if (homeOf(who, s) && samePlace(who, placeIn(homeOf(who, s)!), s)) deed('build', homeOf(who, s)!);
  const matter = stir.kind === 'want' ? card.want.what : stir.about, whom = mine && near[0] ? near[0] : boss ?? leader;
  const store = !matter || isPlace(matter) || isPerson(matter) || matter.startsWith('t:') ? `${matter && isPlace(matter) ? placeIn(matter) : at}/store` as const : null;
  // Nobody asks the leader a question that a yes or a no does not answer. How the store stands they go and count themselves, if it is one of ours.
  if (whom === leader && store) { if (placeAt(placeIn(store), s)?.answersTo === (place?.answersTo ?? null)) deed('count', store); } else if ((alive(hall) || close) && matter !== whom) put({ verb: 'ask', to: [whom], about: store ?? matter!, venue: 'table', ...(whom === leader && stir.kind === 'want' ? { want: [card.want] } : {}) });
  if (stir.kind === 'customer' && stir.fact) {
    const begun = s.facts[stir.fact]!.act!.say!;
    out.length = 0;
    put({ verb: 'go', about: begun.about, at: begun.at ?? at, say: { ...begun, by: null, left: [], means: { stock: {}, bands: [], people: [s.facts[stir.fact]!.by!] } } });
  }
  return out;
}
/** The last two things they did of their own accord they do not do a third time, at least not within two years. */
function again(who: PersonId, act: Act, s: S): boolean {
  const list = s.about[who] ?? [], since = s.slices.time.now - 2 * YEAR;
  for (let i = list.length - 1, n = 0; i >= 0 && n < 2; i--) {
    const f = s.facts[list[i]!];
    if (!f || f.at < since) return false;
    if (f.by !== who || !f.act || !unasked(f, who, s)) continue;
    n++;
    if (f.act.verb === act.verb && f.act.about === act.about && f.act.say?.aim === act.say?.aim && f.act.to[0] === act.to[0]) return true;
  }
  return false;
}
/** An act that takes something, crosses a line or goes after somebody. */
const OPENS = new Set<Aim>(['take', 'raid', 'burn', 'cross', 'chase', 'spend', 'collect']);
const opensUp = (a: Act): boolean => !!a.say && OPENS.has(a.say.aim);
/** What lies open and pulls at them hard enough. Then they do it, whatever else they could do. */
function gives(who: PersonId, open: readonly Act[], job: ReturnType<typeof jobInHand>, s: S): { does: Act; because: Because } | null {
  const { line } = cardOf(who, s), pulls = open.filter((a) => !nearer(line, effects(a, s))).map((does) => ({ does, ...temptation(who, does, job, s) })).filter((x) => x.sum >= 1);
  const first = pulls.reduce<(typeof pulls)[number] | null>((a, b) => (a === null || b.sum > a.sum ? b : a), null);
  return first && { does: first.does, because: first.because };
}
export const samePlace = (x: PersonId, at: PlaceId, s: S): boolean => { const w = whereIs(x, s); return w !== null && placeIn(w) === at; };
/** What somebody really has: their own silver, a post or a place in their gift, their own hand or that of their kin. */
function theirsToGive(who: PersonId, g: Goal, s: S): boolean {
  if (g.that === 'marries') return [g.who, g.what].some((x) => isPerson(x) && (x === who || isKin(x, who, s)));
  return g.what === 's:silver' || couldGive(who, g, s);
}
/** They offer the other what they would be content with themselves. */
const instead = (g: Goal, to: PersonId): Goal => (isPerson(g.who) ? { ...g, who: to } : g);

/** Load begins to show. The first letter shows how: a quarrel out of nothing, something new elsewhere, silence, or not being where they should be. */
function flares(k: Kit, who: PersonId, c: Psyche, s: S): Act | null {
  const d = desk(k, who, c, weighing(k, who, c, s), s), post = postsOf(who, s).find((p) => (k.content.posts.some((x) => x.id === p.job) ? fit(c, jobOf(p.job)).loadPerSeason : 0) >= 2), leader = leaderOf(s);
  if (!d) return null;
  // Before a post breaks somebody they ask to be let go, once.
  if (post && innerOf(who, s).load >= 7) { d.put({ verb: 'ask', to: [post.givenBy && d.alive(post.givenBy) ? post.givenBy : leader], venue: samePlace(leader, d.at, s) ? 'table' : 'letter', about: post.id, want: [{ that: 'loses', who, what: post.id }] }); return d.out[0]!; }
  const road = s.slices.land.roads.find((r) => r.a === d.at || r.b === d.at), away = road && (road.a === d.at ? road.b : road.a);
  if (c.order[0] === 'C' && away) d.put({ verb: 'go', say: sentence('find-out', away, away, {}), about: away, at: away });
  if (c.order[0] === 'H') { const friend = d.near[0]; if (friend) d.put({ verb: 'see', to: [friend], venue: 'table' }); }
  return d.out[0] ?? null;
}
/** With whom they pick a quarrel, because it is the first letter D that shows: somebody they rub against every day, and first whoever they watch. */
export function picks(k: Kit, who: PersonId, s: S, but: (x: PersonId) => boolean = () => false): PersonId | null {
  const { load } = innerOf(who, s), at = whereIs(who, s), card = cardOf(who, s), now = s.slices.time.now;
  if (load < 4 || load > 6 || !at || codeOf(who, s)?.order[0] !== 'D' || stirred(who, s)?.kind !== 'load') return null;
  if ((s.about[who] ?? []).slice(-60).some((id) => { const f = s.facts[id]; return f?.kind === 'quarrel' && f.by === who && now - f.at < REST; })) return null;
  return [...new Set([...card.watches, ...card.talksTo, ...card.trusts, ...beside(who, s), ...colleagues(who, s)])].find((x) => x !== who && x !== leaderOf(s) && !but(x) && s.slices.court.people[x]?.dead === null && rubs(k, who, x, s)) ?? null;
}
/** Sent somewhere, and nothing more to do there: they go home. */
function homeward(k: Kit, who: PersonId, c: Psyche, s: S): Act | null {
  const home = homeOf(who, s), here = whereIs(who, s), lead = whereIs(leaderOf(s), s);
  if (!home || !here || placeIn(home) === placeIn(here) || (lead && placeIn(lead) === placeIn(here)) || bandsOf(who, s).length > 0 || holds(who, s).length > 0) return null;
  if (postsOf(who, s).some((p) => p.at.some((x) => placeIn(x) === placeIn(here))) || inHand(who, s)) return null;
  const d = desk(k, who, c, [], s);
  d?.put({ verb: 'go', say: sentence('come-back', home, home, {}), about: home, at: home });
  return d?.out[0] ?? null;
}

export function own(k: Kit, who: PersonId, s: S, could?: Act[], days?: Int): { does: Act; because: Because } | null {
  const c = codeOf(who, s);
  if (!c || innerOf(who, s).load >= 10 || s.slices.war.taken[who]) return null;
  if (could) {
    // What lies open while they are on a job is weighed as a temptation, and a store that they only look after is one on any day.
    const job = inHand(who, s) ? jobInHand(who, s) : null, open = could.filter((a) => opensUp(a) && (job !== null || a.say?.aim === 'spend'));
    return gives(who, open, job, s) ?? choose(who, c, could.filter((a) => !open.includes(a)), s);
  }
  const m = moment(who, s), then = m && after(k, who, c, m, s);
  if (m && then) return { does: then.does, because: [reason(who, m.is === 'death' ? 'hurts-loved' : m.is === 'given' ? 'owed' : 'want', m.is === 'granted' || m.is === 'given' ? 3 : -3, m.fact.id, s), reason(who, 'habit', 1, m.fact.id, s)] };
  // Whoever heads a power plans with Rivals, and somebody on the road or at work has other things to do.
  if (Object.values(s.slices.rivals.powers).some((w) => w.head === who) || s.slices.time.bodies[who]?.doing) return null;
  const stir = stirred(who, s, days), back = stir?.kind === 'customer' ? null : homeward(k, who, c, s);
  if (back) return { does: back, because: [reason(who, 'habit', 0, null, s)] };
  if (!stir) return null;
  if (stir.kind === 'load') {
    const act = flares(k, who, c, s);
    return act && !again(who, act, s) && !nearer(cardOf(who, s).line, effects(act, s)) ? { does: act, because: [reason(who, 'load', 3, null, s)] } : null;
  }
  const did = choose(who, c, proposals(k, who, c, stir, s).filter((a) => stir.kind === 'customer' || !again(who, a, s)), s);
  if (!did) return null;
  const kind = stir.kind === 'fear' ? 'fear' : stir.kind === 'loved' ? 'hurts-loved' : stir.kind === 'honoured' ? 'kept-word' : stir.kind === 'quarrel' ? 'injury' : stir.kind === 'customer' ? 'order' : 'want';
  return { does: did.does, because: because([reason(who, kind, 3, stir.fact, s), ...did.because], did.because[0]) };
}
