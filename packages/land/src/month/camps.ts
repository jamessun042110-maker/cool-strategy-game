/**
 * The last day of a month on the steppe. Every land with people in it has its herds and its grass, and the khan's camp has its workshops. The rules for one
 * camp stand in packages/city. Here is what lies between the camps: the sky over all of them, whose grass is free, who takes in whom, and what is told.
 */
import { cityContent, move, month, ripe, signsOf, totalOf, type City as Laden, type CityContent, type Month as CampMonth, type News } from '@holds/city';
import type { Animal, Camp, City, Craft, CraftId, Ctx, Due, FactId, Good, Herd, Int, Kit, LandApi, Minute, NewFact, Outcome, PersonId, Place, PlaceId, Quarter, QuarterId, State, Stock, Why } from '@holds/contracts';
import { DAY, MONTH, monthOf, YEAR, yearOf } from '../calendar.ts';
import { numbers } from '../numbers.ts';
import { recent } from '../ties/asking.ts';
import { townOf } from '../travel.ts';
import { daysBetween, ways } from '../ways.ts';
import { alive, both, headOf, living, plain, present } from './common.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
const ANIMALS: readonly Animal[] = ['sheep', 'cattle', 'horses'];
const isAnimal = (x: string): x is Animal => (ANIMALS as readonly string[]).includes(x);
/** What every ruler of a land needs to hear of it. All else that happens in a camp is told where the khan lives, and nowhere else. */
const EVERYWHERE: ReadonlySet<News['what']> = new Set(['winter', 'left', 'moved', 'grass-given', 'grass-refused', 'grass-found']);
/** What the animals of one tent eat in a winter, counted in sheep. */
const TENT = 300;

const campsIn = (s: City, at: PlaceId): Camp[] => Object.values(s.camps).filter((x) => townOf(x.at) === at).sort((a, b) => (a.at < b.at ? -1 : 1));
const quartersIn = (s: City, at: PlaceId): Quarter[] => Object.values(s.quarters).filter((q) => townOf(q.at) === townOf(at)).sort((a, b) => (a.id < b.id ? -1 : 1));
export const ENOUGH_GRASS = (s: City, k: CityContent, at: PlaceId): Int => {
  const mine = campsIn(s, at), guests = Object.values(s.camps).flatMap((x) => x.guests ?? []).filter((g) => townOf(g.at) === at).reduce((n, g) => n + g.worth, 0);
  return mine.reduce((n, x) => n + x.grass, 0) - totalOf(quartersIn(s, at), k) - guests;
};

/** `Place` shows what its camps hold: how many tents there are, and what whoever runs the land has to give. Whoever is under arms stays so. */
export function mirror(c: C, p: Place): void {
  const s = c.mine.city;
  const mine = s ? quartersIn(s, p.id) : [];
  // Towns behind the desert and the wall live from fields, and nobody here counts their herds.
  if (!s || mine.length === 0) return;
  const tents = mine.reduce((n, q) => n + q.tents, 0), by = tents - p.households, house = mine.filter((q) => q.kind === 'house');
  p.households = tents;
  p.stock.hands = Math.max(0, Math.min(tents, p.stock.hands + by));
  for (const a of ANIMALS) p.stock[a] = house.reduce((n, q) => n + q.herd[a], 0);
}

