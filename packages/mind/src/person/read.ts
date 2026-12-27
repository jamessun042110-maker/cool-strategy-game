/** Reading an act: what it does to this person, what they make of it, and what it leaves behind. */
import type { Charge, Fact, FactId, Goal, Int, Kit, PersonId, Reading, Reads, Reason, Stance, Venue } from '@holds/contracts';
import { land, observe, placeOf, type Psyche, repair } from '../shs/rules.ts';
import { type Repair, T } from '../shs/table.ts';
import { between, bandsOf, cardOf, codeOf, DAY, distance, eveningOf, holds, homeOf, innerOf, isKin, leaderOf, postsOf, type S, stanceOf, within, YEAR } from '../who.ts';
import { threats } from '../past.ts';
import { late, sizeOf } from './charge.ts';
import { denies, flip, keptBack, nearer, outcome } from './goals.ts';
import { because, reason, sentence } from './reasons.ts';
import { take, type Taken } from './take.ts';

/** The layer that answers: a letter speaks to the type, whatever has no act and all hearsay to the first letter. */
export function venueOf(who: PersonId, other: PersonId | null, fact: Pick<Fact, 'act' | 'seenBy'>, s: S): Venue {
  const act = fact.act;
  if (!act || !other) return 'hall';
  if (act.venue === 'letter') return act.to.includes(who) ? 'letter' : 'hall';
  return fact.seenBy.includes(who) ? distance(who, other, act.venue, s) : 'hall';
}
/** An order for something that is their work anyway. */
export function isTheirWork(k: Pick<Kit, 'content'>, who: PersonId, fact: Pick<Fact, 'act'>, s: S): boolean {
  const aim = fact.act?.say?.aim;
  return !!aim && postsOf(who, s).some((p) => k.content.posts.find((x) => x.id === p.job)?.aims.includes(aim));
}
export const ageOf = (who: PersonId, s: S): Int => Math.floor((s.slices.time.now - (s.slices.court.people[who]?.born ?? -40 * YEAR)) / YEAR);

/** What the act does through the code alone. */
export function impact(k: Kit, who: PersonId, code: Psyche, fact: Fact, stance: Stance | undefined, s: S, loudestOnly: boolean = false): Taken {
  const venue = venueOf(who, fact.by, fact, s), say = fact.act?.say;
  const bare = !!say && !say.why && (fact.act!.verb === 'order' || fact.act!.verb === 'send-rider' || fact.act!.verb === 'call');
  const worn = fact.act?.verb === 'threaten' && !!fact.by && threats(who, fact.by, s, fact).fresh;
  const how = { now: fact.at, stance, worn, heavy: venue === 'letter' || bare, usual: isTheirWork(k, who, fact, s), age: ageOf(who, s) };
  const all = take(who, code, fact.charges, venue, innerOf(who, s), how), loud = all.noticed[0];
  return loudestOnly && loud ? take(who, code, [loud.charge], venue, innerOf(who, s), how) : all;
}

