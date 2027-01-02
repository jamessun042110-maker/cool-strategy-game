/** The kinds of facts this half makes, the numbers it goes by, and small questions about who knows what. */
import type { Fact, FactId, FactKind, Int, LineKey, Minute, NewFact, PersonId, PlaceId, Power, PowerId, Reason, ReasonKind, Ref, Verb, View, VowId } from '@holds/contracts';
import type { Act, Form } from '@holds/contracts';
import { base, DAY, headed, sentence, YEAR, type C } from '../half.ts';

/** Keel has been asked for these rows. Until they are in the contract, this is the only place that knows them. */
export interface Rows {
  /** `by` called it together, `who` are those who joined, `leads` commands. */
  'league.made': { against: PowerId; vows: VowId[]; leads: PersonId; until: Minute };
  'league.ended': { league: FactId; how: Ended };
  'ruler.named': { of: PowerId; after: PersonId | null; custom: LineKey };
  /** `places`: the ones custom gives them, where a realm is divided. */
  'claim.made': { of: PowerId; as: PowerId; places?: PlaceId[] };
}
export type Ended = 'aim-met' | 'date' | 'leader-gone' | 'idle' | 'split';
export type Known = Pick<Fact, 'id' | 'at' | 'by' | 'who' | 'cause' | 'act'>;
type Kind = keyof Rows;
export const made = <K extends Kind>(kind: K, data: Rows[K], more: Pick<NewFact<K>, 'at' | 'where' | 'by' | 'who' | 'cause' | 'seenBy'> & Partial<Pick<NewFact<K>, 'act' | 'because'>>): NewFact<K> =>
  ({ act: null, charges: [], ...more, kind, data }) as unknown as NewFact<K>;
/** What such a fact holds, or null if it is another. */
export const row = <K extends Kind>(f: Fact | undefined, kind: K): Rows[K] | null => (f?.kind === kind ? (f.data as unknown as Rows[K]) : null);

export const NUMBERS = {
  /** From this sum on another ruler is a threat. */
  threat: 7,
  /** Men count if they can be here within so many days on foot. */
  reachDays: 6,
  /** One man of so many households goes when he is called. */
  levy: 3,
  /** Rulers unseated are remembered for so many years. */
  unseatedYears: 5,
  /** Four at most are asked, and nobody whose seat is further off than this. */
  asked: 4, askedDays: 12,
  /** Whoever has not answered may be asked again after so many days. */
  waitsDays: 40,
  /** The convener waits so long for the others after the first has said yes. */
  gatherDays: 10,
  /** So long a league lasts if nobody named a day. */
  lastsDays: 360,
  /** So many days without a march, not counting winter, and it is over. */
  idleDays: 60,
  /** What was promised out of the prize has to be handed over within so many days. */
  sharesDays: 60,
  /** After so long everybody has heard what the whole country talks about. */
  commonDays: 120,
  /** To be one's own master weighs so much against answering to somebody, always. */
  ownRule: 2,
  /** Whoever a ruler answers to counts as help if his men are there within so many days on foot. */
  helpDays: 3,
  /** A headman writes to rulers whose seat a rider reaches within so many days, and to so many in a year. */
  lettersDays: 4, letters: 2,
  /** So long he waits for an answer before he writes to the next one, and so long for a good morning once somebody has said yes. */
  silenceDays: 20, morningDays: 90,
  /** Nobody keeps still for less silver than this. */
  leastPaid: 10,
  /** Whoever has said yes to answering to somebody tries so long to do it. */
  yieldsDays: 60,
} as const;

/** The answers that are a yes. */
export const YES: readonly string[] = ['as-you-would', 'own-way', 'usual'];

