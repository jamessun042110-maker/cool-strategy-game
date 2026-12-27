/** A country as large as the real one, for the stand-in of Land: 48 places, two great powers, seven small ones and the player. Which place hangs loose is dealt too. */
import type { Casting, Form, Int, Make, PersonId, Place, PlaceId, PowerId, Road, Tie } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { court } from './league/court.ts';

const PLACES = 48, SIZES = [1, 11, 11, 4, 3, 3, 2, 2, 1, 1];
const id = (i: Int): PlaceId => `l:t${String(i).padStart(2, '0')}`;
export const country: Make<'land'> = (kit) => {
  const p = stubs.land(kit), { api } = p;
  return {
    api: {
      ...api,
      // One place in four holds by one thin tie, the others by two. The key is the place, so it stays as it was dealt.
      ties(who, to, s) {
        const [first] = api.ties(who, to, s), at = Object.values(s.slices.land.places).find((x) => x.holder === who || x.voice === who);
        if (!first || !at) return [];
        const loose = Number(at.id.slice(3)) % 4 === 3;
        return [first, ...(loose ? [] : [{ ...first, kind: 'need', carrier: at.id } satisfies Tie])];
      },
    },
    system: {
      ...p.system,
      begin(setup, c, cast) {
        const out = p.system.begin(setup, c, cast), spots: { x: Int; y: Int; i: Int }[] = [];
        for (let n = 0; spots.length < PLACES; n++) {
          const x = c.dice.int(20, 1080, 'x', String(n)), y = c.dice.int(20, 880, 'y', String(n));
          if (spots.every((o) => (o.x - x) ** 2 + (o.y - y) ** 2 > 90 ** 2)) spots.push({ x, y, i: spots.length });
        }
        const gap = (a: (typeof spots)[number], b: (typeof spots)[number]): Int => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
        const roads = new Map<string, Road>(), join = (a: (typeof spots)[number], b: (typeof spots)[number]): void => {
          const [q, z] = a.i < b.i ? [a, b] : [b, a], days = Math.max(1, Math.round(Math.sqrt(gap(a, b)) / 100));
          roads.set(`${q.i} ${z.i}`, { id: `r:t${q.i}--t${z.i}`, a: id(q.i), b: id(z.i), kind: 'road', days: { summer: days, winter: days } });
        };
        for (const a of spots) for (const b of [...spots].filter((o) => o !== a).sort((q, z) => gap(a, q) - gap(a, z)).slice(0, 3)) join(a, b);
        // Whatever is still cut off gets the shortest link there is.
        for (;;) {
          const seen = new Set([0]), next = [0];
          while (next.length > 0) { const at = next.pop()!; for (const r of roads.values()) for (const [q, z] of [[r.a, r.b], [r.b, r.a]] as const) if (q === id(at) && !seen.has(Number(z.slice(3)))) { seen.add(Number(z.slice(3))); next.push(Number(z.slice(3))); } }
          if (seen.size === PLACES) break;
          const [a, b] = spots.filter((o) => seen.has(o.i)).flatMap((o) => spots.filter((q) => !seen.has(q.i)).map((q) => [o, q] as const)).sort(([q, z], [t, u]) => gap(q, z) - gap(t, u))[0]!;
          join(a, b);
        }
        const free = new Set(spots.map((o) => o.i)), whose: (PowerId | null)[] = spots.map(() => null), seats: Int[] = [];
        SIZES.forEach((size, w) => {
          // Each power grows round its seat, and the seats lie as far from each other as they can.
          const far = (i: Int): Int => Math.min(...seats.map((x) => gap(spots[x]!, spots[i]!)));
          const seat = seats.length === 0 ? [...free].sort((a, b) => gap(spots[a]!, { x: 550, y: 500, i: 0 }) - gap(spots[b]!, { x: 550, y: 500, i: 0 }))[0]! : [...free].sort((a, b) => far(b) - far(a))[0]!;
          seats.push(seat);
          for (const i of [...free].sort((a, b) => gap(spots[a]!, spots[seat]!) - gap(spots[b]!, spots[seat]!)).slice(0, size)) { free.delete(i); whose[i] = w === 0 ? 'w:you' : `w:p${w}`; }
        });
        const { places } = c.mine, old = Object.values(places)[0]!, cast2: Casting[] = [];
        for (const key in places) delete places[key as PlaceId];
        for (const o of spots) {
          const seat = seats.indexOf(o.i), great = seat === 1 || seat === 2, households = seat === 0 ? 420 : great ? c.dice.int(1500, 2400, 'homes', String(o.i)) : c.dice.int(80, seat > 0 ? 700 : 600, 'homes', String(o.i));
          const head = seat === 0 ? ('p:you' as const) : seat > 0 ? (`p:head-p${seat}` as const) : null, holder = head ?? (`p:holder-${id(o.i).slice(2)}` as const), voice = c.dice.chance(250, 'one', String(o.i)) || seat === 0 ? holder : (`p:voice-${id(o.i).slice(2)}` as const);
          const kind: Place['kind'] = c.dice.chance(150, 'fort', String(o.i)) ? 'fort' : 'town';
          places[id(o.i)] = { ...old, id: id(o.i), name: `place.t${o.i}`, x: o.x, y: o.y, kind, households, larder: households * 27, wall: kind === 'fort' ? 1 : 0, holder, voice, answersTo: whose[o.i]!, works: [], stock: { grain: households * 4, silver: great ? 1200 : Math.floor(households / 2), hands: households } };
          const of = whose[o.i] ? { of: whose[o.i]! } : {};
          cast2.push({ id: holder, as: head ? 'head' : 'holder', at: id(o.i), people: old.people, ...of });
          if (voice !== holder) cast2.push({ id: voice, as: 'voice', at: id(o.i), people: old.people, ...of });
        }
        c.mine.roads = [...roads.values()];
        return { ...out, cast: cast2 };
      },
    },
  };
};

