import { describe, expect, it } from 'vitest';
import type { Int, Place, PlaceId, Road, State, Whereabouts } from '@holds/contracts';
import { countryState, emptyState, store } from '../lab/state.ts';
import { DAY, MONTH } from '../src/calendar.ts';
import { cartLoss, travel } from '../src/travel.ts';
import { daysBetween, ways } from '../src/ways.ts';

type Mode = 'foot' | 'rider' | 'cart' | 'boat';
const MODES: readonly Mode[] = ['foot', 'rider', 'cart', 'boat'];
const SUMMER = 4 * MONTH, WINTER = 10 * MONTH;

/** "a road 2 3 b": a link from a to b, two days in summer and three in winter. An x is shut. */
function land(...links: string[]): State {
  const s = emptyState(1);
  s.slices.land.roads = links.map((l): Road => {
    const [a, kind, summer, winter, b] = l.split(' ') as [string, Road['kind'], string, string, string];
    return { id: `r:${a}--${b}`, a: `l:${a}`, b: `l:${b}`, kind, days: { summer: Number(summer), winter: winter === 'x' ? null : Number(winter) } };
  });
  for (const id of new Set(s.slices.land.roads.flatMap((r) => [r.a, r.b]))) {
    s.slices.land.places[id] = {
      id, name: 'place.x', people: 'n:river', x: 0, y: 0, kind: 'town', households: 100, larder: 0, stock: { grain: 0, silver: 0, hands: 100 }, wall: 0, gift: null,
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

  it('carts lose a tenth of their load in five days', () => {
    const s = land('a road 2 3 b', 'b road 3 3 c', 'c pass 1 x d'), n = { cartLoss: 10, cartDays: 5 };
    expect([cartLoss('l:a', 'l:a', 0, s, n), cartLoss('l:a', 'l:b', 0, s, n), cartLoss('l:a', 'l:c', 0, s, n), cartLoss('l:c', 'l:d', 0, s, n)]).toEqual([0, 80, 200, null]);
  });
});

describe('a flood', () => {
  const cross = ['a road 1 1 ford', 'ford road 1 1 b', 'up river 1 1 ford', 'ford river 1 1 down'];
  /** The whole river rises at once. */
  const rises = (s: State, at: Int): void => { for (const id of ['l:up', 'l:ford', 'l:down'] as const) flood(s, id, at); };
  it('stops whoever would cross, for ten days', () => {
    const s = land(...cross), rose = 20 * DAY;
    rises(s, rose);
    expect(go(s, 'l:a', 'l:b', 'foot', rose)).toBeNull();
    expect(go(s, 'l:a', 'l:b', 'foot', rose + 10 * DAY - 1)).toBeNull();
    expect(go(s, 'l:a', 'l:b', 'foot', rose + 10 * DAY)?.minutes).toBe(2880);
  });
  it('stops nobody who arrives, sets out there or keeps to the river', () => {
    const s = land(...cross);
    rises(s, 0);
    expect([go(s, 'l:a', 'l:ford', 'foot', 0), go(s, 'l:ford', 'l:b', 'foot', 0), go(s, 'l:up', 'l:down', 'foot', 0), go(s, 'l:a', 'l:down', 'rider', 0)].map((w) => w?.minutes))
      .toEqual([1440, 1440, 2880, 960]);
    expect(go(s, 'l:up', 'l:down', 'boat', 0)?.minutes).toBe(960);
  });
  it('is not got round along the river, unless there is a bridge', () => {
    const s = land(...cross, 'down road 1 1 b');
    rises(s, 0);
    expect(go(s, 'l:a', 'l:b', 'foot', 0)).toBeNull();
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
    expect(go(s, 'l:a', 'l:b', 'foot', DAY)?.minutes).toBe(5760);
    bridge.left = 0;
    expect(go(s, 'l:a', 'l:b', 'foot', DAY)?.minutes).toBe(2880);
  });
});

describe('on the road', () => {
  const s = land('a road 3 4 b', 'b road 1 2 c', 'a road 1 2 z', 'hills river 3 3 mill', 'b pass 2 x d');
  const walking = { road: ['l:a', 'l:b'] as [PlaceId, PlaceId], left: SUMMER, due: SUMMER + 3 * DAY }, oneDay = SUMMER + DAY;
  it('somebody goes on, or turns back as far as they have come', () => {
    expect(go(s, walking, 'l:b', 'foot', oneDay)).toEqual({ minutes: 2 * DAY, via: ['l:b'] });
    expect(go(s, walking, 'l:c', 'foot', oneDay)).toEqual({ minutes: 3 * DAY, via: ['l:b', 'l:c'] });
    expect(go(s, walking, 'l:a', 'foot', oneDay)).toEqual({ minutes: DAY, via: ['l:a'] });
    expect(go(s, walking, 'l:z', 'foot', oneDay)).toEqual({ minutes: 2 * DAY, via: ['l:a', 'l:z'] });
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
    for (const seed of [3, 11]) for (const how of MODES) for (const at of [SUMMER, WINTER]) {
      const s = countryState(seed), ids = Object.keys(s.slices.land.places) as PlaceId[];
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

it('a flood on a real river: the way found crosses nowhere, and no shorter one does so', () => {
  const s = countryState(4), { roads } = s.slices.land, wet = new Set(roads.filter((r) => r.kind === 'river').flatMap((r) => [r.a, r.b]));
  for (const id of wet) flood(s, id, SUMMER);
  // Every way of a few links, the slow and simple way: a list of the best time for each place and each way of coming there.
  const slow = (from: PlaceId): Map<string, Int> => {
    const best = new Map<string, Int>([[`${from} river`, 0]]);
    for (let more = true; more;) {
      more = false;
      for (const [key, sum] of [...best]) for (const r of roads) {
        const [here, came] = key.split(' '), to = r.a === here ? r.b : r.b === here ? r.a : null, held = came === 'dry' && wet.has(here as PlaceId);
        if (!to || (held && r.kind !== 'river')) continue;
        const by = r.kind === 'river' && !held ? 'river' : 'dry';
        const all = sum + r.days.summer * DAY;
        if (all < (best.get(`${to} ${by}`) ?? Infinity)) { best.set(`${to} ${by}`, all); more = true; }
      }
    }
    return best;
  };
  const ids = Object.keys(s.slices.land.places) as PlaceId[];
  let longer = 0;
  for (const from of ids.slice(0, 16)) {
    const best = slow(from);
    for (const to of ids) {
      if (to === from) continue;
      const least = Math.min(best.get(`${to} river`) ?? Infinity, best.get(`${to} dry`) ?? Infinity), way = go(s, from, to);
      expect(way?.minutes ?? Infinity).toBe(least);
      if (least > daysBetween(ways(s.slices.land), from, to) * DAY) longer++;
    }
  }
  expect(longer).toBeGreaterThan(0);
});
