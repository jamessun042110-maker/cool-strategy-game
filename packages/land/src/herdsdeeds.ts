/**
 * What a ruler can give, send, fetch and have built where people live from herds. The same acts as in deeds.ts, for the country that has camps.
 * Nothing here moves a stock. Everything that moves has a `stock.drawn`, and Land moves it when it hears that.
 */
import type {
  Act, Animal, AnswersAim, Because, Charge, Ctx, Emits, FactId, Form, Goal, Int, NewFact, Outcome, PersonId, Place, PlaceId, Power, Ref, State, Stock,
} from '@holds/contracts';
import { ANIMALS, cityContent, worth, type CityContent, type Quarter } from '@holds/city';
import { DAY, isWinter, YEAR } from './calendar.ts';
import { deeds as settled } from './deeds.ts';
import { both, present } from './month/common.ts';
import { AS_A_HORSE, ground, numbers } from './numbers.ts';
import { isHeadOfOther, placeOf, recent } from './ties/asking.ts';
import { homeOf, townOf, travel } from './travel.ts';
import { daysBetween, ways } from './ways.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
type Made = NewFact<Emits['land']>;
type Ware = Exclude<Stock, 'hands'>;
/** Some of a stock on its way. `to`: null if it went into somebody's hands, to traders, or died on the road. */
interface Move { stock: Ware; n: Int; to: Place | null }

const knob = (c: C, name: 'herdLoss' | 'herdCustom' | 'tradersDays'): Int => c.tune(`land.${name}`);

/** What 100 tents use in a year of what has no number of its own with the crafts: one felt in five wears out, and the smiths take three pounds of iron for each tent. */
const WANTED = { felt: 20, iron: 300 };
const GIFTS = ['bows', 'arrows', 'armour', 'felt', 'iron'] as const;
/** A land feels a present from one sheep for so many tents, or one horse for so many. */
const TENTS_A_SHEEP = 10, TENTS_A_HORSE = 70;
const HUNGRY = 2, THIRTY = 30;

const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const uniq = <T>(list: readonly (T | null | undefined)[]): T[] => [...new Set(list.filter((x): x is T => x !== null && x !== undefined))];
const now = (c: C): Int => c.s.slices.time.now;
const isPlace = (ref: Ref | null | undefined): ref is PlaceId => ref?.startsWith('l:') ?? false;
const at = (c: C, ref: Ref | null | undefined): Place | undefined => (isPlace(ref) ? c.mine.places[townOf(ref)] : undefined);
const wareOf = (ref: Ref | null | undefined): Ware | null => (ref?.startsWith('s:') && ref !== 's:hands' ? (ref.slice(2) as Ware) : null);
const isAnimal = (stock: Stock): stock is Animal => (ANIMALS as readonly Stock[]).includes(stock);
const has = (p: Place, stock: Ware): Int => p.stock[stock] ?? 0;
/** What can be fetched from a land: everybody's animals, and what the people there have made for themselves beside what their chief has. */
const inAll = (c: C, p: Place, stock: Ware): Int => (isAnimal(stock) ? quarters(c, p).reduce((n, q) => n + q.herd[stock], 0)
  : has(p, stock) + (stock === 'grain' || stock === 'silver' ? 0 : Object.values(c.mine.city?.camps ?? {}).reduce((n, x) => n + (townOf(x.at) === p.id ? x.store?.[stock] ?? 0 : 0), 0)));

function tables(c: C): CityContent {
  const got = cityContent(c.content, c.tune);
  if (!got) throw new Error('There are camps in this country, and no content that says what their animals are worth.');
  return got;
}
const quarters = (c: C, p: Place): Quarter[] => Object.values(c.mine.city?.quarters ?? {}).filter((q) => townOf(q.at) === p.id);
/** Tents of a land whose pots hold thin soup, or less. */
const hungryTents = (c: C, p: Place): Int => quarters(c, p).reduce((n, q) => n + (q.rung >= HUNGRY ? q.tents : 0), 0);
const inSheep = (c: C, stock: Ware, n: Int): Int => { const { herds } = tables(c); return isAnimal(stock) ? n * herds[stock].worth : Math.ceil((n * herds.horses.worth) / AS_A_HORSE[stock]); };

