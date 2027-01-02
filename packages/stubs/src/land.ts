import type { Act, Aim, Casting, Claim, Ctx, Holding, Int, KnownBorder, KnownPlace, LandApi, Make, NewFact, PersonId, Place, PlaceId, PowerId, QuarterId, RightId, Road, Stock, Tie, Whereabouts, Work } from '@holds/contracts';
import { base, byId, DAY, due, line, MONTH, nothing, present, seatOf, title, under, YEAR, type S } from './common.ts';
import { campOf, pitch, signs, wanting } from './camp.ts';
import { besides, steppeOf } from './steppe.ts';

/** A country: its places, its roads by the numbers of the places, who heads a power from where, and who lives there besides the holders. */
export interface Country {
  places: [id: string, x: Int, y: Int, kind: Place['kind'], households: Int, to: PowerId | null][];
  roads: [a: Int, b: Int, kind: Road['kind'], days: Int, over?: Road['over']][];
  heads: Record<PlaceId, PersonId>;
  others?: Casting[];
  /** What a place has that differs from a dealt one. */
  more?: Record<PlaceId, Partial<Place>>;
  /** Those who really lived. */
  figures?: PersonId[];
}
/** Six places on one river and one road. You hold the first. Two answer to nobody, two to the neighbour. */
const PLACES: Country['places'] = [
  ['two-ovens', 420, 510, 'town', 420, 'w:you'],
  ['thin-acre', 330, 430, 'town', 210, 'w:you'],
  ['cold-kitchen', 520, 420, 'town', 260, null],
  ['long-marsh', 480, 640, 'harbour', 340, null],
  ['red-ford', 640, 520, 'fort', 120, 'w:grey-stairs'],
  ['grey-stairs', 760, 430, 'town', 520, 'w:grey-stairs'],
];
const ROADS: Country['roads'] = [[0, 1, 'road', 1], [0, 2, 'track', 1], [0, 3, 'river', 1], [2, 4, 'road', 2], [0, 4, 'road', 2], [4, 5, 'road', 1], [3, 4, 'track', 2]];
const EATS = 4, GROWS = 66;

