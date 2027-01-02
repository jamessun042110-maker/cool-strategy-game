/**
 * The moments a life turns on: somebody of theirs dies, what they want goes to another, or they get it, or a great gift comes. Then nobody does nothing. What they do within
 * three days shows more of them than a year of ordinary days, so there is an act for each function, and one that everybody can do.
 */
import type { Act, Fact, FactId, Fn, Goal, Int, Kit, PersonId, PowerId } from '@holds/contracts';
import { fnAt, type Psyche } from '../shs/rules.ts';
import { bandsOf, cardOf, DAY, homeOf, isKin, isPlace, isPrivate, leaderOf, placeIn, type S, whereIs, YEAR } from '../who.ts';
import { denies, effects, nearer, outcome } from './goals.ts';
import { desk, samePlace, sentence } from './own.ts';
import { isGift, toldFirst } from './read.ts';

export interface Moment { is: 'death' | 'lost' | 'granted' | 'given'; fact: Fact }
const RULES = new Set<Fact['kind']>(['shared', 'post.given', 'person.married', 'vow.kept', 'place.joined', 'said']);
/** Whether this piece of news is such a moment for them. */
export function turns(who: PersonId, f: Fact, s: S): Moment | null {
  const card = cardOf(who, s);
  if (f.kind === 'person.died') return f.who.some((x) => x !== who && (isKin(who, x, s) || card.caresFor.includes(x))) ? { is: 'death', fact: f } : null;
  if (!f.by || f.by === who || !RULES.has(f.kind) || Object.values(s.slices.rivals.powers).some((w) => w.head === who)) return null;
  if (denies(f, card.want, s)) return toldFirst(who, f, s) ? null : { is: 'lost', fact: f };
  if (f.kind !== 'said' && nearer(card.want, outcome(f, s))) return { is: 'granted', fact: f };
  return f.kind === 'shared' && f.act?.to.includes(who) && isGift(who, f, s) ? { is: 'given', fact: f } : null;
}
/** The heaviest such moment of these three days that they have done nothing about yet. */
export function moment(who: PersonId, s: S): Moment | null {
  const heard = s.slices.court.heard[who] ?? [], now = s.slices.time.now;
  let found: Moment | null = null;
  for (let i = heard.length - 1; i >= 0 && now - heard[i]!.at <= 3 * DAY; i--) {
    const f = s.facts[heard[i]!.fact], m = f && turns(who, f, s);
    if (m && (!found || WEIGHT[m.is] > WEIGHT[found.is]) && !did(who, m.fact.id, s)) found = m;
  }
  return found;
}
/** A present does not make anybody forget a death. Of two that weigh the same the last counts. */
const WEIGHT: Record<Moment['is'], Int> = { death: 3, lost: 2, granted: 1, given: 0 };
/** Told alone and why that they will not get it, they name on the spot what they would settle for. If that is nothing of their own, their hunger names it. */
export function instead(who: PersonId, c: Psyche, f: Fact, s: S): Act | null {
  const { settlesFor, want } = cardOf(who, s), act = f.act, gets = (what: Goal['what'], n?: number): Goal => ({ that: 'gets', who, what, ...(n ? { n } : {}) });
  if (act?.verb !== 'refuse' || !act.to.includes(who) || !isPrivate(act.venue) || act.before.some((x) => x !== who && x !== act.by) || f.charges.some((x) => x.harm) || turns(who, f, s)?.is !== 'lost') return null;
  // A word before everybody about something they did, their word that it will not happen again, a day, the reason: each asks for what they go without.
  const praise = (s.about[who] ?? []).slice(-30).reverse().find((id) => { const x = s.facts[id]; return x?.by === who && (x.kind === 'order.done' || x.kind === 'field.won' || x.kind === 'vow.kept'); });
  const HUNGER: Record<Fn, Goal> = {
    F: gets('s:hands', 10), S: gets('t:rest'), E: praise ? gets(praise) : gets('t:seat'), R: { that: 'breaks', who: act.by, what: who, not: true }, I: gets('t:freedom'), T: want, P: gets('s:silver', 20), L: { that: 'learns', who, what: f.id },
  };
  const ask = settlesFor.what === 's:silver' ? HUNGER[fnAt(c.type, 5)] : settlesFor;
  return { by: who, verb: 'ask', to: [act.by], venue: act.venue, at: act.at, before: [], about: ask.what, say: null, give: [], want: [ask], until: ask === HUNGER.T ? f.at + YEAR : null, cause: [f.id] };
}
const did = (who: PersonId, fact: FactId, s: S): boolean =>
  (s.about[who] ?? []).slice(-30).some((id) => { const f = s.facts[id]; return f?.by === who && f.act?.by === who && f.cause.includes(fact); });

