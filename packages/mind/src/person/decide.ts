/** Something is asked of somebody: a few reasons they could say aloud, added up. The code doubles two of them and adds how it was asked. */
import type { Act, Aim, Decision, Fact, FactId, Fn, Goal, Int, Kit, PersonId, PlaceId, PowerId, Reason, Ref, Sentence, Silence } from '@holds/contracts';
import { placeOf, reasons as doubles, weigh } from '../shs/rules.ts';
import type { Weighed } from '../shs/table.ts';
import { answered, brokenWord, carriesOn, keptAtCost, pricePaid } from '../past.ts';
import {
  bandsOf, cardOf, codeOf, DAY, distant, holds, innerOf, isFact, isPerson, isPlace, leaderOf, openInjury, placeAt, placeIn, postsOf, powerOf, type S, serves, some, stanceOf, thinksWell, whereIs, within,
} from '../who.ts';
import { atTable } from '../between/rooms.ts';
import { beside } from '../between/seasons.ts';
import { AIM, ofGoal, subject, thing } from './charge.ts';
import { couldGive, effects, flip, gains, likes, nearer, outcome, serves as goalServes } from './goals.ts';
import { because, reason } from './reasons.ts';
import { impact } from './read.ts';
import * as customs from '../usages/index.ts';

/** Types that name a price in place of a plain no. */
const DEALERS = new Set(['ILE', 'SLE', 'SEE', 'IEE']);
const HANDS_OVER = new Set<Aim>(['open', 'leave']);

/** The function a request needs: that of its aim, or of the thing. */
function needs(asked: Act, s: S): Fn {
  if (asked.say) return AIM[asked.say.aim][0][0];
  return asked.want[0] ? ofGoal(asked.want[0], s)[0] : thing(asked.about, s)[0];
}
/** How much is asked for. To give up a place, a band or a post, or to burn, take or leave a whole town, is the largest thing there is. */
const sizeOfAsk = (asked: Act, k: Kit, s: S): Int => (asked.want.some((g) => g.that === 'gets' && !!g.what && /^(?:[bj]:|l:[^/]*$)/.test(g.what)) || (!!asked.say && ['burn', 'take', 'leave'].includes(asked.say.aim) && isPlace(asked.say.about) && !asked.say.about.includes('/'))) ? 3 : Math.max(1, ...k.ask.mind.charge(asked, s).filter((c) => c.mode !== 'gave').map((c) => c.size));

/** The fact of this very asking, if they have read it a moment ago. */
function justRead(who: PersonId, asked: Act, s: S): Fact | null {
  const last = s.slices.mind.landed[who], f = last && s.facts[last.fact];
  return f && f.at === s.slices.time.now && f.act && f.by === asked.by && f.act.verb === asked.verb && f.act.about === asked.about && f.act.say?.aim === asked.say?.aim ? f : null;
}
/** The act as it was read just now, or as it would be read. Nothing is changed, so an act never lands twice. */
function landing(k: Kit, who: PersonId, asked: Act, s: S): { step: -1 | 0 | 1; fact: FactId | null; fn: Fn | null } {
  const code = codeOf(who, s)!, f = justRead(who, asked, s);
  if (f) return { step: s.slices.mind.landed[who]!.step, fact: f.id, fn: loudestOf(k, who, f, s) };
  const guess = {
    id: 'f:none', at: s.slices.time.now, where: asked.at, by: asked.by, who: asked.to, act: asked, charges: k.ask.mind.charge(asked, s), cause: [], seenBy: [asked.by, ...asked.to, ...asked.before],
    kind: 'asked', data: null,
  } as Fact;
  const took = impact(k, who, code, guess, stanceOf(who, asked.by, s), s);
  return { step: took.step, fact: null, fn: took.noticed[0]?.charge.fn ?? null };
}
const loudestOf = (k: Kit, who: PersonId, f: Fact, s: S): Fn | null => {
  const code = codeOf(who, s);
  return (code && impact(k, who, code, f, stanceOf(who, f.by ?? leaderOf(s), s), s).noticed[0]?.charge.fn) ?? null;
};

