/** What somebody can do with grain and silver: share it out, feed a place, buy bread, collect what is due, and begin a work. */
import type {
  Act, AnswersAim, Because, Charge, Ctx, Emits, FactId, Form, Goal, Int, Minute, NewFact, Outcome, PersonId, Place, PlaceId, Power, Ref, State, Work,
} from '@holds/contracts';
import { isWinter, MONTH, monthOf, YEAR, yearOf } from './calendar.ts';
import { both, breadOf, monthOn, present } from './month/common.ts';
import { cutOf, tenthOf } from './month/fields.ts';
import { harvestAt } from './month/sky.ts';
import { priceOf } from './month/works.ts';
import { numbers } from './numbers.ts';
import { isHeadOfOther, placeOf, recent } from './ties/asking.ts';
import { isMarket } from './ties/need.ts';
import { homeOf, townOf, wayLoss } from './travel.ts';
import { daysBetween, ways } from './ways.ts';
import { keeps } from '../usages/common.ts';
import { ownScales, seedJar } from '../usages/draw.ts';
import { mendable } from '../usages/tie.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
type Made = NewFact<Emits['land']>;
type Goods = 'grain' | 'silver';

const NAMES = [
  'cartLoss', 'cartDays', 'boatLoss', 'boatDays', 'eats', 'eatsMidwinter', 'buyBad', 'buyGood', 'cutBad', 'cutGood', 'yield', 'drawn', 'duesMarket', 'duesElsewhere',
  'marketHouseholds', 'housesPerSilver', 'sacksPerSilver', 'doorDays', 'giftSilver', 'giftGrain', 'toldGrain', 'toldSilver',
] as const;
type Numbers = Readonly<Record<(typeof NAMES)[number], Int>>;
const read = (c: C): Numbers => numbers(NAMES, c.tune);

const CUT = 7, MAN_DAYS = 30;

const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const uniq = <T>(list: readonly (T | null | undefined)[]): T[] => [...new Set(list.filter((x): x is T => x !== null && x !== undefined))];
const now = (c: C): Int => c.s.slices.time.now;
const isPlace = (ref: Ref | null | undefined): ref is PlaceId => ref?.startsWith('l:') ?? false;
const at = (c: C, ref: Ref | null | undefined): Place | undefined => (isPlace(ref) ? c.mine.places[townOf(ref)] : undefined);

/** Whose store and chest somebody works from: of the power they head, the one that gave them a post or a band, or the one their place answers to. */
function powerOf(who: PersonId, c: C): Power | undefined {
  const id = isHeadOfOther(c.s, who, null) ?? c.ask.court.post(who, c.s)[0]?.of ?? Object.values(c.s.slices.war.bands).find((b) => b.captain === who)?.of
    ?? placeOf(c.s, who)?.answersTo;
  return id ? c.s.slices.rivals.powers[id] : undefined;
}
/** A place that answers to nobody has its own store and chest. */
function seatOf(who: PersonId, c: C): Place | undefined {
  const power = powerOf(who, c);
  return at(c, power ? power.seat : placeOf(c.s, who)?.id);
}

// ------------------------------------------------------------------ facts

