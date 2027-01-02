/** Reading an act: what it does to this person, what they make of it, and what it leaves behind. */
import type { Charge, Fact, FactId, Fn, Goal, Int, Kit, PersonId, Reading, Reads, Reason, Stance, Venue } from '@holds/contracts';
import { land, observe, placeOf, type Psyche, repair } from '../shs/rules.ts';
import { type Repair, T } from '../shs/table.ts';
import { ageOf, between, bandsOf, cardOf, codeOf, DAY, distance, eveningOf, holds, homeOf, innerOf, isFact, isKin, isPrivate, leaderOf, mourns, postsOf, type S, stanceOf, within, YEAR } from '../who.ts';
import { threats } from '../past.ts';
import { late, ofGoal, sizeOf, subject, thing } from './charge.ts';
import { denies, flip, isWrong, keptBack, nearer, outcome } from './goals.ts';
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

/** What the act does through the code alone. */
export function impact(k: Kit, who: PersonId, code: Psyche, fact: Fact, stance: Stance | undefined, s: S, loudestOnly: boolean = false): Taken {
  const venue = venueOf(who, fact.by, fact, s), say = fact.act?.say;
  const bare = !!say && !say.why && (fact.act!.verb === 'order' || fact.act!.verb === 'send-rider' || fact.act!.verb === 'call');
  const worn = fact.act?.verb === 'threaten' && !!fact.by && threats(who, fact.by, s, fact).fresh;
  const how = { now: fact.at, stance, worn, asked: again(who, fact, s), heavy: venue === 'letter' || bare, usual: isTheirWork(k, who, fact, s), age: ageOf(who, s) };
  const all = take(who, code, fact.charges, venue, innerOf(who, s), how), loud = all.noticed[0];
  return loudestOnly && loud ? take(who, code, [loud.charge], venue, innerOf(who, s), how) : all;
}

/** A plain question, when the same person has asked them something within the month already. */
function again(who: PersonId, fact: Fact, s: S): boolean {
  const plain = (f: Fact): boolean => f.act?.verb === 'ask' && !f.act.say && f.act.want.length === 0 && f.act.to.includes(who);
  if (!fact.by || !plain(fact)) return false;
  for (const f of between(who, fact.by, s)) {
    if (fact.at - f.at > 30 * DAY) return false;
    if (f.id !== fact.id && f.at <= fact.at && f.by === fact.by && plain(f)) return true;
  }
  return false;
}

