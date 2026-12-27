/**
 * What the two halves of Rivals share. `plan` holds what rulers believe, want and do. `league` holds leagues and what follows a death.
 * index.ts asks the league first and the plan second, so whoever is dead has an heir by the time somebody plans.
 */
import type { Casting, Ctx, Due, Fact, Goal, Heard, Int, Json, Minute, Outcome, PersonId, PlaceId, Power, PowerId, Sentence, Setup, Slices } from '@holds/contracts';

export type C = Ctx<'rivals'>;
export type Out = Outcome<'rivals'>;
export interface Half {
  begin?(setup: Setup, c: C, cast: Casting[]): Out;
  /** Only the dues of this half: "league.", "heir." and "claim." are the league's, all others the plan's. */
  due?(d: Due, c: C): Out;
  hear?(f: Fact, c: C): Out;
  news?(who: PersonId, h: Heard, c: C): Out;
}

export const DAY = 1440, MONTH = 30 * DAY, SEASON = 90 * DAY, YEAR = 360 * DAY;
export const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
/** Lays answers together. A cause that names another fact of its own answer by number is moved along with it. */
export function join(c: C, parts: readonly (Out | undefined)[]): Out {
  const out = nothing(c);
  for (const p of parts) {
    if (!p) continue;
    const before = out.facts.length;
    out.facts.push(...p.facts.map((f) => ({ ...f, cause: f.cause.map((x) => (typeof x === 'number' ? x + before : x)) })));
    out.dues.push(...p.dues);
    out.acts.push(...p.acts);
    if (p.cast) (out.cast ??= []).push(...p.cast);
  }
  return out;
}
export const base = (at: PlaceId): PlaceId => { const cut = at.indexOf('/'); return cut < 0 ? at : (at.slice(0, cut) as PlaceId); };
export const byId = (a: { id: string }, b: { id: string }): Int => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const due = (what: string, at: Minute, data: Json = null): Due => ({ at, to: 'rivals', what, data });
export const goal = (that: Goal['that'], who: Goal['who'], what: Goal['what']): Goal => ({ that, who, what });
export const sentence = (x: Pick<Sentence, 'aim'> & Partial<Sentence>): Sentence =>
  ({ about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...x });

/** The power somebody heads. Asked for every piece of news anybody gets, so it stops at the first. */
export function headed(powers: Readonly<Record<PowerId, Power>>, who: PersonId): Power | null {
  for (const id in powers) if (powers[id as PowerId]!.head === who) return powers[id as PowerId]!;
  return null;
}
/** Makes a ruler think again as soon as they may. Turns stay twenty days apart, whoever asks. */
export const turnNow = (at: Minute, who: PowerId): Due => due('turn.now', at, who);

/** What a ruler keeps between two turns, beside `beliefs` and `plans`. */
export interface Mood {
  /** Whose mind it is. An heir begins afresh. */
  head: PersonId;
  /** When they sat down to think within the last year, the newest last. */
  turns: Minute[];
  /** When they last overruled their council. */
  overruled: Minute | null;
  /** What was agreed and has not happened yet, or is being carried. */
  begun: Begun | null;
  /** The number of an errand nobody has come back from yet does not matter: this is when somebody was last sent out to look. */
  scouted: Minute | null;
}
export interface Begun {
  kind: string;
  carrier: PersonId;
  agreed: Minute;
  /** The day of the blow. Null once it has fallen, and then only the answer is awaited. */
  on: Minute | null;
  /** What the council was shown, as a fact, and the news the plan rests on. */
  rests: Fact['id'][];
}
/** Keel has been asked for these two fields. Until they are in the contract, this is where they are spelled out. */
export type Mine = Slices['rivals'] & { moods?: Partial<Record<PowerId, Mood>>; level?: Setup['rivals'] };
