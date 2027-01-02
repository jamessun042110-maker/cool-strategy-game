/** Bad news somebody holds: when they keep it, why, and what brings them a step nearer to saying it or a step further away. */
import type { Act, Fact, Gap, Heard, PersonId, Place, Reading, Silence } from '@holds/contracts';
import { leans, silence as natural } from '../shs/rules.ts';
import { fit, fnAt } from '../shs/rules.ts';
import { cardOf, codeOf, DAY, distant, holds, isPlace, isPrivate, leaderOf, near, placeAt, placeIn, postsOf, QUARTER, reports, serves, type S, whereIs, within } from '../who.ts';
import { jobOf } from './contact.ts';
import { answers, leftOut } from './untold.ts';
import { subject } from '../person/charge.ts';
import { concerns } from '../person/decide.ts';
import { nearer, outcome } from '../person/goals.ts';
import { unasked } from '../person/own.ts';

type Rung = Silence['rung'];
const step = (rung: Rung, by: -1 | 1, honesty: number): Rung => Math.max(1, Math.min(honesty > 3 ? 3 : 4, rung + by)) as Rung;
const honestyOf = (who: PersonId, s: S): number => s.slices.court.people[who]?.honesty ?? 3;
/** What nobody likes to bring: loss, hunger, a word or an order that was not kept, harm done to somebody. */
const BAD = new Set<Fact['kind']>([
  'store.short', 'order.bent', 'work.stopped', 'raid.done', 'starved', 'vow.broken', 'quarrel', 'gate.opened', 'fire', 'place.left', 'tie.ending', 'nerve.lost',
]);
export const unwelcome = (f: Fact): boolean => BAD.has(f.kind) || f.charges.some((c) => c.harm && c.on.length > 0);

/** Whoever was told all but one part does not know that part. */
export const without = (h: Heard, part: Gap | undefined): boolean => !!part && !!(h.as as { untold?: Gap[] } | null)?.untold?.includes(part);
const sees = (who: PersonId, f: Fact, s: S, part?: Gap): boolean => f.seenBy.includes(who) || !!s.slices.court.heard[who]?.some((h) => h.fact === f.id && !without(h, part));
/** One silence for one fact, kept from whoever they serve. Null if it is no news to that person, or nobody would expect it from them. */
export function begins(who: PersonId, f: Fact, from: PersonId, s: S): Silence | null {
  const c = codeOf(who, s), card = cardOf(who, s), now = s.slices.time.now;
  // Work that was done is reported, at most with a part left out. What was done otherwise than it was said is bad news as a whole.
  if (answers(who, f, from, s)) { const part = sees(from, f, s) || now - f.at > 60 * DAY ? null : leftOut(who, f, from, s); if (part || !unwelcome(f)) return part; }
  const gap = overlooks(who, f, s), own = !gap && ofTheirOwn(who, f, from, s);
  if (!c || who === from || f.by === from || !(unwelcome(f) || gap || own) || now - f.at > 60 * DAY || sees(from, f, s)) return null;
  if (!serves(who, from, s) && !reports(who, from, s) && !(f.by === who && f.who.includes(from))) return null;
  // It is left out without much thought, and whoever asks alone is told.
  if (gap) return { fact: f.id, about: from, rung: 2, because: 'self' };
  // Nobody had asked for it. About half come and say so. The others leave you to find out, and tell if you ask, unless they took something and are not honest.
  if (own) return { fact: f.id, about: from, rung: !distant(who, s) && leans(c, 'report') >= 0 ? 1 : honestyOf(who, s) < 2 && took(f) ? 3 : 2, because: 'self' };
  const does = outcome(f, s), mine = f.by === who, theirs = f.by !== null && (card.caresFor.includes(f.by) || card.protects === f.by), feared = nearer(card.fear, does);
  const nature = natural(c, card.rolls.silence), told = f.cause.map((id) => s.facts[id]).find((x) => x?.act?.verb === 'order' && x.by !== from && x.act.say?.aim === 'keep-from-me');
  // What their nature names has to be true as well: it was their own work, it serves them, somebody has to be spared. If it is not, they mean well.
  const under = holds(who, s).concat(postsOf(who, s).flatMap((p) => p.at).map((at) => ({ id: at }) as Place)).some((p) => !!f.where && within(f.where, placeIn(p.id)));
  const mild = nature.reason === 'purpose' || nature.reason === 'protecting' || (nature.reason === 'self' && !under) ? 'kindness' : nature.reason;
  const because: Silence['because'] = told ? 'ordered' : nearer(card.want, does) ? 'purpose' : theirs ? 'protecting' : mine ? 'self' : feared ? 'fear' : mild;
  let rung: Rung = mine || theirs || feared ? 3 : 2;
  // Whoever has waited sixty days for an evening no longer comes by themselves.
  if (leans(c, 'bad_news') >= 2 && !(from === leaderOf(s) && distant(who, s))) rung = step(rung, -1, honestyOf(who, s));
  if (nature.startsLower > 0) rung = step(rung, 1, honestyOf(who, s));
  if (honestyOf(who, s) < 2 && rung < 3) rung = 3;
  return { fact: f.id, about: from, rung: Math.min(rung, honestyOf(who, s) > 3 ? 3 : 4) as Rung, because };
}