interface Life { sum: Int; parts: Reason[]; waited: boolean }
/** What it does to what they want, fear, love and guard. The strongest on each side counts. */
function lifeOf(k: Kit, who: PersonId, fact: Fact, s: S, fairly: boolean): Life {
  const card = cardOf(who, s), effects: Goal[] = outcome(fact, s), plus: Reason[] = [], minus: Reason[] = [], act = fact.act;
  const put = (list: Reason[], kind: Reason['kind'], weight: Int): void => { if (weight !== 0) list.push(reason(who, kind, weight, fact.id, s)); };
  const instead = fact.by && fact.act?.verb !== 'refuse' ? askedInstead(who, fact.by, s) : null;
  if (nearer(card.want, effects) || (instead && nearer(instead.want, effects))) put(plus, 'want', k.tune('mind.read.want'));
  else if (nearer(card.settlesFor, effects)) put(plus, 'want', k.tune('mind.read.settles'));
  if (fact.by && fact.by !== who && !toldFirst(who, fact, s)) {
    if (denies(fact, card.want, s)) put(minus, 'want', -k.tune('mind.read.want'));
    else if (denies(fact, card.settlesFor, s)) put(minus, 'want', -k.tune('mind.read.settles'));
  }
  if (comforts(who, fact, s)) put(plus, 'owed', k.tune('mind.read.want'));
  if (honours(who, fact, s)) put(plus, 'kept-word', k.tune('mind.read.protects'));

  const waited = fact.kind === 'unattended' && fact.data.waited >= 0 && fact.who.includes(who);
  if (waited) {
    const d = fact.data, reasoned = d.toldWhy !== null, sent = d.sent !== null || d.word !== null;
    put(minus, 'injury', reasoned ? (excused(who, fact, s) >= 2 ? -1 : 0) : -k.tune(sent ? 'mind.read.waited.sent' : 'mind.read.waited.none'));
  } else {
    const hard = fact.charges.filter((c) => c.harm && c.size >= 2), mine = hard.some((c) => c.on.includes(who));
    const theirs = hard.some((c) => c.on.some((x) => card.caresFor.includes(x) || x === card.protects));
    if (mine && !fairly) put(minus, 'injury', -k.tune('mind.read.harm'));
    if (theirs) put(minus, 'hurts-loved', -k.tune('mind.read.harm'));
    if (fact.kind === 'vow.broken' && toThem(fact.data.vow, who, fact, s)) put(minus, 'broken-word', -k.tune('mind.read.harm'));
  }
  if (nearer(card.fear, effects)) put(minus, 'fear', -k.tune('mind.read.fear'));
  if ((fact.kind === 'told-late' && fact.who.includes(who)) || (act && act.to.includes(who) && late(act, who, s))) put(minus, 'broken-word', -k.tune('mind.read.late'));
  const best = (list: Reason[]): Int => list.reduce((n, r) => (Math.abs(r.weight) > Math.abs(n) ? r.weight : n), 0);
  return { sum: best(plus) + best(minus), parts: [...plus, ...minus], waited };
}
/** What they asked this person for instead of a wish that was refused, within the last ninety days, and the no it answered. */
function askedInstead(who: PersonId, by: PersonId, s: S): { want: Goal; no: FactId } | null {
  for (const f of between(who, by, s)) {
    if (s.slices.time.now - f.at > 90 * DAY) return null;
    const no = f.by === who && f.act?.verb === 'ask' && f.act.want[0] ? f.cause.find((id) => s.facts[id]?.act?.verb === 'refuse' && s.facts[id]?.by === by) : undefined;
    if (no) return { want: f.act!.want[0]!, no };
  }
  return null;
}
/** Since when they are at their lowest: somebody of theirs has died within ten days, or they carry seven and more. */
const low = (who: PersonId, now: Int, s: S): Int | null => mourns(who, s, 10) ?? (innerOf(who, s).load >= 7 ? now - 30 * DAY : null);
/** Somebody comes to them in their worst days, for the first time in them. Company helps some. Others need what sets them going, or what they hunger for. */
function comforts(who: PersonId, fact: Fact, s: S): boolean {
  const code = codeOf(who, s), act = fact.act, since = low(who, fact.at, s);
  if (!code || !fact.by || since === null || !act?.to.includes(who) || fact.charges.some((c) => c.harm && c.on.includes(who))) return false;
  if (stanceOf(who, fact.by, s).owes.some((o) => o.fact !== fact.id && (s.facts[o.fact]?.at ?? -YEAR) >= since)) return false;
  if (act.verb === 'see' && isPrivate(act.venue) && act.to[0] === who && repair(code, 'say_alone', { times: 0 }).works > 0) return true;
  return fact.charges.some((c) => c.mode !== 'pressed' && !c.flat && c.on.includes(who) && [4, 5].includes(placeOf(code.type, c.fn)));
}
/** What somebody gives at their own cost and wants nothing for. */
export const isGift = (who: PersonId, fact: Fact, s: S): boolean => !!fact.by && fact.charges.some((c) => c.good && c.size >= 2 && c.on.includes(who)) && !wantedOf(who, fact.by, fact, s);
/** Said before others, true, and they know it: whoever can bear it has no reason to complain. */
function fair(who: PersonId, fact: Fact, took: Taken, s: S): boolean {
  const act = fact.act, deed = isFact(act?.about) ? s.facts[act.about] : undefined;
  if (act?.verb !== 'tell' || took.part < 0 || !act.to.includes(who) || !deed || deed.by !== who || !isWrong(deed)) return false;
  return !nearer(cardOf(who, s).fear, outcome(fact, s));
}
/** Refused to their face, alone and with a reason, within the last thirty days. What then goes to somebody else is no news to them. */
export function toldFirst(who: PersonId, fact: Fact, s: S): boolean {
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
export function honours(who: PersonId, fact: Fact, s: S): boolean {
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
    if (f.id !== fact.id && f.at <= fact.at && f.by === by && f.act && f.who.includes(who) && ['order', 'ask', 'call', 'offer'].includes(f.act.verb)) return true;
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
/** A present: it moves some, others ask what it is for, and a few cannot bear to have had it. */
const GIFT: Record<Int, Reads> = { 1: 'kindness', 0: 'price', [-1]: 'debt' };
/** Which rows of the table fit, in its order. */
function rows(who: PersonId, by: PersonId, fact: Fact, total: Int, took: Taken, waited: boolean, fairly: boolean, old: Stance, s: S): Reads[] {
  const act = fact.act, card = cardOf(who, s), out: Reads[] = [], big = Math.max(0, ...fact.charges.map((c) => c.size));
  // Whoever is given grain while somebody else is punished has only watched the punishment.
  const done = fact.charges.filter((c) => c.on.includes(who) || c.on.some((x) => card.caresFor.includes(x)));
  const onThem = total <= -2 ? done.some((c) => c.mode !== 'gave' || c.flat) : done.length > 0;
  if (!seen(old) && act?.to.includes(who)) {
    // A frank word is welcome to some. The others ask themselves what you want with it.
    if (act.verb === 'ask' && act.about) out.push(took.load > 0 || took.step < 0 ? 'trap' : 'sign-of-you');
    if (act.verb === 'judge' && act.want.length === 0) out.push('permission');
  }
  const cost = fact.charges.some((c) => c.fn === 'P' && c.sign === -1 && c.on.length === 0) || fact.charges.some((c) => c.good && c.on.includes(who));
  const company = !!act && act.before.some((x) => x !== who && x !== by);
  if (fairly) out.push('sign-of-you');
  if (total >= 2 && onThem) {
    const asked = act?.cause?.some((id) => { const f = s.facts[id]; return f?.by === who && (f.act?.verb === 'threaten' || f.act?.verb === 'ask'); });
    if ((act?.verb === 'yield' || asked) && card.elsewhere.length > 0) out.push('weakness');
    const wants = wantedOf(who, by, fact, s);
    if (isGift(who, fact, s)) out.push(GIFT[repair(codeOf(who, s)!, 'gift', { times: 0 }).works] ?? 'price');
    else if ((cost && !wants) || comforts(who, fact, s)) out.push('kindness');
    if (wants || postsOf(who, s).some((p) => p.givenBy === by)) out.push('price');
    if (big === 3 && company && !hasMeans(who, s)) out.push('debt');
  } else if (total <= -2 && waited) {
    out.push(waitedBefore(who, by, fact, s) ? 'wrong' : 'sign-of-you');
  } else if (total <= -2 && onThem && merelyAsks(who, fact, s)) {
    out.push('sign-of-you');
  } else if (total <= -2 && onThem) {
    out.push(company ? 'insult' : 'wrong');
    if (card.elsewhere.length === 0 && (postsOf(who, s).some((p) => p.givenBy === by) || homeOf(who, s) === homeOf(by, s))) out.push('ownership');
  } else if (!onThem) {
    const hurt = fact.charges.flatMap((c) => (c.mode === 'gave' ? [] : c.on));
    if (total <= -2 && (sameSecret(who, by, fact, s) || hurt.some((x) => sameWalk(who, x, s)))) out.push('warning');
    if (took.part !== 0) out.push('sign-of-you');
  }
  return out;
}
/** The posts that have something to give away. */
const RICH = new Set(['steward', 'quartermaster', 'factor', 'tollmaster', 'governor']);
/** Whether they could return a great gift: with a place, men, a power, or a post that has a store or a chest. */
const hasMeans = (who: PersonId, s: S): boolean => holds(who, s).length > 0 || bandsOf(who, s).length > 0 || Object.values(s.slices.rivals.powers).some((p) => p.head === who) || postsOf(who, s).some((p) => RICH.has(p.job));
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
function sentenceOf(code: Psyche, took: Taken, s: S, who: PersonId, fairly: boolean = false): string | null {
  for (const n of took.noticed) {
    const { harm: hurts, ...c } = n.charge, harm = hurts && !fairly, step = land(code, { ...c, mode: 'shown', ...(harm ? { harm } : {}) }, 'hall', innerOf(who, s)).step;
    if (step !== 0) return sentence(code, c.fn, step > 0);
  }
  return null;
}
/** Rows of the study that no act of this game can ever fit. Whoever would be dealt one gets the next. */
const NO_HOPE = new Set(['see I', 'see P', 'name L', 'go P', 'appoint I']), NO_SCORN = new Set(['share E', 'order L', 'show E', 'seat P', 'appoint P', 'see F']);
export const happens = (row: { verb: string; fn: Fn }, hope: boolean): boolean => !(hope ? row.verb === 'wait' || NO_HOPE.has(`${row.verb} ${row.fn}`) : NO_SCORN.has(`${row.verb} ${row.fn}`));
/** What somebody had been waiting for in vain. */
function missed(fact: Fact, s: S): Fn | null {
  const demand = fact.kind === 'unattended' ? s.facts[fact.data.demand] : undefined, act = demand?.act;
  return demand ? (act?.want[0] ? ofGoal(act.want[0], s) : act?.about ? thing(act.about, s) : subject(demand))[0] : null;
}
/** The one deed that would win them, and the one they cannot respect. */
function conduct(code: Psyche, who: PersonId, fact: Fact, s: S): string | null {
  const card = cardOf(who, s), g = T.goals[code.type], hope = g.goodLeader[card.goodLeader], scorn = g.contempt[card.cannotRespect], act = fact.act;
  if (scorn?.verb === 'wait' && missed(fact, s) === scorn.fn) return sentence(code, scorn.fn, false);
  if (!act) return null;
  const bad = scorn?.verb === act.verb && fact.charges.some((c) => c.fn === scorn.fn && (scorn.sign === 0 || c.sign === scorn.sign));
  if (bad) return sentence(code, scorn.fn, false);
  // Here a thing mostly has one half only, so what they hope for may come in either, as long as nobody is pressed where they hoped for a present.
  const good = hope?.verb === act.verb && fact.charges.some((c) => c.fn === hope.fn && (c.sign === hope.sign || hope.sign === 0 || (c.mode === 'pressed') === (hope.mode === 'pressed')));
  return good ? sentence(code, hope.fn, true) : null;
}

/** 2 or more is better than they expected, -2 or less is worse. A real hurt is always worse, and a real gift always better. */
const totalOf = (who: PersonId, fact: Fact, sum: Int, fairly: boolean, s: S): Int => (!fairly && fact.charges.some((c) => c.harm && c.size >= 2 && c.on.includes(who)) ? Math.min(sum, -2) : isGift(who, fact, s) ? Math.max(sum, 2) : sum);
export function surprise(k: Kit, who: PersonId, fact: Fact, s: S): Int {
  const took = impact(k, who, codeOf(who, s)!, fact, fact.by ? stanceOf(who, fact.by, s) : undefined, s), fairly = fair(who, fact, took, s);
  return totalOf(who, fact, took.part + lifeOf(k, who, fact, s, fairly).sum, fairly, s);
}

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
  const fairly = fair(who, fact, took, s), life = lifeOf(k, who, fact, s, fairly), total = totalOf(who, fact, took.part + (against ? Math.trunc(life.sum / 2) : life.sum), fairly, s);
  const fit = rows(who, by, fact, total, took, life.waited, fairly, old, s), dreads = FEARED[cardOf(who, s).fear.that] ?? [];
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
    const size = Math.max(comforts(who, fact, s) ? 2 : 0, ...fact.charges.filter((c) => c.on.includes(who)).map((c) => c.size));
    // Debts to one person do not add up: the largest stands, and of two alike the newer.
    if (size >= 2 && !next.owes.some((o) => o.size > size)) next.owes = [{ fact: fact.id, size: size as 2 | 3 }];
  }
  if (as === 'warning') next.seenDoneToOthers = [...next.seenDoneToOthers, fact.id].slice(-2);
  const mended = mends(who, code, next, fact, s);
  if (mended) next.injuries = next.injuries.map((i) => (i.fact === mended ? { ...i, repairedBy: fact.id } : i));
  const says = conduct(code, who, fact, s)
    ?? (waited && as === 'sign-of-you' ? sentence(code, 'T', false) : as === 'sign-of-you' && total <= -2 && merelyAsks(who, fact, s) && took.noticed[0] ? sentence(code, (took.noticed.find((n) => n.step < 0) ?? took.noticed[0]).charge.fn, false) : as === 'permission' || as === 'weakness' || as === 'insult' || as === 'sign-of-you' ? sentenceOf(code, took, s, who, fair(who, fact, took, s)) : null);
  // Well meant, and the wrong thing: in such days what they stop at hurts, whoever brings it.
  const wrong = !says && fact.act?.to.includes(who) && low(who, fact.at, s) !== null && fact.charges.find((c) => c.on.includes(who) && !c.flat && placeOf(code.type, c.fn) === 7);
  if (wrong) next.sentence = { line: sentence(code, wrong.fn, false), from: [fact.id] };
  // They got what they had asked for instead: the good news and the bad cancel out.
  const instead = fact.act?.verb !== 'refuse' ? askedInstead(who, old.about, s) : null;
  if (instead && next.sentence.from.includes(instead.no) && nearer(instead.want, outcome(fact, s))) next.sentence = { line: 'sentence.none', from: [] };
  if (says) next.sentence = { line: says, from: [...(says === old.sentence.line ? old.sentence.from : []), fact.id].slice(-2) };
  return next;
}
/** The picture moves by what was done, and not by how large it seemed. */
const facingSize = (c: Charge, fact: Fact): Charge => fact.charges.find((x) => x.fn === c.fn && x.sign === c.sign && x.mode === c.mode) ?? c;