/** Whose store somebody works from: of the power they head, the one that gave them a post or a band, or the one their place answers to. */
function powerOf(who: PersonId, c: C): Power | undefined {
  const id = isHeadOfOther(c.s, who, null) ?? c.ask.court.post(who, c.s)[0]?.of ?? Object.values(c.s.slices.war.bands).find((b) => b.captain === who)?.of
    ?? placeOf(c.s, who)?.answersTo;
  return id ? c.s.slices.rivals.powers[id] : undefined;
}
/** A land that answers to nobody has its own store. */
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
function drawn(a: Act, c: C, from: Place, { stock, n, to }: Move, after?: Int): Made {
  const ends = to ? uniq([from, to]) : [from];
  return { ...common(a, c, from, after), kind: 'stock.drawn', data: { from: from.id, stock, n, to: to?.id ?? null }, seenBy: saw(a, c, ends.flatMap(both), ...ends) };
}
const whole = (a: Act): Act => ({ ...a, say: a.say && { ...a.say, left: [] } });
/** The deed as it was done: nothing is left open in the sentence any more, and it answers the order they were given. */
const done = (a: Act, c: C, p: Place, aim: AnswersAim['land'], after: Int): Made => ({ ...common(whole(a), c, p), kind: 'order.done', data: { aim }, cause: [after, ...(a.cause ?? [])] });
/** It could not be done as it was said, and the line says why. */
function bent(a: Act, c: C, aim: AnswersAim['land'], line: string): Out {
  const p = at(c, a.at);
  if (!p) return nothing(c);
  return { ...nothing(c), facts: [{ ...common(whole(a), c, p), kind: 'order.bent', data: { aim }, because: [{ kind: 'cannot', weight: 1, fact: null, fn: null, line }] }] };
}
/** The sentence with what was really moved, because whoever reads the fact later looks there. */
const moved = (a: Act, stock: Partial<Record<Stock, Int>>): Act => (a.say ? { ...a, say: { ...a.say, means: { ...a.say.means, stock } } } : a);

// ------------------------------------------------------------------ on the way

/** Of a thousand, how many are lost between two lands. Herds walk, and whatever is no animal is carried and loses nothing. Null: no way leads there now. */
function lossOf(c: C, stock: Ware, from: Place, to: Place): Int | null {
  const way = travel(from.id, to.id, 'foot', now(c), c.s);
  return way && (isAnimal(stock) ? Math.min(1000, Math.floor((way.minutes * 10) / (knob(c, 'herdLoss') * DAY))) : 0);
}
const arrives = (load: Int, loss: Int): Int => load - Math.floor((load * loss) / 1000);
/** The fewest that have to set out so that so many arrive. */
const loadFor = (n: Int, loss: Int): Int => (n > 0 && loss < 1000 ? Math.floor(((n - 1) * 1000) / (1000 - loss)) + 1 : 0);
/** What arrives somewhere and what is lost on the way there, one line for each kind and place. */
function put(moves: Move[], stock: Ware, load: Int, came: Int, to: Place | null): void {
  for (const [n, end] of [[came, to], [load - came, null]] as const) {
    const same = moves.find((m) => m.stock === stock && m.to === end);
    if (same) same.n += n; else if (n > 0) moves.push({ stock, n, to: end });
  }
}

// ------------------------------------------------------------------ the verb

/**
 * Where it goes if somebody is given something: to the seat of the power they head, or to the land they hold. Everybody else has their animals with the
 * herds where they live, and keeps a good in their own hands, and that is nowhere.
 */
