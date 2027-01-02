import { describe, expect, it } from 'vitest';
import type { Act, Ctx, Fact, FactId, Int, LandApi, PlaceId, State } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { make } from '@holds/land';
import { heard } from '../src/month/index.ts';

const DAY = 1440, MONTH = 43200;
/** The real Land among stand-ins for everybody else, in the real country. */
let api: LandApi;
const k = whole(steppe, PARTS.filter((x) => x !== 'land'), { watched: true, instead: { land: (kit) => { const x = make(kit); api = x.api; return x; } } }), begin = (seed: Int): State => k.begin(seed, { first: true, lastNight: [], rivals: 0 } as never);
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
  it('lets a rider go more than twice as fast as a band, and families much slower', () => {
    const s = begin(1), way = (how: 'foot' | 'rider' | 'cart') => api.travel('l:blue-lake', 'l:black-forest', how, s.slices.time.now, s)!.minutes;
    expect(way('foot') % DAY).toBe(0);
    expect(way('rider') * 2).toBeLessThan(way('foot'));
    expect(way('cart')).toBe(way('foot') * 2.5);
  });
});
