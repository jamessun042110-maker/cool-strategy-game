/**
 * What an act costs, for everybody: the table of time-and-trouble.md, section 3. `begin` pays by it, and the same numbers stand in every form.
 * Null means that this cannot be done here at all.
 */
import type { Act, Aim, Form, Int, Minute, PersonId, PlaceId, Services, Skill, Venue, Verb, Whereabouts } from '@holds/contracts';
import { BREATH, DAWN, FIELD_BREATH, isNight, morning, watchEnd, WATCH, WEEK } from './calendar.ts';
import { base, FIELD_VERBS, homeOf, inField, isBriefing, leaderOf, LOOKS, meetingOf, presses, pressing, type Pressing, type S } from './look.ts';

export type Pace = 'foot' | 'rider' | 'cart';
export interface Asked {
  who: PersonId;
  verb: Verb;
  venue: Venue;
  at: PlaceId;
  to: readonly PersonId[];
  /** How many of `to` one act names. */
  many: Int;
  about: Act['about'][];
  aims: readonly Aim[];
  bands: number;
  carries: boolean;
  /** With why, "do not" or "if". */
  briefing: boolean;
  /** More than one thing given or asked for. */
  bundle: boolean;
}

export const askedBy = (a: Act): Asked => ({
  who: a.by, verb: a.verb, venue: a.venue, at: a.at, to: a.to, many: a.to.length, about: [a.about, a.say?.about ?? null], aims: a.say ? [a.say.aim] : [],
  bands: a.say?.means.bands.length ?? 0, carries: (a.say?.means.stock.grain ?? 0) > 0,
  briefing: isBriefing(a), bundle: a.give.length > 1 || a.want.length > 1,
});
export const askedIn = (who: PersonId, f: Form, briefing: boolean): Asked => ({
  who, verb: f.verb, venue: f.venue, at: f.at, to: f.to, many: f.to.length === 0 ? 0 : (f.upTo ?? 1), about: f.about, aims: f.aims,
  bands: f.verb === 'go' ? (f.means?.bands.length ?? 0) : 0, carries: false, briefing, bundle: false,
});

export const paceOf = (q: Asked): Pace => (q.carries ? 'cart' : q.bands > 0 ? 'foot' : 'rider');
/** Up to 480 minutes somebody rides through the night. A longer journey has sleep in it and ends between 06:00 and 22:00. */
export const arrival = (began: Minute, due: Minute): Minute => (due - began > 480 && isNight(due) ? morning(due) : due);
export function journey(from: Whereabouts, q: Asked, now: Minute, ask: Services, s: S): Minute | null {
  const way = ask.land.travel(from, base(q.at), paceOf(q), now, s);
  return way && arrival(now, now + way.minutes) - now;
}

/** In quiet times, at the leader's own seat, an act of a watch takes a week. Not if something waits for it, and nowhere else. */
const takesWeek = (q: Asked, s: S, press: () => Pressing): boolean =>
  q.who === leaderOf(s) && s.slices.time.gear === 'run' && base(q.at) === homeOf(q.who, s) && !pressed(q, press());
const pressed = (q: Asked, press: Pressing): boolean => presses(q.to, q.about.filter((x) => x !== null), q.at, q.verb, press);
/** Nobody has two weeks in one. This is the day from which there is another. */
export const spentUntil = (q: Asked, now: Minute, s: S, press = pressing(s)): Minute | null =>
  s.slices.time.evening > now && takesWeek(q, s, press) ? s.slices.time.evening : null;

export const needsWalk = (q: Asked, from: Whereabouts): boolean => q.venue !== 'letter' && q.verb !== 'wait' && (typeof from !== 'string' || base(from) !== base(q.at));

/** `week`: it is done at once, and the seven days belong to the post. `evening`: the one evening in seven days that is the leader's own. */
export interface Price { minutes: Minute; takesWatch: boolean; week?: true; evening?: true }
const free: Price = { minutes: 0, takesWatch: false }, breath: Price = { minutes: BREATH, takesWatch: false };