function homeFor(who: PersonId, stock: Ware, c: C): Place | null {
  const head = isHeadOfOther(c.s, who, null), own = placeOf(c.s, who);
  return at(c, head ? c.s.slices.rivals.powers[head]!.seat : null) ?? (own?.holder === who ? own : null) ?? (isAnimal(stock) ? at(c, homeOf(c.s, who)) ?? null : null);
}
/** One fact for each land that got something, with its part of the act, and one for all the people. What is not there is cut from the end of the list. */
export const share = (a: Act, c: C): Out => {
  const from = at(c, a.at);
  if (!from) return nothing(c);
  const left = { ...from.stock }, got = new Map<Place | null, { give: Goal[]; moves: Move[] }>();
  let noWay = false;
  for (const g of a.give) {
    const stock = wareOf(g.what), to = at(c, g.who) ?? null, n = g.n ?? 0;
    if (!stock || g.that !== 'gets' || Math.min(n, left[stock] ?? 0) <= 0 || !(to || g.who.startsWith('p:'))) continue;
    const end = to ?? homeFor(g.who as PersonId, stock, c), loss = end ? lossOf(c, stock, from, end) : 0;
    if (loss === null) { noWay = true; continue; }
    // For a person as many more set out as are lost on the way, so that what was promised arrives. A land gets what is left of the herd.
    const load = Math.min(to ? n : loadFor(n, loss), left[stock]!), came = to ? arrives(load, loss) : Math.min(n, arrives(load, loss));
    if (came <= 0) { noWay = true; continue; }
    left[stock]! -= load;
    const row = got.get(to) ?? { give: [], moves: [] };
    got.set(to, row);
    row.give.push({ ...g, who: to?.id ?? g.who, n: came });
    // A good for the land itself goes out of the store into its tents. Animals go from the herd of the house to those of the others.
    put(row.moves, stock, load, came, end === from && !isAnimal(stock) ? null : end);
  }
  if (got.size === 0) return bent(a, c, 'feed', noWay ? 'because.no-way' : 'because.store-empty');

  const all: Act = { ...a, at: from.id, give: [...got.values()].flatMap((r) => r.give) }, charges = c.ask.mind.charge(all, c.s), facts: Made[] = [];
  const rows = [...got].map(([to, r]) => ({ ...r, to, who: to ? both(to) : uniq(r.give.map((g) => g.who as PersonId)) })), named = rows.flatMap((r) => r.who);
  for (const { to, give, moves, who } of rows) {
    const act: Act = { ...all, give }, p = to ?? from, shared = facts.length;
    // One measure for all of them. Each fact carries what falls on its own people, and the first also what falls on anybody else.
    const theirs = charges.map((x) => ({ ...x, on: x.on.filter((one) => who.includes(one) || (shared === 0 && !named.includes(one))) }))
      .filter((x, i) => x.on.length > 0 || charges[i]!.on.length === 0);
    facts.push({ ...common(act, c, p), kind: 'shared', data: null, who, charges: theirs, seenBy: saw(a, c, [...a.to, ...a.before, ...both(p), ...who], from, p) });
    for (const m of moves) facts.push(drawn(act, c, from, m, shared));
  }
  return { ...nothing(c), facts };
};

// ------------------------------------------------------------------ the aims

/** Animals that are driven to the hungry, out of the herd of the ruler or of a land that is named. */
function feed(a: Act, c: C): Out {
  const to = at(c, a.at), seat = seatOf(a.by, c), from = at(c, a.say?.about) ?? seat;
  if (!to || !from) return bent(a, c, 'feed', 'because.store-empty');
  if (from !== seat && from.answersTo !== powerOf(a.by, c)?.id) return bent(a, c, 'feed', 'because.owes-nothing');
  const loss = lossOf(c, 'sheep', from, to);
  if (loss === null) return bent(a, c, 'feed', 'because.no-way');
  const told = a.say?.means.stock ?? {}, named = ANIMALS.filter((k) => (told[k] ?? 0) > 0), { herds } = tables(c), moves: Move[] = [], came: Partial<Record<Animal, Int>> = {};
  // If nobody says how many, enough for thirty days, so that they need not kill the ewes. Horses are for riding, and only somebody who says so gives them to be eaten.
  let days = hungryTents(c, to) * THIRTY;
  if (named.length === 0 && days === 0) return bent(a, c, 'feed', 'because.not-short');
  for (const k of named.length > 0 ? named : (['sheep', 'cattle'] as const)) {
    const load = Math.min(named.length > 0 ? told[k]! : loadFor(Math.ceil(days / herds[k].meat), loss), has(from, k)), alive = arrives(load, loss);
    put(moves, k, load, alive, to);
    if (alive > 0) came[k] = alive;
    days = Math.max(0, days - alive * herds[k].meat);
  }
  if (Object.keys(came).length === 0) return bent(a, c, 'feed', 'because.store-empty');
  const act = moved(a, came), give = ANIMALS.flatMap((k): Goal[] => (came[k] ? [{ that: 'gets', who: to.id, what: `s:${k}`, n: came[k] }] : []));
  // People read in it what they would read in a share, and not that somebody has come.
  const charges = c.ask.mind.charge({ ...act, verb: 'share', at: from.id, give }, c.s), seenBy = saw(a, c, [...both(from), ...both(to)], from, to);
  return {
    ...nothing(c), facts: [
      { ...common(act, c, to), kind: 'shared', data: null, charges, seenBy }, ...moves.map((m) => drawn(act, c, from, m, 0)),
      done(act.say ? { ...act, say: { ...act.say, about: act.say.about ?? from.id } } : act, c, to, 'feed', 0),
    ],
  };
}