/** They began it, whether they did it themselves or had somebody do it for them. */
const begun = (who: PersonId, f: Fact, s: S): boolean => (f.by === who ? unasked(f, who, s) : [...f.cause, ...(f.act?.cause ?? [])].some((id) => {
  const x = s.facts[id];
  return !!x && (x.kind === 'asked' || x.kind === 'order.given') && x.by === who && !!x.act?.say && unasked(x, who, s);
}));
/** Work that began with them, in a place of yours or with what is yours. */
const ofTheirOwn = (who: PersonId, f: Fact, from: PersonId, s: S): boolean => {
  const place = f.kind === 'order.done' && begun(who, f, s) ? placeAt(f.where, s) : null, power = place?.answersTo ? s.slices.rivals.powers[place.answersTo] : undefined;
  return !unwelcome(f) && !!place && (place.holder === from || power?.head === from || took(f));
};
const took = (f: Fact): boolean => !!f.act?.say && (f.act.say.means.bands.length > 0 || Object.values(f.act.say.means.stock).some((n) => n > 0));

/** What their work leaves out: whatever touches the function they stop at, or, with H as their fourth letter, who was hurt by it. */
function overlooks(who: PersonId, f: Fact, s: S): boolean {
  const c = codeOf(who, s), hurt = f.charges.some((x) => x.harm && x.on.length > 0 && !x.on.includes(who));
  if (!c || (f.act && f.by !== who) || ['answered', 'met', 'order.given', 'said'].includes(f.kind)) return false;
  return postsOf(who, s).some((p) => {
    if (!(f.by === who || p.at.some((x) => !!f.where && within(f.where, x)))) return false;
    const { gap } = fit(c, jobOf(p.job));
    return gap === 'H' ? hurt && f.by === who : gap === null && !f.act && !unwelcome(f) && (subject(f)[0] === fnAt(c.type, 7) || f.charges.some((x) => x.fn === fnAt(c.type, 7) && x.mode !== 'gave'));
  });
}

