/** The ground a campaign begins on (docs/plan/land-and-rivals.md, sections 2 and 3). Sixty regions in the gate, as many as HOLDS_WORLDS says in the long run. */
import { beforeAll, describe, expect } from 'vitest';
import type { Ctx, Int, Outcome, Place, PlaceId, PowerId, State } from '@holds/contracts';
import { DAY, dice, MONTH, stage, YOU } from '@holds/lab/stage';
import { AWAKE, land, proof, WORLDS } from './helper.ts';

interface Region { seed: Int; s: State; o: Outcome<'land'>; places: Place[]; seat: PlaceId; yours: PowerId }
const SUMMER = 4 * MONTH, WINTER = 10 * MONTH;

/** Land's part of the deal alone. The state it is handed is empty but for the leader. */
function region(seed: Int): Region {
  const s = stage({}, { now: 0, seed }), { system, kit } = land();
  s.slices.land = { places: {}, roads: [], usages: [], rounds: {}, kept: {}, sky: [] };
  const c: Ctx<'land'> = { s, mine: s.slices.land, ask: kit.ask, dice: dice(seed), content: kit.content, tune: kit.tune, view: () => { throw new Error('Nobody sees anything before the first minute.'); } };
  const o = system.begin({ first: false, lastNight: [], rivals: 0 }, c, []);
  s.slices.land = o.mine;
  const you = o.cast?.find((x) => x.id === YOU), held = Object.values(o.mine.places).find((p) => p.holder === YOU || p.id === you?.at);
  if (!held?.answersTo) throw new Error(`Region ${seed} has no place for the leader.`);
  return { seed, s, o, places: Object.values(o.mine.places), seat: held.id, yours: held.answersTo };
}
const days = (r: Region, a: PlaceId, b: PlaceId, at: Int): number => { const w = land().api.travel(a, b, 'foot', at, r.s); return w ? w.minutes / DAY : Infinity; };
const count = <T>(all: readonly T[], test: (x: T) => boolean): Int => all.filter(test).length;
/** The regions in which something is wrong, with what it is. An empty list is a pass, and a failure names its seeds. */
const faults = (all: readonly Region[], wrong: (r: Region) => string | null): string[] => all.flatMap((r) => { const w = wrong(r); return w ? [`${r.seed}: ${w}`] : []; });

describe('the ground', () => {
  let all: Region[] = [];
  beforeAll(() => { if (AWAKE) all = Array.from({ length: WORLDS || 60 }, (_, i) => region(1 + i * 7919)); }, 600_000);

  proof('has 48 places with room between them, and no place has more than six links', () => {
    expect(faults(all, (r) => {
      if (r.places.length !== 48) return `${r.places.length} places`;
      const close = r.places.flatMap((a, i) => r.places.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 59.5).map((b) => `${a.id} ${b.id}`));
      const most = Math.max(...r.places.map((p) => count(r.o.mine.roads, (l) => l.a === p.id || l.b === p.id)));
      return close.length > 0 ? `too near: ${close[0]}` : most > 6 ? `${most} links` : null;
    })).toEqual([]);
  });
  proof('every place can be reached in summer, and the longest way takes 12 to 19 days', () => {
    expect(faults(all, (r) => {
      const far = Math.max(...r.places.flatMap((a, i) => r.places.slice(i + 1).map((b) => days(r, a.id, b.id, SUMMER))));
      return far >= 12 && far <= 19 ? null : `longest way ${far}`;
    })).toEqual([]);
  }, 600_000);
  proof('at most 12 places are cut off in winter, and never the start', () => {
    expect(faults(all, (r) => {
      const shut = r.places.filter((p) => p.id !== r.seat && days(r, r.seat, p.id, WINTER) === Infinity).length;
      const open = r.places.length - 1 - shut;
      return shut > 12 || open === 0 ? `${shut} cut off from the start` : null;
    })).toEqual([]);
  }, 600_000);
  proof('the start is a river town at a crossing, with four places under three masters near it and both great seats far off', () => {
    expect(faults(all, (r) => {
      const at = r.o.mine.places[r.seat]!, near = r.places.filter((p) => p.id !== r.seat && days(r, r.seat, p.id, SUMMER) <= 3), links = count(r.o.mine.roads, (l) => l.a === r.seat || l.b === r.seat);
      const held = new Map<PowerId, Int>(); for (const p of r.places) if (p.answersTo) held.set(p.answersTo, (held.get(p.answersTo) ?? 0) + 1);
      const great = [...held].filter(([, n]) => n >= 10).map(([w]) => r.o.cast?.find((x) => x.as === 'head' && x.of === w)?.at);
      if (at.households < 380 || at.households > 460) return `${at.households} households`;
      if (at.gift !== 'crossing') return `its gift is ${at.gift}`;
      if (links !== 3) return `${links} links`;
      if (held.get(r.yours) !== 1) return `the leader begins with ${held.get(r.yours)} places`;
      if (near.length < 4 || new Set(near.map((p) => p.answersTo ?? p.id)).size < 3) return `${near.length} places near, ${new Set(near.map((p) => p.answersTo ?? p.id)).size} masters`;
      if (great.length !== 2) return `${great.length} great powers`;
      const close = great.find((g) => !g || days(r, r.seat, g, SUMMER) < 4);
      return close !== undefined ? `a great seat at ${close}` : null;
    })).toEqual([]);
  }, 600_000);
  proof('eight to ten powers besides you, two great ones, and four places that answer to nobody', () => {
    expect(faults(all, (r) => {
      const held = new Map<PowerId, Int>(); for (const p of r.places) if (p.answersTo && p.answersTo !== r.yours) held.set(p.answersTo, (held.get(p.answersTo) ?? 0) + 1);
      const sizes = [...held.values()].sort((a, b) => b - a), free = count(r.places, (p) => p.answersTo === null);
      if (sizes.length < 8 || sizes.length > 10) return `${sizes.length} powers`;
      if (sizes.slice(0, 2).some((n) => n < 10 || n > 12) || sizes.slice(2).some((n) => n > 4)) return `sizes ${sizes}`;
      return free < 4 ? `${free} places answer to nobody` : null;
    })).toEqual([]);
  });
  proof('fourteen gifts, and bread for the first months everywhere', () => {
    expect(faults(all, (r) => {
      const gifts = r.places.map((p) => p.gift).filter((g) => g !== null), of = (g: string) => count(gifts, (x) => x === g);
      if (gifts.length !== 14 || of('horses') !== 2 || of('iron') !== 2 || of('timber') !== 3 || of('salt') !== 2 || of('crossing') !== 3) return `gifts ${gifts}`;
      const poor = r.places.find((p) => p.larder < 27 * p.households || p.larder > 36 * p.households + 36);
      return poor ? `${poor.id} has ${Math.round(poor.larder / poor.households)} sacks a household` : null;
    })).toEqual([]);
  });
  proof('everything that is said to have happened before has a date, a name and a place in the past', () => {
    expect(faults(all, (r) => {
      const odd = (r.o.past ?? []).find((f) => f.at >= 0 || (f.by === null && f.who.length === 0 && !f.where));
      return (r.o.past ?? []).length === 0 ? 'nothing has happened before' : odd ? `${odd.kind} at ${odd.at}` : null;
    })).toEqual([]);
  });
  proof('no two regions of the same seed differ', () => {
    for (const r of all.slice(0, 5)) expect(JSON.stringify(region(r.seed).o)).toBe(JSON.stringify(r.o));
  });
});
