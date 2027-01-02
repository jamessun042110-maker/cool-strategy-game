import { describe, expect, it } from 'vitest';
import type { Act, Ctx, Fact, FactId, Int, Kit, LandApi, PlaceId, State } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { SIGNS } from '@holds/city';
import { PARTS, whole } from '@holds/whole';
import { make } from '@holds/land';
import { ctxOf, store } from '../lab/state.ts';
import { heard } from '../src/month/index.ts';

const DAY = 1440, MONTH = 43200;
/** The real Land among stand-ins for everybody else, in the real country. */
let api: LandApi, system: ReturnType<typeof make>['system'], kit: Kit;
const k = whole(steppe, PARTS.filter((x) => x !== 'land'), { watched: true, instead: { land: (own) => { const x = make(own); kit = own; ({ api, system } = x); return x; } } }), begin = (seed: Int): State => k.begin(seed, { first: true, lastNight: [], rivals: 0 } as never);
const waitUntil = (at: Int): Act => ({ by: 'p:you', verb: 'wait', to: [], venue: 'hall', at: 'l:blue-lake', before: [], about: null, say: null, give: [], want: [], until: at });
const land = (id: string): PlaceId => (id.split('/')[0]!) as PlaceId, kindsOf = (s: State): Fact[] => Object.values(s.facts).filter((f): f is Fact => f !== undefined);
function after(s: State, minutes: Int, each: (s: State) => void = () => undefined): State {
  const until = s.slices.time.now + minutes;
  while (s.slices.time.now < until) { s = k.play(s, waitUntil(until)).state; each(s); }
  return s;
}

