/** A country for leagues and successions: twenty-six places, ten powers besides yours, two of them great, on a map somebody could draw. */
import { stubs } from '@holds/stubs';
import type { Casting, Due, FactId, Form, Goal, Int, Make, NewFact, PersonId, Place, PlaceId, PowerId, Road } from '@holds/contracts';

/** Place, x, y, houses, whose. The first place of a power is its seat. */
const PLACES: [string, Int, Int, Int, string | null][] = [
  ['two-ovens', 500, 500, 420, 'you'], ['thin-acre', 460, 460, 180, 'you'],
  ['oxwait', 150, 400, 700, 'oxwait'], ['nine-kilns', 230, 420, 380, 'oxwait'], ['sallow-weir', 210, 500, 300, 'oxwait'], ['long-marsh', 120, 480, 340, 'oxwait'], ['tall-barns', 180, 320, 260, 'oxwait'], ['mill-end', 280, 360, 220, 'oxwait'],
  ['grey-stairs', 850, 420, 640, 'grey-stairs'], ['red-ford', 760, 460, 240, 'grey-stairs'], ['stone-bridge', 800, 340, 320, 'grey-stairs'], ['salt-pans', 900, 500, 280, 'grey-stairs'], ['high-pens', 880, 320, 200, 'grey-stairs'],
  ['cold-kitchen', 400, 400, 300, 'cold-kitchen'], ['goose-green', 380, 340, 160, 'cold-kitchen'],
  ['low-ferry', 420, 580, 340, 'low-ferry'], ['reed-house', 360, 620, 140, 'low-ferry'],
  ['white-well', 620, 420, 360, 'white-well'], ['five-elms', 600, 340, 220, 'white-well'], ['ash-hill', 680, 360, 150, 'white-well'],
  ['sarn-ford', 620, 560, 280, 'sarn-ford'], ['last-light', 700, 600, 240, 'sarn-ford'],
  ['hollow-way', 300, 480, 260, 'hollow-way'],
  ['far-gate', 520, 260, 300, 'far-gate'],
  ['black-spring', 560, 640, 200, null], ['old-toll', 540, 420, 170, null],
];
const ROADS: [string, string, Int][] = [
  ['two-ovens', 'thin-acre', 1], ['two-ovens', 'low-ferry', 2], ['two-ovens', 'old-toll', 1], ['two-ovens', 'sarn-ford', 2], ['two-ovens', 'black-spring', 2], ['thin-acre', 'cold-kitchen', 1],
  ['cold-kitchen', 'goose-green', 1], ['cold-kitchen', 'mill-end', 2], ['goose-green', 'far-gate', 2], ['mill-end', 'nine-kilns', 1], ['mill-end', 'tall-barns', 2], ['nine-kilns', 'oxwait', 2], ['nine-kilns', 'sallow-weir', 1],
  ['sallow-weir', 'long-marsh', 1], ['long-marsh', 'oxwait', 1], ['tall-barns', 'oxwait', 1], ['hollow-way', 'nine-kilns', 1], ['hollow-way', 'low-ferry', 2], ['hollow-way', 'cold-kitchen', 2], ['low-ferry', 'reed-house', 1], ['reed-house', 'sallow-weir', 3],
  ['old-toll', 'white-well', 1], ['white-well', 'five-elms', 1], ['five-elms', 'far-gate', 2], ['five-elms', 'ash-hill', 1], ['ash-hill', 'stone-bridge', 2], ['white-well', 'red-ford', 2], ['sarn-ford', 'last-light', 1], ['last-light', 'red-ford', 2],
  ['red-ford', 'grey-stairs', 1], ['red-ford', 'salt-pans', 2], ['grey-stairs', 'salt-pans', 1], ['grey-stairs', 'stone-bridge', 1], ['stone-bridge', 'high-pens', 1], ['high-pens', 'grey-stairs', 1], ['black-spring', 'sarn-ford', 1],
];
export const headOf = (w: string): PersonId => (w === 'you' ? 'p:you' : `p:head-${w}`);

