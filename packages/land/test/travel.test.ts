import { describe, expect, it } from 'vitest';
import type { Int, Place, PlaceId, Road, State, Whereabouts } from '@holds/contracts';
import { countryState, emptyState, store } from '../lab/state.ts';
import { DAY, MONTH } from '../src/calendar.ts';
import { travel, wayLoss } from '../src/travel.ts';
import { daysBetween, ways } from '../src/ways.ts';

type Mode = 'foot' | 'rider' | 'cart' | 'boat';
const MODES: readonly Mode[] = ['foot', 'rider', 'cart', 'boat'];
const SUMMER = 4 * MONTH, WINTER = 10 * MONTH;

/** A river from north to south, and what lies west and east of it. Whatever is not named here stands in the middle. */
const SPOTS: Partial<Record<string, [Int, Int]>> = { up: [0, 0], ford: [0, 100], down: [60, 200], a: [-100, 90], b: [100, 110], c: [90, 60], d: [30, 190], mill: [-50, -300] };
/** "a road 2 3 b": a link from a to b, two days in summer and three in winter. An x is shut. */
function land(...links: string[]): State {
  const s = emptyState(1);
  s.slices.land.roads = links.map((l): Road => {
    const [a, kind, summer, winter, b] = l.split(' ') as [string, Road['kind'], string, string, string];
    return { id: `r:${a}--${b}`, a: `l:${a}`, b: `l:${b}`, kind, days: { summer: Number(summer), winter: winter === 'x' ? null : Number(winter) } };
  });
  for (const id of new Set(s.slices.land.roads.flatMap((r) => [r.a, r.b]))) {
    const [x, y] = SPOTS[id.slice(2)] ?? [0, 0];
    s.slices.land.places[id] = {
      id, name: 'place.x', people: 'n:river', x, y, kind: 'town', households: 100, larder: 0, stock: { grain: 0, silver: 0, hands: 100 }, wall: 0, gift: null,
      holder: null, voice: null, answersTo: null, works: [],
    } satisfies Place;
  }
  return s;
}
const go = (s: State, from: Whereabouts, to: PlaceId, how: Mode = 'foot', at: Int = SUMMER) => travel(from, to, how, at, s);
const flood = (s: State, where: PlaceId, at: Int): void => {
  store(s, { kind: 'sky.flood', at, where, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [] });
};