/** Fewer than this scare nobody: a steward beside you is company and no show of strength. */
const CROWD = 10;
/** How many hands stand in sight on each side, if two sides face each other. */
function hands(asked: Act, who: PersonId, s: S): [Int, Int] | null {
  const mine = powerOf(asked.by, s), theirs = powerOf(who, s), company = [asked.by, ...asked.to, ...asked.before];
  // Two sides of one house are no sides.
  if (serves(who, asked.by, s) || serves(asked.by, who, s) || (mine !== null && mine === theirs) || asked.venue === 'letter') return null;
  // Whom somebody has brought stands within call, also if the two go aside.
  const aside = asked.venue === 'table';
  let a = 1 + asked.before.filter((x) => serves(x, asked.by, s)).length, b = 1 + asked.before.filter((x) => x !== who && !serves(x, asked.by, s) && (powerOf(x, s) === theirs || cardOf(who, s).watches.includes(x))).length;
  const bands = s.slices.war.bands;
  for (const id in bands) {
    const x = bands[id as `b:${string}`]!, at = typeof x.at === 'string' ? x.at : null;
    if (!at || !((!aside && at.includes('/') && at === asked.at) || (x.men >= 10 && company.includes(x.captain) && placeIn(at) === placeIn(asked.at)))) continue;
    if (x.captain === who || (x.of === theirs && theirs !== mine)) b += x.men; else if (x.captain === asked.by || x.of === mine) a += x.men;
  }
  return [a, b];
}

