/**
 * What an act costs, for everybody: the table of time-and-trouble.md, section 3. `begin` pays by it, and the same numbers stand in every form.
 * Null means that this cannot be done here at all.
 */
import type { Act, Aim, Form, Goal, Int, Minute, PersonId, PlaceId, Services, Skill, Underway, Venue, Verb, Whereabouts } from '@holds/contracts';
import { BREATH, FIELD_BREATH, firstMorning, isNight, morning, watchEnd, WATCH, WEEK } from './calendar.ts';
import { base, FIELD_VERBS, homeOf, inBattle, inField, isBriefing, isQuestion, leaderOf, LOOKS, meetingOf, openedAt, presses, pressing, type Pressing, type S } from './look.ts';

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
  give: readonly Goal[];
}

export const askedBy = (a: Act): Asked => ({
  who: a.by, verb: a.verb, venue: a.venue, at: a.at, to: a.to, many: a.to.length, about: [a.about, a.say?.about ?? null], aims: a.say ? [a.say.aim] : [],
  bands: a.say?.means.bands.length ?? 0, carries: (a.say?.means.stock.grain ?? 0) > 0,
  briefing: isBriefing(a), bundle: a.give.length > 1 || a.want.length > 1, give: a.give,
});
/** Bread for whoever marches goes by cart, and carts are slow. */
export const hasCarts = (f: Form): boolean => f.verb === 'go' && (f.means?.stock.grain ?? 0) > 0;
/** `full`: with everything that makes it a briefing or a bundle, or with carts. */
export const askedIn = (who: PersonId, f: Form, full: boolean): Asked => ({
  who, verb: f.verb, venue: f.venue, at: f.at, to: f.to, many: f.to.length === 0 ? 0 : (f.upTo ?? 1), about: f.about, aims: f.aims,
  bands: f.verb === 'go' ? (f.means?.bands.length ?? 0) : 0, carries: full && hasCarts(f), briefing: full, bundle: full, give: f.goals?.give ?? [],
});

export const paceOf = (q: Asked): Pace => (q.carries ? 'cart' : q.bands > 0 ? 'foot' : 'rider');
/** Up to 480 minutes somebody rides through the night. A longer journey has sleep in it and ends between 06:00 and 22:00. */
export const arrival = (began: Minute, due: Minute): Minute => (due - began > 480 && isNight(due) ? morning(due) : due);
export function journey(from: Whereabouts, q: Asked, now: Minute, ask: Services, s: S): Minute | null {
  if (typeof from === 'string' && ask.war.shut?.(q.who, s)) return null;
  const way = ask.land.travel(from, base(q.at), paceOf(q), now, s);
  return way && arrival(now, now + way.minutes) - now;
}

/** In quiet times, at the leader's own seat, an act of a watch takes a week. Not if something waits for it, and nowhere else. */
const takesWeek = (q: Asked, s: S, press: () => Pressing): boolean =>
  q.who === leaderOf(s) && s.slices.time.gear === 'run' && base(q.at) === homeOf(q.who, s) && !pressed(q, press());
const pressed = (q: Asked, press: Pressing): boolean => presses(q.to, q.about.filter((x) => x !== null), q.at, q.verb, press, q.give);
/** Nobody has two weeks in one. This is the day from which there is another. */
export const spentUntil = (q: Asked, now: Minute, s: S, press = pressing(s)): Minute | null =>
  s.slices.time.evening > now && takesWeek(q, s, press) ? s.slices.time.evening : null;

export const needsWalk = (q: Asked, from: Whereabouts): boolean => q.venue !== 'letter' && q.verb !== 'wait' && (typeof from !== 'string' || base(from) !== base(q.at));

/** `week`: it is done at once, and the seven days belong to the post. `evening`: the one evening in seven days that is the leader's own. */
export interface Price { minutes: Minute; takesWatch: boolean; week?: true; evening?: true }
const COUNCIL: readonly Verb[] = ['shout', 'ride', 'break-off'];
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