/**
 * Councils sit in their posts. Court makes them from `Casting.job`, and its stand-in does not yet. It also has every word a ruler needs and Court has been
 * asked for: treaties, an envoy who asks for somebody's hand, and letters to somebody inside a town and to their own people wherever they are, who can bring their men home.
 */
export const posts: Make<'court'> = (kit) => {
  const p = court(kit);
  return {
    ...p,
    system: {
      ...p.system,
      begin(setup, c, cast) {
        const out = p.system.begin(setup, c, cast);
        for (const x of cast) if (x.job && x.of) c.mine.posts[`j:${x.job}@${x.at}`] = { id: `j:${x.job}@${x.at}`, of: x.of, at: [x.at], job: x.job, who: x.id, since: 0, givenBy: null, handedOver: 0, unpaid: 0 };
        return out;
      },
      can(who, c) {
        const own = Object.values(c.s.slices.rivals.powers).find((w) => w.head === who), list = p.system.can!(who, c);
        if (!own || who === c.mine.leader) return list;
        const guards = Object.values(c.s.slices.war.bands).filter((b) => b.of === own.id && b.from === null), away = [...own.council, ...guards.map((b) => b.captain)].filter((x) => c.mine.people[x]?.dead === null && c.s.slices.time.bodies[x]?.at !== own.seat);
        const { places } = c.s.slices.land, voices = Object.values(places).flatMap((x) => (x.answersTo !== own.id ? [x.voice, x.holder] : [])).filter((x): x is PersonId => x !== null && x !== who && c.mine.people[x]?.dead === null), inside = [...new Set(voices)];
        const letter: Form = { verb: 'offer', venue: 'letter', at: own.seat, to: inside, about: Object.keys(places) as PlaceId[], aims: ['open'], parts: ['about'], costs: 0, full: null, seenBy: [], goals: { give: inside.map((x) => ({ that: 'gets', who: x, what: 's:silver', n: 30 })), want: [] } };
        return [...list.map((f) => (f.verb !== 'order' ? f : f.venue === 'letter' ? { ...f, to: [...new Set([...f.to, ...away])], means: { stock: {}, people: [], ...f.means, bands: guards.filter((b) => away.includes(b.captain)).map((b) => b.id) } } : { ...f, aims: [...f.aims, 'marry' as const] })), letter];
      },
    },
  };
};