/** The harvest is constant, and every tie weighs the same. With lands in the content it is the real country. */
export const land: Make<'land'> = (kit) => landOf(kit.content.lands?.length ? steppeOf(kit.content) : { places: PLACES, roads: ROADS, heads: { 'l:two-ovens': 'p:you', 'l:grey-stairs': 'p:head-grey-stairs' } })(kit);
export const landOf = ({ places, roads, heads, others = [], more = {}, figures = [] }: Country): Make<'land'> => (kit) => {
  const api: LandApi = {
    travel,
    ties(who, to, s) {
      const mine = Object.values(s.slices.land.places).some((p) => (p.holder === who || p.voice === who) && p.answersTo === to);
      return mine ? [{ kind: 'word', to, carrier: who, firm: 1, rests: [], ending: null } satisfies Tie] : [];
    },
    burdens: () => [],
    doors: () => [],
    margins: () => ({ holder: 1, voice: 1 }),
    beside: besides(kit.content),
    signs,
    // In the real country everybody rides.
    ...(kit.content.lands?.length ? { brings: () => ({ bows: 75, arrows: 2250, lances: 15, armour: 5, horses: 250 }) } : {}),
    // From June to October there is grass for everybody, and in March for hardly a week.
    grazes: (_at, horses, month) => Math.floor(((month >= 4 && month <= 8 ? 30 : month <= 2 ? 6 : 15) * 1000) / Math.max(1000, horses)),
  };
  return {
    api,
    system: {
      owns: 'land',
      begin(_setup, c) {
        const ids = places.map(([id]): PlaceId => `l:${id}`), person = (id: PlaceId): PersonId => `p:holder-${id.slice(2)}`;
        places.forEach(([id, x, y, kind, households, to], i) => {
          const here = ids[i]!, holder = heads[here] ?? person(here);
          c.mine.places[here] = {
            id: here, name: title(id), people: 'n:river', x, y, kind, households, larder: households * 27,
            stock: { grain: households * 3, silver: Math.floor(households / 2), hands: households }, wall: kind === 'fort' ? 1 : 0, gift: null,
            holder, voice: holder, answersTo: to, works: [], ...more[here],
          };
        });
        // The leader's own camp has its crafts and quarters in the real country.
        for (const p of Object.values(c.mine.places)) if (kit.content.lands?.length && p.answersTo === 'w:you' && heads[p.id] === p.holder) pitch(p, c);
        c.mine.roads = roads.map(([a, b, kind, days, over]) => ({ id: `r:${ids[a]!.slice(2)}--${ids[b]!.slice(2)}`, a: ids[a]!, b: ids[b]!, kind, days: { summer: days, winter: days }, ...(over ? { over } : {}) }));
        const cast = ids.map((at) => c.mine.places[at]!).filter((p) => p.holder !== null).map((p): Casting => ({
          id: p.holder!, as: heads[p.id] ? 'head' : 'holder', at: p.id, people: p.people,
          ...(p.answersTo ? { of: p.answersTo } : {}), ...(figures.includes(p.holder!) ? { figure: true as const } : {}),
        }));
        c.mine.sky = [{ until: 100 * YEAR, harvest: 100, rain: 0, frost: false, flood: false }];
        return { ...nothing(c), cast: [...cast, ...others], dues: [due('land', 'month', MONTH - 60)] };
      },
      due(d, c) {
        const { now } = c.s.slices.time;
        if (d.what === 'work') {
          const { at, what } = d.data as { at: PlaceId; what: Work['what'] }, p = c.mine.places[at];
          if (!p) return nothing(c);
          p.works = p.works.filter((w) => w.what !== what);
          return { ...nothing(c), facts: [{ ...plain(c.s, at, p.holder, d.act?.cause ?? []), kind: 'work.done', data: { what } }] };
        }
        const month = Math.floor(now / MONTH) % 12;
        for (const p of Object.values(c.mine.places)) {
          p.larder = Math.max(0, p.larder - p.households * EATS);
          if (month === 6) { p.larder += p.households * (GROWS - 7); p.stock.grain += p.households * 7; }
          p.larder -= Math.floor((p.larder * 15) / 1000);
          p.stock.grain -= Math.floor((p.stock.grain * 15) / 1000);
          p.stock.silver += Math.floor(p.households / 48);
        }
        return { ...nothing(c), dues: [due('land', 'month', now + MONTH)] };
      },
      hear(f, c) {
        if ((f.kind === 'place.left' || f.kind === 'place.joined') && f.where) (c.mine.kept[f.where] ??= []).push(f.id);
        if (f.kind === 'stock.drawn') {
          const from = c.mine.places[base(f.data.from)], to = f.data.to && c.mine.places[base(f.data.to)], { stock, n } = f.data;
          if (from) from.stock[stock] = Math.max(0, (from.stock[stock] ?? 0) - n);
          if (to) to.stock[stock] = (to.stock[stock] ?? 0) + n;
        }
        if (f.kind === 'stock.brought') {
          const at = c.mine.places[base(f.data.to)];
          if (at) for (const [x, n] of Object.entries(f.data.got) as [Stock, Int][]) at.stock[x] = (at.stock[x] ?? 0) + n;
        }
        if (f.kind === 'right.given') {
          const q = c.mine.city?.quarters[f.data.to], { what, at, until, left } = f.data;
          if (q) q.rights = [...(q.rights ?? []).filter((x) => x.what !== what), { what, at, by: f.by!, before: f.seenBy.filter((p) => p !== f.by), given: f.id, until, ...(left ? { left } : {}) }];
        }
        if (f.kind === 'right.taken') {
          const q = c.mine.city?.quarters[f.data.from];
          if (q) q.rights = (q.rights ?? []).filter((x) => x.given !== f.data.given);
        }
        if (f.kind === 'person.died') for (const p of Object.values(c.mine.places)) {
          if (p.voice !== null && f.who.includes(p.voice)) p.voice = f.who.includes(p.holder ?? 'p:') ? null : p.holder;
          if (p.holder !== null && f.who.includes(p.holder)) p.holder = p.voice;
        }
        // Somebody has opened the gate to a band, or talked them round.
        const about = f.kind === 'gate.opened' ? f.where : f.kind === 'order.done' && f.data.aim === 'win-over' ? f.act?.say?.about : null;
        const p = about?.startsWith('l:') ? c.mine.places[base(about as PlaceId)] : undefined, to = f.by ? under(f.by, c.s) : null;
        if (!p || !to || p.answersTo === to || (f.kind === 'order.done' && p.answersTo !== null)) return nothing(c);
        const from = p.answersTo, facts: NewFact<'place.left' | 'place.joined' | 'place.held'>[] = [], common = { ...plain(c.s, p.id, p.holder, [f.id]), data: { from, to } };
        p.answersTo = to;
        if (from) facts.push({ ...common, kind: 'place.left' });
        facts.push({ ...common, kind: 'place.joined' });
        if (p.held === undefined) return { ...nothing(c), facts };
        // Whoever was talked round has accepted, and whoever was ridden down has not.
        const how: Holding = f.kind === 'order.done' ? 'sworn' : 'force', was = p.held;
        p.held = how;
        facts.push({ ...plain(c.s, p.id, p.holder, [f.id]), kind: 'place.held', data: { to, how, was } });
        return { ...nothing(c), facts };
      },
      act: {
        share(a, c) {
          const from = base(a.at), facts: NewFact<'shared' | 'stock.drawn' | 'right.given'>[] = [], left: Partial<Record<Stock, Int>> = { ...c.mine.places[from]?.stock };
          for (const g of a.give) {
            if (g.what?.startsWith('g:')) { facts.push(given(a, c.s, g.who as QuarterId, g.what as RightId, a.about, typeof a.until === 'number' ? a.until : null)); continue; }
            const stock = (g.what?.startsWith('s:') ? g.what.slice(2) : 'grain') as Stock, to = g.who.startsWith('l:') ? base(g.who as PlaceId) : (c.s.slices.court.people[g.who as PersonId]?.home ?? null);
            const has = left[stock] ?? 0, n = Math.min(g.n ?? 0, has);
            left[stock] = has - n;
            if (n > 0) facts.push({ ...plain(c.s, from, a.by, a.cause ?? []), kind: 'stock.drawn', data: { from, stock, n, to: to === from ? null : to } });
          }
          facts.push({ ...plain(c.s, from, a.by, a.cause ?? []), kind: 'shared', who: a.to, act: a, data: null, charges: c.ask.mind.charge(a, c.s) });
          return { ...nothing(c), facts };
        },
      },
      aim: {
        feed: (a, c) => moved(a, c, 'grain', seatOf(a.by, c.s), base(a.at), 'feed'),
        collect: (a, c) => (a.say?.means.rights ? { ...nothing(c), facts: [...taken(a, c), done(a, c.s, 'collect')] } : moved(a, c, 'grain', base(a.at), seatOf(a.by, c.s), 'collect')),
        make: (a, c) => ({ ...nothing(c), facts: [done(a, c.s, 'make')] }), teach: (a, c) => ({ ...nothing(c), facts: [done(a, c.s, 'teach')] }), 
        grant: (a, c) => ({ ...nothing(c), facts: [...(a.say?.means.rights ?? []).map((x) => given(a, c.s, a.say!.about as QuarterId, x, null, null)), done(a, c.s, 'grant')] }),
        spend: (a, c) => moved(a, c, 'silver', seatOf(a.by, c.s), null, 'spend'),
        build(a, c) {
          const at = base(a.at), p = c.mine.places[at], what = 'granary';
          if (p && !p.works.some((w) => w.what === what)) p.works.push({ what, since: c.s.slices.time.now, left: 90, inCharge: a.by });
          return { ...nothing(c), facts: [done(a, c.s, 'build')], dues: [due('land', 'work', c.s.slices.time.now + 90 * DAY, { at, what }, a)] };
        },
      },
      see(who, c) {
        const mine = seatOf(who, c.s), store = c.mine.places[mine], { now } = c.s.slices.time;
        const own = <T>(value: T): Claim<T> => ({ value, saidBy: null, asOf: now, how: 'counted' });
        return {
          places: Object.values(c.mine.places).sort(byId).map((p) => known(p, who, c.s)),
          roads: c.mine.roads,
          ...campOf(mine, c),
          ...(c.content.edges?.length ? { borders: bordersOf(who, c, api.beside!) } : {}),
          stocks: { grain: store ? own(store.stock.grain) : null, silver: store ? own(store.stock.silver) : null, hands: store ? own(store.stock.hands) : null },
        };
      },
      can(who, c) {
        const seat = seatOf(who, c.s), store = c.mine.places[seat]?.stock;
        if (who !== c.s.slices.court.leader || !store || c.s.slices.affairs.meeting) return [];
        const home = present(seat, c.s).filter((p) => p !== who), away = Object.values(c.mine.places).filter((p) => p.id !== seat && p.holder && p.answersTo === under(who, c.s)).map((p) => p.holder!);
        const share = (venue: 'hall' | 'letter', to: PersonId[]) => ({
          verb: 'share' as const, at: seat, venue, to, about: [], aims: [], parts: [], costs: 0, full: null, seenBy: venue === 'hall' ? home : [],
          goals: { give: to.flatMap((p) => (['grain', 'silver'] as const).filter((x) => store[x] > 0).map((x) => ({ that: 'gets' as const, who: p, what: `s:${x}` as const, n: store[x] }))) },
        });
        // A right is given before everybody who is there. Winter grass and water need a place, and the act says which.
        const lands = c.mine.city ? Object.values(c.mine.places).filter((p) => p.answersTo === under(who, c.s)).map((p) => p.id).sort() : [], now = c.s.slices.time.now;
        const rights = wanting(seat, c.mine).filter((x) => x.rights.length > 0).map(({ of, rights: open }) => ({
          ...share('hall', []), about: lands, untils: [Math.floor(now / YEAR) * YEAR + YEAR, Math.floor(now / YEAR) * YEAR + 3 * YEAR], seenBy: home, goals: { give: open.map((what) => ({ that: 'gets' as const, who: of.id, what })) },
        }));
        return [...(home.length > 0 ? [share('hall', home), ...rights] : []), ...(away.length > 0 ? [share('letter', away)] : [])];
      },
    },
  };
};