/** What a ruler may have of a land in a year without a grudge, counted in sheep: one animal in a hundred of everybody's herds there. */
const custom = (c: C, p: Place): Int => Math.floor((quarters(c, p).reduce((n, q) => n + worth(q.herd, tables(c)), 0) * knob(c, 'herdCustom')) / 100);
/** What of it has gone to this ruler within a year, sent or fetched. Where nothing was due it was arms or goods, and they are no part of the custom. */
const paid = (c: C, p: Place, power: Power): Int =>
  recent(c.s, p.id, now(c) - YEAR + 1, 'tenth.paid').reduce((n, f) => n + (f.data.to === power.id && f.data.due > 0 ? f.data.sacks : 0), 0);

function collect(a: Act, c: C): Out {
  const from = at(c, a.at), power = powerOf(a.by, c), seat = at(c, power?.seat), told = a.say?.means.stock ?? {};
  if (!from) return nothing(c);
  const stock = wareOf(a.say?.about) ?? (Object.keys(told) as Stock[]).map((k) => wareOf(`s:${k}`)).find((k) => k && (told[k] ?? 0) > 0) ?? 'sheep', herd = isAnimal(stock);
  // Whoever is paid by custom rules there, or stands above whoever does, and then it is only the custom of that ruler's seat. Nobody else can fetch any.
  const theirs = from.answersTo ? c.s.slices.rivals.powers[from.answersTo] : undefined, above = theirs?.under === power?.id && theirs?.seat === from.id && herd;
  if (!power || !seat || (from !== seat && from.answersTo !== power.id && !above)) return bent(a, c, 'collect', 'because.owes-nothing');
  if (from === seat) return bent(a, c, 'collect', 'because.already-there');
  const loss = lossOf(c, stock, from, seat);
  if (loss === null) return bent(a, c, 'collect', 'because.no-way');
  // No custom gives a ruler arms or goods. Whoever wants them has to say how many, and is asked about it later.
  const due = herd ? custom(c, from) : 0, before = herd ? paid(c, from, power) : 0, wanted = told[stock] ?? Math.floor(Math.max(0, due - before) / inSheep(c, stock, 1)), load = Math.min(wanted, inAll(c, from, stock));
  if (load <= 0) return bent(a, c, 'collect', wanted > 0 ? 'because.store-empty' : herd ? 'because.paid-already' : 'because.owes-nothing');
  const act = moved(a, { [stock]: load }), sacks = inSheep(c, stock, load), moves: Move[] = [];
  put(moves, stock, load, arrives(load, loss), seat);
  const charges: Charge[] = before + sacks > due ? [{ fn: 'P', size: 2, sign: -1, mode: 'pressed', on: both(from), harm: true }] : [];
  return {
    ...nothing(c), facts: [
      ...moves.map((m) => drawn(act, c, from, m)), { ...common(act, c, from, 0), kind: 'tenth.paid', data: { to: power.id, sacks, due }, charges }, done(act, c, from, 'collect', 0),
    ],
  };
}

/** Their tents are a spot in the land and no store of its people. Whoever hears a `stock.drawn` from there adds it at `to`, and takes it from nobody. */
const TRADERS = '/traders';
export const fromTraders = (from: PlaceId): boolean => from.endsWith(TRADERS);
/** Traders sit where there is a market, and for a while they stay wherever they came to in autumn. A place keeps only the first gift of its land. */
const tradesAt = (c: C, p: Place): boolean => p.kind === 'market' || p.gift === 'market' || !!c.content.lands?.some((l) => l.id === p.id && l.good.includes('market'))
  || recent(c.s, p.id, now(c) - knob(c, 'tradersDays') * DAY, 'camp.traders').length > 0;
/** Silver first, because nobody can ride it. */
const PAY = ['silver', 'horses', 'hides'] as const;