/** They were told to, or they wanted it themselves. */
function reason(a: Act, s: Readonly<State>): Because {
  const causes = a.cause ?? [], order = causes.find((id) => s.facts[id]?.kind === 'order.given');
  return order
    ? [{ kind: 'order', weight: 1, fact: order, fn: null, line: 'because.order' }]
    : [{ kind: 'want', weight: 1, fact: causes[0] ?? null, fn: null, line: 'because.want' }];
}
/** Whoever did it, and of the people it concerns those who are in one of the places. Whoever is away hears of it later. */
const saw = (a: Act, c: C, who: PersonId[], ...places: Place[]): PersonId[] => uniq([a.by, ...places.flatMap((p) => present(c.s, p, who))]);
/** `after`: the fact of the same outcome that this one follows from. Without it, what moved them to the deed. */
const common = (a: Act, c: C, p: Place, after?: Int) => ({
  at: now(c), where: p.id, by: a.by, who: both(p), act: a, charges: [] as Charge[], because: reason(a, c.s),
  cause: (after === undefined ? a.cause ?? [] : [after]) as (FactId | Int)[], seenBy: saw(a, c, both(p), p),
});
function drawn(a: Act, c: C, from: Place, stock: Goods, n: Int, to: Place | null, after?: Int): Made {
  const ends = to ? [from, to] : [from];
  return { ...common(a, c, from, after), kind: 'stock.drawn', data: { from: from.id, stock, n, to: to?.id ?? null }, seenBy: saw(a, c, ends.flatMap(both), ...ends) };
}
/** The deed as it was done: nothing is left open in the sentence any more, and it answers the order they were given. */
const done = (a: Act, c: C, p: Place, aim: AnswersAim['land'], after?: Int): Made => ({
  ...common({ ...a, say: a.say && { ...a.say, left: [] } }, c, p, after), kind: 'order.done', data: { aim }, cause: [...(after === undefined ? [] : [after]), ...(a.cause ?? [])],
});
/** It could not be done as it was said, and the line says why. */
function bent(a: Act, c: C, aim: AnswersAim['land'], line: string): Out {
  const p = at(c, a.at);
  if (!p) return nothing(c);
  return { ...nothing(c), facts: [{ ...common({ ...a, say: a.say && { ...a.say, left: [] } }, c, p), kind: 'order.bent', data: { aim }, because: [{ kind: 'cannot', weight: 1, fact: null, fn: null, line }] }] };
}
/** The sentence with the amount that was really moved, because whoever reads the fact later looks there. */
const moved = (a: Act, stock: Goods, n: Int): Act => (a.say ? { ...a, say: { ...a.say, means: { ...a.say.means, stock: { ...a.say.means.stock, [stock]: n } } } } : a);

// ------------------------------------------------------------------ how much

const lossOf = (c: C, n: Numbers, from: Place, to: Place): Int | null => wayLoss(from.id, to.id, now(c), c.s, n);
const arrives = (load: Int, loss: Int): Int => load - Math.floor((load * loss) / 1000);
const loadFor = (sacks: Int, loss: Int): Int => (loss < 1000 ? Math.ceil((sacks * 1000) / (1000 - loss)) : 0);

/** What the larders lack until the end of next month. In the month of the cut nobody looks further, because the new grain comes in at its end. */
function lacks(p: Place, c: C, n: Numbers): Int {
  const month = monthOf(now(c));
  return Math.max(0, breadOf(p, month, n) + (month === CUT ? 0 : breadOf(p, (month % 12) + 1, n)) - p.larder);
}
/** What is missing on the way to the next cut, month for month. Such a place may buy long before anybody goes hungry. */
function lacksInTheEnd(p: Place, c: C, n: Numbers): Int {
  let sacks = 0;
  for (let month = monthOf(now(c)); ; month = (month % 12) + 1) { sacks += breadOf(p, month, n); if (month === CUT) break; }
  return Math.max(0, sacks - p.larder);
}
/** The last minute of the month in which grain was last cut. Null before the first cut of the game. */
function lastCut(c: C): Minute | null {
  const cut = yearOf(now(c)) * YEAR + CUT * MONTH - 1, last = now(c) > cut ? cut : cut - YEAR;
  return last > 0 ? last : null;
}
/** What a ruler may draw in a year without a grudge: half of the last tenth, or half a year's dues. */
function custom(p: Place, stock: Goods, c: C, n: Numbers): Int {
  const cut = lastCut(c);
  const year = stock === 'silver' ? Math.floor((p.households * 12) / (isMarket(p, n.marketHouseholds) ? n.duesMarket : n.duesElsewhere))
    : tenthOf(cut === null ? p.households * n.yield : cutOf(monthOn(c, now(c)), p, cut));
  return Math.floor((year * n.drawn) / 100);
}
/** What went to this ruler within a year, sent or fetched, and how much of it a `tenth.paid` names. Silver is named there only once it is too much. */
function paid(p: Place, stock: Goods, power: Power, c: C): { all: Int; named: Int } {
  const since = now(c) - YEAR + 1;
  const named = recent(c.s, p.id, since, 'tenth.paid')
    .reduce((sum, f) => sum + (f.data.to === power.id && (f.act?.say?.about === 's:silver') === (stock === 'silver') ? f.data.sacks : 0), 0);
  if (stock === 'grain') return { all: named, named };
  const all = recent(c.s, p.id, since, 'stock.drawn')
    .reduce((sum, f) => sum + (f.data.from === p.id && f.data.to === power.seat && f.data.stock === stock ? f.data.n : 0), 0);
  return { all, named };
}