const plain = (s: S, where: PlaceId, by: PersonId | null, cause: NewFact['cause']) =>
  ({ at: s.slices.time.now, where, by, who: [], act: null, charges: [], cause, seenBy: present(where, s) });
const given = (a: Act, s: S, to: QuarterId, what: RightId, at: Act['about'], until: number | null): NewFact<'right.given'> =>
  ({ ...plain(s, base(a.at), a.by, a.cause ?? []), kind: 'right.given', who: a.to, act: a, data: { to, what, at: at?.startsWith('l:') ? (at as PlaceId) : null, until } });
function taken(a: Act, c: Ctx<'land'>): NewFact<'right.taken'>[] {
  const q = c.mine.city?.quarters[a.say!.about as QuarterId], back = a.say!.means.rights ?? [];
  return (q?.rights ?? []).filter((x) => back.includes(x.what)).map((x) => ({ ...plain(c.s, base(a.at), a.by, a.cause ?? []), kind: 'right.taken', act: a, data: { from: q!.id, what: x.what, given: x.given } }));
}
const done = (a: Act, s: S, aim: Aim): NewFact<'order.done'> =>
  ({ ...plain(s, base(a.at), a.by, a.cause ?? []), kind: 'order.done', act: a, data: { aim }, seenBy: [a.by] });
