import type { PersonId, PlaceId, Ref } from '@holds/contracts';
import { describe, expect, it } from 'vitest';
import { isDeed, toAct } from '../src/act.ts';
import { isTrue } from '../src/goals.ts';
import { alive, DAY, gatherings, headed, isGathering, type Look, near, nextGathering, whereIs, YEAR } from '../src/look.ts';
import { bind, putGoal, roleIn } from '../src/roles.ts';
import { afterYears, content } from './country.ts';

/** A year has gone by, so there are deaths, raids and quarrels to begin something from. */
const worlds = [1, 2, 3, 4, 5].map((n) => afterYears(n, 1));
const each = worlds.flatMap((w) => {
  const look: Look = { s: w.s, ask: w.c.ask, since: w.now - YEAR, memo: new Map() };
  return (Object.keys(w.s.slices.mind.cards) as PersonId[]).flatMap((me) => content.affairs.flatMap((kind) => {
    if (!kind.wish) return [];
    const roles = bind(kind, me, {}, look, w.c.dice);
    return roles ? [{ w, me, kind, roles, look }] : [];
  }));
});

describe('who is who', () => {
  it('finds somebody for nearly every kind in one of five countries', () => {
    const met = new Set(each.map((x) => x.kind.id)), never = content.affairs.filter((k) => !met.has(k.id)).map((k) => k.id);
    // This country knows no killing, no illness, no war and no place that somebody was driven from, and seldom a quarrel within one place.
    expect(never.filter((id) => !['wrong-holder', 'blood-price', 'last-days', 'quiet-back', 'exile'].includes(id))).toEqual([]);
  });
  it('only where every condition holds, with a name for everything the wish speaks of', () => {
    for (const { kind, roles, look } of each) {
      for (const g of kind.who) { const so = putGoal(g, roles); expect(so && isTrue(so, look), `${kind.id} ${JSON.stringify(g)}`).toBe(true); }
      expect(putGoal(kind.wish, roles), kind.id).not.toBeNull();
    }
  });
  it('never makes somebody their own enemy, lord or friend, and never calls a dead person by a living role', () => {
    for (const { me, roles, kind, w } of each) for (const [role, who] of Object.entries(roles)) {
      if (!who || role === 'p:$me' || !role.startsWith('p:')) continue;
      expect(who, `${kind.id} ${role}`).not.toBe(me);
      if (role !== 'p:$kin' && role !== 'p:$spouse') expect(alive(who as PersonId, w.s), `${kind.id} ${role}`).toBe(true);
    }
  });
  it('tries first whoever has just done something', () => {
    let hit = 0;
    for (const { me, kind, roles, w, look } of each.filter((x) => x.kind.who.length > 0).slice(0, 400)) {
      const foe = roles['p:$foe'] ?? roles['l:$near'];
      if (!foe) continue;
      const again = bind(kind, me, {}, look, w.c.dice, new Set<Ref>([foe]));
      if (again && Object.values(again).includes(foe)) hit++;
      else throw new Error(`${kind.id}: ${me} no longer meets ${foe}`);
    }
    expect(hit).toBeGreaterThan(20);
  });
});

describe('from a way to an act', () => {
  const acts = each.flatMap(({ w, me, kind, roles }) => kind.ways.flatMap((way) => {
    const act = toAct({ id: 'a:0.x.x', of: me, wish: putGoal(kind.wish, roles) as NonNullable<ReturnType<typeof putGoal>>, since: null, roles }, way, me, w.c);
    return act ? [{ act, way, me, w, kind }] : [];
  }));
  it('is said by them, at a place that exists, and to somebody else', () => {
    expect(acts.length).toBeGreaterThan(1000);
    for (const { act, me, w } of acts) {
      expect(act.by).toBe(me);
      expect(act.to).not.toContain(me);
      expect(w.s.slices.land.places[act.at.split('/')[0] as PlaceId], act.at).toBeDefined();
      expect([act.about, ...act.to, act.say?.about, ...act.want.flatMap((g) => [g.who, g.what])].filter((x) => roleIn(x))).toEqual([]);
    }
  });
  it('is a letter only if it is far, or if a ruler sends it', () => {
    for (const { act, me, w } of acts) {
      const here = whereIs(me, w.s) as PlaceId, there = act.to[0] ? whereIs(act.to[0], w.s) : null;
      if (act.verb === 'go' || !there) continue;
      if (act.venue === 'letter') { expect(there).not.toBe(here); expect(headed(me, w.s) !== null || !near(here, 3, w.s).includes(there)).toBe(true); }
      else expect(act.at === there || act.at === here).toBe(true);
    }
  });
  it('offers no more than a tenth of what is there', () => {
    for (const { act, me, w } of acts) for (const g of act.give) {
      const stock = w.s.slices.land.places[whereIs(me, w.s) as PlaceId]?.stock[(g.what as string).slice(2) as 'grain'] ?? 0;
      expect(g.n).toBeLessThanOrEqual(Math.max(5, stock / 10));
    }
  });
  it('is something done in half of the kinds or more', () => {
    const first = content.affairs.filter((k) => isDeed({ verb: k.ways[0]?.verb ?? 'ask' }));
    expect(first.length).toBeGreaterThanOrEqual(20);
  });
});

describe('the days on which everybody comes', () => {
  const { c } = worlds[0] as (typeof worlds)[number], seat = 'l:3-2';
  it('are three a year, always the same three', () => {
    for (let year = 0; year < 24; year++) {
      const [spring, harvest, winter] = gatherings(seat, year, c.dice).map((m) => m / DAY - year * 360);
      expect(spring).toBeGreaterThanOrEqual(12); expect(spring).toBeLessThanOrEqual(45);
      expect(harvest).toBeGreaterThanOrEqual(188); expect(harvest).toBeLessThanOrEqual(222);
      expect(winter).toBe(315);
      expect(gatherings(seat, year, c.dice)).toEqual(gatherings(seat, year, c.dice));
    }
  });
  it('last two days, and there is always a next one', () => {
    const [spring] = gatherings(seat, 3, c.dice) as [number];
    expect(isGathering(seat, spring - 1, c.dice)).toBe(false);
    expect(isGathering(seat, spring, c.dice)).toBe(true);
    expect(isGathering(seat, spring + 2 * DAY - 1, c.dice)).toBe(true);
    expect(isGathering(seat, spring + 2 * DAY, c.dice)).toBe(false);
    for (let d = 0; d < 720; d += 7) expect(nextGathering(seat, d * DAY, c.dice)).toBeGreaterThanOrEqual((d - 1) * DAY);
  });
});
