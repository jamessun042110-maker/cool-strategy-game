/** Small questions about the state that the clock, the prices and the forms ask. Nothing in here decides or changes anything. */
import type { Act, Aim, Body, Demand, Meeting, Minute, PersonId, PlaceId, Power, Ref, State } from '@holds/contracts';
import { DAY } from './calendar.ts';

export type S = Readonly<State>;
/** "l:two-ovens/gate" lies in "l:two-ovens". */
export const base = (at: PlaceId): PlaceId => {
  const cut = at.indexOf('/');
  return cut < 0 ? at : (at.slice(0, cut) as PlaceId);
};
export const leaderOf = (s: S): PersonId => s.slices.court.leader;
export const alive = (who: PersonId, s: S): boolean => s.slices.court.people[who]?.dead === null;
export const headOf = (who: PersonId, s: S): Power | null => {
  const powers = s.slices.rivals.powers;
  for (const id in powers) if (powers[id as Power['id']]!.head === who) return powers[id as Power['id']]!;
  return null;
};
export const bodyOf = (who: PersonId, s: S): Body | undefined => s.slices.time.bodies[who];
/** The place somebody is in, or null on the road. */
export const placeOf = (who: PersonId, s: S): PlaceId | null => {
  const at = bodyOf(who, s)?.at;
  return typeof at === 'string' ? base(at) : null;
};
export const thereIn = (at: PlaceId, s: S): PersonId[] => {
  const here = base(at), { bodies } = s.slices.time, found: PersonId[] = [];
  for (const who in bodies) if (placeOf(who as PersonId, s) === here && alive(who as PersonId, s)) found.push(who as PersonId);
  return found;
};

/** Only the leader has meetings. */
export const meetingOf = (who: PersonId, s: S): Meeting | null => (who === leaderOf(s) ? s.slices.affairs.meeting : null);
export const isHeld = (d: Demand, s: S): boolean => s.slices.affairs.held.some((h) => h.news === d.id);
/** What waits for the leader, as far as the leader knows. */
export const openDemands = (s: S): Demand[] => s.slices.affairs.demands.filter((d) => d.state === 'open' && !isHeld(d, s));
export const isOver = (s: S): boolean => s.slices.chronicle.end !== null;

/** Whoever is held by somebody can still speak, write and wait. */
const WORDS: readonly Act['verb'][] = ['ask', 'tell', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'yield', 'wait'];
export const mayWhenTaken = (verb: Act['verb']): boolean => WORDS.includes(verb);

export const LOOKS: readonly Aim[] = ['find-out', 'count'];
export const FIELD_VERBS: readonly Act['verb'][] = ['stand', 'ride', 'send-rider', 'loose', 'shout', 'break-off'];
export const inField = (who: PersonId, s: S): boolean => s.slices.war.field?.standards.some((x) => x.who === who) ?? false;

/** Why, "do not" and "if" have to be explained. That takes longer than a line said in passing. */
export const isBriefing = (a: Act): boolean => a.say !== null && (a.say.why !== null || a.say.doNot !== null || a.say.ifThen !== null);

/** Whether it answers something that waits, or keeps a word that has a date. Then it never costs a week. */
export function presses(to: readonly PersonId[], about: readonly Ref[], at: PlaceId, verb: Act['verb'], s: S): boolean {
  if (openDemands(s).some((d) => (d.at === at && at.includes('/')) || about.includes(d.id) || about.includes(d.about) || (d.who !== null && to.includes(d.who)))) return true;
  if (verb === 'see' || verb === 'go') return false;
  const { vows } = s.slices.court, me = leaderOf(s);
  for (const id in vows) {
    const v = vows[id as keyof typeof vows]!;
    if (v.state !== 'open' || v.due === null || v.by !== me) continue;
    if ((v.words.about !== null && about.includes(v.words.about)) || v.to.some((x) => to.includes(x))) return true;
  }
  return false;
}
export const isToday = (at: Minute, now: Minute): boolean => Math.floor(at / DAY) === Math.floor(now / DAY);