const HURTS = new Set<Goal['that']>(['loses', 'dies', 'is-shamed', 'is-away', 'pays']);
const YES = new Set<Decision['does']>(['as-you-would', 'own-way', 'usual']);
/** What this would make so, if they say yes. Whoever asks for a place wants it as much as whoever offers something for it. */
const wouldBe = (asked: Act, s: S): Goal[] => (asked.verb === 'ask' ? [...effects(asked, s), ...asked.want] : effects(asked, s));
/** What a ruler weighs who is asked to answer to somebody else, or for the place they rule from. Empty for everybody else, and for every other question. */
const bows = (k: Kit, who: PersonId, asked: Act, s: S): Reason[] => k.ask.rivals?.bows(who, asked, s) ?? [];
const isGoods = (g: Goal): boolean => g.that === 'gets' && !!g.what?.startsWith('s:');
/** Every reason that applies, each with its fact. `extra` are the ones that nobody counts double. `rule`: what weighs because they are asked for what they rule. */
export function gather(k: Kit, who: PersonId, asked: Act, s: S, rule: readonly Reason[] = bows(k, who, asked, s)): { on: Reason[]; extra: Reason[] } {
  const card = cardOf(who, s), x = stanceOf(who, asked.by, s), now = wouldBe(asked, s), on: Reason[] = [], extra: Reason[] = [...rule], realm = rule.length > 0;
  const add = (kind: Weighed, fact: FactId | null = null): void => { if (!on.some((r) => r.kind === kind)) on.push(reason(who, kind, 1, fact, s)); };
  // Whoever promises everybody everything has promised nobody anything.
  const serving = asked.give.filter((x) => [card.want, card.settlesFor].some((g) => nearer(g, [x]))).length, spread = asked.give.length > 2 && 3 * serving < asked.give.length;
  const gets = spread ? now.filter((x) => !asked.give.includes(x)) : now;
  // Nobody sells a country for silver, or for the lesser thing that would do for a favour.
  if (realm ? nearer(card.want, gets.filter((g) => !isGoods(g))) : [card.want, card.settlesFor].some((g) => nearer(g, gets))) add('want');
  const debt = customs.owes(who, x, s)[0];
  if (debt && debt.size >= (realm ? 3 : sizeOfAsk(asked, k, s))) add('owed', debt.fact);
  const rests = asked.give.length > 0 || asked.verb === 'promise' || asked.verb === 'swear', kept = rests ? keptAtCost(who, asked.by, s) : null;
  if (kept) add('kept-word', kept.id);
  const friend = card.trusts.map((y) => answered(y, asked, who, s)).find((y) => y?.yes);
  const beside = asked.before.find((y) => serves(y, asked.by, s) && (card.trusts.includes(y) || card.caresFor.includes(y) || card.watches.includes(y)));
  if (friend) add('trusted-agrees', friend.fact.id);
  else if (beside && !serves(who, asked.by, s)) add('trusted-agrees');
  const along = card.watches.map((y) => answered(y, asked, who, s)).filter((y) => y?.yes);
  if (along.length >= 2) add('others-will', along[0]!.fact.id);
  // What somebody thinks of you only because you are asking this is no reason of its own: how it landed has been counted.
  const asking = justRead(who, asked, s)?.id, before = x.sentence.from.filter((id) => id !== asking).at(-1), thinks = before ? thinksWell(x) : 0;
  if (thinks > 0) add('sentence-good', before);

  // Whoever is asked what they think of a thing somebody else will do speaks for their wish and for what they guard as well.
  const aside = !asked.to.includes(who) && (goalServes(card.want, now) < 0 || (!!card.protects && now.some((g) => !g.not && HURTS.has(g.that) && (within(g.who, card.protects!) || within(card.protects!, g.who) || (!!g.what && within(g.what, card.protects!))))));
  if (nearer(card.fear, now) || aside) add('fear');
  const wound = openInjury(x);
  if (wound) add('injury', wound);
  const broken = brokenWord(who, asked.by, s);
  if (broken && broken.id !== wound) add('broken-word', broken.id);
  const loved = [...card.caresFor, ...(card.protects ? [card.protects] : [])];
  // One event counts once: what they dread for somebody is not also a hurt to somebody they love.
  // What somebody wants to be rid of themselves is no harm to them.
  const rid = (g: Goal): boolean => g.who === asked.by && g.that === 'loses';
  if (loved.some((y) => now.some((g) => g.who === y && !g.not && !rid(g) && !nearer(card.fear, [g]) && HURTS.has(g.that)))) add('hurts-loved');
  const warned = x.seenDoneToOthers.find((id) => { const f = s.facts[id], deed = f && isFact(f.act?.about) ? s.facts[f.act.about] : undefined; return !!deed && sameDeed(deed, asked); });
  if (warned) add('others-punished', warned);
  if (thinks < 0) add('sentence-bad', before);

  if (marchesOn(asked, s).some((w) => card.elsewhere.includes(w))) extra.push(reason(who, 'door', -1, null, s));
  if (!aside && !on.some((r) => r.kind === 'want') && goalServes(card.want, now) < 0) extra.push(reason(who, 'want', -1, null, s));
  const met = realm ? null : pricePaid(who, asked, s, (f) => asksOf(who, asked, s).some((g) => nearer(g, outcome(f, s))));
  if (met) extra.push(reason(who, 'want', 1, met.id, s));
  const sight = hands(asked, who, s);
  if (sight) {
    const [a, b] = sight;
    if (2 * a >= 3 * b && a >= CROWD) extra.push(reason(who, 'presence', 1, null, s)); else if (2 * b >= 3 * a && b >= CROWD) extra.push(reason(who, 'presence', -1, null, s));
  }
  extra.push(...customs.against(k, who, asked, s));
  const to = realm ? null : rulerOf(who, asked, s);
  if (to && k.ask.mind.hold(who, to, k.ask.land.ties(who, to, s), k.ask.land.burdens(who, to, s), k.ask.land.doors(who, s), [], s).margin >= 1) extra.push(reason(who, 'tie', -1, null, s));
  return { on, extra };
}
/** Against whom they are to make war. To go after raiders is none. */
const WAR = new Set<Aim>(['take', 'raid', 'burn']);
function marchesOn(asked: Act, s: S): PowerId[] {
  const say = asked.say, out: (Ref | null | undefined)[] = asked.want.filter((g) => g.that === 'comes' && !g.not).map((g) => g.what);
  if (asked.verb === 'call') out.push(asked.about);
  if (say && WAR.has(say.aim)) out.push(say.about);
  return out.flatMap((x): PowerId[] => (x?.startsWith('w:') ? [x as PowerId] : isPlace(x) ? [placeAt(x, s)?.answersTo].filter(some) : []));
}
/** Asked to open, hand over or leave what answers to somebody else. */
function rulerOf(who: PersonId, asked: Act, s: S): PowerId | null {
  const say = asked.say, about = say?.about ?? null, gives = asked.want.some((g) => g.that === 'gets' && g.who !== who && g.what !== null && !g.what.startsWith('s:'));
  if (!(say && HANDS_OVER.has(say.aim)) && !gives) return null;
  const thingAsked = about ?? asked.want[0]?.what ?? null, place = thingAsked?.startsWith('l:') ? placeAt(thingAsked as PlaceId, s) : null, to = place?.answersTo ?? null;
  return to && s.slices.rivals.powers[to]?.head !== asked.by && to !== powerOf(asked.by, s) ? to : null;
}
const sameDeed = (deed: Fact, asked: Act): boolean => {
  const say = deed.act?.say;
  return !!say && !!asked.say && (say.aim === asked.say.aim || (say.about !== null && say.about === asked.say.about));
};