function moved(a: Act, c: Ctx<'land'>, stock: 'grain' | 'silver', from: PlaceId, to: PlaceId | null, aim: 'feed' | 'collect' | 'spend') {
  const n = Math.min(a.say?.means.stock[stock] ?? 20, c.mine.places[from]?.stock[stock] ?? 0), facts: NewFact<'stock.drawn' | 'order.done'>[] = [done(a, c.s, aim)];
  if (n > 0 && from !== to) facts.unshift({ ...plain(c.s, from, a.by, a.cause ?? []), kind: 'stock.drawn', data: { from, stock, n, to } });
  return { ...nothing(c), facts };
}

/** One for every power whose lands touch yours. Nobody has agreed on anything, so custom holds, or there is war. */
function bordersOf(who: PersonId, c: Ctx<'land'>, beside: NonNullable<LandApi['beside']>): KnownBorder[] {
  const me = under(who, c.s), { places } = c.mine, found: Record<PowerId, KnownBorder> = {};
  for (const p of Object.values(places).filter((x) => x.answersTo === me).sort(byId)) for (const { at, over } of beside(p.id, c.s)) {
    const other = places[at]?.answersTo ?? null;
    if (!me || !other || other === me) continue;
    const war = c.ask.war.atWar?.(me, other, c.s) ?? null, is = war ? 'war' as const : 'custom' as const;
    found[other] ??= { with: other, along: [], is, line: line(c, `border.${is}`, { fact: war }), until: null, open: null, keeper: null };
    found[other].along.push(...over);
  }
  return Object.values(found);
}