/** What of a store may leave it. Where the last sack a household is the seed, somebody has to name it, or the holder opens it once the place has gone short. */
function free(a: Act, c: C, from: Place, sacks: Int): Int {
  if (!keeps(c.s, from.people, 'seed-jar')) return Math.min(sacks, from.stock.grain);
  const named = [a.at, a.about, a.say?.about].some((ref) => typeof ref === 'string' && ref.endsWith('/jar'));
  return Math.min(from.stock.grain, seedJar(from, sacks, named || (a.by === from.holder && recent(c.s, from.id, now(c) - YEAR, 'store.short').length > 0)));
}

// ------------------------------------------------------------------ the verb

/** What a ruler gets from another one lies in the store and the chest at their own seat. */
function chestOf(who: PersonId, c: C): Place | undefined {
  const own = isHeadOfOther(c.s, who, null);
  return own ? at(c, c.s.slices.rivals.powers[own]!.seat) : undefined;
}
/** One fact for each place that got something, with its part of the act, and one for all the people. What is not there is cut from the end of the list. */
export const share = (a: Act, c: C): Out => {
  const from = at(c, a.at), n = read(c);
  if (!from) return nothing(c);
  const left = { grain: free(a, c, from, from.stock.grain), silver: from.stock.silver }, got = new Map<Place | null, Goal[]>(), sentTo = new Map<Goal, { seat: Place | null; sent: Int }>();
  let noWay = false;
  for (const g of a.give) {
    const stock = g.what === 's:grain' ? 'grain' : g.what === 's:silver' ? 'silver' : null, to = at(c, g.who) ?? null;
    let sent = stock && g.that === 'gets' ? Math.min(g.n ?? 0, left[stock]) : 0;
    if (!stock || sent <= 0 || !(to || g.who.startsWith('p:'))) continue;
    const ruler = to ? undefined : chestOf(g.who as PersonId, c), seat = ruler === from ? undefined : ruler, house = to || ruler || a.venue !== 'letter' ? undefined : at(c, homeOf(c.s, g.who as PersonId)), end = to ?? seat ?? house;
    let came = sent;
    if (end && stock === 'grain') {
      const loss = lossOf(c, n, from, end);
      if (loss === null) { noWay = true; continue; }
      // To a person's house goes as much more as is lost on the way, so that what was promised arrives.
      if (house) sent = Math.min(loadFor(sent, loss), left.grain);
      came = house ? Math.min(came, arrives(sent, loss)) : arrives(sent, loss);
      if (to) { from.stock.grain -= sent; to.larder += came; }
    }
    left[stock] -= sent;
    const goal: Goal = { ...g, who: to?.id ?? g.who, n: came };
    if (seat || house) sentTo.set(goal, { seat: seat ?? null, sent });
    got.set(to, [...(got.get(to) ?? []), goal]);
  }
  if (got.size === 0) return bent(a, c, a.give[0]?.what === 's:silver' ? 'spend' : 'feed', noWay ? 'because.no-way' : 'because.store-empty');

  const whole: Act = { ...a, at: from.id, give: [...got.values()].flat() }, charges = c.ask.mind.charge(whole, c.s), facts: Made[] = [];
  const rows = [...got].map(([to, give]) => ({ to, give, who: to ? both(to) : uniq(give.map((g) => g.who as PersonId)) })), named = rows.flatMap((r) => r.who);
  for (const { to, give, who } of rows) {
    const act: Act = { ...whole, give }, p = to ?? from, shared = facts.length;
    // One measure for all of them. Each fact carries what falls on its own people, and the first also what falls on anybody else.
    const theirs = charges.map((x) => ({ ...x, on: x.on.filter((one) => who.includes(one) || (shared === 0 && !named.includes(one))) }))
      .filter((x, i) => x.on.length > 0 || charges[i]!.on.length === 0);
    facts.push({ ...common(act, c, p), kind: 'shared', data: null, who, charges: theirs, seenBy: saw(a, c, [...a.to, ...a.before, ...both(p), ...who], from, p) });
    for (const g of give) {
      const x = sentTo.get(g), stock = g.what === 's:grain' ? 'grain' : 'silver';
      if (x && g.n) facts.push(drawn(act, c, from, stock, g.n, x.seat, shared));
      if (x && x.sent > (g.n ?? 0)) facts.push(drawn(act, c, from, stock, x.sent - (g.n ?? 0), null, shared));
    }
    for (const stock of ['grain', 'silver'] as const) {
      const out = to && stock === 'grain' ? 0 : give.reduce((sum, g) => sum + (g.what === `s:${stock}` && !sentTo.has(g) ? g.n ?? 0 : 0), 0);
      // Silver for the town itself goes into its houses, and grain or silver for a person is gone too.
      if (out > 0) facts.push(drawn(act, c, from, stock, out, to === from ? null : to, shared));
    }
  }
  return { ...nothing(c), facts };
};

