import { describe, expect, it } from 'vitest';
import type { PeopleKind, PlaceName } from '@holds/contracts';
import { diceOf } from '../lab/dice.ts';
import { people, region, type Names } from '../src/region/make.ts';
import { YOURS } from '../src/region/realms.ts';
import { daysBetween, ways } from '../src/ways.ts';

const bare: Names = { placeNames: [], peoples: [] };
const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919);
const worlds = SEEDS.map((seed) => ({ seed, c: region(diceOf(seed), bare) }));
/** Runs over all worlds and names the seeds that fail, because one failing seed is what somebody has to look at. */
const seedsWhere = (bad: (c: (typeof worlds)[number]['c']) => boolean): number[] => worlds.filter((w) => bad(w.c)).map((w) => w.seed);

describe('every seed gives a country', () => {
  it('with 48 places and 95 links, at most six to a place', () => {
    expect(seedsWhere((c) => Object.keys(c.places).length !== 48 || c.roads.length !== 95)).toEqual([]);
    expect(seedsWhere((c) => Object.keys(c.places).some((id) => c.roads.filter((r) => r.a === id || r.b === id).length > 6))).toEqual([]);
  });
  it('where every place can be reached in summer, and at most twelve are cut off in winter', () => {
    expect(seedsWhere((c) => ways(c).days.flat().some((d) => d >= 99))).toEqual([]);
    expect(seedsWhere((c) => { const w = ways(c, 'winter'); return w.days[w.at[c.start]!]!.filter((d) => d >= 99).length > 12; })).toEqual([]);
  });
  it('that takes 12 to 19 days to cross', () => {
    const long = worlds.map((w) => Math.max(...ways(w.c).days.flat()));
    expect(Math.min(...long)).toBeGreaterThanOrEqual(12);
    expect(Math.max(...long)).toBeLessThanOrEqual(19);
  });
  it('with eight to ten powers besides the player, two of them large, and four places that answer to nobody', () => {
    expect(seedsWhere((c) => c.realms.length < 9 || c.realms.length > 11)).toEqual([]);
    expect(seedsWhere((c) => c.realms.filter((r) => r.places.length >= 10 && r.places.length <= 12).length !== 2)).toEqual([]);
    expect(seedsWhere((c) => Object.values(c.places).filter((p) => p.answersTo === null).length < 4)).toEqual([]);
  });
  it('and a start with room to begin: three links, four places under three masters, both great seats far off', () => {
    expect(seedsWhere((c) => c.roads.filter((r) => r.a === c.start || r.b === c.start).length !== 3)).toEqual([]);
    expect(seedsWhere((c) => c.places[c.start]!.households < 380 || c.places[c.start]!.households > 460)).toEqual([]);
    expect(seedsWhere((c) => c.near.some((p) => daysBetween(ways(c), c.start, p) > 3) || new Set(c.near.map((p) => c.places[p]!.answersTo)).size !== 3)).toEqual([]);
    expect(seedsWhere((c) => c.realms.some((r) => r.size === 'great' && daysBetween(ways(c), c.start, r.seat) < 4))).toEqual([]);
  });
});

it('gives the same country for the same seed, and another for the next', () => {
  expect(JSON.stringify(region(diceOf(5), bare))).toBe(JSON.stringify(region(diceOf(5), bare)));
  expect(JSON.stringify(region(diceOf(5), bare))).not.toBe(JSON.stringify(region(diceOf(6), bare)));
});

it('gives every place a holder and a voice, and asks Court for each of them once', () => {
  for (const { c } of worlds.slice(0, 40)) {
    const cast = people(c, c.roll), ids = cast.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of Object.values(c.places)) expect([ids.includes(p.holder!), ids.includes(p.voice!)]).toEqual([true, true]);
    expect(cast.filter((x) => x.as === 'head' && x.of === YOURS)).toHaveLength(1);
  }
});

it('takes names and peoples from the content as soon as there are any', () => {
  const kinds = ['town', 'fort', 'shrine', 'harbour', 'camp'] as const;
  const placeNames = Array.from({ length: 60 }, (_, i): PlaceName => ({ id: `place.test-${i}`, name: `Test ${i}`, because: 'none', kinds: [...kinds], people: null }));
  const kind = (id: PeopleKind['id'], moves: PeopleKind['moves']): PeopleKind => ({ id, moves, names: [], wears: [], funny: [], rude: [] });
  const c = region(diceOf(3), { placeNames, peoples: [kind('n:one', null), kind('n:two', null), kind('n:three', 'herds'), kind('n:four', 'two-homes')] });
  expect(Object.values(c.places).every((p) => p.id.startsWith('l:test-') && p.name === `place.${p.id.slice(2)}`)).toBe(true);
  expect(new Set(c.settled)).toEqual(new Set(['n:one', 'n:two']));
  expect(new Set(c.moving.map((m) => m.people))).toEqual(new Set(['n:three', 'n:four']));
});