/** Facts that name something, the newest first, back to a minute. */
export function* lately(c: Pick<C, 's'>, ref: Ref, since: Minute): Generator<Fact> {
  const list = c.s.about[ref] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = c.s.facts[list[i]!];
    if (!f) continue;
    if (f.at < since) return;
    yield f;
  }
}
const COMMON: readonly FactKind[] = ['place.left', 'place.joined', 'place.burned', 'raid.done', 'field.won', 'field.lost', 'person.died', 'vow.broken', 'league.made', 'league.ended', 'ruler.named', 'claim.made'];
/** Between two people who may be days apart. The other one learns of these when a rider comes, like everybody else. */
const RIDES: readonly FactKind[] = ['vow.made', 'vow.broken', 'vow.kept', 'vow.released', 'answered', 'league.made', 'league.ended'];
/** The fact as somebody knows it. What they were told may differ from what was done. Null if they have heard nothing. */
export function asKnown(c: Pick<C, 's' | 'ask'>, who: PersonId, f: Fact): Fact | null {
  if (f.seenBy.includes(who) || (RIDES.includes(f.kind) ? f.by === who && f.kind !== 'vow.made' : f.by === who || f.who.includes(who))) return f;
  const heard = c.ask.court.knows(who, f.id, c.s);
  if (heard !== null && heard.how !== 'guessed') return heard.as === null ? f : ({ ...f, data: heard.as } as Fact);
  return COMMON.includes(f.kind) && f.at < c.s.slices.time.now - NUMBERS.commonDays * DAY ? f : null;
}
/** A place has another ruler. Land says `place.left` if somebody lost it, and then `place.joined`, which counts only where nobody did. */
export const turned = (f: Fact | null | undefined): { from: PowerId | null; to: PowerId | null } | null => (f?.kind === 'place.left' || (f?.kind === 'place.joined' && f.data.from === null) ? f.data : null);
export const knows = (c: Pick<C, 's' | 'ask'>, who: PersonId, f: Fact): boolean => asKnown(c, who, f) !== null;

export const powerOf = (c: Pick<C, 's'>, who: PersonId): Power | null => headed(c.s.slices.rivals.powers, who);
export const alive = (c: Pick<C, 's'>, who: PersonId | null): boolean => who !== null && c.s.slices.court.people[who]?.dead === null && c.s.slices.war.taken[who] === undefined;
/** Heads a power that still has land. The player rules as long as they head one. */
export const rules = (c: Pick<C, 's'>, who: PersonId): boolean => {
  const w = alive(c, who) ? powerOf(c, who) : null;
  return w !== null && (who === c.s.slices.court.leader || Object.values(c.s.slices.land.places).some((p) => p.answersTo === w.id));
};
export const days = (c: C, from: PlaceId, to: PlaceId): Int => {
  const way = c.ask.land.travel(from, to, 'foot', c.s.slices.time.now, c.s);
  return way ? Math.floor(way.minutes / DAY) : 999;
};
export const present = (c: C, at: PlaceId): PersonId[] => {
  const { bodies } = c.s.slices.time, found: PersonId[] = [];
  for (const who in bodies) { const here = bodies[who as PersonId]!.at; if (typeof here === 'string' && base(here) === base(at) && alive(c, who as PersonId)) found.push(who as PersonId); }
  return found;
};
export const because = (kind: ReasonKind, weight: Int, fact: FactId | null = null): Reason => ({ kind, weight, fact, fn: null, line: `because.${kind}` });

/** The first form that would let them do this, or none. The kernel looks again, so this only spares everybody a letter that cannot go. */
export function may(v: View, verb: Verb, venue: Act['venue'], to: PersonId, about: Ref | null, fits: (f: Form) => boolean = () => true): Form | null {
  return v.can.find((f) => f.verb === verb && f.venue === venue && !f.blocked && f.to.includes(to) && (about === null || f.about.includes(about)) && fits(f)) ?? null;
}
/** A no to somebody's face, or else by letter, with the first reason that can be named in it. Null if neither is possible today. */
export function refusal(v: View, who: PersonId, to: PersonId, about: Ref, cause: FactId[]): Act | null {
  for (const venue of ['table', 'letter'] as const) {
    for (const why of [...cause, null]) {
      const f = may(v, 'refuse', venue, to, about, (x) => (why ? x.aims.includes('promise') && x.parts.includes('why') && !!x.goals?.why?.includes(why) : x.aims.length === 0));
      if (f) return { by: who, verb: 'refuse', to: [to], venue, at: f.at, before: [], about, say: why ? sentence({ aim: 'promise', why }) : null, give: [], want: [], until: null, cause };
    }
  }
  return null;
}
/** Days between two minutes on which an army could have marched. Winter is no time for one. */
export function openDays(from: Minute, to: Minute): Int {
  let n = 0;
  for (let at = from; at < to; at += DAY) if (((at % YEAR) + YEAR) % YEAR < 270 * DAY) n++;
  return n;
}