describe('the real country in Land', () => {
  it('has somebody in every land where people live, and nobody in the desert', () => {
    const s = begin(3), { places, city } = s.slices.land, { people } = s.slices.court;
    for (const l of steppe.lands!) {
      const p = places[l.id]!;
      expect([p.name, p.wall, p.kind]).toEqual([l.name, l.wall, l.kind]);
      if (l.people === null) { expect([p.households, p.holder, p.voice]).toEqual([0, null, null]); continue; }
      for (const who of [p.holder!, p.voice!]) expect(land(people[who]!.home), l.id).toBe(l.id);
    }
    for (const q of Object.values(city!.quarters)) for (const who of [q.speaker, q.second ?? q.speaker]) expect(people[who], q.id).toBeDefined();
    for (const x of Object.values(city!.crafts)) expect(people[x.head], x.id).toBeDefined();
  });
  it('counts the tents of a land as the tents of its quarters, and the riders at home with them', () => {
    const s = after(begin(4), 9 * MONTH), { places, city } = s.slices.land;
    for (const p of Object.values(places)) {
      const mine = Object.values(city!.quarters).filter((q) => land(q.at) === p.id);
      // Towns behind the desert and the wall are not counted month by month.
      if (mine.length === 0) continue;
      expect(p.households, p.id).toBe(mine.reduce((n, q) => n + q.tents, 0));
      expect(p.stock.hands, p.id).toBeLessThanOrEqual(p.households);
      for (const a of ['sheep', 'cattle', 'horses'] as const) expect(p.stock[a], p.id).toBe(mine.filter((q) => q.kind === 'house').reduce((n, q) => n + q.herd[a], 0));
    }
  });
  it('gives every ruler but you one firm tie at least to whoever holds a land under them', () => {
    for (const seed of [1, 2, 3]) {
      const s = after(begin(seed), 2 * DAY);
      for (const p of Object.values(s.slices.land.places)) {
        if (!p.answersTo || !p.holder || p.households === 0 || ['w:you', 'w:jin', 'w:xixia', 'w:uyghur', 'w:kyrgyz', 'w:ongut'].includes(p.answersTo) || s.slices.rivals.powers[p.answersTo]!.seat === p.id) continue;
        expect(api.ties(p.holder, p.answersTo, s).length, `${seed} ${p.id}`).toBeGreaterThan(0);
      }
    }
  });
  it('explains every state of a camp with a fact that is still there, for two years', { timeout: 20_000 }, () => {
    const missing = new Set<string>();
    const s = after(begin(5), 24 * MONTH, (now) => {
      const walk = (x: unknown): void => { if (typeof x === 'string') { if (x.startsWith('f:') && !now.facts[x as FactId]) missing.add(x); } else if (x && typeof x === 'object') for (const y of Object.values(x)) walk(y); };
      walk(now.slices.land.city);
    });
    expect([...missing]).toEqual([]);
    expect(kindsOf(s).some((f) => f.kind === 'camp.narrow')).toBe(true);
  });
  it('adds what riders bring home to the herd and the goods of the ruler’s house, and to nobody else’s', () => {
    const s = begin(2), { city, places } = s.slices.land, camp = places['l:blue-lake']!, house = Object.values(city!.quarters).find((q) => q.kind === 'house' && land(q.at) === camp.id)!;
    const others = (): string => JSON.stringify(Object.values(city!.quarters).filter((q) => q !== house)), was = { ...camp.stock }, horses = house.herd.horses, same = others();
    heard({ kind: 'stock.brought', data: { to: 'l:blue-lake/camp', got: { horses: 30, sheep: 400, arrows: 700, silver: 12 } } } as unknown as Fact, { s, mine: s.slices.land, content: steppe } as unknown as Ctx<'land'>);
    expect([camp.stock.horses! - was.horses!, camp.stock.sheep! - was.sheep!, camp.stock.arrows! - (was.arrows ?? 0), camp.stock.silver - was.silver, house.herd.horses - horses]).toEqual([30, 400, 700, 12, 30]);
    expect(others()).toBe(same);
  });
  const ctx = (s: State): Ctx<'land'> => ({ s, mine: s.slices.land, content: steppe }) as unknown as Ctx<'land'>;
  const draws = (s: State, from: PlaceId, to: PlaceId, stock: string, n: Int, act: unknown = null): void => heard({ kind: 'stock.drawn', act, data: { from, to, stock, n } } as unknown as Fact, ctx(s));
  const allOf = (s: State, at: string, a: 'sheep' | 'horses'): Int => Object.values(s.slices.land.city!.quarters).filter((q) => land(q.at) === at).reduce((n, q) => n + q.herd[a], 0);
  it('takes from a land exactly what a levy brings, however few that is', () => {
    const s = begin(2);
    for (const n of [1, 9, 10, 333]) {
      const was = [allOf(s, 'l:avarga', 'horses'), allOf(s, 'l:blue-lake', 'horses')] as const;
      draws(s, 'l:avarga', 'l:blue-lake', 'horses', n, { verb: 'call', say: null, give: [] });
      expect([was[0] - allOf(s, 'l:avarga', 'horses'), allOf(s, 'l:blue-lake', 'horses') - was[1]]).toEqual([n, n]);
    }
  });
  it('takes a present to somebody at home out of your own herd, and gives a town behind the wall what it was sent', () => {
    const s = begin(2), house = Object.values(s.slices.land.city!.quarters).find((q) => q.id.startsWith('q:house') && land(q.at) === 'l:blue-lake')!, was = house.herd.horses, all = allOf(s, 'l:blue-lake', 'horses');
    draws(s, 'l:blue-lake', 'l:blue-lake', 'horses', 5, { verb: 'share', say: null, give: [{ that: 'gets', who: 'p:camp-armour', what: 's:horses', n: 5 }] });
    expect([was - house.herd.horses, allOf(s, 'l:blue-lake', 'horses')]).toEqual([5, all]);
    draws(s, 'l:blue-lake', 'l:south-khingan', 'horses', 7);
    expect(s.slices.land.places['l:south-khingan']!.stock.horses).toBe(7);
  });
  it('lets nine tents in ten go elsewhere with part of their herds when a land is burnt, and nothing happens there afterwards', () => {
    const s = after(begin(2), 2 * DAY), { city, places } = s.slices.land, all = (): Int => Object.values(places).reduce((n, p) => n + p.households, 0), had = places['l:avarga']!.households, before = all();
    const fire = store(s, { kind: 'place.burned', at: s.slices.time.now, where: 'l:avarga', by: null, who: [], act: null, data: { households: had }, charges: [], cause: [], seenBy: [] });
    const { facts } = system.hear(s.facts[fire]!, { ...ctxOf(s, kit), content: steppe }), moved = facts.find((f) => f.kind === 'moved-house')!;
    expect([places['l:avarga']!.households, allOf(s, 'l:avarga', 'sheep'), places['l:avarga']!.stock.sheep, moved.where]).toEqual([0, 0, 0, 'l:avarga']);
    // Nine in ten of each quarter, so a few are lost by rounding.
    expect(before - all()).toBeGreaterThanOrEqual(Math.floor(had / 10));
    expect(before - all()).toBeLessThanOrEqual(Math.floor(had / 10) + 4);
    expect(Object.values(city!.quarters).filter((q) => land(q.at) === 'l:avarga' && q.tents > 0)).toEqual([]);
  });
  it('tells that families have left only if somebody has taken them in', { timeout: 20_000 }, () => {
    const s = after(begin(1), 36 * MONTH), at = (kind: string): string[] => kindsOf(s).filter((f) => f.kind === kind && !(f.where ?? '').includes('/')).map((f) => `${f.at} ${f.where}`).sort();
    expect(at('camp.left').length).toBeGreaterThan(0);
    expect(at('camp.left').filter((x) => !at('moved-house').includes(x))).toEqual([]);
  });
  it('has somebody living speak for every quarter and lead every craft a month after the old ones have died', () => {
    const s = after(begin(3), 5 * DAY), gone = new Set<string>(['p:camp-smiths', 'p:camp-bows', 'p:camp-house', s.slices.land.places['l:avarga']!.voice!]);
    for (const who of gone) s.slices.court.people[who as 'p:x']!.dead = s.slices.time.now;
    const { quarters, crafts } = after(s, MONTH).slices.land.city!;
    const named = [...Object.values(quarters).flatMap((q) => [q.speaker, ...(q.second ? [q.second] : [])]), ...Object.values(crafts).map((x) => x.head)];
    expect(named.filter((who) => gone.has(who))).toEqual([]);
  });
  it('shows you a far land as you last heard of it, and nothing on the map gives away that it has gone over', () => {
    const s = after(begin(3), 20 * DAY), p = s.slices.land.places['l:hulun']!, from = p.answersTo!, to = 'w:kerait' as const, plain = { at: s.slices.time.now - 60, where: p.id, by: null, who: [], act: null, charges: [], cause: [], seenBy: [] };
    const seen = (): unknown => { const { whose, held, households, riders } = k.view(s, 'p:you').places.find((x) => x.id === p.id)!; return { whose, held, households, riders }; }, was = seen();
    const joined = store(s, { ...plain, kind: 'place.joined', data: { from, to } });
    store(s, { ...plain, kind: 'place.held', data: { to, how: 'force', was: p.held! }, cause: [joined] });
    store(s, { ...plain, kind: 'moved-house', data: { to: 'l:khalkha', households: 300 } });
    Object.assign(p, { answersTo: to, held: 'force', households: p.households - 300 });
    s.slices.land.kept[p.id]!.push(joined);
    expect([from, was]).not.toEqual([to, null]);
    expect(seen()).toEqual(was);
  });
  it('has something to see in every craft and quarter of your camp, and somebody living who can tell you about it', () => {
    for (const s of [begin(1), after(begin(4), 5 * MONTH), after(begin(6), 10 * MONTH)]) {
      const { quarters, crafts } = s.slices.land.city!, { people } = s.slices.court, all = [...Object.values(crafts), ...Object.values(quarters).filter((q) => q.at === 'l:blue-lake/camp')];
      expect(all.length).toBe(12);
      for (const { id } of all) {
        const signs = api.signs!(id, 'p:you', s);
        expect(signs.length, id).toBeGreaterThan(0);
        for (const x of signs) { expect(SIGNS[x.key], x.key).toBeDefined(); if (x.who) expect(people[x.who]!.dead, x.key).toBeNull(); if (x.fact) expect(s.facts[x.fact], x.key).toBeDefined(); }
      }
      expect(s.slices.land.city!.camps['l:blue-lake/camp']!.store).toBeUndefined();
    }
  });
  it('lets a rider go more than twice as fast as a band, and families much slower', () => {
    const s = begin(1), way = (how: 'foot' | 'rider' | 'cart') => api.travel('l:blue-lake', 'l:black-forest', how, s.slices.time.now, s)!.minutes;
    expect(way('foot') % DAY).toBe(0);
    expect(way('rider') * 2).toBeLessThan(way('foot'));
    expect(way('cart')).toBe(way('foot') * 2.5);
  });
});
