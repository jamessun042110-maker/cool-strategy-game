/**
 * The small country of little.ts on the real clock: forty-eight places, eight powers and the people who hold them, handed to the stand-in for Land
 * instead of its own six places. So the rhythm can be asked again with the real kernel, the real minds and the real rulers before Land's part is there.
 */
import type { Casting, Make, PersonId, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { base } from '../src/look.ts';
import { country } from './little.ts';

const YOU: PersonId = 'p:you';
/** The leader has one name in both. */
const as = (id: PersonId | null): PersonId | null => (id === 'p:head-0' ? YOU : id);

export const land = (seed: number): Make<'land'> => (kit) => {
  const small = stubs.land(kit);
  return {
    api: small.api,
    system: {
      ...small.system,
      begin(setup, c) {
        const o = small.system.begin(setup, c, []), { slices: { land: from, court, rivals } } = country(seed);
        c.mine.places = {};
        for (const p of Object.values(from.places)) c.mine.places[p.id] = { ...p, answersTo: p.answersTo === 'w:0' ? 'w:you' : p.answersTo, holder: as(p.holder), voice: as(p.voice), larder: p.households * 27 };
        c.mine.roads = from.roads.map((r) => ({ ...r }));
        c.mine.rounds = from.rounds;
        const powers = Object.values(rivals.powers), head = new Map(powers.map((w) => [w.head, w.id])), heir = new Set(powers.map((w) => w.heir)), council = new Set(powers.flatMap((w) => w.council));
        const cast: Casting[] = [];
        for (const p of Object.values(court.people)) {
          if (p.dead !== null) continue;
          const own = head.get(p.id), home = base(p.home) as PlaceId, holds = Object.values(from.places).find((x) => x.holder === p.id), speaks = Object.values(from.places).find((x) => x.voice === p.id);
          const of = own ?? from.places[home]?.answersTo ?? undefined, kin = p.kin.find((k) => court.people[k.who]?.dead === null);
          cast.push({
            id: as(p.id) as PersonId, as: own ? 'head' : heir.has(p.id) ? 'heir' : council.has(p.id) ? 'council' : holds ? 'holder' : speaks ? 'voice' : 'household', at: home, people: p.people,
            ...(of ? { of: of === 'w:0' ? ('w:you' as const) : of } : {}), ...(own && rivals.powers[own]?.under ? { under: rivals.powers[own].under } : {}), ...(kin ? { kinOf: { who: as(kin.who) as PersonId, as: kin.as } } : {}),
          });
        }
        return { ...o, cast };
      },
    },
  };
};