/** A stand-in of Land in which whoever heads a power can send something from their store to another head, wherever they are. The real Land has it. */
export const sending = (land: Make<'land'>): Make<'land'> => (kit) => {
  const { api, system } = land(kit);
  return {
    api,
    system: {
      ...system,
      can(who, c) {
        const { powers } = c.s.slices.rivals, me = Object.values(powers).find((w) => w.head === who), at = c.s.slices.time.bodies[who]?.at, store = me && c.mine.places[me.seat]?.stock;
        const to = Object.values(powers).flatMap((w) => (w.head && w.head !== who ? [w] : []));
        if (!me || !store || at !== me.seat || to.length === 0) return system.can?.(who, c) ?? [];
        const give = to.flatMap((w) => [w.head!, w.seat].flatMap((x) => (['grain', 'silver'] as const).filter((g) => store[g] > 0).map((g): Goal => ({ that: 'gets', who: x, what: `s:${g}`, n: store[g] }))));
        return [...(system.can?.(who, c) ?? []), { verb: 'share', at: me.seat, venue: 'letter', to: to.map((w) => w.head!), about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], goals: { give } } satisfies Form];
      },
    },
  };
};

/** The stand-in of Land with this country in it. A test may let a place change its ruler: `turns` is the due for that. */
export const country: Make<'land'> = (kit) => {
  const { api, system } = sending(stubs.land)(kit);
  return {
    api,
    system: {
      ...system,
      begin(setup, c, cast) {
        const out = system.begin(setup, c, cast);
        c.mine.places = {};
        const asks: Casting[] = PLACES.map(([id, x, y, households, to]) => {
          const at: PlaceId = `l:${id}`, seat = PLACES.find((p) => p[4] === to)![0] === id && to !== null, who = seat ? headOf(to) : (`p:holder-${id}` as const);
          c.mine.places[at] = {
            id: at, name: `place.${id}`, people: x < 330 ? 'n:hill' : x > 660 ? 'n:salt' : 'n:river', x, y, kind: 'town', households, larder: households * 27, gift: null, holder: who, voice: who, works: [],
            stock: { grain: households * 3, silver: Math.floor(households / 2), hands: households }, wall: 0, answersTo: to ? `w:${to}` : null,
          } satisfies Place;
          return { id: who, as: seat ? 'head' : 'holder', at, people: c.mine.places[at]!.people, ...(to ? { of: `w:${to}` as const } : {}) };
        });
        c.mine.roads = ROADS.map(([a, b, n]): Road => ({ id: `r:${a}--${b}`, a: `l:${a}`, b: `l:${b}`, kind: 'road', days: { summer: n, winter: n } }));
        // One people of the ten has no place and wants none. They stop where there is water.
        asks.push({ id: headOf('low-boats'), as: 'head', at: 'l:black-spring', people: 'n:boats', of: 'w:low-boats' });
        return { ...out, cast: asks };
      },
      /** Whoever is named holds the seat, as every ruler does, and a place that was given away turns. */
      hear(f, c) {
        if (f.kind === 'yielded' && f.data.place) return { mine: c.mine, facts: [], dues: [turns(c.s.slices.time.now + 1, f.data.place, f.data.to, [f.id])], acts: [] };
        const w = f.kind === 'ruler.named' ? c.s.slices.rivals.powers[f.data.of] : null, seat = w && c.mine.places[w.seat];
        if (seat && seat.answersTo === w.id && w.head) seat.holder = w.head;
        return system.hear(f, c);
      },
      due(d, c) {
        if (d.what !== 'test.turns') return system.due(d, c);
        const { at, to, cause } = d.data as { at: PlaceId; to: PowerId | null; cause: FactId[] }, p = c.mine.places[at]!, from = p.answersTo;
        // A ruler gives nothing over by themselves. Their seat was taken, and whoever took it finds somebody else to hold it.
        const taken = from !== null && p.holder !== null && c.s.slices.rivals.powers[from]?.head === p.holder, by = taken ? null : p.holder;
        if (taken) p.holder = null;
        p.answersTo = to;
        const seen = (Object.keys(c.s.slices.time.bodies) as PersonId[]).filter((x) => c.s.slices.time.bodies[x]!.at === at);
        const common = { at: c.s.slices.time.now, where: at, by, who: [], act: null, charges: [], cause, seenBy: seen, data: { from, to } };
        // One fact, as in the real Land: `place.left` if somebody lost it.
        return { mine: c.mine, facts: [{ ...common, kind: from ? 'place.left' : 'place.joined' } as NewFact<'place.left'>], dues: [], acts: [] };
      },
    },
  };
};
/** The same country, where holders choose between two who both say that a realm is theirs, as the real Land will let them: whom they like better, and where custom shares a realm out, whom custom gives them to. */
export const choosing: Make<'land'> = (kit) => {
  const { api, system } = country(kit);
  return {
    api,
    system: {
      ...system,
      hear(f, c) {
        const out = system.hear(f, c), { powers } = c.s.slices.rivals;
        if (f.kind !== 'claim.made') return out;
        const { of, as, places } = f.data as { of: PowerId; as: PowerId; places?: PlaceId[] }, ruler = powers[of]?.head, claims = powers[as]?.head, like = (h: PersonId, x: PersonId): Int => c.ask.mind.contact(h, x, c.s);
        if (ruler && claims) for (const p of Object.values(c.mine.places)) {
          const h = p.holder;
          if (h && h !== ruler && p.answersTo === of && (!places || places.includes(p.id)) && like(h, claims) + (places ? 3 : 0) > like(h, ruler)) out.dues.push(turns(c.s.slices.time.now + 7200, p.id, as, [f.id]));
        }
        return out;
      },
    },
  };
};
export const turns = (at: number, place: PlaceId, to: PowerId | null, cause: FactId[] = []): Due => ({ at, to: 'land', what: 'test.turns', data: { at: place, to, cause } });

