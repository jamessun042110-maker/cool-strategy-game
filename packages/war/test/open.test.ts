/** A seat that nobody guards: what a raid finds there, and what it does to a captain who has been told something else. */
import type { Aim, Make, PersonId, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import { DAY, errands, Reign, say, world } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', FORD: PlaceId = 'l:red-ford', STAIRS: PlaceId = 'l:grey-stairs', KITCHEN: PlaceId = 'l:cold-kitchen';
const GUARD: PersonId = 'p:captain-you', THEIRS: PersonId = 'p:captain-grey-stairs', OURS = 'b:guard-you', GREY = 'b:guard-grey-stairs';

describe('A raid of forty', () => {
  const raid = (at: PlaceId, by: PersonId, away: boolean): Reign => {
    const mine = by === GUARD ? OURS : GREY, other = by === GUARD ? { by: THEIRS, bands: [GREY] as const } : { by: GUARD, bands: [OURS] as const };
    const r = new Reign(world({ instead: { war: errands({ by, at, aim: 'raid', bands: [mine], day: 3 }, ...(away ? [{ by: other.by, at: KITCHEN, aim: 'hold' as const, bands: [...other.bands] }] : [])) } }));
    r.s.slices.war.bands[mine]!.men = 40;
    r.until(9 * DAY);
    return r;
  };
  it('on a seat without a guard brings home what lies in the chest', () => {
    const r = raid(STAIRS, GUARD, true), [done] = r.made('raid.done');
    expect([done?.where, done?.data.took.silver]).toEqual([STAIRS, 10]);
    expect(r.made('stock.drawn').some((f) => f.data.from === STAIRS && f.data.stock === 'silver' && f.data.n === 10 && f.data.to === HOME)).toBe(true);
    expect(r.s.slices.war.bands[OURS]!.men).toBe(40);
  });
  it('is turned back by the sixty of the first town', () => {
    const r = raid(HOME, THEIRS, false), [bent] = r.made('order.bent').filter((f) => f.by === THEIRS);
    expect(r.made('raid.done')).toEqual([]);
    expect([bent?.data.aim, bent?.because?.[0]?.line]).toEqual(['raid', 'because.they-held']);
    expect(r.s.slices.war.bands[GREY]!.men).toBeLessThan(40);
  });
});

describe('A captain who was told to hold the ford', () => {
  const holds = (goes: boolean, asked: { who: PersonId; aim: Aim | undefined }[] = []): Reign => {
    const mind: Make<'mind'> = (kit) => { const real = stubs.mind(kit); return { ...real, api: { ...real.api, own: (who, s, could) => { if (could) asked.push({ who, aim: could[0]?.say?.aim }); return goes ? real.api.own(who, s, could) : null; } } }; };
    const r = new Reign(world({ instead: { mind, war: errands({ by: THEIRS, at: KITCHEN, aim: 'hold', bands: [GREY] }) } }));
    r.until(DAY);
    r.do('order', { to: [GUARD], about: FORD, say: say({ aim: 'hold', about: FORD, means: { stock: {}, bands: [OURS], people: [] } }) }, (f) => f.aims.includes('hold') && f.means?.bands.includes(OURS) === true);
    r.until(12 * DAY);
    return r;
  };
  it('may go for the open seat behind it, and has said so when he leaves', () => {
    const r = holds(true), own = r.made('order.bent', 'order.done').filter((f) => f.by === GUARD);
    expect(own.map((f) => [f.kind, f.data.aim, f.act?.say?.aim, f.act?.at])).toEqual([['order.done', 'hold', 'hold', FORD], ['order.bent', 'hold', 'raid', STAIRS], ['order.done', 'come-back', 'come-back', HOME]]);
    expect(own[1]!.cause.some((x) => r.s.facts[x]?.kind === 'order.given')).toBe(true);
    expect(r.made('raid.done').map((f) => [f.where, f.by])).toEqual([[STAIRS, GUARD]]);
  });
  it('stays where he is if it does not move him, and is asked once', () => {
    const asked: { who: PersonId; aim: Aim | undefined }[] = [], r = holds(false, asked);
    expect(asked.filter((x) => x.who === GUARD)).toEqual([{ who: GUARD, aim: 'raid' }]);
    expect(r.s.slices.war.bands[OURS]!.at).toBe(FORD);
    expect(r.made('raid.done')).toEqual([]);
  });
});