describe('how long a way takes', () => {
  it('two days of road, as the plan has it', () => {
    const s = land('a road 2 3 b');
    const both = (how: Mode) => [go(s, 'l:a', 'l:b', how)?.minutes, go(s, 'l:a', 'l:b', how, WINTER)?.minutes];
    expect(both('foot')).toEqual([2880, 4320]);
    expect(both('rider')).toEqual([960, 1440]);
    expect(both('cart')).toEqual([5760, 8640]);
    expect(go(s, 'l:a', 'l:b', 'boat')).toBeNull();
  });

  it.each([
    ['road', [1440, 480, 2880, undefined]],
    ['track', [1440, 480, 5760, undefined]],
    ['river', [1440, 480, 2880, 480]],
    ['coast', [1440, 480, undefined, 480]],
    ['pass', [1440, 480, undefined, undefined]],
  ])('one day of %s on foot, for a rider, a cart and a boat', (kind, minutes) => {
    const s = land(`a ${kind} 1 1 b`);
    expect(MODES.map((how) => go(s, 'l:a', 'l:b', how)?.minutes)).toEqual(minutes);
  });

  it('a boat goes with the river three times as fast as against it', () => {
    const s = land('hills river 2 2 mill', 'mill river 1 1 sea');
    expect(go(s, 'l:hills', 'l:sea', 'boat')).toEqual({ minutes: 1440, via: ['l:mill', 'l:sea'] });
    expect(go(s, 'l:sea', 'l:hills', 'boat')).toEqual({ minutes: 4320, via: ['l:mill', 'l:hills'] });
  });

  it('a pass and the coast are shut in months 10 to 12, and then the way leads round or nowhere', () => {
    const s = land('a pass 2 x b', 'a road 4 5 c', 'c road 4 5 b', 'b coast 1 x d');
    expect(go(s, 'l:a', 'l:b')).toEqual({ minutes: 2880, via: ['l:b'] });
    expect(go(s, 'l:a', 'l:b', 'foot', 9 * MONTH)).toEqual({ minutes: 14400, via: ['l:c', 'l:b'] });
    expect(go(s, 'l:a', 'l:b', 'foot', 12 * MONTH)?.minutes).toBe(2880);
    expect([go(s, 'l:a', 'l:d', 'foot', WINTER), go(s, 'l:b', 'l:d', 'boat', WINTER), go(s, 'l:a', 'l:nowhere')]).toEqual([null, null, null]);
  });

  it('spots of one place are no way apart, and the last one passed is where somebody wanted to go', () => {
    const s = land('a road 1 1 b');
    expect(go(s, 'l:a', 'l:a')).toEqual({ minutes: 0, via: [] });
    expect(go(s, 'l:a/gate', 'l:a/barn')).toEqual({ minutes: 0, via: ['l:a/barn'] });
    expect(go(s, 'l:a/gate', 'l:b/gate')).toEqual({ minutes: 1440, via: ['l:b/gate'] });
  });

  it('carts lose a tenth of their load in five days, and boats a fiftieth in ten', () => {
    const s = land('a road 2 3 b', 'b road 3 3 c', 'c pass 1 x d'), n = { cartLoss: 10, cartDays: 5, boatLoss: 2, boatDays: 10 };
    expect([wayLoss('l:a', 'l:a', 0, s, n), wayLoss('l:a', 'l:b', 0, s, n), wayLoss('l:a', 'l:c', 0, s, n), wayLoss('l:c', 'l:d', 0, s, n)]).toEqual([0, 80, 200, null]);
    // Down the river three days of walking are one, and up again they are three. Where no boat goes all the way, the carts do. On the coast only boats go.
    const wet = land('a river 15 15 b', 'b road 5 5 c', 'c coast 30 x d');
    expect([wayLoss('l:a', 'l:b', 0, wet, n), wayLoss('l:b', 'l:a', 0, wet, n), wayLoss('l:a', 'l:c', 0, wet, n), wayLoss('l:c', 'l:d', 0, wet, n)]).toEqual([10, 30, 800, 20]);
    expect(wayLoss('l:c', 'l:d', WINTER, wet, n)).toBeNull();
    // And where they are slow enough, a cart on a short road beats a boat.
    expect(wayLoss('l:a', 'l:b', 0, land('a river 90 90 c', 'c river 90 90 b', 'a road 1 1 b'), n)).toBe(40);
  });
});