/** Takes animals or goods out of a land, or brings them in: of whoever runs it, of those who have least, or of everybody by how many they have. */
export function drawn(c: C, at: PlaceId, stock: Stock, n: Int, of: 'house' | 'poorest' | 'all'): void {
  const s = c.mine.city, p = c.mine.places[townOf(at)];
  if (!s || !p || stock === 'grain' || stock === 'silver' || stock === 'hands') return;
  let left = Math.abs(n);
  if (isAnimal(stock)) {
    const mine = quartersIn(s, p.id).sort((a, b) => (of === 'poorest' ? 1 : -1) * (Number(a.kind === 'house') - Number(b.kind === 'house')) || b.rung - a.rung || a.food * b.tents - b.food * a.tents || (a.id < b.id ? -1 : 1));
    // Behind the wall and the desert nobody counts herds by quarters. What they are given is theirs all the same.
    if (mine.length === 0) { p.stock[stock] = Math.max(0, (p.stock[stock] ?? 0) + n); return; }
    if (n > 0) mine[0]!.herd[stock] += left;
    else {
      if (of === 'all') {
        // From everybody by how many they have. What is left over by rounding comes from the first ones.
        const have = mine.reduce((sum, q) => sum + q.herd[stock], 0), total = Math.min(left, have);
        left = total;
        for (const q of mine) { const took = Math.floor((q.herd[stock] * total) / Math.max(1, have)); q.herd[stock] -= took; left -= took; }
      }
      for (const q of mine) { const took = Math.min(left, q.herd[stock]); q.herd[stock] -= took; left -= took; }
    }
  } else {
    // What the ruler has is in the stock of the place, and what the people have made for themselves lies in their camp.
    const stores: Partial<Record<Stock, Int>>[] = [p.stock, ...campsIn(s, p.id).flatMap((x) => (x.store ? [x.store] : []))];
    if (n > 0) { const to = (of === 'poorest' ? stores.at(-1) : stores[0])!; to[stock] = (to[stock] ?? 0) + left; }
    else for (const x of stores) { const took = Math.min(left, x[stock] ?? 0); if (took > 0) x[stock] = (x[stock] ?? 0) - took; left -= took; }
  }
  mirror(c, p);
}

/** Whoever has died speaks for nobody any more. Around a seat it is always the chief and the voice of the land, in the camp somebody who lives there. */
function spoken(c: C): void {
  const { people, leader } = c.s.slices.court, { city, places } = c.mine, grown = c.s.slices.time.now - 16 * YEAR;
  const lives = (who: PersonId | null): who is PersonId => alive(c.s, who);
  for (const x of [...Object.values(city!.quarters), ...Object.values(city!.crafts)]) {
    const p = places[townOf(x.at)]!, q = 'speaker' in x ? x : null, old = q ? q.speaker : (x as Craft).head;
    const here = x.at === p.id ? [] : c.ask.court.under(x.at, c.s).filter((w) => w !== leader && lives(w) && people[w]!.born <= grown);
    const kin = here.find((w) => people[w]!.kin.some((k) => k.who === old)), chief = x.kind === 'house' ? [p.holder, p.voice] : [p.voice, p.holder];
    const next = [...(x.at === p.id ? chief : []), old, q?.second ?? null, kin ?? null, ...here, ...chief].find(lives) ?? old;
    if (!q) { (x as Craft).head = next; continue; }
    q.speaker = next;
    if (q.second !== null && (q.second === next || !lives(q.second))) q.second = here.find((w) => w !== next) ?? null;
  }
}

// ------------------------------------------------------------------ the sky

/** Of 100: how little it rained in a year, and how cold the winter after it gets. It is much the same everywhere, and a little different in every valley. */
function sky(c: C, year: Int, at?: PlaceId): { rain: Int; cold: Int } {
  const shift = (what: string): Int => (at ? c.dice.int(-12, 12, 'steppe', what, at, String(year)) : 0), in_ = (x: Int): Int => Math.max(0, Math.min(99, x));
  // The first year is the last of ten dry ones.
  const fell = c.dice.int(0, 99, 'steppe', 'rain', String(year)), rain = in_((year === 0 ? Math.floor((fell * 6) / 10) : fell) + shift('rain'));
  return { rain, cold: in_(c.dice.int(0, 99, 'steppe', 'cold', String(year)) + (rain < 22 ? 6 : 0) + shift('cold')) };
}
const DRY = 22, HARD = 72;
/** In the middle of August everybody knows that it will not rain any more, and in the middle of November what kind of winter it is. */
export function skyDues(month: Int): Due[] {
  const on = (day: Int, what: string): Due => ({ at: month * MONTH + day * DAY + 360, to: 'land', what, data: null });
  return month % 12 === 5 ? [on(15, 'steppe.rain')] : month % 12 === 8 ? [on(14, 'steppe.cold')] : [];
}
export function skySteppe(d: Due, c: C): Out {
  const { rain, cold } = sky(c, yearOf(d.at)), dry = d.what === 'steppe.rain', none = { mine: c.mine, facts: [], dues: [], acts: [] };
  if (dry ? rain >= DRY : cold < HARD) return none;
  const all = [...new Set([...living(c).flatMap(both), c.s.slices.court.leader])].filter((x) => alive(c.s, x));
  return { ...none, facts: [{ kind: dry ? 'sky.drought' : 'sky.hard-winter', at: d.at, where: null, by: null, who: all, act: null, data: null, charges: [], cause: [], seenBy: all }] };
}

