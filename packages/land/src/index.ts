/** Land's part of the game: the country, what it eats and pays, and what holds its places to a ruler. */
import type { Ctx, Due, Hold, Int, KnownPlace, LandApi, Make, Minute, Outcome, PersonId, PlaceId } from '@holds/contracts';
import { DAY, MONTH, YEAR } from './calendar.ts';
import { deal } from './deal/index.ts';
import { can, deeds, share } from './deeds.ts';
import { follow, joined, keptOf, voiceFor } from './join.ts';
import { alive } from './month/common.ts';
import { heard, incomeStep, lookIn, monthStep, siegeStep, skyAhead, skyCame, type Leanings } from './month/index.ts';
import { numbers } from './numbers.ts';
import { see } from './see.ts';
import { stays } from './stays.ts';
import { terms } from './terms.ts';
import { answers } from './ties/index.ts';
import { townOf, travel } from './travel.ts';
import { nothing, wave } from './wave.ts';
import { yard } from './yard.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
/** Days from a death to the funeral. */
const MOURNING = 10;

/** Everything a month brings on a fixed day. The last of it, the month's end, puts the next month on the calendar. */
function dates(month: Int): Due[] {
  const first = month * MONTH, on = (at: Minute, what: string): Due => ({ at: first + at, to: 'land', what, data: null });
  return [
    ...(month % 3 === 0 ? [on(0, 'season')] : []), ...[5, 10, 15, 20, 25].map((day) => on(day * DAY - 1, 'siege')), ...(month % 12 === 10 ? [on(15 * DAY + 360, 'accounts')] : []),
    on(19 * DAY + 480, 'look'), on(MONTH - DAY, 'income'), on(MONTH - 1, 'month'),
  ];
}

export const make: Make<'land'> = (kit) => {
  const api: LandApi = { ...answers(kit), travel }, turn = wave(kit, api), gives = terms(kit, api, turn.reckon);
  const n = numbers(['commonNewsDays', 'seatEmptyDays', 'doorYears'], kit.tune);

  /** By the keys the deal has given the places. */
  const names = new Map(kit.content.placeNames.map((x) => [`place.${x.id.replace(/^place\./, '')}`, x.name]));

  /** What a place sends of what is due, in tenths: all of it, less if somebody there wavers, and least if one of the two has had enough. */
  const sends = (...margins: Int[]): Int => { const least = Math.min(...margins); return least >= 1 ? 10 : least === 0 ? 8 : 6; };
  function leanings(c: C): Leanings {
    const known = new Map<PlaceId, Int>(), { powers } = c.s.slices.rivals;
    return {
      tenths(at) {
        let got = known.get(at);
        if (got === undefined) {
          const own = c.mine.places[at]?.answersTo, power = own ? powers[own] : undefined;
          if (power?.seat === at && power.under && power.head) {
            // The leader keeps to the custom, and whoever wants to send less has to say so.
            const { head, under } = power, hold: Pick<Hold, 'margin'> = head === c.s.slices.court.leader ? { margin: 1 } : kit.ask.mind.hold(head, under, api.ties(head, under, c.s), api.burdens(head, under, c.s), api.doors(head, c.s), [], c.s);
            got = sends(hold.margin);
          } else { const { holder, voice } = api.margins(at, c.s); got = sends(holder, voice); }
          known.set(at, got);
        }
        return got;
      },
    };
  }

  function due(d: Due, c: C): Out {
    switch (d.what) {
      // The first minute of all: only now do the facts of the deal have ids.
      case 'kept': for (const id of Object.keys(c.mine.places) as PlaceId[]) c.mine.kept[id] = keptOf(c, id, d.at - n.doorYears * YEAR); return nothing(c);
      case 'season': return skyAhead(c, d.at);
      case 'siege': return c.s.slices.war.sieges.length > 0 ? siegeStep(c, d.at) : nothing(c);
      case 'look': return { ...nothing(c), acts: lookIn(c, d.at) };
      case 'income': return incomeStep(c, d.at, leanings(c));
      case 'month': return joined(c, monthStep(c, d.at, leanings(c)), { ...nothing(c), dues: dates(Math.floor(d.at / MONTH) + 1) });
      case 'accounts': {
        const old = d.at - n.doorYears * YEAR;
        for (const id of Object.keys(c.mine.kept) as PlaceId[]) c.mine.kept[id] = c.mine.kept[id]!.filter((f) => (c.s.facts[f]?.at ?? old - 1) >= old);
        return joined(c, turn.accounts(c, d.at), gives.accounts(c));
      }
      case 'voice': {
        const { at, who } = d.data as { at: PlaceId; who: `p:${string}` }, p = c.mine.places[at];
        if (p && !alive(c.s, p.voice)) p.voice = voiceFor(p, who, c);
        return nothing(c);
      }
      case 'yard': return yard(d, c, kit, (who, p) => turn.reckon(c, who, p, null), (p, voice) => { const next = voiceFor({ ...p, holder: voice }, voice, c); return next && c.s.slices.court.people[voice]?.kin.some((k) => k.who === next) ? next : voice; });
      default: return d.what.startsWith('sky.') ? skyCame(d, c) : turn.due(d, c);
    }
  }

  /** The leader is told why a place stays: one of their own, and the one they stand in. Nobody else's map says it, because nobody reads it there. */
  const ours = ({ s }: C, who: PersonId, p: KnownPlace): boolean => {
    const { leader } = s.slices.court, here = s.slices.time.bodies[who]?.at, own = Object.values(s.slices.rivals.powers).find((w) => w.head === who);
    return who === leader && (p.whose.value === own?.id || (typeof here === 'string' && townOf(here) === p.id));
  };
  return {
    api,
    system: {
      owns: 'land',
      begin(_setup, c) {
        const { now } = c.s.slices.time, { cast, past, dues } = deal(c);
        return { ...nothing(c), cast, past, dues: [{ at: now, to: 'land', what: 'kept', data: null }, ...skyAhead(c, now).dues, ...dates(0).filter((d) => d.at > now), ...dues] };
      },
      due,
      act: { share },
      aim: deeds,
      hear(f, c) {
        heard(f, c);
        const came = gives.hear(f, c), out = follow(f, c, turn.hear, MOURNING, n.seatEmptyDays);
        return came ? joined(c, came, out) : out;
      },
      /** Old news turns nobody: whatever it was, they have long since counted it. */
      news(who, h, c) {
        const f = c.s.facts[h.fact];
        return f && f.at >= Math.max(0, h.at - n.commonNewsDays * DAY) ? turn.news(who, h, c) : nothing(c);
      },
      see(who, c) {
        const seen = see(who, c), name = (key: string): string =>
          names.get(key) ?? c.ask.voice.text({ at: c.s.slices.time.now, who: null, key, slots: {}, fact: null, because: null }, c.s);
        return { ...seen, ...(seen.places ? { places: seen.places.map((p) => ({ ...p, name: name(p.name), ...(ours(c, who, p) ? { stays: stays(c, api, who, p, c.mine.places[p.id]!) } : {}) })) } : {}) };
      },
      can,
    },
  };
};
