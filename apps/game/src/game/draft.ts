/** One form becomes one act. No verb has code of its own. Words stand elsewhere. */
import type { Act, Aim, Form, Gap, Goal, Line, Minute, PersonId, Ref, Sentence, Stock, View } from '@holds/contracts';
import { BREATH, DAY, GOALS_AT_MOST } from '../numbers.ts';
import { LEFT } from '../words.ts';
import type { Draft } from './types.ts';

/** Every piece a sentence can have, in the order in which it is read. */
export const PIECES = ['to', 'aim', 'about', 'claim', 'give', 'want', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why', 'until'] as const;
export type Piece = (typeof PIECES)[number];
export const TELL_ME = ['when-done', 'when-changed', 'on-the-day'] as const;
/** Whatever the form offers, and nothing else. */
const stocksOf = (m: { stock: Partial<Record<Stock, number>> } | null | undefined): Stock[] => Object.keys(m?.stock ?? {}) as Stock[];

/** The same form after the View has been made anew. Nobody names forms, so this is worked out from what does not change with the clock. */
export const keyOf = (f: Form): string => [f.verb, f.venue, f.at, [...f.to].sort().join('+'), [...f.about].sort().join('+'), f.aims.join('+')].join('|');
/** Where the draft of a sentence is kept: one for each verb, person and matter, so that a ban for the cellar is not in the order for the gate. */
export const draftKey = (f: Form, who: PersonId | undefined, about?: Ref): string => `${f.verb}|${who ?? [...f.to].sort().join('+')}|${f.to.length || who ? '' : f.at}|${about ?? (f.about.length === 1 ? f.about[0] : '')}`;

export const findForm = (v: View, key: string): Form | undefined => v.can.find((f) => keyOf(f) === key);
export const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Whether a piece has a place in this form at all. A piece that has none is not a gap and is not drawn. */
export function offers(f: Form, p: Piece): boolean {
  switch (p) {
    case 'to': return f.to.length > 0;
    case 'aim': return f.aims.length > 1 || (f.aims.length === 1 && f.parts.includes('aim'));
    case 'about': return f.about.length > 0 || f.parts.includes('about');
    case 'claim': return (f.goals?.claim?.length ?? 0) > 0;
    case 'give': return (f.goals?.give?.length ?? 0) > 0;
    case 'want': return (f.goals?.want?.length ?? 0) > 0;
    case 'until': return (f.untils?.length ?? 0) > 0;
    case 'means': return f.parts.includes('means') && hasMeans(f);
    case 'doNot': return f.parts.includes('doNot') && (f.nots?.length ?? 0) > 0;
    case 'ifThen': return f.parts.includes('ifThen') && (f.goals?.sign?.length ?? 0) > 0 && f.aims.length > 0;
    case 'why': return f.parts.includes('why') && (f.goals?.why?.length ?? 0) > 0;
    default: return f.parts.includes(p);
  }
}
/** Nobody is asked who goes along where only grain or silver can be given. */
const hasPeople = (f: Form): boolean => !!f.means && f.means.bands.length + f.means.people.length > 0;
const hasMeans = (f: Form): boolean => !!f.means && (stocksOf(f.means).some((s) => (f.means!.stock[s] ?? 0) > 0) || f.means.bands.length > 0 || f.means.people.length > 0);

/** May it be left open? What stands in `parts` may. Goals may, as long as one of them is there. The others have to be chosen. */
export const mayStayOpen = (f: Form, p: Piece): boolean =>
  p !== 'aim' && (p === 'give' || p === 'want' || p === 'until' || (f.parts as readonly string[]).includes(p));

/** What the draft holds before anybody has chosen: pieces with only one possible value are filled. */
export function begin(f: Form, known: Partial<Draft> = {}): Draft {
  const d: Draft = { parts: {}, ...known };
  // Where the player comes from may name things this form cannot take.
  if (d.about !== undefined && !f.about.includes(d.about)) delete d.about;
  if (d.to?.some((p) => !f.to.includes(p))) delete d.to;
  if (!d.to && f.to.length > 0 && (f.to.length === 1 || (f.upTo ?? 1) >= f.to.length)) d.to = f.to.length === 1 ? [...f.to] : f.to.slice(0, f.upTo ?? 1);
  if (d.about === undefined && f.about.length === 1 && (!f.parts.includes('about') || isBare(f))) d.about = f.about[0]!;
  // With one aim and no 'aim' among the parts, the sentence has that aim and nobody is asked for it.
  if (d.aim === undefined && f.aims.length === 1 && (!f.parts.includes('aim') || isBare(f))) d.aim = f.aims[0]!;
  if (d.until === undefined && f.verb === 'wait' && f.untils?.length === 1) d.until = f.untils[0]!;
  return d;
}

/** What the world has taken away since the draft was written: somebody died, a place closed, a man is no longer free. */
export function mend(v: View, f: Form, d: Draft): { draft: Draft; went: Piece[] } {
  const out: Draft = { ...d, parts: { ...d.parts } };
  const went: Piece[] = [];
  const drop = (p: Piece, cut: () => void) => { cut(); went.push(p); };
  if (out.to?.some((p) => !f.to.includes(p))) drop('to', () => { out.to = out.to!.filter((p) => f.to.includes(p)); });
  if (out.aim && !f.aims.includes(out.aim)) drop('aim', () => { delete out.aim; });
  if (out.about && !f.about.includes(out.about)) drop('about', () => { delete out.about; });
  if (out.claims && !f.goals?.claim?.some((g) => same(g, out.claims))) drop('claim', () => { delete out.claims; });
  for (const side of ['give', 'want'] as const) {
    const all = f.goals?.[side] ?? [];
    if (out[side]?.some((g) => !all.some((a) => sameGoal(a, g)))) drop(side, () => { out[side] = out[side]!.filter((g) => all.some((a) => sameGoal(a, g))); });
  }
  if (out.parts.doNot && !notsFor(f, out).some((n) => same(n, out.parts.doNot))) drop('doNot', () => { delete out.parts.doNot; });
  if (out.parts.ifThen && !(f.goals?.sign?.some((s) => same(s, out.parts.ifThen!.sign)) && f.aims.includes(out.parts.ifThen.then))) drop('ifThen', () => { delete out.parts.ifThen; });
  if (out.parts.why && !f.goals?.why?.some((w) => same(w, out.parts.why))) drop('why', () => { delete out.parts.why; });
  if (out.parts.by && out.parts.by <= v.now) drop('by', () => { delete out.parts.by; });
  if (out.parts.at && !v.places.some((p) => p.id === out.parts.at)) drop('at', () => { delete out.parts.at; });
  if (out.parts.means && !within(out.parts.means, f.means)) drop('means', () => { delete out.parts.means; });
  if (out.until && !f.untils?.some((u) => same(u, out.until))) drop('until', () => { delete out.until; });
  return { draft: out, went };
}
/** The same goal, whatever amount stands in it. */
export const sameGoal = (a: Goal, b: Goal): boolean => same({ ...a, n: 0 }, { ...b, n: 0 });
function within(m: Sentence['means'], most: Form['means']): boolean {
  return !!most && stocksOf(m).every((s) => (m.stock[s] ?? 0) <= (most.stock[s] ?? 0))
    && m.bands.every((b) => most.bands.includes(b)) && m.people.every((p) => most.people.includes(p));
}

export function isOpen(d: Draft, p: Piece): boolean {
  switch (p) {
    case 'to': return !d.to || d.to.length === 0;
    case 'aim': return d.aim === undefined;
    case 'about': return d.about === undefined;
    case 'claim': return d.claims === undefined;
    case 'give': return !d.give || d.give.length === 0;
    case 'want': return !d.want || d.want.length === 0;
    case 'until': return d.until === undefined || d.until === null;
    default: return d.parts[p] === undefined || d.parts[p] === null;
  }
}
/** The piece that still has to be chosen before anything can be said, or null. */
export function lacks(f: Form, d: Draft): Piece | null {
  for (const p of PIECES) if (offers(f, p) && !mayStayOpen(f, p) && isOpen(d, p)) return p;
  const goals = (['give', 'want'] as const).filter((p) => offers(f, p));
  // To take nothing from somebody is a judgement too, and it has to be said: an empty list was chosen, a missing one was not.
  if (f.verb === 'judge' && goals.includes('want')) return d.want === undefined ? 'want' : null;
  if (goals.length > 0 && goals.every((p) => isOpen(d, p))) return goals.includes('want') && f.verb === 'order' ? 'want' : goals[0]!;
  return null;
}
/** What each aim can be about, by the first letter of a name: people, places, stocks, powers, bands. A matter fits everywhere, and an aim that is not here takes anything. */
const SUITS: Partial<Record<Aim, string>> = {
  hold: 'l', take: 'lb', open: 'ls', bring: 'psb', 'win-over': 'pwlb', guard: 'plsb', feed: 'lpb', build: 'l', count: 'slb', chase: 'pbw', escort: 'pbs', collect: 's', govern: 'l', marry: 'pw',
  raid: 'lw', burn: 'l', cross: 'l', leave: 'l', spend: 's', 'come-back': 'l', 'send-word': 'pwl',
};
export const suits = (a: Aim, r: Ref): boolean => r.startsWith('f:') || (SUITS[a]?.includes(r[0]!) ?? true);
/** What makes sense beside what is chosen already. Nobody takes or raids what is theirs (`mine`). If nothing would be left, everything stays. */
export function aimsFor(f: Form, d: Draft, mine: (r: Ref) => boolean = () => false): Aim[] {
  const fit = d.about ? f.aims.filter((a) => a === d.aim || (suits(a, d.about!) && !(GRABS.has(a) && mine(d.about!)))) : f.aims;
  return fit.length > 0 ? fit : f.aims;
}
export function mattersFor(f: Form, d: Draft, mine: (r: Ref) => boolean = () => false): Ref[] {
  const fit = d.aim ? f.about.filter((r) => r === d.about || (suits(d.aim!, r) && !(GRABS.has(d.aim!) && mine(r)))) : f.about;
  return fit.length > 0 ? fit : f.about;
}
const GRABS = new Set<Aim>(['take', 'raid']);

/** Who is told to do something, and so decides whatever was not said. */
export const isTold = (f: Form): boolean => f.verb === 'order' || f.verb === 'send-rider';
/** A gate lets people in, and a store lets something out. */
export const isGate = (r: Ref | null | undefined): boolean => !!r && /gate|^f:/.test(r);
const gapsOf = (aim: Aim | undefined, about: Ref | null | undefined): readonly [Gap, string][] => (aim ? LEFT[aim === 'open' && about && !isGate(about) ? 'store' : aim] ?? [] : []);
/** The decisions that are left to whoever is told: what nobody has said yet, of the three that weigh most for this aim. */
export const leftTo = (s: { aim?: Aim; about?: Ref | null }, open: (p: Gap) => boolean): [Gap, string][] => gapsOf(s.aim, s.about).filter(([p]) => open(p));
/** The piece that has to be said before the sentence is a whole one. "Take" alone is none, even where the form would let it pass. */
export function needs(f: Form, d: Draft): Piece | null {
  const must = lacks(f, d);
  // "Tell me" is no question. What it is about has to be picked, wherever there is something to pick.
  if (!must && f.verb === 'ask' && f.about.length > 0 && isOpen(d, 'about')) return 'about';
  if (must || !isTold(f) || !d.aim || !offers(f, 'about') || !isOpen(d, 'about')) return must;
  return d.aim === 'decide-yourself' || d.aim === 'come-back' || d.aim === 'send-word' || d.aim === 'leave' || gapsOf(d.aim, null).some(([p]) => p === 'about') ? null : 'about';
}
/** The gap that opens after a choice: the next one in the list, so that one sees where the words come from. */
export function nextGap(f: Form, d: Draft, after: Piece | null): Gap | null {
  if (!isTold(f) || needs(f, d)) return null;
  const list = gapsOf(d.aim, d.about).map(([p]) => p), from = after ? list.indexOf(after as Gap) : -1, open = unsaid(f, d).left.map(([p]) => p);
  return after && from < 0 && after !== 'aim' && after !== 'about' ? null : list.slice(from + 1).find((p) => open.includes(p)) ?? null;
}
/** What could be said and has not been: what is left to them, whether something can be forbidden, and the rest. */
export function unsaid(f: Form, d: Draft): { left: [Gap, string][]; forbid: boolean; more: Piece[] } {
  const all = PIECES.filter((p) => offers(f, p) && isOpen(d, p) && (p !== 'at' || !f.ats || (d.aim !== undefined && !!f.ats[d.aim])) && mayStayOpen(f, p) && p !== 'about' && !(p === 'doNot' && notsFor(f, d).length === 0));
  const left = isTold(f) ? leftTo(d, (p) => (p === 'about' ? offers(f, 'about') && isOpen(d, 'about') : (all as string[]).includes(p))).filter(([p, text]) => p !== 'means' || !text.startsWith('who') || hasPeople(f)) : [];
  return { left, forbid: isTold(f) && all.includes('doNot'), more: all.filter((p) => !left.some(([q]) => q === p) && !(isTold(f) && p === 'doNot')) };
}
/** What can be forbidden along with this aim. "Open the gate. Do not open the gate." is no order. */
export const notsFor = (f: Form, d: Draft): NonNullable<Form['nots']> => (f.nots ?? []).filter((n) => !(n.aim === d.aim && (n.about === null || n.about === (d.about ?? null))));
export const clear = (d: Draft, p: Piece): Draft => {
  const out: Draft = { ...d, parts: { ...d.parts } };
  if (p === 'to' || p === 'aim' || p === 'about' || p === 'give' || p === 'want' || p === 'until') delete out[p];
  else if (p === 'claim') delete out.claims;
  else delete out.parts[p];
  return out;
};

/** Explained properly, or said in passing. */
export const explained = (d: Draft): boolean => !!(d.parts.doNot || d.parts.ifThen || d.parts.why);
/** Explaining takes time: the price changes as soon as one of three parts is filled. */
export const price = (f: Form, d: Draft): Minute => (explained(d) ? f.full ?? f.costs : f.costs);

export function toAct(v: View, f: Form, d: Draft, more: Partial<Act> = {}): Act {
  const left = f.parts.filter((p): p is Gap => p !== 'aim' && isOpen(d, p));
  // A form that does not offer the part has one aim, and the sentence has it. A refusal keeps its reason this way.
  const aim = d.aim ?? (f.parts.includes('aim') ? undefined : f.aims[0]);
  const say: Sentence | null = aim !== undefined ? {
    aim, about: d.about ?? null, at: null, by: null, means: { stock: {}, bands: [], people: [] },
    doNot: null, ifThen: null, tellMe: null, why: null, ...d.parts, left,
  } : null;
  return {
    by: v.me.id, verb: f.verb, to: (d.to ?? []).slice(0, f.upTo ?? 1), venue: f.venue, at: f.at, before: f.seenBy,
    about: d.about ?? null, say, give: d.give ?? [], want: d.want ?? [], until: d.until ?? null,
    ...(d.claims ? { claims: d.claims } : {}), ...more,
  };
}
/** One value, one press: nothing is left to choose, so the verb says it at once. What could only be added counts as a choice. */
export function isBare(f: Form): boolean {
  return f.to.length <= Math.max(1, f.upTo ?? 1) && f.about.length <= 1 && f.aims.length <= 1 && f.parts.every((p) => (p === 'about' || p === 'aim' ? true : !offers(f, p)))
    && !(['claim', 'give', 'want', 'until'] as const).some((p) => offers(f, p) && !(p === 'until' && f.verb === 'wait' && f.untils!.length === 1));
}

/** Dates somebody could mean by *by when*: what stands on the strip, then a few round lengths of time. */
export const byWhens = (v: View): Minute[] =>
  [...new Set([...v.strip.filter((p) => p.at > v.now).map((p) => p.at), ...[3, 7, 14, 30].map((d) => (Math.floor(v.now / DAY) + d) * DAY + 1080)])].slice(0, 12);

/** Adds a goal to one side of a bargain, or takes it off again. */
export function toggleGoal(d: Draft, side: 'give' | 'want', g: Goal): Draft {
  const now = d[side] ?? [];
  const has = now.some((x) => sameGoal(x, g));
  if (!has && now.length >= GOALS_AT_MOST) return d;
  return { ...d, [side]: has ? now.filter((x) => !sameGoal(x, g)) : [...now, g] };
}

/** What the act would do to the riders: one goes out, or it rides along with a letter written this minute to the same place. */
export interface Ride { needs: boolean; along: boolean; left: number; back: Minute | null }
export function rideOf(v: View, f: Form, sentNow: readonly string[], d: Draft): Ride {
  const needs = f.venue === 'letter';
  const along = needs && sentNow.includes(`${v.now}|${f.at}`);
  const arrives = d.to?.[0] ? f.arrives?.[d.to[0]]?.value ?? null : null;
  return { needs, along, left: Math.max(0, v.riders.free - (needs && !along ? 1 : 0)), back: arrives === null ? null : v.now + 2 * (arrives - v.now) };
}
export const isBreath = (minutes: Minute): boolean => minutes > 0 && minutes <= BREATH;

/** The reason that stands on a form which cannot be used now. */
export const blockedBy = (f: Form): Line | null => f.blocked ?? null;
/** A thing named in a form: the matter itself, or the spot it is at. */
export const speaksOf = (f: Form, ...refs: (Ref | null)[]): boolean =>
  refs.some((r) => r !== null && (f.about.includes(r) || ((f.verb === 'see' || f.verb === 'go') && f.at === r)));
