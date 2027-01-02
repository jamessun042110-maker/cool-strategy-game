/** What somebody makes of an order that leaves things open, and what they do when something lies open before them. */
import type {
  Act, Aim, Because, Decision, Fact, FactId, Fn, Gap, Goal, Int, Kit, Letter, PersonId, PlaceId, Reason, Ref, Sentence, Stock,
} from '@holds/contracts';
import { fit, fnAt, leans, pictureLetters, type Psyche, relate } from '../shs/rules.ts';
import { T, type Question } from '../shs/table.ts';
import {
  bandsOf, between, cardOf, codeOf, DAY, distance, homeOf, isFact, isPlace, isPrivate, leaderOf, monthsOf, openInjury, placeAt, placeIn, postsOf, type S, seat, serves, some, stanceOf, voiceOf, whereIs, within, YEAR,
} from '../who.ts';
import { jobOf as workOf } from '../between/contact.ts';
import { carriesOn } from '../past.ts';
import { effects, nearer } from './goals.ts';
import { because, reason } from './reasons.ts';
import { stand } from './field.ts';

type Source = 'said' | 'seen' | 'want' | 'last' | 'own' | 'least';
const ORDER: Partial<Record<Decision['does'], Source[]>> = {
  'as-you-would': ['said', 'seen', 'own'], 'own-way': ['want', 'own', 'said'], usual: ['last', 'own'], 'says-yes-does-little': ['least', 'own'],
};
/** -1 is the smaller half of the table, 1 the larger. */
const ASKS: Partial<Record<Gap, [Question, 1 | -1][]>> = {
  by: [['early', 1], ['finish', 1]], means: [['more', 1], ['open_store', 1], ['prepare', -1]],
  doNot: [['cross_limit', 1], ['pursue', 1], ['punish', 1], ['spare', -1]], ifThen: [['keep_plan', 1], ['ask_first', 1], ['hold_alone', 1]], tellMe: [['report', 1]],
};
/** What they lean to by nature, if they lean far enough. 0: nothing decides it, and the letter they speak with does. */
export function leaning(c: Psyche, gap: Gap): -1 | 0 | 1 {
  for (const [q, turn] of ASKS[gap] ?? []) { const v = leans(c, q) * turn; if (Math.abs(v) >= 2) return v > 0 ? 1 : -1; }
  return 0;
}
/** In what is left to them: how soon, how much, what they forbid, what they do when it turns out otherwise, and when they say so. */
export type Way = {
  by: 'at-once' | 'when-ready' | 'when-they-are'; means: 'more' | 'nearest' | 'counted' | 'least'; doNot: 'none' | 'one' | 'no-shame';
  ifThen: Aim; tellMe: NonNullable<Sentence['tellMe']>;
};
const BY_LETTER: Record<Letter, Way> = {
  D: { by: 'at-once', means: 'more', doNot: 'none', ifThen: 'take', tellMe: 'when-changed' },
  C: { by: 'at-once', means: 'nearest', doNot: 'none', ifThen: 'decide-yourself', tellMe: 'when-done' },
  N: { by: 'when-ready', means: 'counted', doNot: 'one', ifThen: 'hold', tellMe: 'on-the-day' },
  H: { by: 'when-they-are', means: 'least', doNot: 'no-shame', ifThen: 'settle', tellMe: 'when-changed' },
};
const ABOVE: Way = { by: 'at-once', means: 'more', doNot: 'none', ifThen: 'send-word', tellMe: 'on-the-day' };
const BELOW: Way = { by: 'when-ready', means: 'least', doNot: 'one', ifThen: 'decide-yourself', tellMe: 'when-done' };
/** How this person fills one gap, before anything they want or have seen comes into it. */
export function ownWay<G extends keyof Way>(c: Psyche, gap: G, spoken: Letter = c.order[0]): Way[G] {
  const lean = leaning(c, gap);
  return (lean > 0 ? ABOVE : lean < 0 ? BELOW : BY_LETTER[spoken])[gap];
}
/** What somebody would add to an order by themselves: never the thing itself, but what lies next to it. */
const BAN: Partial<Record<Aim, Aim>> = {
  hold: 'cross', guard: 'chase', take: 'burn', raid: 'burn', chase: 'cross', escort: 'chase', cross: 'raid', open: 'chase', collect: 'take', feed: 'spend', spend: 'feed',
  build: 'spend', settle: 'take', 'win-over': 'promise', govern: 'collect', bring: 'take', 'find-out': 'take', count: 'collect', leave: 'burn', marry: 'promise',
};
/** Which aim somebody gives themselves through each function. */
const AIM_OF: Record<Fn, Aim> = { F: 'guard', S: 'feed', E: 'win-over', R: 'settle', I: 'open', T: 'come-back', P: 'collect', L: 'count' };
/** So long somebody may wait for what they have lent. */
const LENT: Int = 30 * DAY;
const ARMS = new Set<Aim>(['hold', 'guard', 'take', 'raid', 'chase', 'escort', 'cross', 'burn', 'train']);

