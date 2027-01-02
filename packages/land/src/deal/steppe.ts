/**
 * The real country. Lands, ways and rulers stand in the content and are the same in every reign. What is dealt is who lives there beside those whom
 * history knows, what happened between them before the game, and how many there are where nobody has counted.
 */
import type { Casting, City, Content, Ctx, Due, Int, NewFact, PersonId, Place, PlaceId, PowerId, Realm as Real, State } from '@holds/contracts';
import { cityContent, found, type City as Laden, type CityContent } from '@holds/city';
import { LEADER } from '../region/make.ts';
import { mirror } from '../month/camps.ts';
import type { Country, Realm } from '../region/realms.ts';
import { tieNumbers } from '../ties/asking.ts';
import { act, ago, goal, pastOf } from './past.ts';
import { Ruler, WAYS, type Table, type Way } from './rulers.ts';
import { wrongs } from './wrongs.ts';

const Y = 360;
/** The khan's own camp is a spot in its land, because its smiths and bow makers work for everybody and the herders around it do not. */
export const CAMP_TENTS = 400;
export const campOf = (seat: PlaceId): PlaceId => `${seat}/camp`;
/** Of 100 tents of an ordinary land, how many are the chief's own household. */
const HOUSE = 4;
const ruledBy = (w: Real): PersonId => w.head ?? (w.id === 'w:you' ? LEADER : `p:head-${w.id.slice(2)}`);
/** Whoever neither touches you nor fights you needs one name for each land, and no more. */
const FAR_OFF: ReadonlySet<string> = new Set(['w:jin', 'w:xixia', 'w:uyghur', 'w:kyrgyz', 'w:ongut']);

/** They live from fields and walls, and change too slowly for one reign. */
const TOWNS: ReadonlySet<string> = new Set(['w:jin', 'w:xixia', 'w:uyghur']);

/** The places of the map, with everybody at the seat or the head of a land that the content names. */
function lands(c: Ctx<'land'>, { lands: all = [], realms = [] }: Content): Record<PlaceId, Place> {
  const whose = new Map(realms.flatMap((w) => w.lands.map((x) => [x.at, { w, held: x.held }] as const)));
  return Object.fromEntries(all.map((l): [PlaceId, Place] => {
    const own = whose.get(l.id), empty = l.people === null, yours = own?.w.id === 'w:you';
    const households = empty ? 0 : yours ? l.tents : Math.max(1, Math.floor((l.tents * c.dice.int(94, 106, 'tents', l.id)) / 100));
    return [l.id, {
      id: l.id, name: l.name, people: l.people ?? 'n:nobody', x: l.x, y: l.y, kind: l.kind, households, larder: 0, stock: { grain: 0, silver: 0, hands: households },
      wall: l.wall, gift: l.good[0] ?? null, holder: null, voice: null, answersTo: own?.w.id ?? null, held: own?.held ?? null,
      claimed: realms.filter((w) => w.claims.includes(l.id)).map((w) => ({ by: w.id, rests: null })), works: [],
    }];
  }));
}

/** Whoever history knows takes the seat that is theirs, and everybody else is made up. Three in a land near you: who runs it, who the others follow, and one more. */
function people(c: Ctx<'land'>, places: Record<PlaceId, Place>, third: Table['third']): Casting[] {
  const { realms = [], figures = [] } = c.content, cast: Casting[] = [], roll = (low: Int, high: Int, ...key: string[]): Int => c.dice.int(low, high, 'people', ...key);
  const known = (id: PersonId): { figure?: true } => (figures.some((f) => f.id === id) ? { figure: true } : {});
  for (const w of realms) {
    const id = ruledBy(w), seat = places[w.seat]!;
    seat.holder = id;
    cast.push({ id, as: 'head', at: w.seat, people: figures.find((f) => f.id === id)?.people ?? w.peoples[0] ?? seat.people, of: w.id, ...(w.under ? { under: w.under } : {}), ...known(id) });
  }
  for (const f of figures) {
    if (cast.some((x) => x.id === f.id)) continue;
    const p = places[f.home.split('/')[0] as PlaceId];
    if (f.as === 'holder' && p && !p.holder) p.holder = f.id;
    if (f.as === 'voice' && p && !p.voice) p.voice = f.id;
    cast.push({ id: f.id, as: f.as, at: f.home, people: f.people, of: f.of, figure: true });
  }
  for (const p of Object.values(places)) {
    if (p.households === 0) continue;
    const of = p.answersTo ? { of: p.answersTo } : {}, name = p.id.slice(2);
    if (!p.holder) { p.holder = `p:holder-${name}`; cast.push({ id: p.holder, as: 'holder', at: p.id, people: p.people, ...of }); }
    if (!p.answersTo || FAR_OFF.has(p.answersTo)) { p.voice ??= p.holder; continue; }
    if (!p.voice) {
      p.voice = `p:voice-${name}`;
      const kin = p.holder !== LEADER && roll(1, 4, 'kin', p.id) === 1;
      cast.push({ id: p.voice, as: 'voice', at: p.id, people: p.people, ...of, ...(kin ? { kinOf: { who: p.holder, as: roll(0, 2, 'kin-as', p.id) === 0 ? 'child' : 'sibling' } } : {}) });
    }
    const id: PersonId = `p:next-${name}`;
    third[p.id] = id;
    cast.push({ id, as: 'household', at: p.id, people: p.people, ...of, ...(p.voice !== LEADER ? { kinOf: { who: p.voice, as: roll(0, 1, 'next', p.id) === 0 ? 'child' : 'sibling' } } : {}) });
  }
  return cast;
}