/** What would mend things: what was taken from them or theirs, or what they would settle for. If this very act gives that, then what they want most. */
export function asksOf(who: PersonId, asked: Act, s: S): Goal[] {
  const card = cardOf(who, s), wound = openInjury(stanceOf(who, asked.by, s)), hurt = wound ? s.facts[wound] : undefined, circle = [who, ...card.caresFor];
  const taken = hurt ? outcome(hurt, s).filter((g) => (g.that === 'loses' || g.that === 'is-away') && circle.some((x) => x === g.who)) : [];
  const given = (g: Goal): boolean => nearer(g, gains(asked)), rest = taken.map(back).filter((g) => !given(g));
  return given(card.settlesFor) ? [...rest, ...(given(card.want) ? [] : [card.want])] : [...rest, card.settlesFor];
}
/** What a ruler names who is not far from a yes: what is missing for it, or else what they want most. */
function pricesOfRule(k: Kit, who: PersonId, asked: Act, s: S): Goal[] {
  const lacks = k.ask.rivals?.lacks(who, asked, s), { want } = cardOf(who, s);
  return lacks ? [lacks] : !isGoods(want) && !nearer(want, gains(asked)) && couldGive(asked.by, want, s) ? [want] : [];
}
const back = (g: Goal): Goal => (g.that === 'loses' ? { ...g, that: 'gets' } : g.that === 'is-away' ? { ...g, that: 'returns' } : flip(g));

/** What it cannot be done for: a band that is gone, somebody dead, a store with too little in it. */
function cannot(who: PersonId, asked: Act, s: S): Ref | null {
  const say = asked.say;
  if (!say) return null;
  const gone = say.means.bands.find((b) => !s.slices.war.bands[b]);
  if (gone) return gone;
  if (isPerson(say.about) && s.slices.court.people[say.about]?.dead) return say.about;
  const at = say.at ?? whereIs(who, s), store = placeAt(at, s), needs = say.means.stock;
  return store && holds(asked.by, s).some((p) => p.id === store.id) && (['grain', 'silver'] as const).some((x) => (needs[x] ?? 0) > store.stock[x]) ? store.id : null;
}
/** What they keep from this person about that, if they keep anything: the thing they are nearest to saying. */
const keptOn = (who: PersonId, from: PersonId, about: Ref, s: S): Silence | undefined =>
  (s.slices.mind.silences[who] ?? []).filter((x) => x.about === from && concerns(s.facts[x.fact], about)).sort((a, b) => a.rung - b.rung)[0];

/** A plain question, or a visit. It costs nobody anything, so whoever has nothing against you answers. */
const merelyTalk = (asked: Act): boolean => asked.verb === 'see' || (asked.verb === 'ask' && !asked.say && asked.want.length === 0);
const MANY = new Set<Aim>(['hold', 'guard', 'take', 'raid', 'chase', 'cross', 'burn', 'settle', 'escort', 'shoot', 'draw', 'wait', 'train', 'divide']);
/** What a captain does for whoever they ride for, without a price. */
const CAPTAINS = new Set<Aim>(['hold', 'guard', 'take', 'raid', 'chase', 'escort', 'shoot', 'draw', 'wait', 'train', 'divide']);
/** Whether one person can do it alone. Fetching thirty people is no errand. */
const forOne = (say: Sentence, who: PersonId, s: S): boolean =>
  !MANY.has(say.aim) && say.means.bands.length === 0 && (say.means.stock.hands ?? 0) < 2 && say.means.people.every((x) => x === who) 
  && !(say.aim === 'build' && isPlace(say.about) && !say.about.includes('/')) && !(say.aim === 'bring' && !!say.about && /^[bln]:/.test(say.about) && !bandsOf(who, s).some((b) => b.id === say.about));