// ------------------------------------------------------------------ the aims

function feed(a: Act, c: C): Out {
  const n = read(c), to = at(c, a.at), seat = seatOf(a.by, c), from = at(c, a.say?.about) ?? seat;
  if (!to || !from) return bent(a, c, 'feed', 'because.store-empty');
  if (from !== seat && from.answersTo !== powerOf(a.by, c)?.id) return bent(a, c, 'feed', 'because.owes-nothing');
  const loss = lossOf(c, n, from, to);
  if (loss === null) return bent(a, c, 'feed', 'because.no-way');
  const wanted = a.say?.means.stock.grain ?? loadFor(lacks(to, c, n), loss), load = free(a, c, from, wanted);
  if (load <= 0) return bent(a, c, 'feed', wanted > 0 ? 'because.store-empty' : 'because.not-short');
  const came = arrives(load, loss), act = moved(a, 'grain', came);
  from.stock.grain -= load;
  to.larder += came;
  // People read in it what they would read in a share, and not that somebody has come.
  const charges = c.ask.mind.charge({ ...act, verb: 'share', at: from.id, give: [{ that: 'gets', who: to.id, what: 's:grain', n: came }] }, c.s);
  const seenBy = saw(a, c, [...both(from), ...both(to)], from, to);
  return { ...nothing(c), facts: [{ ...common(act, c, to), kind: 'shared', data: null, charges, seenBy }, done(act.say ? { ...act, say: { ...act.say, about: act.say.about ?? from.id } } : act, c, to, 'feed', 0)] };
}

/** What a host away from its seat eats in a month, less what it carries. */
const hungry = (p: Place, power: Power | undefined, c: C): Int => (!power || power.seat === p.id ? 0 : Object.values(c.s.slices.war.bands)
  .reduce((sum, b) => sum + (b.of === power.id && typeof b.at === 'string' && townOf(b.at) === p.id ? Math.max(0, b.men - Math.floor(b.food / MAN_DAYS)) : 0), 0));