// ------------------------------------------------------------------ the month

/** Ids that do not exist yet stand as `f:~n` until every fact of the month is known. The kernel numbers them in order, after the dues. */
const PENDING = 'f:~';
/** Puts the ids the kernel is about to give in the place of those that were not known. `first`: the number of the first fact of `out`. */
export function stamped(city: City, out: Out, first: Int): void {
  const real = (id: FactId): FactId => (id.startsWith(PENDING) ? `f:${first + Number(id.slice(PENDING.length))}` : id), walk = (x: unknown): void => {
    if (Array.isArray(x)) { x.forEach((y, i) => { if (typeof y === 'string') { if (y.startsWith(PENDING)) x[i] = real(y as FactId); } else walk(y); }); return; }
    if (x && typeof x === 'object') for (const key in x) { const y = (x as Record<string, unknown>)[key]; if (typeof y === 'string') { if (y.startsWith(PENDING)) (x as Record<string, unknown>)[key] = real(y as FactId); } else walk(y); }
  };
  walk(city);
  for (const f of out.facts) f.cause = f.cause.map((x) => (typeof x === 'string' && x.startsWith(PENDING) ? Number(x.slice(PENDING.length)) : x));
}

/** For the month that ends at `at`, its last minute. Everybody's animals go round, the nearest to the khan first, and whoever leaves one land arrives in another. */
export function campsMonth(c: C, at: Minute): Out {
  const s = c.mine.city, k = cityContent(c.content, c.tune), facts: NewFact[] = [];
  if (!s || !k) return { mine: c.mine, facts: [], dues: [], acts: [] };
  const { court, rivals } = c.s.slices, { places } = c.mine, n = numbers(['grassDays'], c.tune), w = ways(c.mine), now = monthOf(at), year = yearOf(at);
  const wars = (p: Place): FactId[] => recent(c.s, p.answersTo, at - 180 * DAY, 'war.called').slice(0, 1).map((f) => f.id);
  const put = (f: NewFact): FactId => { facts.push(f); return `${PENDING}${facts.length - 1}`; };
  const near = (from: PlaceId): Place[] => living(c).filter((p) => p.id !== from && daysBetween(w, from, p.id) <= n.grassDays).sort((a, b) => daysBetween(w, from, a.id) - daysBetween(w, from, b.id) || (a.id < b.id ? -1 : 1));
  /** Who would let strangers in: their own ruler's people first, then whoever stands alone, and nobody whose ruler is at war with yours. */
  const friendly = (a: Place, b: Place): Int => (a.answersTo !== null && a.answersTo === b.answersTo ? 2 : a.answersTo && b.answersTo && c.ask.war.atWar?.(a.answersTo, b.answersTo, c.s) ? 0 : 1);
  const has = (q: Quarter | undefined): q is Quarter => q !== undefined;
  const herders = (id: PlaceId): Quarter | undefined => quartersIn(s, id).filter((q) => q.at === id && q.kind === 'circle')[0];
  const goes = (from: Place, to: Place, tents: Int, cause: readonly FactId[]): FactId =>
    put({ ...plain({ c, at }, from), kind: 'moved-house', data: { to: to.id, households: tents }, cause: [...new Set(cause)], seenBy: [...new Set([...present(c.s, from), ...present(c.s, to)])] });

  // The workshops of the ruler's camp work out of the stock of the place and into it, and the rules for a camp find it there.
  const own = Object.values(s.camps).filter((x) => x.at !== townOf(x.at));
  for (const x of own) x.store = places[townOf(x.at)]!.stock as Partial<Record<Good, Int>>;
  const laden = s as unknown as Laden;
  spoken(c);
  for (const camp of Object.values(laden.camps).sort((a, b) => (a.at < b.at ? -1 : 1))) {
    // Nothing happens where nobody lives.
    if (!quartersIn(s, townOf(camp.at)).some((q) => q.at === camp.at && q.tents > 0)) continue;
    const p = places[townOf(camp.at)]!, yours = camp.at !== p.id, power = p.answersTo ? rivals.powers[p.answersTo] : undefined, { rain, cold } = sky(c, year, p.id), key = [camp.at, String(year), String(now)];
    const last = (kind: `sky.${string}`): Why => recent(c.s, court.leader, at - 200 * DAY, kind).slice(0, 1).map((f) => f.id), away = Math.max(0, p.households - p.stock.hands), called = away > 0 ? wars(p) : [];
    const tell = ({ what, who, about, n: many, word, because }: News): FactId | null => {
      const short = what === 'hungry' && (many ?? 0) >= 2;
      if (!yours && !short && !EVERYWHERE.has(what)) return null;
      if (!yours && short) return put({ ...plain({ c, at }, p), kind: 'store.short', data: { sacks: s.quarters[about as Quarter['id']]?.tents ?? 1 }, cause: [...because], who: who ? [who] : [] });
      return put({ ...plain({ c, at }, p), where: camp.at, kind: `camp.${what}`, who: who ? [who] : [], data: { about, ...(many === undefined ? {} : { n: many }), ...(word === undefined ? {} : { word }) }, cause: [...because] } as NewFact);
    };
    const m: CampMonth = {
      at, month: now, content: k, ruler: power?.head ?? p.holder ?? court.leader, tell,
      dice: { chance: (perMille, ...more) => c.dice.chance(perMille, 'camp', ...key, ...more), int: (low, high, ...more) => c.dice.int(low, high, 'camp', ...key, ...more) },
      away: (q) => ({ riders: Math.floor((away * q.tents) / Math.max(1, p.households)), craftsmen: true, why: called }),
      riders: () => Math.floor((away * quartersIn(s, camp.at).reduce((sum, q) => sum + (q.at === camp.at ? q.tents : 0), 0)) / Math.max(1, p.households)),
      realm: () => living(c).reduce((sum, x) => sum + (x.answersTo === p.answersTo ? x.households : 0), 0),
      weather: () => ({ rain, cold, why: [...(rain < DRY && now === 8 ? last('sky.drought') : []), ...(cold >= HARD && now === 9 ? last('sky.hard-winter') : [])] }),
      // Traders come every autumn, unless they are afraid of a war on the way, or the wells were dry.
      caravan() {
        const war = wars(p), dry = last('sky.drought'), why = war.length > 0 && !c.dice.chance(650, 'traders', String(year)) ? war : dry.length > 0 && !c.dice.chance(750, 'wells', String(year)) ? dry : [];
        return { who: null, why, comes: why.length === 0 };
      },
      // A neighbour's grass in a bad winter, when everybody is short of it. Who let you in once expects to be let in.
      elsewhere() {
        const to = near(p.id).filter((x) => friendly(p, x) > 0 && has(herders(x.id)))[0];
        return to ? { who: to.holder, why: [], allows: c.dice.chance(friendly(p, to) === 2 ? 750 : 450, 'camp', ...key, 'elsewhere') } : { who: null, why: [], allows: false };
      },
      pasture(_, much) {
        const open = near(p.id).filter((x) => friendly(p, x) > 0).map((x) => ({ x, room: ENOUGH_GRASS(s, k, x.id) })).filter((o) => o.room > 20 * TENT).sort((a, b) => friendly(p, b.x) - friendly(p, a.x));
        // At home somebody always says yes, unless they have had enough of whoever rules both. Strangers say yes two times in five.
        for (const { x, room } of open) if (c.dice.chance(friendly(p, x) === 2 ? 900 : 400, 'camp', ...key, 'pasture', x.id)) return { at: x.id, who: x.holder, worth: Math.min(much, room), why: [] };
        return { at: null, who: open[0]?.x.holder ?? null, worth: 0, why: [] };
      },
      goes(_, q, tents, bare, herd) {
        // They bring few animals, so what they look for is somebody with many, who needs people to herd them, and at home sooner than with strangers.
        const rich = (x: Place): Int => Math.min(450, Math.floor(totalOf(quartersIn(s, x.id), k) / Math.max(1, x.households))) * (2 + friendly(p, x));
        const to = near(p.id).filter((x) => friendly(p, x) > 0 && has(herders(x.id))).map((x) => ({ x, is: rich(x) })).sort((a, b) => b.is - a.is || (a.x.id < b.x.id ? -1 : 1))[0]?.x, into = to && herders(to.id);
        if (!to || !into) { q.tents += tents; q.bare += bare; for (const a of ANIMALS) q.herd[a] += herd[a]; return false; }
        into.tents += tents; into.bare += bare;
        for (const a of ANIMALS) into.herd[a] += herd[a];
        goes(p, to, tents, [...(q.leaving ?? []), ...q.why, ...(camp.why.winter ?? [])].slice(0, 2));
        return true;
      },
      // Somebody who has too little grass or too few animals at home and hears that there is some here.
      comes(_, tents) {
        const herd: Herd = { sheep: 0, cattle: 0, horses: 0 }, none = { tents: 0, herd, why: [] };
        const from = near(p.id).filter((x) => friendly(p, x) > 0).map((x) => ({ x, q: herders(x.id), room: ENOUGH_GRASS(s, k, x.id) })).filter((o) => has(o.q) && o.q.tents > 40 && o.room < 0).sort((a, b) => a.room - b.room)[0];
        if (!from?.q) return none;
        const { x, q } = from, many = Math.min(tents, Math.floor(q.tents / 10)), to = { ...q, herd };
        if (many < 1) return none;
        move(q, to, Object.fromEntries(ANIMALS.map((a) => [a, Math.floor((q.herd[a] * many * 8) / (q.tents * 10))])) as unknown as Herd);
        q.tents -= many;
        return { tents: many, herd, why: [goes(x, p, many, [...q.why, ...(campsIn(s, x.id)[0]?.why.fat ?? [])].slice(0, 2))] };
      },
      officer: () => [p.voice, p.holder, ...headOf(c.s, p.answersTo)].find((x): x is PersonId => alive(c.s, x) && x !== power?.head) ?? p.holder ?? court.leader,
      // Kin first. Otherwise whoever has been there longest, because nobody checks.
      leans: (who, sides) => sides.find((x) => court.people[who]?.kin.some((r) => r.who === x)) ?? [...sides].sort((a, b) => (court.people[a]?.born ?? 0) - (court.people[b]?.born ?? 0) || (a < b ? -1 : 1))[0]!,
    };
    ripe(camp.at, laden, m);
    month(camp.at, laden, m);
  }
  for (const x of own) delete x.store;
  for (const p of Object.values(places)) mirror(c, p);
  return { mine: c.mine, facts: facts as Out['facts'], dues: [], acts: [] };
}