/** Where the work is: named, or else where the thing or the person is. */
function siteOf(say: Sentence, s: S): PlaceId | null {
  const { about } = say, band = about?.startsWith('b:') ? s.slices.war.bands[about as `b:${string}`]?.at : null;
  return say.at ?? (isPlace(about) ? about : isPerson(about) ? whereIs(about, s) : typeof band === 'string' ? band : band ? band.road[1] : null);
}
/** An errand of less than a day for the household, or for whoever gave them their post. */
function errand(k: Kit, who: PersonId, asked: Act, s: S): boolean {
  if ((asked.verb !== 'order' && asked.verb !== 'ask') || (asked.say && !forOne(asked.say, who, s))) return false;
  const at = asked.say ? siteOf(asked.say, s) : null, here = whereIs(who, s);
  const far = at !== null && here !== null && !within(at, placeIn(here)) && (k.ask.land.travel(here, at, 'foot', s.slices.time.now, s)?.minutes ?? DAY) >= DAY / 2;
  const long = asked.say?.by ? asked.say.by - s.slices.time.now > DAY && far : far;
  return !long && (serves(who, asked.by, s) || (asked.by === leaderOf(s) && s.slices.court.people[who]?.home === s.slices.court.people[asked.by]?.home && !!s.slices.court.people[who]?.home.includes('/')));
}
/** Called by a ruler to whom something holds them. */
function bound(k: Kit, who: PersonId, asked: Act, s: S): boolean {
  if (asked.verb !== 'call') return false;
  const to = Object.values(s.slices.rivals.powers).find((p) => p.head === asked.by)?.id;
  return !!to && k.ask.mind.hold(who, to, k.ask.land.ties(who, to, s), k.ask.land.burdens(who, to, s), k.ask.land.doors(who, s), [], s).margin >= 1;
}
/** Whether this is their work anyway: that of their post, or of a captain for whoever they ride for. */
export function isTheirs(k: Pick<Kit, 'content'>, who: PersonId, by: PersonId, aim: Aim | undefined, s: S): boolean {
  if (!aim) return false;
  // To be called home by whoever they serve is nothing that has a price.
  if (aim === 'come-back') return serves(who, by, s);
  const jobs = postsOf(who, s).map((p) => p.job);
  return jobs.some((job) => k.content.posts.find((p) => p.id === job)?.aims.includes(aim)) || (bandsOf(who, s).length > 0 && CAPTAINS.has(aim) && serves(who, by, s));
}

/** Rung 1 and 2 say it. Before others, or in a letter, 2 is not enough. */
function answersAsk(k: Kit, who: PersonId, asked: Act, s: S): Decision | null {
  const about = asked.about;
  // Whoever wants more than to know something is weighed like anybody who wants something.
  if (asked.verb !== 'ask' || asked.say || !about || asked.want.some((g) => g.that !== 'learns')) return null;
  const alone = asked.venue !== 'letter' && asked.before.every((x) => x === asked.by || x === who) && asked.to.length === 1;
  const kept = keptOn(who, asked.by, about, s);
  if (!kept && !isFact(about)) return null;
  const rung = kept && Math.max(1, kept.rung + byNeighbour(k, who, asked, s), asked.by === leaderOf(s) && distant(who, s) ? 2 : 1);
  const why = reason(who, kept ? KEPT[kept.because] : 'order', kept ? -1 : 1, kept?.fact ?? (isFact(about) ? about : null), s);
  if (!kept || rung === 1 || (rung === 2 && alone)) return { by: who, about: asked, does: 'as-you-would', asksFor: null, hides: null, because: [why] };
  return { by: who, about: asked, does: kept.rung === 4 ? 'says-yes-does-little' : 'stalls', asksFor: null, hides: kept, because: [{ ...why, line: `quiet.${kept.because}.${kept.because === 'kindness' ? subject(s.facts[kept.fact])[0] : why.fn ?? 'L'}` }] };
}
/** Beside a neighbour they cannot stand they speak last, and count one rung lower. Beside one they like it is the reverse. */
function byNeighbour(k: Kit, who: PersonId, asked: Act, s: S): Int {
  const seen = beside(who, s).filter((x) => asked.before.includes(x)).map((x) => k.ask.mind.contact(who, x, s));
  return seen.some((n) => n <= -5) ? 1 : seen.some((n) => n >= 5) ? -1 : 0;
}
const KEPT: Record<Silence['because'], Reason['kind']> = { fear: 'fear', kindness: 'manner', protecting: 'hurts-loved', self: 'cannot', purpose: 'want', ordered: 'order' };
export const concerns = (f: Fact | undefined, about: string): boolean =>
  !!f && (f.id === about || f.by === about || f.who.some((x) => x === about) || (!!f.where && (within(f.where, about as PlaceId) || f.where === about)) || f.act?.about === about);

