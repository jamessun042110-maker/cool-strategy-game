/** One campaign without a screen. Whoever wants to know something about it looks on after every act. */
import type { Act, Fact, FactId, Int, Kernel, Minute, Played, Setup, State, View } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import type { Player } from './player.ts';

export const DAY = 1440, YEAR = 360 * DAY;
export const leaderOf = (s: State) => s.slices.court.leader;
export const isOver = (s: State): boolean => s.slices.chronicle.end !== null;

/** A world is a seed and a setup. The same two give the same world to everybody who plays in it. */
export interface World { seed: Int; setup: Setup }
export const world = (seed: Int, more: Partial<Setup> = {}): World => ({ seed, setup: { first: false, lastNight: [], rivals: 0, ...more } });

/** What can be looked at after the deal and after every act. `made` is everything that happened anywhere in that time, whether the leader knows it or not. */
export interface Moment {
  k: Kernel;
  s: State;
  /** Counted from 1. 0 is the deal. */
  nth: Int;
  /** What the leader saw when choosing, and when that was. Null after the deal and once the reign is over. */
  v: View | null;
  before: Minute;
  played: Played | null;
  made: Fact[];
}
export interface Plan {
  world: World;
  who: Player;
  /** It ends after so many days, or with the reign. */
  days?: Int;
  /** So many years more once the leader is gone. */
  after?: Int;
  /** Goes on from here. The state is used up. */
  from?: Omit<Reign, 'world'>;
  each?: (m: Moment) => void;
  /** May look at the world before an act is done, and put another in its place. Only somebody who opens old copies can do that. */
  second?: (s: State, v: View, act: Act) => Act;
}
/** `at`: when each act was begun. */
export interface Reign { world: World; s: State; acts: Act[]; at: Minute[] }

/** One who does so much in one minute is going round in circles. */
const TOO_MANY = 500;

/** `play` uses up the state it is given, so only the last one is left, with the acts that lead to it. */
export function campaign(k: Kernel, plan: Plan): Reign {
  const { world: { seed, setup }, who, each } = plan, author = who.make(), dice = diceOf(seed ^ 0x20b07);
  let s = plan.from?.s ?? k.begin(seed, setup), seen = 0, still = 0;
  const acts: Act[] = [...(plan.from?.acts ?? [])], at: Minute[] = [...(plan.from?.at ?? [])];
  const look = (v: View | null, before: Minute, played: Played | null): void => {
    each?.({ k, s, nth: played ? acts.length : 0, v, before, played, made: since(s, seen) });
    seen = s.slices.time.seq;
  };
  const step = (act: Act, v: View | null): void => {
    const before = s.slices.time.now, played = k.play(s, act);
    s = played.state;
    acts.push(played.act);
    at.push(before);
    author.did?.(played.act);
    still = s.slices.time.now === before ? still + 1 : 0;
    if (still > TOO_MANY) throw new Error(`${who.id} did ${TOO_MANY} things on day ${Math.floor(before / DAY)}, and no time passed. The last was "${act.verb}".`);
    look(v, before, played);
  };
  if (plan.from) seen = s.slices.time.seq;
  look(null, s.slices.time.now, null);
  const last = plan.days === undefined ? Infinity : plan.days * DAY;
  while (!isOver(s) && s.slices.time.now < last) {
    const v = k.view(s, leaderOf(s));
    const act = author.choose(v, dice);
    step(plan.second ? plan.second(s, v, act) : act, v);
  }
  if (plan.after && isOver(s)) {
    const until = s.slices.time.now + plan.after * YEAR;
    // From one midwinter to the next, so that whoever looks on sees every year.
    while (s.slices.time.now < until) step(waiting(k.view(s, leaderOf(s)), Math.min(until, (Math.floor(s.slices.time.now / YEAR) + 1) * YEAR)), null);
  }
  return { world: plan.world, s, acts, at };
}
/** The world after the reign goes on by itself for as long as somebody watches. */
function waiting(v: View, until: Minute): Act {
  const f = v.can.find((x) => x.verb === 'wait' && !x.blocked);
  if (!f) throw new Error('A dead end: after the reign nobody can wait any more.');
  return { by: v.me.id, verb: 'wait', to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until };
}
/** The facts made since a number was the next one. The kernel numbers facts and the calendar together, so there are gaps. */
export function since(s: State, seq: Int): Fact[] {
  const list: Fact[] = [];
  for (let n = seq; n < s.slices.time.seq; n++) { const f = s.facts[`f:${n}` as FactId]; if (f) list.push(f); }
  return list;
}