describe('a flood', () => {
  const cross = ['a road 1 1 ford', 'ford road 1 1 b', 'up river 1 1 ford', 'ford river 1 1 down'];
  /** The whole river rises at once. */
  const rises = (s: State, at: Int): void => { for (const id of ['l:up', 'l:ford', 'l:down'] as const) flood(s, id, at); };
  const days = (s: State, from: PlaceId, to: PlaceId, how: Mode = 'foot', at: Int = 0): Int | undefined => { const way = go(s, from, to, how, at); return way ? way.minutes / DAY : undefined; };
  it('stops whoever would cross, for ten days', () => {
    const s = land(...cross), rose = 20 * DAY;
    rises(s, rose);
    for (const how of ['foot', 'rider', 'cart'] as const) expect([go(s, 'l:a', 'l:b', how, rose), go(s, 'l:b', 'l:a', how, rose + 10 * DAY - 1)]).toEqual([null, null]);
    expect(days(s, 'l:a', 'l:b', 'foot', rose + 10 * DAY)).toBe(2);
  });
  it('also stops whoever asks at the crossing itself, and a town stands on the bank where most of its roads lead', () => {
    const s = land(...cross), t = land(...cross, 'c road 1 1 ford'), u = land(...cross, 'c road 1 1 ford', 'd road 1 1 ford'), all = ['l:a', 'l:b'] as const;
    for (const world of [s, t, u]) rises(world, 0);
    expect(all.map((id) => [days(s, 'l:ford', id), days(s, id, 'l:ford')])).toEqual([[1, 1], [undefined, undefined]]);
    expect(all.map((id) => [days(t, 'l:ford', id), days(t, id, 'l:ford')])).toEqual([[undefined, undefined], [1, 1]]);
    expect(days(t, 'l:b', 'l:c')).toBe(2);
    // The river has bent to the east where d lies, so with d it is two against two.
    expect([days(u, 'l:ford', 'l:d'), days(u, 'l:ford', 'l:c')]).toEqual([1, undefined]);
  });
  it('stops nobody who keeps to their bank, and no boat', () => {
    const s = land(...cross);
    rises(s, 0);
    expect([days(s, 'l:up', 'l:down'), days(s, 'l:a', 'l:down'), days(s, 'l:up', 'l:down', 'boat')]).toEqual([2, 2, 2 / 3]);
  });
  it('is not got round along the river, unless there is a bridge', () => {
    const s = land(...cross, 'down road 1 1 b');
    rises(s, 0);
    expect([days(s, 'l:a', 'l:b'), days(s, 'l:ford', 'l:down'), days(s, 'l:ford', 'l:down', 'boat')]).toEqual([undefined, undefined, 1 / 3]);
    s.slices.land.places['l:down']!.works.push({ what: 'bridge', since: 0, left: 0, inCharge: null });
    expect(go(s, 'l:a', 'l:b', 'foot', 0)).toEqual({ minutes: 3 * DAY, via: ['l:ford', 'l:down', 'l:b'] });
  });
  it('sends people round, and does nothing where a bridge stands', () => {
    const s = land(...cross, 'a road 2 2 mill', 'mill road 2 2 b');
    expect(go(s, 'l:a', 'l:b', 'foot', DAY)?.via).toEqual(['l:ford', 'l:b']);
    rises(s, DAY);
    expect(go(s, 'l:a', 'l:b', 'foot', DAY)).toEqual({ minutes: 5760, via: ['l:mill', 'l:b'] });
    const bridge = { what: 'bridge' as const, since: 0, left: 1, inCharge: null };
    s.slices.land.places['l:ford']!.works.push(bridge);
    expect(days(s, 'l:a', 'l:b', 'foot', DAY)).toBe(4);
    bridge.left = 0;
    expect(days(s, 'l:a', 'l:b', 'foot', DAY)).toBe(2);
  });
  it('lets whoever is on a link already come to its end', () => {
    const s = land(...cross), half = { road: ['l:b', 'l:ford'] as [PlaceId, PlaceId], left: 0, due: DAY };
    rises(s, DAY / 2);
    expect(go(s, half, 'l:a', 'foot', DAY / 2)).toEqual({ minutes: DAY + DAY / 2, via: ['l:ford', 'l:a'] });
    expect(go(s, half, 'l:b', 'foot', DAY / 2)).toEqual({ minutes: DAY / 2, via: ['l:b'] });
  });
});

/** Passes and the coast are shut in winter, so then a flood cuts the country in two. */
it('a flood in winter leaves two halves of every country, and nobody gets from one to the other', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const s = countryState(seed), { places, roads } = s.slices.land, ids = (Object.keys(places) as PlaceId[]).sort();
    const reached = (from: PlaceId): PlaceId[] => ids.filter((id) => go(s, from, id, 'foot', WINTER));
    // The river keeps away from both edges, and nobody comes down from the hills in winter.
    const low = ids.filter((id) => places[id]!.y > 320).sort((a, b) => places[a]!.x - places[b]!.x), [first, last] = [low[0]!, low.at(-1)!];
    const before = reached(first);
    expect(before).toContain(last);
    for (const id of new Set(roads.filter((r) => r.kind === 'river').flatMap((r) => [r.a, r.b]))) flood(s, id, WINTER - 3 * DAY);
    const west = reached(first), east = reached(last);
    expect(west.filter((id) => east.includes(id))).toEqual([]);
    // A town whose only roads lead over a pass or to the other bank waits until the water falls.
    expect(before.filter((id) => !west.includes(id) && !east.includes(id)).length).toBeLessThan(2);
    // The same as in a country without the links between the two halves.
    const dry = countryState(seed), half = (id: PlaceId): Int => (west.includes(id) ? 1 : east.includes(id) ? 2 : 0);
    dry.slices.land.roads = roads.filter((r) => half(r.a) === half(r.b));
    for (const from of west) for (const to of west) expect(go(s, from, to, 'cart', WINTER)).toEqual(go(dry, from, to, 'cart', WINTER));
  }
});

