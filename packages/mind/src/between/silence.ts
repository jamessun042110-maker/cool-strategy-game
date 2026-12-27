/** Bad news somebody holds: when they keep it, why, and what brings them a step nearer to saying it or a step further away. */
import type { Act, Fact, PersonId, Reading, Silence } from '@holds/contracts';
import { leans, silence as natural } from '../shs/rules.ts';
import { cardOf, codeOf, DAY, isPrivate, placeIn, serves, type S, whereIs } from '../who.ts';
import { concerns } from '../person/decide.ts';
import { nearer, outcome } from '../person/goals.ts';

type Rung = Silence['rung'];
const step = (rung: Rung, by: -1 | 1, honesty: number): Rung => Math.max(1, Math.min(honesty > 3 ? 3 : 4, rung + by)) as Rung;
const honestyOf = (who: PersonId, s: S): number => s.slices.court.people[who]?.honesty ?? 3;
/** What nobody likes to bring: loss, hunger, a word or an order that was not kept, harm done to somebody. */
const BAD = new Set<Fact['kind']>([
  'store.short', 'order.bent', 'work.stopped', 'raid.done', 'band.left', 'starved', 'vow.broken', 'quarrel', 'gate.opened', 'fire', 'place.left', 'tie.ending', 'nerve.lost',
]);
export const unwelcome = (f: Fact): boolean => BAD.has(f.kind) || f.charges.some((c) => c.harm && c.on.length > 0);

const sees = (who: PersonId, f: Fact, s: S): boolean => f.seenBy.includes(who) || !!s.slices.court.heard[who]?.some((h) => h.fact === f.id);
/** One silence for one fact, kept from whoever they serve. Null if it is no news to that person, or nobody would expect it from them. */
export function begins(who: PersonId, f: Fact, from: PersonId, s: S): Silence | null {
  const c = codeOf(who, s), card = cardOf(who, s), now = s.slices.time.now;
  if (!c || who === from || f.by === from || !unwelcome(f) || now - f.at > 60 * DAY || sees(from, f, s)) return null;
  if (!serves(who, from, s) && !(f.by === who && f.who.includes(from))) return null;
  const does = outcome(f, s), own = f.by === who, theirs = f.by !== null && (card.caresFor.includes(f.by) || card.protects === f.by), feared = nearer(card.fear, does);
  const nature = natural(c, card.rolls.silence), told = f.cause.map((id) => s.facts[id]).find((x) => x?.act?.verb === 'order' && x.by !== from && x.act.say?.aim === 'keep-from-me');
  const because: Silence['because'] = told ? 'ordered' : nearer(card.want, does) ? 'purpose' : theirs ? 'protecting' : own ? 'self' : feared ? 'fear' : nature.reason === 'ordered' ? 'fear' : nature.reason;
  let rung: Rung = own || theirs || feared ? 3 : 2;
  if (leans(c, 'bad_news') >= 2) rung = step(rung, -1, honestyOf(who, s));
  if (nature.startsLower > 0) rung = step(rung, 1, honestyOf(who, s));
  if (honestyOf(who, s) < 2 && rung < 3) rung = 3;
  return { fact: f.id, about: from, rung: Math.min(rung, honestyOf(who, s) > 3 ? 3 : 4) as Rung, because };
}

/** Whoever brought this person bad news within a month, and is now treated well or badly for all to see. */
function bearer(f: Fact, s: S): -1 | 0 | 1 {
  const to = f.act?.to[0], heard = f.by ? s.slices.court.heard[f.by] ?? [] : [];
  if (!to || !f.by) return 0;
  let brought = false;
  for (let i = heard.length - 1; i >= 0 && !brought; i--) {
    const h = heard[i]!, x = s.facts[h.fact];
    if (h.at < f.at - 30 * DAY) break;
    brought = h.from === to && !!x && unwelcome(x);
  }
  if (!brought) return 0;
  const on = f.charges.filter((c) => c.on.includes(to));
  return on.some((c) => c.harm || (c.mode === 'pressed' && c.size >= 2)) ? -1 : on.some((c) => c.mode === 'gave' && !c.flat && c.size >= 2) ? 1 : 0;
}
/** What an act does at once: a punishment closes mouths, and the right word, alone, opens one. */
export function closes(who: PersonId, x: Silence, f: Fact, r: Reading, s: S): boolean {
  if (f.by !== x.about) return false;
  return r.as === 'warning' || r.as === 'trap' || bearer(f, s) < 0;
}
const aboutIt = (act: Act, x: Silence, s: S): boolean => !!act.about && concerns(s.facts[x.fact], act.about);
/** The one thing that opens this silence. For a purpose there is none. */
export function opens(who: PersonId, x: Silence, f: Fact, s: S): boolean {
  const act = f.act, alone = !!act && isPrivate(act.venue) && act.before.every((y) => y === act.by || y === who) && act.to.includes(who);
  if (!act || f.by !== x.about) return false;
  switch (x.because) {
    case 'kindness': case 'ordered': return act.verb === 'ask' && alone && aboutIt(act, x, s);
    case 'self': return act.verb === 'tell' && alone && aboutIt(act, x, s) && !f.charges.some((c) => c.harm);
    case 'protecting': { const whom = s.facts[x.fact]?.by; return !!whom && act.to.includes(whom) && ['promise', 'swear', 'yield', 'share', 'name'].includes(act.verb); }
    case 'fear': return act.to.some((y) => y !== who && punished(y, x.about, s)) && f.charges.some((c) => c.mode === 'gave' && !c.harm && !c.flat && c.on.some((y) => y !== who));
    default: return false;
  }
}
const punished = (whom: PersonId, by: PersonId, s: S): boolean => (s.about[whom] ?? []).slice(-20).some((id) => { const f = s.facts[id]; return f?.by === by && f.act?.verb === 'judge' && f.charges.some((c) => c.on.includes(whom) && c.mode === 'pressed'); });
/** What a week does: somebody who brought bad news was treated well, or harm has come near to those they love. */
export function loosens(who: PersonId, x: Silence, s: S): boolean {
  const heard = s.slices.court.heard[who] ?? [], since = s.slices.time.now - 7 * DAY, card = cardOf(who, s);
  for (let i = heard.length - 1; i >= 0 && heard[i]!.at >= since; i--) {
    const f = s.facts[heard[i]!.fact];
    if (!f || f.id === x.fact) continue;
    if (f.by === x.about && bearer(f, s) > 0) return true;
    if (f.by !== x.about && f.charges.some((c) => c.harm && c.on.some((y) => card.caresFor.includes(y)))) return true;
  }
  return false;
}
export const up = (x: Silence): Silence => ({ ...x, rung: Math.max(1, x.rung - 1) as Rung });
export const down = (who: PersonId, x: Silence, s: S): Silence => ({ ...x, rung: step(x.rung, 1, honestyOf(who, s)), because: x.because === 'kindness' ? 'fear' : x.because });
/** Whoever is ready to say it says it to them, or writes, if nobody nearer to it does. */
export function says(who: PersonId, x: Silence, s: S): Act | null {
  const here = whereIs(who, s), there = whereIs(x.about, s);
  if (x.rung !== 1 || !here || sees(x.about, s.facts[x.fact]!, s)) return null;
  const near = there !== null && placeIn(there) === placeIn(here);
  return { by: who, verb: 'tell', to: [x.about], venue: near ? 'table' : 'letter', at: here, before: [], about: x.fact, say: null, give: [], want: [], until: null, cause: [x.fact] };
}
export const known = (x: Silence, s: S): boolean => { const f = s.facts[x.fact]; return !f || sees(x.about, f, s); };