/** What was said or done earlier, and where it stands. */
interface Earlier { say: Sentence; fact: FactId }
/** The last sentences with this aim that they got from this person, or anybody who had their post. */
function before(who: PersonId, by: PersonId, told: Sentence, s: S): Earlier[] {
  const out: Earlier[] = [];
  for (const f of between(who, by, s)) {
    if (f.kind !== 'order.given' || f.by !== by || !f.act?.say || !f.who.includes(who)) continue;
    const say = f.act.say;
    if (say.aim !== told.aim && (!say.about || say.about !== told.about)) continue;
    if (JSON.stringify(say) === JSON.stringify(told)) continue;
    out.push({ say, fact: f.id });
    if (out.length >= 5) break;
  }
  return out;
}
/** How the same was done last time: by them, or else by whoever had their post before. */
function doneBefore(k: Kit, who: PersonId, told: Sentence, s: S): Earlier[] {
  const look = (list: readonly FactId[], by: (x: PersonId) => boolean): Earlier[] => {
    const out: Earlier[] = [];
    for (let i = list.length - 1; i >= 0 && out.length < 5; i--) {
      const f = s.facts[list[i]!], say = f?.act?.say;
      if (f?.kind === 'order.done' && say && f.by && by(f.by) && say.aim === told.aim) out.push({ say, fact: f.id });
    }
    return out;
  };
  const own = look(s.about[who] ?? [], (x) => x === who), post = postsOf(who, s).find((p) => k.content.posts.find((x) => x.id === p.job)?.aims.includes(told.aim));
  return own.length > 0 || !post ? own : post.at.flatMap((at) => look((s.about[at] ?? []).slice(-40), (x) => x !== who));
}
/** What the last order they got was about, whatever it was for. */
function lastNamed(who: PersonId, by: PersonId, s: S): Ref | null {
  for (const f of between(who, by, s)) if (f.kind === 'order.given' && f.by === by && f.who.includes(who) && f.act?.say?.about) return f.act.say.about;
  return null;
}
const isSet = (say: Sentence, gap: Gap): boolean =>
  gap === 'means' ? say.means.bands.length + say.means.people.length + (say.means.rights ?? []).length > 0 || Object.keys(say.means.stock).length > 0 : some(say[gap]);

/** Whom or what their eye falls on first, by their strongest side. */
function eyesOn(who: PersonId, fn: Fn, told: Sentence, place: PlaceId, s: S): Ref {
  const p = placeIn(place), card = cardOf(who, s), roads = s.slices.land.roads.filter((r) => r.a === p || r.b === p);
  switch (fn) {
    case 'F': {
      const foes = Object.values(s.slices.war.bands).filter((b) => typeof b.at === 'string' && placeIn(b.at) === p && b.captain !== who && !serves(b.captain, who, s)).sort((a, b) => b.men - a.men);
      return ARMS.has(told.aim) && told.aim !== 'hold' && told.aim !== 'guard' && foes[0] ? foes[0].id : `${p}/gate`;
    }
    case 'S': return `${p}/store`;
    case 'E': return p;
    case 'R': return [...card.talksTo, ...card.trusts, ...card.caresFor].find((x) => !s.slices.court.people[x]?.dead) ?? p;
    case 'I': return [...roads].sort((a, b) => Object.values(s.slices.war.bands).filter((x) => x.at === a.a || x.at === a.b).length - Object.values(s.slices.war.bands).filter((x) => x.at === b.a || x.at === b.b).length)[0]?.id ?? p;
    case 'T': return [...roads].sort((a, b) => a.days.summer - b.days.summer)[0]?.id ?? p;
    case 'P': return 's:silver';
    case 'L': return lastNamed(who, leaderOf(s), s) ?? p;
  }
}