/** Iron or grain from traders, into the store of the ruler. If nobody says how much, as much as the smiths use in a year, or bread for the hungry for a month. */
function spend(a: Act, c: C): Out {
  const p = at(c, a.at), seat = seatOf(a.by, c), told = a.say?.means.stock ?? {};
  if (!p) return nothing(c);
  if (!tradesAt(c, p)) return bent(a, c, 'spend', 'because.no-traders');
  if (!seat) return bent(a, c, 'spend', 'because.chest-empty');
  const what = a.say?.about === 's:grain' ? 'grain' : 'iron', named = PAY.filter((k) => (told[k] ?? 0) > 0), pay = (named.length > 0 ? named : PAY).find((k) => has(seat, k) > 0);
  const need = what === 'grain' ? hungryTents(c, seat) * numbers(['eats'], c.tune).eats : Math.floor((seat.households * WANTED.iron) / 100), lack = Math.max(0, need - has(seat, what));
  if (named.length === 0 && lack === 0) return bent(a, c, 'spend', 'because.not-short');
  if (!pay) return bent(a, c, 'spend', 'because.chest-empty');
  const price = pay === 'horses' ? 1 : AS_A_HORSE[pay], n = Math.min(told[pay] || Math.ceil((lack * price) / AS_A_HORSE[what]), has(seat, pay)), bought = Math.floor((n * AS_A_HORSE[what]) / price);
  const act = moved(a.say ? { ...a, say: { ...a.say, about: a.say.about ?? `s:${what}` } } : a, { [pay]: n }), came = drawn(act, c, p, { stock: what, n: bought, to: seat }, 0);
  const goods: Made = { ...came, kind: 'stock.drawn', data: { from: `${p.id}${TRADERS}`, stock: what, n: bought, to: seat.id } };
  return { ...nothing(c), facts: [drawn(act, c, seat, { stock: pay, n, to: null }), goods, done(act, c, p, 'spend', 0)] };
}

/** People who live in tents need no granary and no bridge. Only where a wall stands already does somebody build on it, and that goes as in the other country. */
function build(a: Act, c: C): Out {
  const p = at(c, a.at), why = typeof a.say?.why === 'object' ? a.say.why : null, spots = [a.say?.about, why?.what, why?.who, a.at].map((ref) => ref?.split('/')[1]);
  if (!p || p.wall === 0 || spots.includes('granary') || spots.includes('bridge')) return bent(a, c, 'build', 'because.nothing-to-build');
  return settled.build({ ...a, say: a.say && { ...a.say, about: `${p.id}/${spots.includes('bank') ? 'bank' : 'stone-wall'}` } }, c);
}

export const deeds: { [K in AnswersAim['land']]: (a: Act, c: C) => Out } = {
  feed, spend, collect, build,
  // Not written yet, and nobody is offered them.
  make: (a, c) => bent(a, c, 'make', 'because.cannot'), teach: (a, c) => bent(a, c, 'teach', 'because.cannot'), grant: (a, c) => bent(a, c, 'grant', 'because.cannot'),
};

// ------------------------------------------------------------------ forms

/** Up to ten everybody counts. Above that people speak in tens, and rounded up, because sharing cuts whatever is not there. */
const inTens = (n: Int): Int => (n <= 10 ? n : Math.ceil(n / 10) * 10);