/**
 * What one sees, hears and smells at a craft or among the tents of a quarter, the plainest first and never more than five. It shows the camp as the last
 * month has left it. A craft in the ruler's camp works out of the stock of the place.
 */
export function signsAt(of: CraftId | QuarterId, s: Readonly<State>, kit: Pick<Kit, 'content' | 'tune'>): ReturnType<NonNullable<LandApi['signs']>> {
  const { city, places } = s.slices.land, x = city?.quarters[of as QuarterId] ?? city?.crafts[of as CraftId], k = cityContent(kit.content, kit.tune);
  if (!city || !x || !k) return [];
  const p = places[townOf(x.at)]!, camp = city.camps[x.at]!, away = Math.max(0, p.households - p.stock.hands), month = monthOf(s.slices.time.now) - 1 || 12;
  const laden = { ...city, camps: { ...city.camps, [x.at]: { ...camp, store: camp.store ?? p.stock } } } as unknown as Laden;
  return signsOf(x.at, of, laden, k, month, (q) => ({ riders: Math.floor((away * q.tents) / Math.max(1, p.households)), craftsmen: true, why: [] })).map((y) =>
    ({ what: y.id.split('.').at(-1)!, who: y.tells, key: y.id, slots: Object.fromEntries(Object.entries(y.slots).map(([name, v]) => [name, String(v)])), fact: y.why[0] ?? null }));
}

/** Everybody who lived in a land goes somewhere else, and of 100 tents so many are lost. For a camp that has been burnt. */
export function scattered(c: C, from: Place, to: Place | null, lost: Int): void {
  const s = c.mine.city;
  if (!s) return;
  const into = to && quartersIn(s, to.id).find((q) => q.at === to.id && q.kind === 'circle');
  for (const q of quartersIn(s, from.id)) {
    const go = Math.floor((q.tents * (100 - lost)) / 100);
    if (into) { into.tents += go; into.bare += go; for (const a of ANIMALS) into.herd[a] += Math.floor(q.herd[a] / 3); }
    Object.assign(q, { tents: 0, bare: 0, food: 0, rung: 0, why: [], herd: { sheep: 0, cattle: 0, horses: 0 } });
  }
  for (const x of campsIn(s, from.id)) if (x.store) x.store = {};
  mirror(c, from);
  if (to) mirror(c, to);
}