/** Why one part was filled as it was, as Voice names the part and the source. */
const PART: Record<Gap, (say: Sentence) => string> = {
  about: (x) => (x.about && /^[pbn]:/.test(x.about) ? 'who' : isPlace(x.about) ? 'where' : 'what'), at: () => 'where', by: () => 'day', means: () => 'means', doNot: () => 'do-not', ifThen: () => 'if', tellMe: () => 'word', why: () => 'why',
};
interface Filled { say: Sentence; why: Reason[]; borrowed: { from: PersonId; stock: Stock; n: Int } | null; added: boolean }

/** A band and a store as somebody would take them: the usual thing, half as much again, what stands nearest, or the least and the rest borrowed. */
function meansFor(k: Kit, who: PersonId, how: Way['means'], told: Sentence, place: PlaceId, s: S): { means: Sentence['means']; short: { stock: Stock; n: Int } | null } {
  const at = placeAt(place, s), stock: Partial<Record<Stock, Int>> = {}, homes = at?.households ?? 100;
  let bands = [...told.means.bands], short: { stock: Stock; n: Int } | null = null;
  if (ARMS.has(told.aim)) {
    const mine = bandsOf(who, s), here = Object.values(s.slices.war.bands).filter((b) => serves(b.captain, who, s) || (mine[0] ? b.of === mine[0].of && b.captain !== who && how === 'more' : false)).sort((a, b) => a.men - b.men || (a.id < b.id ? -1 : 1));
    const list = [...mine, ...here];
    bands = (how === 'more' ? list.slice(0, 2) : how === 'least' ? [...list].sort((a, b) => a.men - b.men).slice(0, 1) : list.slice(0, 1)).map((b) => b.id);
  } else if (['feed', 'spend', 'build', 'win-over', 'settle', 'bring', 'open', 'collect'].includes(told.aim)) {
    const kind: Stock = told.aim === 'feed' || told.aim === 'open' ? 'grain' : told.aim === 'build' ? 'hands' : 'silver', usual = kind === 'grain' ? Math.max(4, Math.floor(homes / 10)) : kind === 'hands' ? Math.max(5, Math.floor(homes / 20)) : Math.max(2, Math.floor(homes / 40));
    const n = how === 'more' ? Math.floor((usual * 3) / 2) : how === 'counted' ? Math.ceil((usual * 9) / 10) : how === 'least' ? Math.ceil(usual / 2) : usual;
    if (told.aim !== 'collect') stock[kind] = n;
    // Hands go home by themselves. Whoever is told to promise nothing borrows nothing.
    if (how === 'least' && told.aim !== 'collect' && kind !== 'hands' && told.doNot?.aim !== 'promise' && usual > n) short = { stock: kind, n: usual - n };
  }
  return { means: { ...told.means, stock, bands }, short: k.tune('mind.fill.borrow') > 0 ? short : null };
}

/** The work of a post that nothing in them drives forward: it takes a third longer. */
const drags = (k: Kit, who: PersonId, aim: Aim, s: S): boolean =>
  postsOf(who, s).some((p) => k.content.posts.find((x) => x.id === p.job)?.aims.includes(aim) && fit(codeOf(who, s)!, workOf(p.job)).gap === 'D');