interface Life { sum: Int; parts: Reason[]; waited: boolean }
/** What it does to what they want, fear, love and guard. The strongest on each side counts. */
function lifeOf(k: Kit, who: PersonId, fact: Fact, s: S): Life {
  const card = cardOf(who, s), effects: Goal[] = outcome(fact, s), plus: Reason[] = [], minus: Reason[] = [], act = fact.act;
  const put = (list: Reason[], kind: Reason['kind'], weight: Int): void => { if (weight !== 0) list.push(reason(who, kind, weight, fact.id, s)); };
  if (nearer(card.want, effects)) put(plus, 'want', k.tune('mind.read.want'));
  else if (nearer(card.settlesFor, effects)) put(plus, 'want', k.tune('mind.read.settles'));
  if (fact.by && fact.by !== who && !toldFirst(who, fact, s)) {
    if (denies(fact, card.want, s)) put(minus, 'want', -k.tune('mind.read.want'));
    else if (denies(fact, card.settlesFor, s)) put(minus, 'want', -k.tune('mind.read.settles'));
  }
  if (honours(who, fact, s)) put(plus, 'kept-word', k.tune('mind.read.protects'));

  const waited = fact.kind === 'unattended' && fact.data.waited >= 0 && fact.who.includes(who);
  if (waited) {
    const d = fact.data, reasoned = d.toldWhy !== null, sent = d.sent !== null || d.word !== null;
    put(minus, 'injury', reasoned ? (excused(who, fact, s) >= 2 ? -1 : 0) : -k.tune(sent ? 'mind.read.waited.sent' : 'mind.read.waited.none'));
  } else {
    const hard = fact.charges.filter((c) => c.harm && c.size >= 2), mine = hard.some((c) => c.on.includes(who));
    const theirs = hard.some((c) => c.on.some((x) => card.caresFor.includes(x) || x === card.protects));
    if (mine) put(minus, 'injury', -k.tune('mind.read.harm'));
    if (theirs) put(minus, 'hurts-loved', -k.tune('mind.read.harm'));
    if (fact.kind === 'vow.broken' && toThem(fact.data.vow, who, fact, s)) put(minus, 'broken-word', -k.tune('mind.read.harm'));
  }
  if (nearer(card.fear, effects)) put(minus, 'fear', -k.tune('mind.read.fear'));
  if ((fact.kind === 'told-late' && fact.who.includes(who)) || (act && act.to.includes(who) && late(act, who, s))) put(minus, 'broken-word', -k.tune('mind.read.late'));
  const best = (list: Reason[]): Int => list.reduce((n, r) => (Math.abs(r.weight) > Math.abs(n) ? r.weight : n), 0);
  return { sum: best(plus) + best(minus), parts: [...plus, ...minus], waited };
}
/** Refused to their face, alone and with a reason, within the last thirty days. What then goes to somebody else is no news to them. */
function toldFirst(who: PersonId, fact: Fact, s: S): boolean {
  const by = fact.by, card = cardOf(who, s);
  if (by) for (const f of between(who, by, s)) {
    if (fact.at - f.at > 30 * DAY) return false;
    if (f.id === fact.id || f.at > fact.at || f.by !== by || f.act?.verb !== 'refuse' || !f.act.to.includes(who) || f.act.venue === 'letter') continue;
    const alone = f.act.before.every((x) => x === who || x === by), what = [card.want, card.settlesFor].find((g) => denies(fact, g, s));
    if (alone && !f.charges.some((c) => c.harm) && what && denies(f, what, s)) return true;
  }
  return false;
}
/** How often within a year they have waited in vain already, and were told why. */
function excused(who: PersonId, fact: Fact, s: S): Int {
  let n = 0;
  if (fact.by) for (const f of between(who, fact.by, s)) {
    if (fact.at - f.at > YEAR) break;
    if (f.id !== fact.id && f.at <= fact.at && f.kind === 'unattended' && f.by === fact.by && f.who.includes(who) && f.data.toldWhy !== null) n++;
  }
  return n;
}
const toThem = (vow: `v:${string}`, who: PersonId, fact: Fact, s: S): boolean => fact.who.includes(who) || !!s.slices.court.vows[vow]?.to.includes(who);
/** Something they guard is kept safe, given something, or named as the reason. */
function honours(who: PersonId, fact: Fact, s: S): boolean {
  const guards = cardOf(who, s).protects, act = fact.act;
  if (!guards || !act) return false;
  const why = act.say?.why, reasoned = typeof why === 'string' ? s.facts[why] : undefined;
  const names = (f: Fact): boolean => f.id === guards || (!!f.where && within(f.where, guards)) || f.who.some((x) => x === guards) || f.act?.about === guards
    || (f.act?.give.some((g) => g.who === guards || g.what === guards) ?? false);
  if (reasoned && names(reasoned)) return true;
  if (why && typeof why !== 'string' && (why.who === guards || why.what === guards)) return true;
  return fact.kind !== 'answered' && act.give.some((g) => g.who === guards && g.that !== 'loses') && !fact.charges.some((c) => c.harm && c.on.some((x) => x === guards));
}