/** Every way of making up that this act is, seen from one injury. To give back silver is a deed, a payment and a present in one. */
function waysOf(who: PersonId, injury: Fact, fact: Fact, s: S): Repair[] {
  const ways: Repair[] = [], act = fact.act, circle = [who, ...cardOf(who, s).caresFor], now = outcome(fact, s);
  if (outcome(injury, s).some((g) => (g.that === 'loses' || g.that === 'is-away') && circle.some((x) => x === g.who) && nearer(flip(g), now))) ways.push('deed');
  if (injury.kind === 'vow.broken' && fact.kind === 'vow.kept' && fact.data.vow === injury.data.vow) ways.push('deed');
  if (!act?.to.includes(who) && !act?.give.some((g) => g.who === who)) return ways;
  if (act.venue === 'table' && fact.by && eveningOf(who, fact.by, fact, s)) ways.push('meal');
  if (act.verb === 'share' && fact.charges.some((c) => c.good || (c.fn === 'P' && c.sign === -1 && c.on.length === 0)) && act.give.some((g) => circle.some((x) => x === g.who) && sizeOf(g, s) >= 2)) {
    ways.push(injury.charges.some((c) => c.harm && c.on.includes(who) && (c.fn === 'P' || c.fn === 'S')) ? 'payment' : 'gift');
  }
  if (act.verb === 'tell' && act.about && (act.about === injury.id || injury.cause.some((id) => id === act.about))) ways.push(act.before.length > 0 ? 'say_public' : 'say_alone');
  return ways;
}
/** One act mends one injury, the oldest it is good for. */
function mends(who: PersonId, code: Psyche, x: Stance, fact: Fact, s: S): FactId | null {
  const open = x.injuries.filter((i) => !i.repairedBy && i.fact !== fact.id), theirs = isKin(who, x.about, s) || homeOf(who, s) === homeOf(x.about, s);
  for (const i of open) {
    const injury = s.facts[i.fact], ways = injury ? waysOf(who, injury, fact, s) : [];
    if (ways.some((how) => repair(code, how, { times: open.length, theirs }).works === 1)) return i.fact;
  }
  return null;
}