/** Fill every gap from the first source that has an answer. */
export function complete(k: Kit, who: PersonId, told: Sentence, by: PersonId, does: Decision['does'], s: S, spoken?: Letter, third?: { letter: Letter; gap: Gap } | null): Filled {
  const c = codeOf(who, s), say: Sentence = { ...told, left: [] }, why: Reason[] = [], card = cardOf(who, s), old = does === 'usual' ? doneBefore(k, who, told, s) : before(who, by, told, s), now = s.slices.time.now;
  if (!c) return { say, why: [reason(who, 'order', 0, null, s)], borrowed: null, added: false };
  const seen = stanceOf(who, by, s).picture, shown = T.functions.some((f) => seen.far[f] !== 0 || seen.near[f] !== 0), like = shown ? pictureLetters(seen)[0]! : null;
  const loud = [...T.functions].sort((a, b) => Math.abs(seen.far[b]) + Math.abs(seen.near[b]) - Math.abs(seen.far[a]) - Math.abs(seen.near[a]))[0]!;
  const lead = fnAt(c.type, 1), sources = ORDER[does] ?? ['last', 'own'], here = told.at ?? (isPlace(told.about) ? told.about : null) ?? whereIs(who, s) ?? 'l:nowhere';
  const from: Partial<Record<Gap, [Source, Reason]>> = {};
  const mark = (source: Source, gap: Gap, fact: FactId | null = null): void => {
    const x = reason(who, source === 'want' ? 'want' : source === 'said' ? 'order' : source === 'seen' ? 'manner' : source === 'least' ? 'load' : 'habit', source === 'want' ? 2 : gap === 'why' ? 0 : 1, fact, s, source === 'seen' ? loud : null);
    why.push(x);
    from[gap] = [source, x];
  };
  const way = <G extends keyof Way>(gap: G): Way[G] => {
    if (third?.gap === gap) { mark('own', gap); return BY_LETTER[third.letter][gap]; }
    for (const from of sources) {
      if (from === 'seen' && like) { mark(from, gap); return BY_LETTER[like][gap]; }
      if (from === 'least') { mark(from, gap); return ({ ...BELOW, doNot: 'none', ifThen: 'come-back' } as Way)[gap]; }
      if (from === 'own') { mark(from, gap); return ownWay(c, gap, spoken); }
    }
    return ownWay(c, gap, spoken);
  };
  const saidBefore = (gap: Gap): Earlier | undefined => (sources.includes('said') || sources.includes('last') ? old.find((x) => !x.say.left.includes(gap) && isSet(x.say, gap)) : undefined);
  /** What was said or done last time comes first or last, by the row. */
  const first = (gap: Gap): Sentence | undefined => { const x = sources[0] === 'said' || sources[0] === 'last' ? saidBefore(gap) : undefined; if (x) mark(sources[0]!, gap, x.fact); return x?.say; };

  if (told.aim === 'decide-yourself') { say.aim = AIM_OF[c.accent ?? fnAt(c.type, 2)]; why.push(reason(who, 'habit', 1, null, s)); }
  for (const gap of told.left.filter((x) => x !== 'by')) {
    const past = first(gap);
    if (gap === 'about' || gap === 'at') {
      const wish = sources[0] === 'want' ? [card.want, card.fear].map((g) => g.what ?? g.who).find((x) => (gap === 'at' ? isPlace(x) : isPlace(x) || /^[bjr]:/.test(x))) : undefined;
      if (gap === 'about') say.about = past?.about ?? wish ?? eyesOn(who, sources[0] === 'said' && shown ? loud : lead, told, here, s);
      else say.at = past?.at ?? (wish as PlaceId | undefined) ?? (isPlace(say.about) ? say.about : here);
      if (!past) mark(wish ? 'want' : 'own', gap);
    } else if (gap === 'means') {
      if (past) say.means = past.means;
    } else if (gap === 'doNot') {
      const guard = sources[0] === 'want' && card.protects && !within(card.protects, say.about ?? 'l:nowhere') ? card.protects : null, how = past ? 'none' : way('doNot');
      if (guard && how !== 'none') mark('want', gap);
      say.doNot = past?.doNot ?? (how === 'none' ? null : guard ? { aim: 'take', about: guard } : { aim: how === 'one' ? BAN[say.aim] ?? 'promise' : 'take', about: how === 'one' ? say.about : placeIn(here) });
    } else if (gap === 'ifThen') {
      say.ifThen = past?.ifThen ?? { sign: { that: 'breaks', who: placeIn(here), what: null }, then: way('ifThen') };
    } else if (gap === 'tellMe') say.tellMe = past?.tellMe ?? way('tellMe');
  }
  say.at ??= isPlace(say.about) ? say.about : here;
  let borrowed: Filled['borrowed'] = null;
  if (told.left.includes('means') && !isSet(say, 'means')) {
    const wants = sources[0] === 'want' && (card.want.what?.startsWith('s:') || card.want.what?.startsWith('b:')), { means, short } = meansFor(k, who, wants ? 'more' : way('means'), say, say.at, s);
    if (wants) mark('want', 'means');
    say.means = means;
    const p = placeAt(say.at, s), home = whereIs(who, s), here = (x: PersonId): boolean => { const at = whereIs(x, s); return !!at && !!home && placeIn(at) === placeIn(home); };
    const owner = [p?.voice, p?.holder, ...card.talksTo].find((x) => x && x !== who && x !== by && here(x));
    if (short && owner) borrowed = { from: owner, ...short };
  }
  if (told.left.includes('by')) {
    first('by');
    // Whoever brings grain goes at the pace of the cart.
    const start = whereIs(who, s), pace = (say.means.stock.grain ?? 0) > 0 ? 'cart' : 'foot', trip = start && !within(say.at, placeIn(start)) ? k.ask.land.travel(start, say.at, pace, now, s)?.minutes ?? DAY : 0, takes = trip + 240, how = way('by');
    const own = sources[0] === 'want' && card.ownDate && card.ownDate.at > now + takes ? card.ownDate.at : null;
    const time = how === 'at-once' ? takes : how === 'when-ready' ? Math.floor((takes * 4) / 3) : takes + DAY;
    if (own) mark('want', 'by');
    say.by = own ?? now + (drags(k, who, told.aim, s) ? Math.floor((time * 4) / 3) : time);
  }
  const filled = told.left.flatMap((gap) => { const x = from[gap]; return x && gap !== 'why' && isSet(say, gap) ? [[gap, { ...x[1], line: `why.${PART[gap](say)}.${x[0]}${x[1].fn ? `.${seat(c, x[1].fn)}` : ''}` }] as const] : []; });
  if (filled.length > 0) say.because = Object.fromEntries(filled);
  return { say, why, borrowed, added: !told.doNot && !!say.doNot && say.doNot.aim !== (sources[0] === 'said' ? old[0]?.say.doNot?.aim : null) };
}