const seen = (x: Stance): boolean => x.sentence.from.length > 0 || T.functions.some((f) => x.picture.far[f] !== 0 || x.picture.near[f] !== 0);
/** They asked for something from this person not long ago, and this is it. */
const wantedOf = (who: PersonId, by: PersonId, fact: Fact, s: S): boolean => {
  if (fact.act?.want.length || (fact.act?.say && fact.act.verb !== 'judge')) return true;
  for (const f of between(who, by, s)) {
    if (fact.at - f.at > 30 * DAY) return false;
    if (f.id !== fact.id && f.by === by && f.act && f.who.includes(who) && ['order', 'ask', 'call', 'offer'].includes(f.act.verb)) return true;
  }
  return false;
};
const sameWalk = (who: PersonId, whom: PersonId, s: S): boolean =>
  postsOf(who, s).some((p) => postsOf(whom, s).some((q) => q.job === p.job)) || (holds(who, s).length > 0 && holds(whom, s).length > 0)
  || (bandsOf(who, s).length > 0 && bandsOf(whom, s).length > 0);
const sameSecret = (who: PersonId, by: PersonId, fact: Fact, s: S): boolean => {
  const deed = fact.act?.verb === 'judge' && fact.act.about?.startsWith('f:') ? s.facts[fact.act.about as FactId] : undefined;
  return !!deed && keptBack(by, deed, s) && (s.slices.mind.silences[who] ?? []).some((x) => x.about === by);
};
const FEARED: Partial<Record<Goal['that'], Reads[]>> = {
  'is-shamed': ['insult', 'debt'], loses: ['warning', 'ownership'], dies: ['warning', 'ownership'], learns: ['trap', 'warning'], pays: ['price'], 'is-asked': ['price'],
};

/** To ask is no injury, however badly it lands, and neither is a no with a reason. What hurts carries a mark of its own. */
const ASKS = new Set(['order', 'ask', 'offer', 'call', 'send-rider', 'see', 'show', 'name', 'refuse']);
const merelyAsks = (who: PersonId, fact: Fact, s: S): boolean => !!fact.act && ((ASKS.has(fact.act.verb) && !fact.charges.some((c) => c.harm)) || toldFirst(who, fact, s));
/** Which rows of the table fit, in its order. */
function rows(who: PersonId, by: PersonId, fact: Fact, total: Int, took: Taken, waited: boolean, old: Stance, s: S): Reads[] {
  const act = fact.act, card = cardOf(who, s), out: Reads[] = [], big = Math.max(0, ...fact.charges.map((c) => c.size));
  // Whoever is given grain while somebody else is punished has only watched the punishment.
  const done = fact.charges.filter((c) => c.on.includes(who) || c.on.some((x) => card.caresFor.includes(x)));
  const onThem = total <= -2 ? done.some((c) => c.mode !== 'gave' || c.flat) : done.length > 0;
  if (!seen(old) && act?.to.includes(who)) {
    if (act.verb === 'ask' && act.about) out.push('trap');
    if (act.verb === 'judge' && act.want.length === 0) out.push('permission');
  }
  const cost = fact.charges.some((c) => c.fn === 'P' && c.sign === -1 && c.on.length === 0) || fact.charges.some((c) => c.good && c.on.includes(who));
  const company = !!act && act.before.some((x) => x !== who && x !== by);
  if (total >= 2 && onThem) {
    const asked = act?.cause?.some((id) => { const f = s.facts[id]; return f?.by === who && (f.act?.verb === 'threaten' || f.act?.verb === 'ask'); });
    if ((act?.verb === 'yield' || asked) && card.elsewhere.length > 0) out.push('weakness');
    const wants = wantedOf(who, by, fact, s);
    if (cost && !wants) out.push('kindness');
    if (wants || postsOf(who, s).some((p) => p.givenBy === by)) out.push('price');
    if (big === 3 && company && cost) out.push('debt');
  } else if (total <= -2 && waited) {
    out.push(waitedBefore(who, by, fact, s) ? 'wrong' : 'sign-of-you');
  } else if (total <= -2 && onThem && merelyAsks(who, fact, s)) {
    out.push('sign-of-you');
  } else if (total <= -2 && onThem) {
    out.push(company ? 'insult' : 'wrong');
    if (card.elsewhere.length === 0 && (postsOf(who, s).some((p) => p.givenBy === by) || homeOf(who, s) === homeOf(by, s))) out.push('ownership');
  } else if (!onThem) {
    const hurt = fact.charges.flatMap((c) => (c.harm ? c.on : []));
    if (total <= -2 && (sameSecret(who, by, fact, s) || hurt.some((x) => sameWalk(who, x, s)))) out.push('warning');
    if (took.part !== 0) out.push('sign-of-you');
  }
  return out;
}
/** Left waiting before within a year, or harm has come of it. */
function waitedBefore(who: PersonId, by: PersonId, fact: Fact, s: S): boolean {
  for (const f of between(who, by, s)) {
    if (fact.at - f.at > YEAR) break;
    if (f.id === fact.id || f.at > fact.at) continue;
    if (f.kind === 'unattended' && f.who.includes(who)) return true;
  }
  return fact.cause.some((id) => (s.about[who] ?? []).some((x) => { const f = s.facts[x]; return !!f && f.cause.includes(id) && f.id !== fact.id && f.charges.some((c) => c.harm); }));
}