/** Only a place that is short or will be before the next cut, or a host, finds somebody who sells. If nobody says how much, it buys for this month and the next first. */
function spend(a: Act, c: C): Out {
  const n = read(c), p = at(c, a.at), seat = seatOf(a.by, c);
  if (!p) return nothing(c);
  const soon = Math.max(0, lacks(p, c, n) - p.stock.grain) + hungry(p, powerOf(a.by, c), c), sacks = soon || Math.max(0, lacksInTheEnd(p, c, n) - p.stock.grain);
  if (sacks <= 0) return bent(a, c, 'spend', 'because.not-short');
  const cut = lastCut(c), harvest = cut === null ? 100 : harvestAt(c.mine, cut), buys = harvest < n.cutBad ? n.buyBad : harvest > n.cutGood ? n.buyGood : n.sacksPerSilver;
  const silver = Math.min(a.say?.means.stock.silver ?? Math.ceil(sacks / buys), seat?.stock.silver ?? 0);
  if (!seat || silver <= 0) return bent(a, c, 'spend', 'because.chest-empty');
  p.stock.grain += silver * buys;
  const act = moved(a, 'silver', silver);
  return { ...nothing(c), facts: [drawn(act, c, seat, 'silver', silver, null), done(act, c, p, 'spend', 0)] };
}

function collect(a: Act, c: C): Out {
  const n = read(c), stock: Goods = a.say?.about === 's:silver' ? 'silver' : 'grain', from = at(c, a.at), power = powerOf(a.by, c), seat = at(c, power?.seat);
  if (!from) return nothing(c);
  // Whoever is paid the tenth rules there, or stands above whoever does, and then it is only the tenth of that ruler's seat. Nobody else can fetch one.
  const theirs = from.answersTo ? c.s.slices.rivals.powers[from.answersTo] : undefined, above = theirs?.under === power?.id && theirs?.seat === from.id && stock === 'grain';
  if (!power || !seat || (from !== seat && from.answersTo !== power.id && !above)) return bent(a, c, 'collect', 'because.owes-nothing');
  if (from === seat) return bent(a, c, 'collect', 'because.already-there');
  const loss = stock === 'grain' ? lossOf(c, n, from, seat) : 0;
  if (loss === null) return bent(a, c, 'collect', 'because.no-way');
  const due = custom(from, stock, c, n), before = paid(from, stock, power, c);
  const wanted = a.say?.means.stock[stock] ?? Math.max(0, due - before.all), most = stock === 'grain' ? free(a, c, from, wanted) : Math.min(wanted, from.stock.silver);
  const took = stock === 'grain' && keeps(c.s, from.people, 'own-scales') ? ownScales(c.s, from, a.by, most) : most;
  if (took <= 0) return bent(a, c, 'collect', wanted > 0 ? 'because.store-empty' : 'because.paid-already');
  const act = moved(a, stock, took), came = arrives(took, loss), tooMuch = before.all + took > due, facts: Made[] = [];
  if (came > 0) facts.push(drawn(act, c, from, stock, came, seat));
  if (took > came) facts.push(drawn(act, c, from, stock, took - came, null));
  // Whoever adds up the tenths of a year counts sacks, so silver is written there only when it was too much.
  if (stock === 'grain' || tooMuch) {
    const charges: Charge[] = tooMuch ? [{ fn: 'P', size: 2, sign: -1, mode: 'pressed', on: both(from), harm: true }] : [];
    facts.push({ ...common(act, c, from, 0), kind: 'tenth.paid', data: { to: power.id, sacks: Math.max(took, before.all + took - before.named), due }, charges });
  }
  return { ...nothing(c), facts: [...facts, done(act, c, from, 'collect', 0)] };
}