/** What they do about it: through what is strained in them, or else through their tool, then what they lead with. Never through their brake, and never what they have sworn not to do. */
export function after(k: Kit, who: PersonId, c: Psyche, m: Moment, s: S): { does: Act; fn: Fn } | null {
  const d = desk(k, who, c, [m.fact.id], s), card = cardOf(who, s), leader = leaderOf(s), f = m.fact, first = c.order[0];
  if (!d) return null;
  const { at, near, people, alive, put, deed } = d, busy = !!s.slices.time.bodies[who]?.doing, home = homeOf(who, s) ?? at, band = bandsOf(who, s)[0];
  // Whom they tell or ask: whoever did it, or whoever they serve. Before everybody if they are like that, and by letter if they must.
  const turn = alive(f.by) && m.is !== 'death' ? f.by : d.boss ?? leader, there = samePlace(turn, at, s), others = people.filter((x) => x !== turn).slice(0, 12);
  const to = (verb: 'ask' | 'tell' | 'offer', more: Partial<Act>): void => put({ verb, to: [turn], ...(there ? first === 'D' ? { venue: 'hall', before: others } : { venue: 'table' } : { venue: 'letter' }), ...more });
  const visit = (x: PersonId | undefined, more: Partial<Act> = {}): void => { const w = x && whereIs(x, s); if (x && w) put({ verb: samePlace(x, at, s) || !busy ? 'see' : 'tell', to: [x], venue: samePlace(x, at, s) || !busy ? 'table' : 'letter', at: w, about: f.id, ...more }); };
  const left = [...(m.is === 'death' ? card.caresFor.filter((x) => isKin(who, x, s) || f.who.some((y) => isKin(x, y, s))) : []), ...card.caresFor, ...near, ...card.talksTo].filter((x) => alive(x) && x !== leader);
  const gets = (what: Goal['what']): Goal => ({ that: 'gets', who, what }), aloud = (): void => put({ verb: 'tell', to: [others[0] ?? turn], about: f.id, before: others.slice(1), venue: others.length > 0 ? 'hall' : 'letter' });
  const { powers } = s.slices.rivals, what = card.want.what, thing = isPlace(what) ? placeIn(what) : at;
  const BY: Record<Fn, () => void> = m.is === 'death' ? {
    F: () => (alive(f.by) ? put({ verb: 'threaten', to: [f.by], venue: samePlace(f.by, at, s) ? 'hall' : 'letter', before: samePlace(f.by, at, s) ? others : [], about: f.id, give: [{ that: 'dies', who: f.by, what: null }] }) : deed('guard', home, band ? { bands: [band.id] } : {})),
    S: () => put({ verb: 'see', to: [...new Set(left)].filter((x) => samePlace(x, at, s)).slice(0, 4).concat(left.some((x) => samePlace(x, at, s)) ? [] : [turn]), venue: 'table', about: 's:grain' }),
    E: aloud,
    R: () => visit(left[0] ?? turn),
    I: () => to('ask', { about: f.id, want: [{ that: 'is-away', who, what: at }] }),
    T: () => to('tell', { about: f.id }),
    P: () => deed('build', at),
    L: () => to('ask', { about: f.id, say: sentence('count', home, at, {}) }),
  } : m.is === 'lost' ? {
    F: () => (band ? put({ verb: 'show', to: [turn], about: band.id, venue: 'hall', before: others }) : deed('guard', home)),
    S: () => deed('come-back', home),
    E: aloud,
    R: () => visit(left[0] ?? near[0]),
    I: () => { const w = card.elsewhere[0], head = w ? powers[w as PowerId]?.head : null; if (alive(head) && head !== f.by) put({ verb: 'offer', to: [head], venue: 'letter', give: [{ that: 'comes', who, what: w! }], want: [card.settlesFor] }); else to('offer', { give: [{ that: 'moves', who, what: at }], want: [gets('t:freedom')] }); },
    T: () => to('ask', { about: what ?? f.id, want: [card.want] }),
    P: () => to('ask', { about: f.id, want: [card.settlesFor] }),
    L: () => to('ask', { about: f.id }),
  } : m.is === 'given' ? {
    // A day of their own for the giver, a meal, a word to everybody, their company, something you did not know, a thing that lasts, or what came of it.
    F: () => deed('guard', d.close ? at : home, band ? { bands: [band.id] } : {}),
    S: () => put({ verb: 'see', to: [...new Set([turn, ...left])].filter((x) => samePlace(x, at, s)).slice(0, 4), venue: 'table', about: 's:grain' }),
    E: aloud,
    R: () => visit(turn),
    I: () => deed('find-out', at),
    T: () => to('tell', { about: f.id }),
    P: () => deed('build', home),
    L: () => deed('count', home),
  } : {
    F: () => deed('guard', thing, band ? { bands: [band.id] } : {}),
    S: () => put({ verb: 'see', to: [...new Set([...left, ...others])].filter((x) => samePlace(x, at, s)).slice(0, 6).concat(others.length > 0 ? [] : [turn]), venue: 'table', about: 's:grain' }),
    E: aloud,
    R: () => visit(turn),
    I: () => deed('find-out', thing),
    T: () => to('tell', { about: f.id }),
    P: () => deed('build', thing),
    L: () => deed('count', thing),
  };
  for (const fn of new Set([...(c.accent && c.accent !== fnAt(c.type, 7) ? [c.accent] : []), ...([2, 1, 5, 6, 3, 4, 8] as const).map((place) => fnAt(c.type, place))])) {
    d.out.length = 0;
    BY[fn]();
    const does = d.out[0];
    if (does && !does.to.includes(who) && (does.verb === 'go' ? !busy : does.to.length > 0) && !nearer(card.line, effects(does, s))) return { does, fn };
  }
  return null;
}