/** What the loudest charge says about whoever did it, as if they had only watched: the shown step of the first that has one. */
function sentenceOf(code: Psyche, took: Taken, s: S, who: PersonId): string | null {
  for (const n of took.noticed) {
    const { harm, ...c } = n.charge, step = land(code, { ...c, mode: 'shown', ...(harm ? { harm } : {}) }, 'hall', innerOf(who, s)).step;
    if (step !== 0) return sentence(code, c.fn, step > 0);
  }
  return null;
}
/** The one deed that would win them, and the one they cannot respect. */
function conduct(code: Psyche, who: PersonId, fact: Fact, s: S): string | null {
  const card = cardOf(who, s), g = T.goals[code.type], verb = fact.kind === 'unattended' ? 'wait' : fact.act?.verb;
  if (!verb) return null;
  const fits = (row: { verb: string; fn: Charge['fn']; sign: Int } | undefined): Charge | undefined =>
    row && row.verb === verb ? fact.charges.find((c) => c.fn === row.fn && (row.sign === 0 || c.sign === row.sign)) : undefined;
  const bad = fits(g.contempt[card.cannotRespect]), good = fits(g.goodLeader[card.goodLeader]);
  const c = bad ?? good;
  return c ? sentence(code, c.fn, !bad) : null;
}

/** 2 or more is better than they expected, -2 or less is worse. A real hurt is always worse. */
const totalOf = (who: PersonId, fact: Fact, sum: Int): Int => (fact.charges.some((c) => c.harm && c.size >= 2 && c.on.includes(who)) ? Math.min(sum, -2) : sum);
export const surprise = (k: Kit, who: PersonId, fact: Fact, s: S): Int => totalOf(who, fact, impact(k, who, codeOf(who, s)!, fact, fact.by ? stanceOf(who, fact.by, s) : undefined, s).part + lifeOf(k, who, fact, s).sum);

/** `loudestOnly`: for the people of the middle ring. `against`: read it against somebody else than the doer, with half of what life adds. */
export function read(k: Kit, who: PersonId, fact: Fact, s: S, loudestOnly: boolean = false, against?: PersonId): Reading {
  const by = against ?? fact.by, code = codeOf(who, s), about = by ?? leaderOf(s), old = stanceOf(who, about, s), inner = innerOf(who, s);
  const plain = reason(who, 'habit', 0, fact.id, s);
  if (!code || by === who) return { who, fact: fact.id, as: 'nothing', stance: old, inner, step: 0, because: [plain] };
  const took = impact(k, who, code, by === fact.by ? fact : { ...fact, by }, by ? old : undefined, s, loudestOnly), loud = took.noticed[0];
  if (!by) {
    const mood = loud && loud.charge.size >= 2 ? loud.charge.fn : took.inner.mood;
    return { who, fact: fact.id, as: 'nothing', stance: old, inner: { ...took.inner, mood }, step: took.step, because: because(loud ? [reason(who, 'season', took.part, fact.id, s)] : [], plain) };
  }
  const life = lifeOf(k, who, fact, s), total = totalOf(who, fact, took.part + (against ? Math.trunc(life.sum / 2) : life.sum));
  const fit = rows(who, by, fact, total, took, life.waited, old, s), dreads = FEARED[cardOf(who, s).fear.that] ?? [];
  const as = fit.find((r) => dreads.includes(r)) ?? fit[0] ?? 'nothing';
  const felt = took.noticed.find((n) => n.step !== 0) ?? loud;
  const reasons = [...(felt && took.part !== 0 ? [reason(who, 'manner', took.part, fact.id, s, felt.charge.fn)] : []), ...life.parts];
  return { who, fact: fact.id, as, stance: leaves(who, code, old, fact, as, took, life.waited, total, s), inner: took.inner, step: took.step, because: because(reasons, plain) };
}

