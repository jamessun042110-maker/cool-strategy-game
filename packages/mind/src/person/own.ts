/**
 * What somebody does when nobody asked them for anything. The function an act speaks through decides what each of them reaches for: what is strained in
 * them, then their tool, then what they lead with, and never their brake. The first letter decides in which manner they do it.
 */
import type { Act, Aim, Because, Fact, FactId, Fn, Goal, Int, Kit, PersonId, PlaceId, Ref, Sentence } from '@holds/contracts';
import { type Psyche, placeOf } from '../shs/rules.ts';
import {
  bandsOf, cardOf, codeOf, DAY, holds, homeOf, innerOf, isPerson, isPlace, leaderOf, placeAt, placeIn, postsOf, type S, whereIs, within, YEAR,
} from '../who.ts';
import { AIM, charge, louder } from './charge.ts';
import { couldGive, effects, flip, nearer, outcome } from './goals.ts';
import { because, reason } from './reasons.ts';
import { relation } from '../between/contact.ts';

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
  const plain = { ...reason(who, 'habit', reach, act.cause?.[0] ?? null, s), fn };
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
interface Stir { fact: FactId | null; about: Ref; kind: 'want' | 'fear' | 'loved' | 'date' | 'load' | 'quarrel' | 'customer' }
const LATELY = 30 * DAY, REST = 120 * DAY;
/** What nobody has to be told: it follows from something else, or it is the weather of every day. */
const DULL = new Set<Fact['kind']>(['set-out', 'came', 'answered', 'order.done', 'wake', 'met', 'told', 'held', 'waited', 'sign', 'cannot']);
export function stirred(who: PersonId, s: S): Stir | null {
  const now = s.slices.time.now, card = cardOf(who, s), home = homeOf(who, s) ?? 'l:nowhere', heard = s.slices.court.heard[who] ?? [], own = s.about[who] ?? [];
  // Somebody who has done something of their own accord lets it work before they do the next.
  for (let i = own.length - 1; i >= 0; i--) {
    const f = s.facts[own[i]!];
    if (!f || f.at < now - REST) break;
    if (f.by === who && f.act && unasked(f, who, s)) return null;
  }
  for (let i = heard.length - 1; i >= 0; i--) {
    const h = heard[i]!, f = s.facts[h.fact];
    if (!f || h.at < now - LATELY) break;
    if (f.by === who || DULL.has(f.kind)) continue;
    if (f.by && carries(who, f, s)) return { fact: f.id, about: f.act!.say!.about ?? f.where ?? home, kind: 'customer' };
    if (f.kind === 'quarrel' && f.who.includes(who) && f.by) return { fact: f.id, about: f.by, kind: 'quarrel' };
    const does = outcome(f, s), about = isPlace(f.where) ? placeIn(f.where) : f.by ?? home;
    if (nearer(card.fear, does)) return { fact: f.id, about, kind: 'fear' };
    if (nearer(flip(card.want), does) || nearer(card.want, does)) return { fact: f.id, about: card.want.what ?? card.want.who, kind: 'want' };
    const hurt = f.charges.flatMap((c) => (c.harm ? c.on : [])).find((x) => card.caresFor.includes(x) || x === card.protects);
    if (hurt) return { fact: f.id, about: hurt, kind: 'loved' };
    if (card.protects && f.charges.some((c) => c.harm) && f.where && within(f.where, card.protects)) return { fact: f.id, about: card.protects, kind: 'loved' };
  }
  if (card.ownDate && card.ownDate.at >= now && card.ownDate.at <= now + LATELY) return { fact: null, about: card.ownDate.what, kind: 'date' };
  if (innerOf(who, s).load >= 4) return { fact: null, about: card.want.what ?? card.want.who, kind: 'load' };
  return null;
}
/** What came to them last, if it asked nothing of them. */
const ASKED = new Set<Fact['kind']>(['order.given', 'asked', 'unattended', 'war.called']);
const lastly = (who: PersonId, s: S): FactId[] => { const id = (s.about[who] ?? []).slice(-40).reverse().find((x) => { const f = s.facts[x]; return f && !ASKED.has(f.kind) && !DULL.has(f.kind); }); return id ? [id] : []; };
/** Done of their own accord: nobody had ordered it, asked for it or waited for it. */
const unasked = (f: Fact, who: PersonId, s: S): boolean =>
  !DULL.has(f.kind) && !!f.act && !f.act.cause?.some((id) => { const x = s.facts[id]; return !!x && ASKED.has(x.kind); }) && f.act.by === who;