/** The whole price: the way there and what is done there. */
export function price(q: Asked, now: Minute, ask: Services, s: S, press = pressing(s)): Price | null {
  const from = s.slices.time.bodies[q.who]?.at;
  if (from === undefined) return null;
  if (!needsWalk(q, from)) return priceHere(q, now, ask, s, press);
  if (meetingOf(q.who, s)) return null;
  const way = journey(from, q, now, ask, s);
  const there = way === null ? null : priceHere(q, now + way, ask, s, press);
  return way === null || !there ? null : { ...there, minutes: way + there.minutes };
}

/** The price once somebody is there. */
export function priceHere(q: Asked, now: Minute, ask: Services, s: S, press = pressing(s)): Price | null {
  const meeting = meetingOf(q.who, s), leader = q.who === leaderOf(s);
  const aWatch = (): Price => {
    const week = takesWeek(q, s, press);
    const evening = leader && q.verb === 'see' && !meeting && q.to.length > 0 && s.slices.time.evening <= now && !pressed(q, press());
    return { minutes: week ? WEEK : watchEnd(now) - now, takesWatch: true, ...(week ? { week } : {}), ...(evening ? { evening } : {}) };
  };
  if (FIELD_VERBS.includes(q.verb) || (q.verb === 'yield' && inField(q.who, s))) return inField(q.who, s) ? { minutes: FIELD_BREATH, takesWatch: false } : null;

  if (q.venue === 'letter') {
    if (['go', 'see', 'show', 'swear', 'seat'].includes(q.verb)) return null;
    return (q.verb === 'order' && q.briefing) || (q.verb === 'offer' && q.bundle) ? aWatch() : free;
  }
  switch (q.verb) {
    case 'go':
      if (meeting) return null;
      if (q.aims.length === 0) return free;
      return leader && q.aims.every((x) => LOOKS.includes(x)) ? aWatch() : { minutes: work(q, now, ask, s), takesWatch: false };
    case 'wait': case 'seat': return free;
    case 'see': return meeting ? (q.to.length > 0 ? breath : null) : aWatch();
    case 'ask': case 'name': case 'show': return breath;
    case 'order':
      if (q.briefing) return meeting?.opened && q.many <= 1 ? breath : aWatch();
      return meeting ? breath : free;
    case 'tell': case 'promise': case 'threaten': case 'refuse': case 'appoint': case 'dismiss': return meeting ? breath : free;
    case 'offer': case 'yield': return meeting || !leader ? breath : null;
    case 'swear': case 'judge': return meeting && q.venue !== 'hall' ? breath : aWatch();
    case 'share': return aWatch();
    case 'call': return meeting ? breath : aWatch();
    default: return null;
  }
}

/** How long the work itself takes, the skill that shortens it, and nothing about what comes of it. */
const WORK: Partial<Record<Aim, [Minute, Skill]>> = {
  'find-out': [WATCH, 'scout'], count: [WATCH, 'count'], open: [60, 'command'], hold: [60, 'command'], guard: [60, 'command'],
  feed: [120, 'trade'], spend: [120, 'trade'], collect: [120, 'trade'], build: [WATCH, 'build'],
  settle: [WATCH, 'speak'], 'win-over': [WATCH, 'speak'], marry: [WATCH, 'speak'], promise: [WATCH, 'speak'], govern: [WATCH, 'judge'],
};
export function work(q: Asked, now: Minute, ask: Services, s: S, beside: PersonId | null = null): Minute {
  const row = q.aims[0] === undefined ? undefined : WORK[q.aims[0]];
  if (!row) return 0;
  const [usual, skill] = row, can = s.slices.court.people[q.who]?.skill[skill] ?? 2;
  let minutes = can <= 1 ? usual * 2 : can >= 4 ? Math.floor(usual / 2) : usual;
  if (beside) minutes = Math.floor((minutes * ask.mind.pace(q.who, beside, s)) / 100);
  // What somebody is sent to do inside the town in the first watch of the first night is over by 02:00, whatever their skill.
  return now < DAWN - WATCH ? Math.min(minutes, DAWN - WATCH - now) : minutes;
}