/** What somebody has heard of a place. Until they hear that it has changed its ruler, it has not. */
function known(p: Place, who: PersonId, s: S): KnownPlace {
  const { now } = s.slices.time, heard = s.slices.court.heard[who] ?? [], own = p.answersTo === under(who, s);
  const changes = (s.slices.land.kept[p.id] ?? []).map((id) => s.facts[id]).filter((f) => f?.kind === 'place.left' || f?.kind === 'place.joined');
  const last = changes.filter((f) => heard.some((h) => h.fact === f?.id)).at(-1), first = changes[0];
  const whose = last?.data ? (last.data as { to: PowerId | null }).to : first?.data ? (first.data as { from: PowerId | null }).from : p.answersTo;
  const claim = <T>(value: T): Claim<T> => ({ value, saidBy: null, asOf: last?.at ?? now, how: 'told' });
  return {
    id: p.id, name: p.name, kind: p.kind, people: p.people, x: p.x, y: p.y, whose: claim(whose), proven: own, garrisoned: claim(own && p.wall > 0),
    households: claim(p.households), wall: claim(p.wall), works: p.works.length > 0 ? claim(p.works.map((w) => w.what)) : null,
    holder: p.holder ? claim(p.holder) : null, voice: p.voice ? claim(p.voice) : null,
    ...(p.held === undefined ? {} : { held: p.held ? claim(p.held) : null, riders: claim(p.households), claimed: (p.claimed ?? []).map((x) => x.by) }),
  };
}

// ------------------------------------------------------------------ the way from one place to another

const MINUTES = { foot: DAY, rider: 480, cart: 2 * DAY, boat: DAY } as const;
interface Ways { days: Record<PlaceId, Record<PlaceId, Int>>; next: Record<PlaceId, Record<PlaceId, PlaceId>> }
const kept = new WeakMap<Road[], Partial<Record<'summer' | 'winter', Ways>>>();
function waysOf(roads: Road[], when: 'summer' | 'winter'): Ways {
  let both = kept.get(roads);
  if (!both) kept.set(roads, (both = {}));
  return (both[when] ??= shortest(roads, when));
}
/** Every pair, once. The first step of the shortest way, equal ways by id. */
function shortest(roads: Road[], when: 'summer' | 'winter'): Ways {
  const ids = [...new Set(roads.flatMap((r) => [r.a, r.b]))].sort(), days: Ways['days'] = {}, next: Ways['next'] = {};
  for (const id of ids) { days[id] = { [id]: 0 }; next[id] = {}; }
  for (const r of roads) for (const [a, b] of [[r.a, r.b], [r.b, r.a]] as const) {
    const n = r.days[when];
    if (n !== null && n < (days[a]![b] ?? 999)) { days[a]![b] = n; next[a]![b] = b; }
  }
  for (const k of ids) for (const a of ids) for (const b of ids) {
    const x = days[a]![k], y = days[k]![b];
    if (a === b || a === k || x === undefined || y === undefined || x + y >= (days[a]![b] ?? 999)) continue;
    days[a]![b] = x + y;
    next[a]![b] = next[a]![k]!;
  }
  return { days, next };
}
function travel(from: Whereabouts, goal: PlaceId, how: keyof typeof MINUTES, at: Int, s: S): { minutes: Int; via: PlaceId[] } | null {
  const w = waysOf(s.slices.land.roads as Road[], ((at % YEAR) + YEAR) % YEAR >= 9 * MONTH ? 'winter' : 'summer'), to = base(goal);
  if (typeof from !== 'string') {
    // On the road: on to the next place or back to the last one, whichever is shorter.
    const [a, b] = from.road, link = (w.days[a]?.[b] ?? 1) * MINUTES[how], length = Math.max(1, from.due - from.left), gone = Math.min(length, Math.max(0, at - from.left));
    const ways = [[b, Math.ceil((link * (length - gone)) / length)], [a, Math.ceil((link * gone) / length)]] as const;
    const best = ways.flatMap(([end, first]) => { const on = travel(end, to, how, at, s); return on ? [{ minutes: first + on.minutes, via: end === to ? [] : [end, ...on.via] }] : []; });
    return best.sort((x, y) => x.minutes - y.minutes)[0] ?? null;
  }
  const here = base(from), days = w.days[here]?.[to], via: PlaceId[] = [];
  if (days === undefined) return null;
  for (let x = w.next[here]?.[to]; x && x !== to; x = w.next[x]?.[to]) via.push(x);
  return { minutes: days * MINUTES[how], via };
}
