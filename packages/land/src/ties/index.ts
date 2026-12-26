import type { Int, Kit, LandApi, PersonId, PowerId, State, Tie } from '@holds/contracts';
import { asking, placeOf, tieNumbers, type Asking } from './asking.ts';
import { burdens } from './burdens.ts';
import { doors } from './doors.ts';
import { force } from './force.ts';
import { need } from './need.ts';
import { name, office, word } from './bonds.ts';

export { placeOf } from './asking.ts';
export { watches } from './doors.ts';

/** The three questions Land answers about somebody and a power. Nothing of this is ever stored. */
export function answers(kit: Kit): Pick<LandApi, 'ties' | 'burdens' | 'doors' | 'margins'> {
  const n = tieNumbers(kit);
  const ask = (who: PersonId, to: PowerId, s: Readonly<State>, knower: PersonId = who): Asking | null => asking(kit, n, who, to, s, knower);
  const api: Pick<LandApi, 'ties' | 'burdens' | 'doors' | 'margins'> = {
    ties(who, to, s, knower) {
      const x = ask(who, to, s, knower);
      return x ? [force(x), need(x), word(x), office(x), name(x)].filter((t): t is Tie => t !== null) : [];
    },
    burdens(who, to, s) {
      const x = ask(who, to, s);
      return x ? burdens(x) : [];
    },
    doors(who, s) {
      const at = placeOf(s, who), x = at && ask(who, at.answersTo ?? `w:own:${at.id}`, s);
      return x ? doors(x) : [];
    },
    /** Without the news of the day: nobody has gone, and the ruler is not in the market. */
    margins(at, s) {
      const p = s.slices.land.places[at], to = p?.answersTo;
      const one = (who: PersonId | null): Int => {
        if (!who || !to || s.slices.rivals.powers[to]?.head === who) return 9;
        return kit.ask.mind.hold(who, to, api.ties(who, to, s), api.burdens(who, to, s), api.doors(who, s), [], s).margin;
      };
      const holder = one(p?.holder ?? null);
      return { holder, voice: p && p.voice === p.holder ? holder : one(p?.voice ?? null) };
    },
  };
  return api;
}