export function fill(k: Kit, who: PersonId, told: Sentence, s: S, answer?: Decision): { does: Act[]; because: Because } {
  const inField = stand(who, told, s, answer?.does);
  if (inField) return inField;
  const by = answer?.about.by ?? leaderOf(s), plain = reason(who, 'order', 0, null, s);
  const does = carriesOn(who, by, answer?.about ?? null, s) ? 'own-way' : answer?.does ?? 'usual';
  // Said between two people who are near, the second letter fills what nothing in them leans to.
  const code = voiceOf(who, s), spoken = code?.order[answer && isPrivate(distance(who, by, answer.about.venue, s)) ? 1 : 0];
  const { say, why, borrowed, added } = complete(k, who, told, by, does, s, spoken, thirdLetter(who, told, by, s, spoken));
  const cause = answer?.about.cause ?? [], at = say.at ?? whereIs(who, s) ?? 'l:nowhere', venue = answer && !isPrivate(answer.about.venue) ? answer.about.venue : 'hall';
  const base = { by: who, venue: venue === 'letter' ? 'hall' as const : venue, before: [], until: null, cause };
  const out: Act[] = [{ ...base, verb: 'go', to: [], at, about: say.about, say, give: [], want: [] }];
  if (borrowed) {
    // They ask before they go, and say in the same breath when it comes back. With a yes that is a word given in the name of whoever sent them.
    const loan = (whose: PersonId): Goal => ({ that: 'gets', who: whose, what: `s:${borrowed.stock}`, n: borrowed.n });
    out.unshift({ ...base, verb: 'ask', to: [borrowed.from], at: whereIs(who, s) ?? at, about: `s:${borrowed.stock}`, say: null, give: [loan(borrowed.from)], want: [loan(who)], until: s.slices.time.now + LENT });
  } else if (added && answer) {
    // A ban of their own is said before they go, where the order was given.
    const ban: Sentence = { aim: say.aim, about: say.about, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: say.doNot, ifThen: null, tellMe: null, why: null, left: [], ...(say.because?.doNot ? { because: { doNot: say.because.doNot } } : {}) };
    out.unshift({ ...base, verb: 'tell', venue: answer.about.venue, to: [by], at: answer.about.at, about: say.about, say: ban, give: [], want: [] });
  }
  return { does: out, because: because(why, plain) };
}
/** Where a letter shows itself soonest. */
const SHOWS: Record<Letter, readonly (keyof Way)[]> = { D: ['means', 'ifThen', 'by'], C: ['ifThen', 'tellMe', 'means'], N: ['doNot', 'by', 'tellMe'], H: ['by', 'doNot', 'ifThen'] };
/** With their want in reach, somebody fills one gap in the manner of their third letter, and not as they always do: at the first such order of every half year. */
function thirdLetter(who: PersonId, told: Sentence, by: PersonId, s: S, spoken?: Letter): { letter: Letter; gap: Gap } | null {
  const c = codeOf(who, s), card = cardOf(who, s), third = c?.order[2] ?? 'N', gap = c && SHOWS[third].find((g) => told.left.includes(g) && BY_LETTER[third][g] !== ownWay(c, g, spoken));
  const serves = (say: Sentence): boolean => nearer(card.want, effects({ by, verb: 'order', to: [who], venue: 'hall', at: 'l:nowhere', before: [], about: null, say, give: [], want: [], until: null }, s));
  if (!c || !gap || !serves(told)) return null;
  const half = (at: Int): Int => Math.floor((2 * at) / YEAR), now = s.slices.time.now;
  for (const f of between(who, by, s)) {
    if (half(f.at) !== half(now)) break;
    if (f.kind === 'order.given' && f.at < now && f.who.includes(who) && f.act?.say && serves(f.act.say)) return null;
  }
  return { letter: third, gap };
}