type Buildable = Exclude<Work['what'], 'canal' | 'road'>;
const BUILDABLE: readonly Buildable[] = ['granary', 'bank', 'bridge', 'stone-wall'];
const old = (p: Place, what: Buildable): boolean => p.works.some((w) => w.what === what && w.left === 0);
function makesSense(what: Buildable, p: Place, c: C): boolean {
  if (p.works.some((w) => w.what === what && (w.left <= 0 || w.inCharge !== null))) return false;
  if (what === 'bridge') return c.mine.roads.some((r) => r.kind === 'river' && (r.a === p.id || r.b === p.id));
  return what === 'granary' || p.wall < (what === 'bank' ? 1 : 2);
}
/** No ref names a work, so a spot does it: "l:two-ovens/granary", in what the sentence is about or what it is for. Otherwise one that has been begun, or the first that makes sense. */
function wantedWork(a: Act, p: Place, c: C): Buildable | undefined {
  const why = typeof a.say?.why === 'object' ? a.say.why : null;
  const spots = [a.say?.about, why?.what, why?.who, a.at].map((ref) => (isPlace(ref) ? ref.split('/')[1] : undefined));
  const named = BUILDABLE.find((what) => spots.includes(what)), idle = BUILDABLE.filter((what) => p.works.some((w) => w.what === what && w.left > 0));
  if (named && old(p, named) && mendable(c.s, p, named)) return named;
  return (named ? [named] : [...idle, ...BUILDABLE]).find((what) => makesSense(what, p, c));
}
function build(a: Act, c: C): Out {
  const p = at(c, a.at), seat = seatOf(a.by, c), what = p && wantedWork(a, p, c);
  if (!p || !what) return bent(a, c, 'build', 'because.nothing-to-build');
  const built: Act = a.say ? { ...a, say: { ...a.say, about: `${p.id}/${what}` } } : a;
  // A work that nobody looks after has been paid for. It only needs somebody.
  const idle = p.works.find((w) => w.what === what && w.left > 0), again = old(p, what);
  if (idle) {
    idle.inCharge = a.by;
    return { ...nothing(c), facts: [done(built, c, p, 'build')] };
  }
  const price = priceOf(what, c.tune)!, hands = again ? Math.ceil(price.hands / 4) : price.hands, silver = again ? 0 : price.silver;
  if ((seat?.stock.silver ?? 0) < silver) return bent(a, c, 'build', 'because.chest-empty');
  p.works.push({ what, since: now(c), left: hands, inCharge: a.by });
  const cost = seat && silver > 0 ? [drawn(a, c, seat, 'silver', silver, null)] : [];
  return { ...nothing(c), facts: [...cost, done(built, c, p, 'build', cost.length > 0 ? 0 : undefined)] };
}

export const deeds: { [K in AnswersAim['land']]: (a: Act, c: C) => Out } = {
  feed, spend, collect, build,
  // Nobody is offered these before a camp has its crafts and quarters.
  make: (a, c) => bent(a, c, 'make', 'because.cannot'), teach: (a, c) => bent(a, c, 'teach', 'because.cannot'), grant: (a, c) => bent(a, c, 'grant', 'because.cannot'),
};

// ------------------------------------------------------------------ forms