/** Their customer has begun something they saw. */
export const carries = (who: PersonId, f: Fact, s: S): boolean =>
  !!f.by && !!f.act?.say && f.act.by === f.by && (f.kind === 'order.given' || f.kind === 'work.done') && !f.who.includes(who) && f.seenBy.includes(who) && f.act.say.aim !== 'decide-yourself'
  && f.act.say.tellMe === null && f.act.say.doNot === null && relation(who, f.by, s) === 'customer';

const HELPS: Record<'F' | 'S' | 'I' | 'P', Aim> = { F: 'guard', S: 'feed', I: 'open', P: 'collect' };
const sentence = (aim: Aim, about: Ref, at: PlaceId, more: Partial<Sentence>): Sentence =>
  ({ aim, about, at, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...more });
/** What each function would do about it, as far as this person can. Nobody touches what is not theirs to touch. */
function proposals(k: Kit, who: PersonId, c: Psyche, stir: Stir, s: S): Act[] {
  const now = s.slices.time.now, here = whereIs(who, s), card = cardOf(who, s), leader = leaderOf(s), out: Act[] = [];
  if (!here) return [];
  const at = placeIn(here), place = placeAt(at, s), hall = place?.holder && place.holder !== who ? place.holder : place?.voice && place.voice !== who ? place.voice : null;
  const lead = whereIs(leader, s), close = lead !== null && placeIn(lead) === at, mine = holds(who, s).some((p) => p.id === at), first = c.order[0];
  const aims = postsOf(who, s).flatMap((p) => k.content.posts.find((x) => x.id === p.job)?.aims ?? []), cause = stir.fact ? [stir.fact] : lastly(who, s);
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
  else { const rich = card.watches.find(alive); if (rich && couldGive(rich, card.want, s)) put({ verb: 'offer', to: [rich], venue: samePlace(rich, at, s) ? 'table' : 'letter', give: [instead(card.settlesFor, rich)], want: [card.want] }); }
  if (boss && stir.fact) put({ verb: 'tell', to: [boss], about: stir.fact, venue: 'table' });
  if (mine || aims.includes('collect')) deed(HELPS.P, at);
  else if (aims.includes('build') && place) deed('build', at);
  const matter = stir.kind === 'want' || stir.kind === 'load' ? card.want.what : stir.about, whom = mine && near[0] ? near[0] : boss ?? leader;
  if ((alive(hall) || close) && matter !== whom) put({ verb: 'ask', to: [whom], about: !matter || isPlace(matter) || isPerson(matter) || matter.startsWith('t:') ? `${matter && isPlace(matter) ? placeIn(matter) : at}/store` : matter, venue: 'table' });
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
const samePlace = (x: PersonId, at: PlaceId, s: S): boolean => { const w = whereIs(x, s); return w !== null && placeIn(w) === at; };
/** They offer the other what they would be content with themselves. */
const instead = (g: Goal, to: PersonId): Goal => (isPerson(g.who) ? { ...g, who: to } : g);

export function own(k: Kit, who: PersonId, s: S, could?: Act[]): { does: Act; because: Because } | null {
  const c = codeOf(who, s);
  if (!c || innerOf(who, s).load >= 10 || s.slices.war.taken[who]) return null;
  if (could) return choose(who, c, could, s);
  // Whoever heads a power plans with Rivals, and somebody on the road or at work has other things to do.
  if (Object.values(s.slices.rivals.powers).some((w) => w.head === who) || s.slices.time.bodies[who]?.doing) return null;
  const stir = stirred(who, s);
  if (!stir) return null;
  const did = choose(who, c, proposals(k, who, c, stir, s).filter((a) => stir.kind === 'customer' || !again(who, a, s)), s);
  if (!did) return null;
  const kind = stir.kind === 'fear' ? 'fear' : stir.kind === 'loved' ? 'hurts-loved' : stir.kind === 'load' ? 'load' : stir.kind === 'quarrel' ? 'injury' : stir.kind === 'customer' ? 'order' : 'want';
  return { does: did.does, because: because([reason(who, kind, 3, stir.fact, s), ...did.because], did.because[0]) };
}