function leaves(who: PersonId, code: Psyche, old: Stance, fact: Fact, as: Reads, took: Taken, waited: boolean, total: Int, s: S): Stance {
  const venue = venueOf(who, old.about, fact, s), next: Stance = { ...old };
  for (const n of took.noticed) if (n.charge.mode !== 'asked') next.picture = observe(next.picture, facingSize(n.charge, fact), venue);
  if (took.pleased.length > 0) next.pleased = { ...next.pleased, ...Object.fromEntries(took.pleased.map((f) => [f, fact.at])) };
  if (as === 'insult' || as === 'wrong' || as === 'ownership') {
    if (!next.injuries.some((i) => i.fact === fact.id)) next.injuries = [...next.injuries, { fact: fact.id, repairedBy: null }];
  }
  if (as === 'kindness' || as === 'debt') {
    const size = as === 'debt' ? 3 : Math.max(0, ...fact.charges.filter((c) => c.on.includes(who)).map((c) => c.size));
    if (size >= 2) next.owes = [...next.owes, { fact: fact.id, size: size as 2 | 3 }].sort((a, b) => b.size - a.size).slice(0, 3);
  }
  if (as === 'warning') next.seenDoneToOthers = [...next.seenDoneToOthers, fact.id].slice(-2);
  const mended = mends(who, code, next, fact, s);
  if (mended) next.injuries = next.injuries.map((i) => (i.fact === mended ? { ...i, repairedBy: fact.id } : i));
  const says = conduct(code, who, fact, s)
    ?? (waited && as === 'sign-of-you' ? sentence(code, 'T', false) : as === 'sign-of-you' && total <= -2 && merelyAsks(who, fact, s) && took.noticed[0] ? sentence(code, (took.noticed.find((n) => n.step < 0) ?? took.noticed[0]).charge.fn, false) : as === 'permission' || as === 'weakness' || as === 'insult' || as === 'sign-of-you' ? sentenceOf(code, took, s, who) : null);
  if (says) next.sentence = { line: says, from: [...(says === old.sentence.line ? old.sentence.from : []), fact.id].slice(-2) };
  return next;
}
/** The picture moves by what was done, and not by how large it seemed. */
const facingSize = (c: Charge, fact: Fact): Charge => fact.charges.find((x) => x.fn === c.fn && x.sign === c.sign && x.mode === c.mode) ?? c;

/** The way of making up that this act is, seen from one injury. */
function wayOf(who: PersonId, injury: Fact, fact: Fact, s: S): Repair | null {
  const act = fact.act, circle = [who, ...cardOf(who, s).caresFor], now = outcome(fact, s);
  if (outcome(injury, s).some((g) => (g.that === 'loses' || g.that === 'is-away') && circle.some((x) => x === g.who) && nearer(flip(g), now))) return 'deed';
  if (injury.kind === 'vow.broken' && fact.kind === 'vow.kept' && fact.data.vow === injury.data.vow) return 'deed';
  if (!act?.to.includes(who) && !act?.give.some((g) => g.who === who)) return null;
  if (act.venue === 'table' && fact.by && eveningOf(who, fact.by, fact)) return 'meal';
  if (act.verb === 'share' && act.give.some((g) => circle.some((x) => x === g.who) && sizeOf(g, s) >= 2)) {
    return injury.charges.some((c) => c.harm && c.on.includes(who) && (c.fn === 'P' || c.fn === 'S')) ? 'payment' : 'gift';
  }
  if (act.verb === 'tell' && act.about && (act.about === injury.id || injury.cause.some((id) => id === act.about))) return act.before.length > 0 ? 'say_public' : 'say_alone';
  return null;
}
/** One act mends one injury, the oldest it is good for. */
function mends(who: PersonId, code: Psyche, x: Stance, fact: Fact, s: S): FactId | null {
  const open = x.injuries.filter((i) => !i.repairedBy && i.fact !== fact.id), theirs = isKin(who, x.about, s) || homeOf(who, s) === homeOf(x.about, s);
  for (const i of open) {
    const injury = s.facts[i.fact], how = injury && wayOf(who, injury, fact, s);
    if (how && repair(code, how, { times: open.length, theirs }).works === 1) return i.fact;
  }
  return null;
}