/** Whoever holds a place, or heads the power it answers to, shares out of its store while they are there. For places elsewhere there are orders. */
export function can(who: PersonId, c: C): Form[] {
  const { bodies } = c.s.slices.time, { people } = c.s.slices.court, here = bodies[who]?.at;
  const p = typeof here === 'string' ? at(c, here) : undefined, power = p?.answersTo ? c.s.slices.rivals.powers[p.answersTo] : undefined;
  if (!p || typeof here !== 'string' || people[who]?.dead !== null || (p.holder !== who && power?.head !== who)) return [];
  const n = read(c), meeting = c.s.slices.affairs.meeting;
  // Nobody knows to the sack what is in a store, so forms speak in the steward's round numbers, rounded up. Sharing cuts whatever is not there.
  const round = (some: Int, step: Int): Int => Math.ceil(some / step) * step, sacks = (some: Int): Int => round(some, n.toldGrain);
  const grain = sacks(p.stock.grain), silver = round(p.stock.silver, n.toldSilver);
  const gets = (whom: Ref, what: 's:grain' | 's:silver', most: Int): Goal[] => {
    const some = Math.min(most, what === 's:grain' ? grain : silver);
    return some > 0 ? [{ that: 'gets', who: whom, what, n: some }] : [];
  };
  const form: Form = {
    verb: 'share', at: here, venue: meeting?.who.includes(who) ? meeting.venue : 'hall', to: [], about: [], aims: [], parts: [], costs: 0, full: null,
    seenBy: present(c.s, p).filter((x) => x !== who), means: { stock: { grain, silver }, bands: [], people: [] },
  };
  if (grain <= 0 && silver <= 0) {
    const key = 'blocked.store-empty';
    return [{ ...form, blocked: { who: null, text: c.ask.voice.text({ at: now(c), who: null, key, slots: {}, fact: null, because: null }, c.s), key, fact: null } }];
  }
  // Nobody here knows what is lacking elsewhere, so the offer is the least that people there count as a share. At home it is bread for a month.
  const least = (o: Place): Int => round(Math.ceil(o.households / n.housesPerSilver), n.toldSilver);
  const w = ways(c.mine, isWinter(now(c)) ? 'winter' : 'summer');
  const near = w.ids.filter((id) => id !== p.id && daysBetween(w, p.id, id) <= n.doorDays).sort((a, b) => daysBetween(w, p.id, a) - daysBetween(w, p.id, b) || (a < b ? -1 : 1));
  const places = [
    ...gets(p.id, 's:grain', sacks(breadOf(p, monthOf(now(c)), n))), ...gets(p.id, 's:silver', least(p)),
    ...near.flatMap((id) => {
      const o = c.mine.places[id]!, loss = lossOf(c, n, p, o);
      return [...(loss === null ? [] : gets(o.id, 's:grain', sacks(loadFor(least(o) * n.sacksPerSilver, loss)))), ...gets(o.id, 's:silver', least(o))];
    }),
  ];
  const beside = (Object.keys(bodies) as PersonId[]).filter((id) => {
    const there = bodies[id]!.at;
    return id !== who && typeof there === 'string' && townOf(there) === p.id && people[id]?.dead === null;
  }).sort((a, b) => (a < b ? -1 : 1));
  const forms: Form[] = [{ ...form, goals: { give: places } }];
  // From one ruler to another by letter: a price, a present, a share. Carts go only where carts can.
  if (power?.head === who && power.seat === p.id) {
    const heads = Object.values(c.s.slices.rivals.powers).filter((w) => w.head && w.head !== who && people[w.head]?.dead === null && at(c, w.seat)).sort((a, b) => (a.id < b.id ? -1 : 1));
    const give = heads.flatMap((w) => [...(w.seat === p.id || lossOf(c, n, p, at(c, w.seat)!) === null ? [] : gets(w.head!, 's:grain', grain)), ...gets(w.head!, 's:silver', silver)]);
    // What was promised can be sent to whoever waits for it.
    for (const v of Object.values(c.s.slices.court.vows)) if (v.by === who && v.state === 'open') for (const g of v.words.give) {
      const home = at(c, homeOf(c.s, g.who as PersonId));
      if (g.that !== 'gets' || g.not || (g.what !== 's:grain' && g.what !== 's:silver') || people[g.who as PersonId]?.dead !== null || !home || give.some((x) => x.who === g.who && x.what === g.what)) continue;
      if (g.what === 's:silver' || lossOf(c, n, p, home) !== null) give.push(...gets(g.who, g.what, g.n ?? 1));
    }
    if (give.length > 0) forms.push({ ...form, venue: 'letter', to: [...new Set(give.map((g) => g.who as PersonId))], seenBy: [], goals: { give } });
  }
  if (beside.length > 0) {
    forms.push({ ...form, to: beside, upTo: beside.length, goals: { give: beside.flatMap((id) => [...gets(id, 's:silver', n.giftSilver), ...gets(id, 's:grain', n.giftGrain)]) } });
  }
  return forms;
}