describe('on the road', () => {
  const s = land('a road 3 4 b', 'b road 1 2 c', 'a road 1 2 z', 'hills river 3 3 mill', 'b pass 2 x d');
  const walking = { road: ['l:a', 'l:b'] as [PlaceId, PlaceId], left: SUMMER, due: SUMMER + 3 * DAY }, oneDay = SUMMER + DAY;
  it('somebody goes on, or turns back as far as they have come', () => {
    expect(go(s, walking, 'l:b', 'foot', oneDay)).toEqual({ minutes: 2 * DAY, via: ['l:b'] });
    expect(go(s, walking, 'l:c', 'foot', oneDay)).toEqual({ minutes: 3 * DAY, via: ['l:b', 'l:c'] });
    expect(go(s, walking, 'l:a', 'foot', oneDay)).toEqual({ minutes: DAY, via: ['l:a'] });
    expect(go(s, walking, 'l:z', 'foot', oneDay)).toEqual({ minutes: 2 * DAY, via: ['l:a', 'l:z'] });
    expect(go(s, walking, 'l:b', 'foot', SUMMER + 4 * DAY)).toEqual({ minutes: 0, via: ['l:b'] });
  });
  it('and halfway between two equally long ways everybody chooses the same', () => {
    const t = land('a road 2 2 b', 'a road 1 1 m', 'b road 1 1 m'), half = { road: ['l:a', 'l:b'] as [PlaceId, PlaceId], left: 0, due: 2 * DAY };
    expect(go(t, half, 'l:m', 'foot', DAY)).toEqual({ minutes: 2 * DAY, via: ['l:a', 'l:m'] });
  });
  it('the part of the way counts, whatever the pace', () => {
    expect(go(s, walking, 'l:b', 'rider', oneDay)?.minutes).toBe(960);
    expect(go(s, walking, 'l:b', 'boat', oneDay)).toBeNull();
    const boat = { road: ['l:hills', 'l:mill'] as [PlaceId, PlaceId], left: 0, due: DAY };
    expect(go(s, boat, 'l:mill', 'boat', DAY / 3)?.minutes).toBe(960);
    expect(go(s, boat, 'l:hills', 'boat', DAY / 3)?.minutes).toBe(DAY);
  });
  it('the first day of winter catches nobody on a pass, and changes no arrival', () => {
    const eve = 9 * MONTH - DAY, over = { road: ['l:b', 'l:d'] as [PlaceId, PlaceId], left: eve, due: eve + 2 * DAY };
    expect(go(s, over, 'l:d', 'foot', 9 * MONTH)).toEqual({ minutes: DAY, via: ['l:d'] });
    expect(go(s, over, 'l:c', 'foot', 9 * MONTH)).toEqual({ minutes: 3 * DAY, via: ['l:b', 'l:c'] });
    expect(go(s, 'l:b', 'l:d', 'foot', 9 * MONTH)).toBeNull();
  });
});

describe('everybody finds the same way', () => {
  const links = ['a road 1 1 y', 'a road 1 1 x', 'x road 2 2 b', 'y road 2 2 b', 'a road 2 2 w', 'w road 1 1 b'];
  it('by id if two are equally fast, whatever the order of the roads', () => {
    for (const order of [links, [...links].reverse()]) expect(go(land(...order), 'l:a', 'l:b')?.via).toEqual(['l:w', 'l:b']);
  });
  it('and nobody changes their mind at the next place', () => {
    for (const seed of [3, 11]) for (const how of MODES) for (const at of [SUMMER, WINTER, 0]) {
      const s = countryState(seed), ids = Object.keys(s.slices.land.places) as PlaceId[];
      // At minute 0 the river is high.
      for (const r of s.slices.land.roads) if (r.kind === 'river') for (const id of [r.a, r.b]) flood(s, id, 0);
      for (const from of ids.slice(0, 12)) for (const to of ids) {
        const way = go(s, from, to, how, at), next = way?.via[0];
        if (!way || !next) continue;
        const [first, rest] = [go(s, from, next, how, at)!, go(s, next, to, how, at)!];
        expect(rest.via).toEqual(way.via.slice(1));
        expect(rest.minutes + first.minutes).toBe(way.minutes);
      }
    }
  });
  it('on foot it is as long as the map says, in summer and in winter', () => {
    for (const seed of [1, 2, 5]) for (const [at, when] of [[SUMMER, 'summer'], [WINTER, 'winter']] as const) {
      const s = countryState(seed), w = ways(s.slices.land, when);
      for (const a of w.ids) for (const b of w.ids) {
        const days = daysBetween(w, a, b), way = go(s, a, b, 'foot', at);
        if ((way?.minutes ?? 99 * DAY) !== days * DAY || (way && go(s, a, b, 'rider', at)!.minutes * 3 !== way.minutes)) throw new Error(`${seed}: ${a} to ${b} by ${when}`);
      }
    }
  });
});