/** The price for whoever has come a long way for it: what was settled when they set out, whatever the gear is by now. */
export function onArrival(q: Asked, now: Minute, ask: Services, s: S, was: Underway | null): Price | null {
  const there = priceHere(q, now, ask, s);
  if (!there?.takesWatch || q.who !== leaderOf(s)) return there;
  const evening = was?.evening && s.slices.time.evening <= now;
  return { minutes: was?.week ? WEEK : watchEnd(now) - now, takesWatch: true, ...(was?.week ? { week: true } : {}), ...(evening ? { evening } : {}) };
}

/** The price once somebody is there. */
export function priceHere(q: Asked, now: Minute, ask: Services, s: S, press = pressing(s)): Price | null {
  const meeting = meetingOf(q.who, s), leader = q.who === leaderOf(s);
  const aWatch = (): Price => {
    // Inside a visit of yours it is paid with the visit. What passes is what is left of that.
    if (meeting?.opened) return { minutes: s.slices.time.bodies[q.who]?.paused?.left ?? 0, takesWatch: true };
    const week = takesWeek(q, s, press);
    const evening = leader && q.verb === 'see' && !meeting && q.to.length > 0 && s.slices.time.evening <= now && !pressed(q, press());
    return { minutes: week ? WEEK : watchEnd(now) - now, takesWatch: true, ...(week ? { week } : {}), ...(evening ? { evening } : {}) };
  };
  if (FIELD_VERBS.includes(q.verb) || (q.verb === 'yield' && inField(q.who, s))) {
    if (!inField(q.who, s)) return null;
    // On the evening before, the council is free. To stand is to sit at the fires of that part until the watch is over.
    const evening = s.slices.war.field?.breath === 0 && !inBattle(q.who, s);
    if (evening && COUNCIL.includes(q.verb)) return free;
    return evening && q.verb === 'stand' ? { minutes: watchEnd(now) - now, takesWatch: true } : { minutes: FIELD_BREATH, takesWatch: false };
  }

  const about = q.about.filter((x) => x !== null);
  if ((q.verb === 'promise' || q.verb === 'refuse') && about.length > 0 && about.every((x) => isQuestion(x, q.who, s))) return free;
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
    // Whoever sits with the leader says what they want in the minute in which they say anything. Only the answer takes time.
    case 'ask': return !leader && s.slices.affairs.meeting?.who.includes(q.who) && q.to.includes(leaderOf(s)) ? free : breath;
    case 'name': case 'show': return breath;
    case 'order':
      if (q.briefing) return meeting?.opened && q.many <= 1 ? breath : aWatch();
      return meeting ? breath : free;
    case 'tell': case 'promise': case 'threaten': case 'refuse': case 'appoint': case 'dismiss': return meeting ? breath : free;
    // A leader who is held has no table, and still talks to whoever holds them.
    case 'offer': case 'yield': return meeting || !leader || s.slices.war.taken[q.who] ? breath : null;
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
/** One form has one price, so aims that take different work stand in different forms. */
export function byWork(aims: readonly Aim[]): Aim[][] {
  const groups = new Map<string, Aim[]>();
  for (const x of aims) { const key = String(WORK[x]); groups.set(key, [...(groups.get(key) ?? []), x]); }
  return [...groups.values()];
}
export function work(q: Asked, now: Minute, ask: Services, s: S, beside: PersonId | null = null): Minute {
  const row = q.aims[0] === undefined ? undefined : WORK[q.aims[0]];
  if (!row) return 0;
  const [usual, skill] = row, can = ask.mind.skill?.(q.who, skill, s) ?? s.slices.court.people[q.who]?.skill[skill] ?? 2;
  let minutes = can <= 1 ? usual * 2 : can >= 4 ? Math.floor(usual / 2) : usual;
  if (beside) minutes = Math.floor((minutes * ask.mind.pace(q.who, beside, s)) / 100);
  // What somebody is sent to do inside the town in the first watch of the first night is over by 02:00, whatever their skill.
  const late = firstMorning(openedAt(s)) - WATCH;
  return now < late ? Math.min(minutes, late - now) : minutes;
}