/** The stand-in of War with one thing more: a ruler can hand a place of theirs over, by letter too, and from then on it answers to the other one. */
export const war: Make<'war'> = (kit) => {
  const { api, system } = stubs.war(kit);
  return {
    api,
    system: {
      ...system,
      /** A battle that somebody has lost, and whoever heard of it. */
      due(d, c) {
        if (d.what === 'test.raid') {
          const { of, at } = d.data as { of: PowerId; at: PlaceId };
          return { mine: c.mine, facts: [{ kind: 'raid.done', at: c.s.slices.time.now, where: at, by: c.s.slices.rivals.powers[of]!.head, who: [], act: null, data: { of, took: {} }, charges: [], cause: [], seenBy: [] }], dues: [], acts: [] };
        }
        if (d.what !== 'test.lost') return system.due(d, c);
        const { of, to, at, seenBy } = d.data as { of: PowerId; to: PowerId; at: PlaceId; seenBy: PersonId[] };
        return { mine: c.mine, facts: [{ kind: 'field.lost', at: c.s.slices.time.now, where: at, by: c.s.slices.rivals.powers[of]!.head, who: [], act: null, data: { of, to, men: [100, 200], lost: 30 }, charges: [], cause: [], seenBy }], dues: [], acts: [] };
      },
      act: {
        ...system.act,
        // A place, or themselves with everything that answers to them. Then nothing moves on the map.
        yield(a, c) {
          const to = Object.values(c.s.slices.rivals.powers).find((w) => w.head === a.to[0])!.id, place = a.about?.startsWith('l:') ? a.about as PlaceId : null, where = place ?? c.s.slices.time.bodies[a.by]!.at as PlaceId;
          return { mine: c.mine, facts: [{ kind: 'yielded', at: c.s.slices.time.now, where, by: a.by, who: a.to, act: a, data: { to, place }, charges: [], cause: a.cause as FactId[], seenBy: [a.by, ...a.to] }], dues: [], acts: [] };
        },
      },
      can(who, c) {
        const all = Object.values(c.s.slices.rivals.powers), me = all.find((w) => w.head === who), out = system.can?.(who, c) ?? [];
        const own = me ? Object.values(c.s.slices.land.places).filter((p) => p.answersTo === me.id && p.id !== me.seat).map((p) => p.id) : [], to = all.flatMap((w) => (w.head && w.head !== who ? [w.head] : []));
        if (!me || to.length === 0 || c.s.slices.time.bodies[who]?.at !== me.seat) return out;
        return [...out, { verb: 'yield', at: me.seat, venue: 'letter', to, about: [...own, me.id], aims: [], parts: [], costs: 0, full: null, seenBy: [], goals: { give: to.flatMap((p) => own.map((x): Goal => ({ that: 'gets', who: p, what: x }))) } } satisfies Form];
      },
    },
  };
};