/** Whoever holds a land, or heads the power it answers to, gives out of its herd and its store while they are there. For lands elsewhere there are orders. */
export function can(who: PersonId, c: C): Form[] {
  const { bodies } = c.s.slices.time, { people, vows } = c.s.slices.court, { powers } = c.s.slices.rivals, here = bodies[who]?.at;
  const p = typeof here === 'string' ? at(c, here) : undefined, power = p?.answersTo ? powers[p.answersTo] : undefined, rules = power?.head === who;
  if (!p || typeof here !== 'string' || people[who]?.dead !== null || (p.holder !== who && !rules)) return [];
  const { crafts } = tables(c), plenty = (k: (typeof GIFTS)[number]): Int => Math.floor((has(p, k) * 1000) / (crafts[k]?.want?.realm ?? (WANTED as Partial<Record<Stock, Int>>)[k]!));
  // Three kinds at most, so that the list can be read: the two that everybody wants, and what there is most of beside what is needed.
  const good = GIFTS.filter((k) => has(p, k) > 0).sort((a, b) => plenty(b) - plenty(a) || (a < b ? -1 : 1))[0];
  const kinds = [...(['horses', 'sheep'] as const).filter((k) => has(p, k) > 0), ...(good ? [good] : [])];
  const meeting = c.s.slices.affairs.meeting, stock = Object.fromEntries(kinds.map((k) => [k, inTens(has(p, k))]));
  const form: Form = {
    verb: 'share', at: here, venue: meeting?.who.includes(who) ? meeting.venue : 'hall', to: [], about: [], aims: [], parts: [], costs: 0, full: null,
    seenBy: present(c.s, p).filter((x) => x !== who), means: { stock, bands: [], people: [] },
  };
  if (kinds.length === 0) {
    const key = 'blocked.store-empty';
    return [{ ...form, blocked: { who: null, text: c.ask.voice.text({ at: now(c), who: null, key, slots: {}, fact: null, because: null }, c.s), key, fact: null } }];
  }
  const gets = (whom: Ref, horses: Int, sheep: Int): Goal[] => kinds.map((k) => ({
    that: 'gets', who: whom, what: `s:${k}`, n: Math.min(inTens(k === 'sheep' ? sheep : k === 'horses' ? horses : horses * AS_A_HORSE[k]), stock[k]!),
  }));
  const some = (o: Place): Goal[] => gets(o.id, Math.ceil(o.households / TENTS_A_HORSE), Math.ceil(o.households / TENTS_A_SHEEP));
  const { doorDays } = numbers(['doorDays'], ground(c)), w = ways(c.mine, isWinter(now(c)) ? 'winter' : 'summer'), far = (id: PlaceId): Int => daysBetween(w, p.id, id);
  const lands = w.ids.map((id) => c.mine.places[id]!).filter((o) => o !== p && o.households > 0 && ((rules && o.answersTo === power.id) || far(o.id) <= doorDays) && lossOf(c, 'sheep', p, o) !== null)
    .sort((a, b) => far(a.id) - far(b.id) || (a.id < b.id ? -1 : 1));
  const forms: Form[] = [{ ...form, goals: { give: [p, ...lands].flatMap(some) } }];

  /** One horse or ten sheep honour a person, and ten times as much whoever heads a power. */
  const honours = (id: PersonId): Goal[] => { const times = isHeadOfOther(c.s, id, null) ? 10 : 1; return gets(id, times, 10 * times); };
  // From one ruler to another by letter, and what was promised to whoever waits for it.
  if (rules && power.seat === p.id) {
    const owed = Object.values(vows).filter((v) => v.by === who && v.state === 'open').flatMap((v) => v.words.give).flatMap((g): Goal[] => {
      const ware = g.that === 'gets' && !g.not && people[g.who as PersonId]?.dead === null ? wareOf(g.what) : null, home = ware && (homeFor(g.who as PersonId, ware, c) ?? at(c, homeOf(c.s, g.who as PersonId)));
      const n = ware ? Math.min(g.n ?? 1, inTens(has(p, ware))) : 0;
      return ware && home && n > 0 && lossOf(c, ware, p, home) !== null ? [{ that: 'gets', who: g.who, what: g.what, n }] : [];
    }).filter((g, i, all) => all.findIndex((x) => x.who === g.who && x.what === g.what) === i);
    const heads = Object.values(powers).filter((o) => o.head && o.head !== who && people[o.head]?.dead === null).sort((a, b) => (a.id < b.id ? -1 : 1))
      .flatMap((o) => { const seat = at(c, o.seat); return seat && lossOf(c, 'sheep', p, seat) !== null ? honours(o.head!) : []; });
    const give = [...owed, ...heads.filter((g) => !owed.some((x) => x.who === g.who && x.what === g.what))];
    const promised = Object.fromEntries(owed.map((g) => [wareOf(g.what)!, inTens(has(p, wareOf(g.what)!))]));
    if (give.length > 0) forms.push({ ...form, venue: 'letter', to: uniq(give.map((g) => g.who as PersonId)), seenBy: [], means: { stock: { ...stock, ...promised }, bands: [], people: [] }, goals: { give } });
  }
  // Whoever runs the land has all of this already.
  const beside = (Object.keys(bodies) as PersonId[]).filter((id) => {
    const there = bodies[id]!.at;
    return id !== who && id !== p.holder && typeof there === 'string' && townOf(there) === p.id && people[id]?.dead === null;
  }).sort((a, b) => (a < b ? -1 : 1));
  if (beside.length > 0) forms.push({ ...form, to: beside, upTo: beside.length, goals: { give: beside.flatMap(honours) } });
  return forms;
}
