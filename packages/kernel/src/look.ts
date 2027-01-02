/** Small questions about the state that the clock, the prices and the forms ask. Nothing in here decides or changes anything. */
import type { Act, Aim, Body, Demand, FactId, Goal, Meeting, Minute, PersonId, PlaceId, Power, Ref, State } from '@holds/contracts';
import { OPENS } from './calendar.ts';

export type S = Readonly<State>;
/** "l:two-ovens/gate" lies in "l:two-ovens". */
export const base = (at: PlaceId): PlaceId => {
  const cut = at.indexOf('/');
  return cut < 0 ? at : (at.slice(0, cut) as PlaceId);
};
/** The minute in which the reign opened. */
export const openedAt = (s: S): Minute => s.slices.time.opened ?? OPENS;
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
export const openDemands = (s: S): Demand[] => s.slices.affairs.demands.filter((d) => d.state === 'open' && d.told !== null && !isHeld(d, s));
export const isOver = (s: S): boolean => s.slices.chronicle.end !== null;

/** Whoever is held by somebody can still speak, write and wait. */
const WORDS: readonly Act['verb'][] = ['ask', 'tell', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'yield', 'wait'];
export const mayWhenTaken = (verb: Act['verb']): boolean => WORDS.includes(verb);

export const LOOKS: readonly Aim[] = ['find-out', 'count'];
export const FIELD_VERBS: readonly Act['verb'][] = ['stand', 'ride', 'send-rider', 'loose', 'shout', 'break-off'];
export const inField = (who: PersonId, s: S): boolean => s.slices.war.field?.standards.some((x) => x.who === who) ?? false;
/** Their standard is in a field, and the next breath of the day is on the calendar. On the evening before there is none yet. */
export const inBattle = (who: PersonId, s: S): boolean => inField(who, s) && s.slices.time.queue.some((x) => 'due' in x.what && x.what.due.what === 'field.breath');

/** Somebody asked this of them and wants something. Yes and no to it cost nothing. */
export const isQuestion = (x: Ref, who: PersonId, s: S): boolean => {
  const f = x.startsWith('f:') ? s.facts[x as FactId] : undefined;
  return f?.kind === 'asked' && f.act !== null && f.act.want.length > 0 && f.act.to.includes(who);
};
/** Why, "do not" and "if" have to be explained. That takes longer than a line said in passing. */
export const isBriefing = (a: Act): boolean => a.say !== null && (a.say.why !== null || a.say.doNot !== null || a.say.ifThen !== null);

/** Where the leader's post is. Only there does an act of a watch take a week. */
export const homeOf = (who: PersonId, s: S): PlaceId | null => headOf(who, s)?.seat ?? s.slices.court.people[who]?.home ?? null;

/**
 * What waits for the leader, and what the leader gave a dated word for because somebody asked. An act about one of these never costs a week and is
 * never blocked. `heard`: demands whose people the leader has met, and which can still be answered. `owed`: what was promised in such a word.
 */
export interface Pressing { about: Set<Ref>; people: Set<PersonId>; spots: Set<PlaceId>; looks: Set<PlaceId>; heard: Set<Ref>; kept: Set<Ref>; toWhom: Set<PersonId>; owed: Goal[] }
/** Whoever says one of these has done nothing yet that could be looked at. */
const UNDONE: readonly Act['verb'][] = ['ask', 'offer', 'tell', 'show', 'promise', 'swear', 'threaten', 'see', 'name', 'wait'];
/** Worked out once for a whole View, and only if somebody asks. */
export function pressing(s: S): () => Pressing {
  let found: Pressing | null = null;
  return () => {
    if (found) return found;
    found = { about: new Set(), people: new Set(), spots: new Set(), looks: new Set(), heard: new Set(), kept: new Set(), toWhom: new Set(), owed: [] };
    const { now } = s.slices.time, { vows } = s.slices.court, me = leaderOf(s);
    for (const d of openDemands(s)) {
      found.about.add(d.id).add(d.about);
      if (d.who !== null) found.people.add(d.who);
      if (d.at !== null && d.at.includes('/')) found.spots.add(d.at);
      // Whoever has come to ask wants an answer. Anything else can be looked into, in the very place.
      const act = s.facts[d.id]?.act;
      if (d.at !== null && (!act || !UNDONE.includes(act.verb))) found.looks.add(base(d.at));
    }
    for (const d of s.slices.affairs.demands) if (d.state === 'went' && d.closes > now) { found.heard.add(d.id).add(d.about); if (d.who !== null) found.heard.add(d.who); }
    for (const id in vows) {
      const v = vows[id as keyof typeof vows]!;
      if (v.state !== 'open' || v.due === null || v.by !== me || v.asked === undefined) continue;
      // A visit that was all they were promised is a visit like any other.
      if (v.words.give.length > 0 && v.words.give.every((g) => g.that === 'comes')) continue;
      if (v.words.about !== null) found.kept.add(v.words.about);
      for (const p of v.to) found.toWhom.add(p);
      found.owed.push(...v.words.give);
    }
    return found;
  };
}
/** Whether it answers something that waits, or keeps a word that has a date and was asked for. */
export function presses(to: readonly PersonId[], about: readonly Ref[], at: PlaceId, verb: Act['verb'], now: Pressing, give: readonly Goal[] = []): boolean {
  if (now.spots.has(at) || about.some((x) => now.about.has(x) || now.kept.has(x)) || to.some((x) => now.people.has(x))) return true;
  if (verb === 'go' && now.looks.has(base(at))) return true;
  // To see somebody again whom you have met is a visit. What you then do for them is the answer.
  if (verb === 'see') return to.some((x) => now.toWhom.has(x));
  if (about.some((x) => now.heard.has(x)) || to.some((x) => now.heard.has(x))) return true;
  // Giving what was promised keeps the word. Something else for the same person does not.
  return verb === 'share' && give.length > 0 && give.every((g) => now.owed.some((o) => o.that === g.that && o.who === g.who && o.what === g.what));
}
