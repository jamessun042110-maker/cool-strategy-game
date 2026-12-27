/** Small things every stand-in needs. */
import type { Act, Ctx, Form, Goal, Json, Line, Minute, Outcome, PersonId, PlaceId, Power, PowerId, Sentence, SliceName, State } from '@holds/contracts';

export const DAY = 1440, MONTH = 30 * DAY, YEAR = 360 * DAY;
export type S = Readonly<State>;
export const nothing = <K extends SliceName>(c: Ctx<K>): Outcome<K> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
export const base = (at: PlaceId): PlaceId => (at.includes('/') ? (at.slice(0, at.indexOf('/')) as PlaceId) : at);
/** Where somebody is. Null on the road. */
export const placeOf = (who: PersonId, s: S): PlaceId | null => {
  const at = s.slices.time.bodies[who]?.at ?? s.slices.court.people[who]?.home;
  return typeof at === 'string' ? base(at) : null;
};
export const present = (at: PlaceId, s: S): PersonId[] =>
  (Object.keys(s.slices.time.bodies) as PersonId[]).filter((who) => placeOf(who, s) === base(at) && s.slices.court.people[who]?.dead === null);
export const powerOf = (who: PersonId, s: S): Power | null => Object.values(s.slices.rivals.powers).find((w) => w.head === who) ?? null;
/** The power somebody belongs to: the one they head, or the one their home answers to. */
export const under = (who: PersonId, s: S): PowerId | null => powerOf(who, s)?.id ?? s.slices.land.places[base(s.slices.court.people[who]?.home ?? 'l:')]?.answersTo ?? null;
export const seatOf = (who: PersonId, s: S): PlaceId => powerOf(who, s)?.seat ?? s.slices.court.people[who]?.home ?? 'l:nowhere';
/** Named people with a place, a band or a power of their own. The others are the leader's household. */
export const act = (a: Pick<Act, 'by' | 'verb' | 'at'> & Partial<Act>): Act =>
  ({ to: [], venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...a });
export const say = (x: Pick<Sentence, 'aim'> & Partial<Sentence>): Sentence =>
  ({ about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...x });
export const form = (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>): Form => ({ to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], ...f });
export const goal = (that: Goal['that'], who: Goal['who'], what: Goal['what'], n?: number): Goal => ({ that, who, what, ...(n === undefined ? {} : { n }) });
/** Every line of a stand-in is its own key. */
export const line = <K extends SliceName>(c: Ctx<K>, key: string, more: Partial<Line> = {}): Line => {
  const at = more.at ?? c.s.slices.time.now, who = more.who ?? null, fact = more.fact ?? null;
  return { who, key, fact, at, ...more, text: c.ask.voice.text({ at, who, key, slots: {}, fact, because: null }, c.s) };
};
export const due = <K extends SliceName>(to: K, what: string, at: Minute, data: Json = null, a?: Act) => ({ to, what, at, data, ...(a ? { act: a } : {}) });
/** "two-ovens" is called Two Ovens. */
export const title = (id: string): string => id.split('-').map((w) => w.slice(0, 1).toUpperCase() + w.slice(1)).join(' ');
export const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : 1);