export function decide(k: Kit, who: PersonId, asked: Act, s: S): Decision {
  const code = codeOf(who, s), card = cardOf(who, s), plain = reason(who, 'order', 0, null, s);
  const says = (does: Decision['does'], why: Decision['because'], asksFor: Goal | null = null, hides: Silence | null = null): Decision => ({ by: who, about: asked, does, asksFor, hides, because: why });
  if (!code) return says('usual', [plain]);
  const rule = bows(k, who, asked, s), realm = rule.length > 0;
  // No custom makes a yes out of what cannot be done, or gives away a country for a present.
  const turned = (d: Decision, no: boolean): Decision => { const out = customs.turned(k, who, asked, d, s); return no && !YES.has(d.does) && (YES.has(out.does) || (realm && out.does === 'says-yes-does-little')) ? d : out; };
  const told = customs.instead(k, who, asked, s) ?? answersAsk(k, who, asked, s);
  if (told && !(realm && (YES.has(told.does) || told.does === 'says-yes-does-little'))) return told;
  const place = placeOf(code.type, needs(asked, s)), load = innerOf(who, s).load, lands = customs.slept(who, asked, s) ? { step: 0 as const, fact: null, fn: null } : landing(k, who, asked, s);
  if (load >= 10) return says(place === 8 && !realm ? 'says-yes-does-little' : 'stalls', [reason(who, 'load', -1, null, s)]);
  if (nearer(card.line, wouldBe(asked, s))) return says('refuses', [reason(who, 'line', -3, null, s)]);
  const lacks = realm ? null : cannot(who, asked, s);
  if (lacks) {
    const held = keptOn(who, asked.by, lacks, s), why = reason(who, 'cannot', -2, held?.fact ?? lands.fact, s);
    const rung = held?.rung ?? (card.fear.that === 'is-shamed' || s.slices.court.people[who]!.honesty < 2 ? 3 : 2);
    const hides = held ?? (lands.fact ? { fact: lands.fact, about: asked.by, rung: 3 as const, because: 'self' as const } : null);
    return turned(rung < 3 ? says('refuses', [why]) : says('says-yes-does-little', [why], null, hides), true);
  }
  const { on, extra } = gather(k, who, asked, s, rule), kinds = on.map((r) => r.kind as Weighed);
  const { double } = doubles(code, card.rolls.pro, card.rolls.con), w = weigh(kinds, { double }, lands.step, load, place);
  const weighed = on.map((r, i) => ({ ...r, weight: w.parts[i]!.weight })), caps = (kinds.includes('fear') ? 1 : 0) + (kinds.includes('hurts-loved') ? 1 : 0);
  // The ceiling holds before a ruler and the hands in sight take their point, and once more after it.
  const cap = (n: Int): Int => (caps ? Math.min(n, 2 - caps) : n), add = (parts: readonly Reason[], from: Int): Int => cap(parts.reduce((x, r) => x + r.weight, from)), last = (r: Reason): boolean => r.kind === 'presence' || r.kind === 'tie';
  const plus = (parts: readonly Reason[], manner: Int): Int => add(parts.filter(last), add(parts.filter((r) => !last(r)), manner));
  const sum = plus([...weighed, ...extra], w.manner), theirs = isTheirs(k, who, asked.by, asked.say?.aim, s), near = errand(k, who, asked, s) || bound(k, who, asked, s) || merelyTalk(asked);
  const price = (): Goal[] => (realm ? pricesOfRule(k, who, asked, s) : asksOf(who, asked, s).filter((g) => couldGive(asked.by, g, s)));
  const doesAt = (n: Int): Decision['does'] => {
    const does = outcomeOf(k, who, asked, n, theirs || near, s);
    // A ruler who is asked for the country says yes, or no, or puts it off. Nobody swears to somebody only to have peace for the evening.
    return !realm || (n !== 0 && does !== 'says-yes-does-little') ? does : n === 0 && price().length > 0 ? 'asks-for' : 'stalls';
  };
  const follows = asked.verb === 'order' && !realm && carriesOn(who, asked.by, asked, s), home = asked.say?.aim === 'come-back' && theirs;
  let does = doesAt(sum);
  if (sum < 1 && follows) does = 'own-way';
  // How it was asked alone makes nobody refuse a mere question. They step around it, and it has no price.
  if (does === 'refuses' && merelyTalk(asked) && on.length + extra.length === 0) does = 'stalls';
  if (load >= 7 && place === 7) does = realm ? 'stalls' : 'says-yes-does-little';
  // Nobody is glad to who has something against it.
  const glad = (sum === 0 || sum === 1) && !follows && does !== 'says-yes-does-little' && [...weighed, ...extra].every((r) => r.weight >= 0) ? blind(k, who, asked, s) : null;
  if (glad) return turned(says('says-yes-does-little', [reason(who, 'habit', 1, null, s, glad)]), false);
  const tipped = w.manner !== 0 && doesAt(plus([...weighed, ...extra], 0)) !== does;
  const all = [...weighed, ...extra], manner = w.manner === 0 ? [] : [reason(who, 'manner', w.manner, lands.fact, s, lands.fn)];
  // To be called home is nobody's work, and it has no price.
  const why = because(tipped ? [...manner, ...all] : [...all, ...manner], theirs && !home ? reason(who, 'habit', 0, null, s) : plain);
  if (tipped && !why.some((r) => r.kind === 'manner')) why[why.length - 1] = manner[0]!;
  const wounded = kinds.includes('injury'), names = !merelyTalk(asked) && !home && (does === 'asks-for' || (does === 'refuses' && (DEALERS.has(code.type) || wounded)));
  const asksFor = names ? price()[0] ?? null : null;
  const hides: Silence | null = does === 'says-yes-does-little' && lands.fact ? { fact: lands.fact, about: asked.by, rung: 3, because: kinds.includes('fear') ? 'fear' : 'self' } : null;
  const said = turned(says(does, why, asksFor, hides), realm);
  return realm ? said : atTable(who, asked, said, s);
}
/** What nobody has asked them to be good at and they do not see in themselves: asked for a good deal of it, they are glad to, and it turns out badly. What they think up for themselves nobody has asked them for. */
export function blind(k: Kit, who: PersonId, asked: Act, s: S): Fn | null {
  const code = codeOf(who, s), fn = needs(asked, s);
  if (!code || asked.by === who || !asked.to.includes(who) || !['order', 'ask', 'offer'].includes(asked.verb) || merelyTalk(asked) || placeOf(code.type, fn) !== 8) return null;
  return isTheirs(k, who, asked.by, asked.say?.aim, s) || sizeOfAsk(asked, k, s) < 2 ? null : fn;
}
/** They say yes to that, and gladly, and nothing speaks against it. */
export function gladly(k: Kit, who: PersonId, asked: Act, s: S): boolean {
  if (!blind(k, who, asked, s)) return false;
  const { does, because: [first] } = decide(k, who, asked, s);
  return does === 'says-yes-does-little' && first.kind === 'habit';
}
/** The table of answers. The lowest row that fits wins. */
function outcomeOf(k: Kit, who: PersonId, asked: Act, sum: Int, theirs: boolean, s: S): Decision['does'] {
  if (sum >= 2) return 'as-you-would';
  if (sum === 1) return 'own-way';
  if (sum === 0) {
    const asks = theirs ? [] : asksOf(who, asked, s);
    return theirs ? 'usual' : asks.length === 0 ? 'own-way' : asks.some((g) => couldGive(asked.by, g, s)) ? 'asks-for' : 'stalls';
  }
  const card = cardOf(who, s), courage = s.slices.court.people[who]!.courage, free = card.elsewhere.length > 0;
  let does: Decision['does'] = free || courage >= 3 ? 'refuses' : 'says-yes-does-little';
  if (card.watches.some((x) => x !== asked.by && (likes(x, asked.by, s) < 0 || openInjury(stanceOf(x, asked.by, s)) !== null))) does = 'stalls';
  if (sum <= -3 && free && openInjury(stanceOf(who, asked.by, s))) does = 'leaves';
  return does;
}