// ------------------------------------------------------------------ temptation

/** On one job with somebody who sees every slip: a pair in revision, or letters that clash. */
export function watched(who: PersonId, people: readonly PersonId[], s: S): boolean {
  const c = codeOf(who, s);
  return !!c && people.some((x) => {
    const d = codeOf(x, s);
    if (!d || x === who) return false;
    // For the first three months their first letters meet, and whoever revises the other finds the fault. After that it is the second letters and the other way round.
    const late = monthsOf(who, x, s) >= 3, i = late ? 1 : 0, pair = [c.order[i], d.order[i]].sort().join('');
    return relate(c, d, 'hall').relation === (late ? 'revised' : 'reviser') || pair === 'DH' || pair === 'CN';
  });
}
export const forbids = (say: Sentence, act: Act, wet: boolean): boolean => {
  const aim = act.say?.aim, about = act.say?.about ?? act.about;
  if (wet && say.doNot?.aim === 'cross') return true;
  return !!say.doNot && say.doNot.aim === aim && (!say.doNot.about || !about || within(about, say.doNot.about) || within(say.doNot.about, about));
};
/** Something lies open: an enemy who runs, a camp, a store, an offer. At 1 or more they do it. Without a job nobody has said anything that holds them. `wet`: they would have to cross for it. */
export function temptation(who: PersonId, act: Act, job: { say: Sentence; by: PersonId; does: Decision['does'] } | null, s: S, wet: boolean = false): { sum: Int; because: Because } {
  const c = codeOf(who, s), card = cardOf(who, s), x = stanceOf(who, job?.by ?? leaderOf(s), s), aim = act.say?.aim, say = job?.say ?? null, plain = reason(who, 'habit', 0, null, s);
  if (!c) return { sum: 0, because: [plain] };
  const ban = !!say && forbids(say, act, wet), store = aim === 'spend' || aim === 'feed' || aim === 'collect';
  // The code never says who is honest. Where that is the question it only tips the scales.
  const honest = !ban && (store || act.verb === 'yield' || act.verb === 'promise' || act.verb === 'swear'), by = leans(c, ban ? 'cross_limit' : store ? 'open_store' : honest ? 'change_side' : 'pursue');
  const lean = honest ? Math.max(-1, Math.min(1, by)) + 2 - (s.slices.court.people[who]?.honesty ?? 3) : by;
  const all: Reason[] = lean === 0 ? [] : [reason(who, 'habit', lean, null, s)];
  if (nearer(card.want, effects(act, s))) all.push(reason(who, 'want', 1, null, s));
  const wound = openInjury(x);
  if (wound) all.push(reason(who, 'injury', 1, wound, s));
  const named = !!say?.ifThen && [say.ifThen.sign.who, say.ifThen.sign.what].some((r) => !!r && [act.about, act.say?.about, act.at].some((y) => !!y && (within(y, r) || within(r, y))));
  const minus = [ban, some(say?.why ?? null), named, job?.does === 'as-you-would'].filter(Boolean).length;
  for (let i = 0; i < minus; i++) all.push(reason(who, 'order', -1, isFact(say?.why) ? say.why : null, s));
  if (x.seenDoneToOthers.length > 0) all.push(reason(who, 'others-punished', -1, x.seenDoneToOthers[0]!, s));
  if (say && watched(who, say.means.people, s)) all.push(reason(who, 'others-will', -1, null, s));
  return { sum: all.reduce((n, r) => n + r.weight, 0), because: because(all, plain) };
}
type Ended = Fact & { kind: 'order.done' | 'order.bent' };
/** The order they got last, how they took it, and how it ended. What they did meanwhile for somebody else, or for themselves, ends nothing. */
function lastTold(who: PersonId, s: S): { order: Fact; does: Decision['does']; end: Ended | null; home: Int } | null {
  const list = s.about[who] ?? [], lives = homeOf(who, s), ends: Ended[] = [];
  let does: Decision['does'] = 'usual', home: Int = -1;
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f || s.slices.time.now - f.at > 180 * DAY) return null;
    if (f.by === who) {
      if (f.kind === 'answered') does = f.data.does;
      if (f.kind === 'order.done' || f.kind === 'order.bent') ends.push(f);
      if (f.kind === 'came' && f.where && lives && placeIn(f.where) === placeIn(lives)) home = Math.max(home, f.at);
    }
    // War names the field that was lost, and not the order behind it.
    if (f.kind === 'order.given' && f.who.includes(who)) return { order: f, does, end: ends.find((e) => e.cause.includes(f.id) || !!e.act?.cause?.includes(f.id) || e.data.aim === f.act?.say?.aim) ?? null, home };
  }
  return null;
}
/** A job is over once it is done. Whoever was to hold or guard something has it in hand until they are told otherwise, leave the post, or have been home. */
function isOver({ end, home }: { end: Ended | null; home: Int }, who: PersonId, s: S): boolean {
  if (!end) return false;
  if (end.kind === 'order.bent' || (end.data.aim !== 'hold' && end.data.aim !== 'guard')) return true;
  const lives = homeOf(who, s), here = whereIs(who, s), post = end.act?.say?.at ?? end.where;
  if (!post || (here !== null && placeIn(here) !== placeIn(post))) return true;
  return !!lives && placeIn(lives) !== placeIn(post) && home > end.at;
}
/** What they were told last and have not finished. */
export function inHand(who: PersonId, s: S): boolean {
  const last = lastTold(who, s);
  return !!last && !isOver(last, who, s);
}
/** What they were last told and still have in hand, and how they took it. */
export function jobOf(who: PersonId, s: S): { say: Sentence; by: PersonId; does: Decision['does'] } | null {
  const now = s.slices.time.bodies[who]?.doing?.act.say ?? null, last = lastTold(who, s), say = last?.order.act?.say, by = last?.order.by;
  if (!last || !say || !by || (!now && last.end?.kind === 'order.done' && isOver(last, who, s))) return null;
  return { say: now ? { ...say, means: now.means } : say, by, does: last.does };
}
