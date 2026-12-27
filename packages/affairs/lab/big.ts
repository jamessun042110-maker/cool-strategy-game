/**
 * The small country of little.ts on the real clock: forty-eight places, eight powers and the people who hold them, handed to the stand-in for Land
 * instead of its own six places. So the rhythm can be asked again with the real kernel, the real minds and the real rulers before Land's part is there.
 */
import type { Act, Casting, Dice, Make, NewFact, PersonId, Place, PlaceId, PowerId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { base, DAY } from '../src/look.ts';
import { country } from './little.ts';

const YOU: PersonId = 'p:you';
/** The leader has one name in both. */
const as = (id: PersonId | null): PersonId | null => (id === 'p:head-0' ? YOU : id);

/** What had happened before: who was given a post, who swore, who helped whom through a winter, and who was wronged. Land deals something like it. */
function past(seed: number, places: Record<PlaceId, Place>, cast: readonly Casting[], d: Dice): NewFact[] {
  const heads = new Map(cast.filter((x) => x.as === 'head').map((x) => [x.of, x])), list: NewFact[] = [], at = (key: string): number => -d.int(20, 700, 'past', String(seed), key) * DAY;
  const fact = (kind: string, more: Partial<NewFact> & { data?: unknown }): void => { list.push({ kind, at: 0, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...more } as unknown as NewFact); };
  const jobs = ['steward', 'watch_captain', 'priest', 'factor'];
  for (const x of cast) {
    const head = x.of && heads.get(x.of), lord = head && head.id !== x.id ? head.id : null, seat = head?.at;
    if (x.as === 'council' && lord && seat && x.of !== 'w:you') {
      const job = jobs.find((j) => x.id.includes(j)) ?? 'steward';
      fact('post.given', { at: at(`${x.id} post`), where: seat, by: lord, who: [x.id], data: { post: `j:${job}@${seat}`, faceToFace: true }, seenBy: [lord, x.id] });
    }
    if (!lord || (x.as !== 'holder' && x.as !== 'voice' && x.as !== 'council')) continue;
    if (d.chance(250, 'swore', x.id)) {
      const act: Act = { by: x.id, verb: 'swear', to: [lord], venue: 'hall', at: x.at, before: [], about: x.at, say: null, give: [{ that: 'stays', who: x.at, what: x.of as PowerId }], want: [], until: null };
      fact('vow.made', { at: at(`${x.id} oath`), where: x.at, by: x.id, who: [lord], act, data: { vow: `v:past-${x.id.slice(2)}` }, seenBy: [lord, x.id] });
    }
    const other = d.pick(cast, 'other', x.id).id, by = d.chance(500, 'by', x.id) ? lord : other;
    if (by === x.id) continue;
    if (d.chance(200, 'wronged', x.id)) fact('judged', { at: at(`${x.id} wrong`), where: x.at, by, who: [x.id], charges: [{ fn: 'F', sign: -1, size: 2, mode: 'pressed', on: [x.id], act: 'rebuke_public', harm: true }], seenBy: [by, x.id] });
    else if (d.chance(200, 'helped', x.id)) fact('shared', { at: at(`${x.id} help`), where: x.at, by, who: [x.id], charges: [{ fn: 'S', sign: 1, size: 2, mode: 'gave', on: [x.id], act: 'gift', good: true }], seenBy: [by, x.id] });
  }
  void places;
  return list.sort((a, b) => a.at - b.at);
}

/** The stand-in for Court with the kin of the small country, because half of what people want is about somebody they belong to. */
export const court = (seed: number): Make<'court'> => (kit) => {
  const small = stubs.court(kit);
  return {
    ...small,
    system: {
      ...small.system,
      begin(setup, c, cast) {
        const o = small.system.begin(setup, c, cast), from = country(seed).slices.court.people;
        for (const p of Object.values(from)) {
          const id = as(p.id) as PersonId, here = c.mine.people[id];
          if (!here) { if (p.dead !== null) c.mine.people[id] = { ...p, name: p.id.slice(2), kin: p.kin.map((k) => ({ ...k, who: as(k.who) as PersonId })) }; continue; }
          here.born = p.born;
          here.kin = p.kin.map((k) => ({ ...k, who: as(k.who) as PersonId }));
        }
        return o;
      },
    },
  };
};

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
        return { ...o, cast, past: past(seed, c.mine.places, cast, c.dice) };
      },
    },
  };
};