/** Somebody who has brought them bad news is paid for it, for all to see: hurt within a month (-1), or, on that same day, heeded or named (1). */
function bearer(f: Fact, s: S): { who: PersonId; pay: -1 | 1 } | null {
  const act = f.act, heard = f.by ? s.slices.court.heard[f.by] ?? [] : [], cruel = f.charges.filter((c) => c.harm || (c.mode === 'pressed' && c.size >= 2)).flatMap((c) => c.on);
  if (!act || !f.by) return null;
  for (let i = heard.length - 1; i >= 0; i--) {
    const h = heard[i]!, x = s.facts[h.fact];
    if (h.at < f.at - 30 * DAY) return null;
    if (h.at > f.at || !h.from || h.from === f.by || !x || !unwelcome(x)) continue;
    if (cruel.includes(h.from)) return { who: h.from, pay: -1 };
    const named = act.verb === 'name' && act.to.includes(h.from), heeded = act.verb !== 'ask' && (f.cause.includes(x.id) || act.cause?.includes(x.id) || act.about === x.id || act.say?.why === x.id);
    if (h.at >= f.at - DAY && (named || heeded)) return { who: h.from, pay: 1 };
  }
  return null;
}
/** What an act does at once: a punishment closes mouths, and the right word, alone, opens one. */
export function closes(who: PersonId, x: Silence, f: Fact, r: Reading, s: S): boolean {
  if (f.by !== x.about) return false;
  return r.as === 'warning' || r.as === 'trap' || bearer(f, s)?.pay === -1;
}
/** To name the town they both live in is to name nothing. */
const aboutIt = (act: Act, x: Silence, s: S): boolean => !!act.about && !(isPlace(act.about) && !act.about.includes('/')) && concerns(s.facts[x.fact], act.about);
/** The one thing that opens this silence. For a purpose there is none. */
function isOpener(who: PersonId, x: Silence, f: Fact, alone: boolean, s: S): boolean {
  const act = f.act;
  if (!act || f.by !== x.about) return false;
  switch (x.because) {
    case 'kindness': case 'ordered': return act.verb === 'ask' && alone && aboutIt(act, x, s);
    case 'self': return act.verb === 'tell' && alone && aboutIt(act, x, s) && !f.charges.some((c) => c.harm);
    case 'protecting': { const whom = s.facts[x.fact]?.by; return !!whom && act.to.includes(whom) && ['promise', 'swear', 'yield', 'share', 'name'].includes(act.verb); }
    case 'fear': return act.to.some((y) => y !== who && punished(y, x.about, s)) && f.charges.some((c) => c.mode === 'gave' && !c.harm && !c.flat && c.on.some((y) => y !== who));
    default: return false;
  }
}
/** Where it leads: from somebody they are near to or alone with to the first rung, otherwise one rung up and never above the second. Null if it is not the opener. */
export function opens(who: PersonId, x: Silence, f: Fact, s: S): Rung | null {
  const act = f.act, alone = !!act && isPrivate(act.venue) && act.before.every((y) => y === act.by || y === who) && act.to.includes(who);
  if (!isOpener(who, x, f, alone, s)) return null;
  return alone || near(who, x.about, s) ? 1 : x.rung > 2 ? (x.rung - 1) as Rung : x.rung;
}
const punished = (whom: PersonId, by: PersonId, s: S): boolean => (s.about[whom] ?? []).slice(-20).some((id) => { const f = s.facts[id]; return f?.by === by && f.act?.verb === 'judge' && f.charges.some((c) => c.on.includes(whom) && c.mode === 'pressed'); });
/** The rung a week leaves. Harm that comes near to those they love lifts it by one; a bearer who was treated well too, once for each, and never above the second. */
export function weekly(who: PersonId, x: Silence, s: S): Silence {
  const heard = s.slices.court.heard[who] ?? [], since = s.slices.time.now - 7 * DAY, start = s.facts[x.fact]?.at ?? 0, card = cardOf(who, s), kind: PersonId[] = [], before: PersonId[] = [];
  if (x.because === 'purpose' || x.rung === 1) return x;
  for (let i = heard.length - 1; i >= 0 && heard[i]!.at >= start; i--) {
    const h = heard[i]!, f = s.facts[h.fact];
    if (!f || f.id === x.fact) continue;
    if (h.at >= since && f.by !== x.about && f.charges.some((c) => c.harm && c.on.some((y) => card.caresFor.includes(y)))) return { ...x, rung: (x.rung - 1) as Rung };
    const paid = x.rung > 2 && f.by === x.about ? bearer(f, s) : null;
    if (paid?.pay === 1) (h.at >= since ? kind : before).push(paid.who);
  }
  return kind.some((y) => y !== who && !before.includes(y)) ? { ...x, rung: Math.max(2, x.rung - 1) as Rung } : x;
}
export const told = (x: Silence): Silence => ({ ...x, rung: 1 });
export const down = (who: PersonId, x: Silence, s: S): Silence => ({ ...x, rung: step(x.rung, 1, honestyOf(who, s)), because: x.because === 'kindness' ? 'fear' : x.because });
const underway = (who: PersonId, x: Silence, s: S): boolean => (s.about[who] ?? []).slice(-30).some((id) => { const f = s.facts[id]; return f?.by === who && f.act?.verb === 'tell' && f.act.about === x.fact && f.act.to.includes(x.about); });
/** Whoever is ready to say it says it to them, or writes, if nobody nearer to it does. `asked`: they have just sat down together, so it no longer counts how long ago the last evening was. */
export function says(who: PersonId, x: Silence, s: S, asked: boolean = false): Act | null {
  const here = whereIs(who, s), there = whereIs(x.about, s);
  if (x.rung !== 1 || !here || sees(x.about, s.facts[x.fact]!, s, x.part) || (!asked && x.about === leaderOf(s) && distant(who, s)) || underway(who, x, s)) return null;
  const same = there !== null && placeIn(there) === placeIn(here);
  return { by: who, verb: 'tell', to: [x.about], venue: same ? 'table' : 'letter', at: here, before: [], about: x.fact, say: null, give: [], want: [], until: null, cause: [x.fact] };
}
const ASKING = new Set<Fact['kind']>(['asked', 'order.given', 'war.called']);
/**
 * You have heard of it, so they keep nothing from you any more. What somebody keeps back when they say yes and mean no is their no, and not your asking:
 * that lasts until they have told you, until it is done all the same, or for a season.
 */
export function known(who: PersonId, x: Silence, s: S): boolean {
  const f = s.facts[x.fact], no = f && f.by === x.about && ASKING.has(f.kind) && !!f.act?.to.includes(who);
  if (!f || !no) return !f || sees(x.about, f, s, x.part);
  if (s.slices.time.now - f.at > QUARTER) return true;
  return (s.about[who] ?? []).slice(-60).some((id) => {
    const g = s.facts[id];
    return g?.by === who && g.at >= f.at && ((g.kind === 'answered' && g.act?.verb === 'ask' && g.act.about === f.id && g.data.does === 'as-you-would') || ((g.kind === 'order.done' || g.kind === 'order.bent') && g.cause.includes(f.id)));
  });
}