/** The herds and tents of every land, and the khan's camp with its quarters and its workshops. */
function camps(c: Ctx<'land'>, k: CityContent, places: Record<PlaceId, Place>, cast: Casting[]): City {
  const all: City = { camps: {}, quarters: {}, crafts: {}, disputes: {}, rulings: [] }, per = c.tune('city.grass'), herd = c.tune('city.herd');
  const add = (one: Laden): void => { Object.assign(all.camps, one.camps); Object.assign(all.quarters, one.quarters); Object.assign(all.crafts, one.crafts); };
  for (const l of c.content.lands ?? []) {
    const p = places[l.id]!;
    if (p.households === 0 || TOWNS.has(p.answersTo ?? '')) continue;
    const grass = (l.winter ?? Math.floor((l.tents * 11) / 10)) * per, most = (l.herds ?? []).filter((a) => a !== 'camels'), yours = p.holder === LEADER, tents = yours ? Math.min(CAMP_TENTS, Math.floor(p.households / 2)) : 0;
    const around = p.households - tents, part = (n: Int): Int => Math.floor((n * around) / p.households);
    add(found(p.id, around, k, (kind) => (kind === 'house' ? p.holder! : p.voice ?? p.holder!), { ...(yours ? { spot: (kind) => `${p.id}/${kind === 'house' ? 'your-herds' : 'herders'}` } : {}), circles: { house: HOUSE, circle: 100 - HOUSE }, workshops: false, grass: part(grass), worth: around * herd, most }));
    if (!yours) continue;
    const at = campOf(p.id), name = (kind: string, n: Int): PersonId => {
      const id: PersonId = `p:camp-${kind}${n > 0 ? `-${n + 1}` : ''}`;
      if (!cast.some((x) => x.id === id)) cast.push({ id, as: 'household', at, people: p.people, of: p.answersTo! });
      return id;
    };
    const camp = found(at, tents, k, name, { spot: (kind, trade) => `${p.id}/${kind}${!trade && k.crafts[kind] ? '-tents' : ''}`, grass: grass - part(grass), worth: tents * herd, most });
    // What the workshops have made is the ruler's to give, so it lies in the stock of the place and not in the camp.
    Object.assign(p.stock, camp.camps[at]!.store);
    add(camp);
    delete all.camps[at]!.store;
  }
  return all;
}

/** Every way is gone by somebody before one is gone twice. Nobody sits at a gate on the grassland, and nobody is a broker between two great ones yet. */
const OPEN: readonly Way[] = WAYS.filter((w) => w !== 'gate' && w !== 'broker' && w !== 'loyal-hand');
function waysFor(t: Table, rulers: Ruler[]): void {
  const used = new Map<Way, Int>(OPEN.map((w) => [w, 0]));
  const next = (x: Ruler, not: readonly Way[]): Way => {
    const open = OPEN.filter((w) => !not.includes(w)), least = Math.min(...open.map((w) => used.get(w)!)), few = open.filter((w) => used.get(w) === least);
    return few[t.roll(0, few.length - 1, 'way', x.r.id, not.length)]!;
  };
  for (const x of rulers) {
    const first = next(x, []), mine = x.r.size === 'great' ? [first, next(x, [first])] : [first];
    for (const w of mine) used.set(w, used.get(w)! + 1);
    t.ways[x.r.id] = mine;
  }
}

/** A ruler under another one has sworn to them and has their post. */
function above(t: Table, x: Ruler): void {
  const over = t.country.realms.find((r) => r.id === x.r.under), great = over && t.c.mine.places[over.seat]!.holder;
  if (!great) return;
  const days = t.roll(3 * Y, 9 * Y, 'above', x.r.id), words = act({ by: x.head, verb: 'swear', at: over.seat, to: [great], give: [goal('stays', x.head, over.id)], want: [goal('holds', x.head, x.seat.id)] });
  const swore = t.past.add(ago(days, 11), 'vow.made', { where: over.seat, by: x.head, who: [great], act: words, data: { vow: `v:under-${x.r.id.slice(2)}` }, seenBy: [x.head, great] });
  t.past.add(ago(days, 12), 'post.given', { where: x.seat.id, by: great, who: [x.head], data: { post: `j:governor@${x.seat.id}`, faceToFace: true }, seenBy: [x.head, great] }, swore);
}

export interface Dealt { cast: Casting[]; past: NewFact[]; dues: Due[]; ways: Table['ways'] }
export function steppe(c: Ctx<'land'>): Dealt {
  const { content } = c, places = lands(c, content), third: Table['third'] = {}, cast = people(c, places, third);
  const realms: Realm[] = (content.realms ?? []).map((w) => ({ id: w.id, seat: w.seat, places: w.lands.map((x) => x.at), size: w.id === 'w:you' ? 'you' : w.lands.length >= 5 ? 'great' : 'small', under: w.under }));
  const roads = (content.ways ?? []).map(({ id, a, b, kind, days, over }) => ({ id, a, b, kind, days: { ...days }, ...(over ? { over } : {}) })), own = realms.find((r) => r.size === 'you')!;
  Object.assign(c.mine, { places, roads, rounds: {}, borders: [] } satisfies Partial<State['slices']['land']>);
  const k = cityContent(content, c.tune);
  if (k) {
    c.mine.city = camps(c, k, places, cast);
    // What can be given away from the first day on: the animals of everybody's own house.
    for (const p of Object.values(places)) mirror(c, p);
  }
  const country: Country = { places, roads, realms, start: own.seat, near: [own.seat, own.seat, own.seat, own.seat], settled: [content.peoples[0]?.id ?? 'n:nobody', 'n:nobody'], moving: [] };
  const t: Table = { c, country, past: pastOf(), roll: (low, high, ...key) => c.dice.int(low, high, 'past', ...key.map(String)), n: tieNumbers(c), cast, third, since: {}, ways: {}, herds: true };
  const rulers = realms.filter((r) => r.size !== 'you' && !FAR_OFF.has(r.id)).map((r) => new Ruler(t, r));
  waysFor(t, rulers);
  // War pays its guards in silver and Court its posts, until both of them live from herds too. This lasts them for some years.
  for (const r of realms) places[r.seat]!.stock.silver = Math.max(150, places[r.seat]!.households);
  for (const x of rulers) {
    const [first, second] = t.ways[x.r.id]!, half = second ? Math.ceil(x.places.length / 2) : x.places.length;
    x.go(first!, x.places.slice(0, half));
    if (second) x.go(second, x.places.slice(half));
    x.rest(first!);
    x.came();
    above(t, x);
    // A small ruler under another one may have somebody at home who has had enough. Whoever that is owes them nothing, and has one thing not to forgive.
    const loose = x.r.under !== null && x.r.size === 'small' && x.places.length < 2;
    if (loose) wrongs(t, x);
    else if (x.seat.voice && x.seat.voice !== x.head) x.post(x.seat, x.seat.voice, t.roll(7 * Y + 60, 12 * Y, 'seat', x.r.id));
  }
  for (const r of realms.filter((x) => FAR_OFF.has(x.id) && x.under !== null)) above(t, new Ruler(t, r));
  yours(t, new Ruler(t, own));
  return { cast, past: t.past.facts(), dues: [], ways: t.ways };
}

/** Three days ago they lifted you on a white felt. Each of them swore to come when you call, and each had a reason of their own. */
function yours(t: Table, you: Ruler): void {
  const chiefs = you.places.flatMap((p) => (p.holder ? [p.holder] : []));
  const raised = t.past.add(ago(3, 12), 'ruler.named', { where: you.seat.id, by: null, who: [you.head], data: { of: you.r.id, heir: null } as never, seenBy: [you.head, ...you.folk([you.seat, ...you.places])] });
  for (const p of you.places) {
    t.since[p.id] = 3;
    const came = t.past.add(ago(3, 11), 'place.joined', { where: p.id, by: p.holder, who: you.others(p), data: { from: null, to: you.r.id }, seenBy: [you.head, ...chiefs, ...you.folk([p])] }, raised);
    for (const who of you.others(p)) you.oath(p, who, 3, goal('holds', who, p.id), null, came);
  }
  you.rest('arbiter');
  if (you.seat.voice) you.post(you.seat, you.seat.voice, 3);
}
