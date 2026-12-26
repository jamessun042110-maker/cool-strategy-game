/**
 * The world of the proof: a real country in which one ruler has gathered some places over ten years.
 * Each holder and each voice has a mind, something they want, and some of them an old reason to follow.
 */
import type { Card, Dice, FactId, Goal, Int, NewFact, PersonId, Place, PlaceId, PowerId, State } from '@holds/contracts';
import { daysBetween, ways } from '../../src/ways.ts';
import { diceOf } from '../dice.ts';
import type { Weights } from '../mind.ts';
import { countryState, personOf, store } from '../state.ts';

export const DAY = 1440, MONTH = 43200, YEAR = 518400;
export const YOU: PowerId = 'w:you', LEADER: PersonId = 'p:you';

/** What the proof takes for granted. Tempo, Mind and Rivals confirm these or give others. */
export const GIVEN = {
  /** Of every ten people so many want nothing this ruler could give. */
  wantNothing: 3,
  /** One want in so many costs somebody else in the realm. */
  costsAnother: 4,
  /** Matters at home in a year. One in `absentHurts` of those that fall into an absence injures somebody. */
  mattersAYear: 27, absentHurts: 3,
  /** One holder, voice or holder of a post in so many dies each year. */
  diesOneIn: 40,
  /** Raids on the realm in a year, for sixteen places. */
  raidsAYear: 2,
  /** A rival cuts the commonest tie once in so many years. */
  cutEveryYears: 2,
  /** After so many of ten deaths of a ruler somebody claims the power. */
  claimedOfTen: 6,
  /** Fields won of a hundred, when the ruler looks for one. */
  fieldsWon: 60,
  /** Injuries healed of a hundred, when the ruler sits with the person for a watch. */
  healed: 60,
  /** What a thing somebody wants costs, in silver. */
  wantSilver: 15,
  /** What a field brings in. */
  fieldSilver: 300,
} as const;

export interface Realm {
  s: State;
  dice: Dice;
  /** The places that answered when it began. */
  had: PlaceId[];
  minds: Record<PersonId, Weights>;
}
type Rest = Partial<NewFact> & { kind: string };
export const fact = (f: Rest): NewFact => ({ at: 0, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f }) as unknown as NewFact;
export const both = (p: Place): PersonId[] => [...new Set([p.holder, p.voice])].filter((x): x is PersonId => x !== null);
export const goal = (that: Goal['that'], who: Goal['who'], what: Goal['what'] = null, n?: Int): Goal => ({ that, who, what, ...(n === undefined ? {} : { n }) });

/** A want this ruler can meet, or one that they cannot. */
export function cardOf(who: PersonId, at: PlaceId, dice: Dice): Card {
  const no = goal('dies', who), can = dice.int(1, 10, 'want', who) > GIVEN.wantNothing;
  const some = [goal('gets', at, 's:grain', 200), goal('gets', who, 's:silver', 15), goal('holds', who, at), goal('is-asked', who), goal('returns', who)];
  const want = can ? dice.pick(some, 'which', who) : goal('dies', LEADER);
  return { want, settlesFor: want, fear: no, line: no, protects: null } as unknown as Card;
}
/** Somebody new: a mind, a card and a place in the list of people. */
export function newPerson(r: { s: State; dice: Dice; minds: Realm['minds'] }, who: PersonId, at: PlaceId, table: readonly Weights[]): PersonId {
  const { s, dice } = r, i = dice.int(0, 999, 'person', who);
  s.slices.court.people[who] = personOf({ id: who, as: 'holder', at, people: s.slices.land.places[at]!.people }, i);
  s.slices.court.people[who].born = s.slices.time.now - dice.int(24, 50, 'age', who) * YEAR;
  r.minds[who] = dice.pick(table, 'mind', who);
  s.slices.mind.cards[who] = cardOf(who, at, dice);
  return who;
}

/** The ruler holds the places nearest to the start, and has done so for one to ten years. */
export function realm(seed: Int, size: Int, table: readonly Weights[]): Realm {
  const s = countryState(seed), dice = diceOf(seed ^ 0x51ed), minds: Realm['minds'] = {}, r = { s, dice, minds };
  const { places } = s.slices.land, { powers } = s.slices.rivals, w = ways(s.slices.land), start = powers[YOU]!.seat;
  const great = new Set(Object.values(powers).filter((p) => p.id !== YOU && Object.values(places).filter((q) => q.answersTo === p.id).length >= 8).map((p) => p.seat));
  const had = (Object.keys(places) as PlaceId[]).filter((id) => !great.has(id) && daysBetween(w, start, id) < 99)
    .sort((a, b) => daysBetween(w, start, a) - daysBetween(w, start, b) || (a < b ? -1 : 1)).slice(0, size);
  const old: NewFact[] = [], past = (years10: Int, f: Rest): void => void old.push(fact({ at: -Math.round((years10 * YEAR) / 10), ...f }));

  for (const who of Object.keys(s.slices.court.people) as PersonId[]) { minds[who] = dice.pick(table, 'mind', who); s.slices.mind.cards[who] = cardOf(who, s.slices.court.people[who]!.home, dice); }
  // Two fields won on the way, with the men of six places in ten. Then the ways in which each place came.
  const came = had.filter((id) => id !== start), men = came.filter((id) => dice.int(1, 10, 'men', id) <= 6);
  for (const n of [25, 14]) past(n, { kind: 'field.won', where: start, by: LEADER, who: men.flatMap((id) => both(places[id]!)), data: { of: YOU, over: null, men: [400, 400], lost: 30 }, seenBy: [LEADER] });
  for (const id of came) {
    const p = places[id]!, from = p.answersTo, lord = from && powers[from], since = dice.int(10, 90, 'since', id);
    if (lord && lord.seat === id) {
      // Half of the small rulers swore and kept their seat. The others went away, alive and free.
      if (dice.int(0, 1, 'lord', id) === 0) lord.under = YOU;
      else p.holder = newPerson(r, `p:new-${id.slice(2)}`, id, table);
    }
    p.answersTo = YOU;
    past(since, { kind: from ? 'place.left' : 'place.joined', where: id, by: p.holder, who: both(p), data: { from, to: YOU }, seenBy: both(p) });
    for (const who of both(p)) {
      if (dice.int(1, 10, 'oath', who) > 3) continue;
      const v = `v:old-${who.slice(2)}` as const, words = { by: LEADER, verb: 'swear', to: [who], venue: 'table', at: id, before: [], about: null, say: null, give: [s.slices.mind.cards[who]!.want], want: [], until: null } as const;
      s.slices.court.vows[v] = { id: v, kind: 'oath', by: LEADER, to: [who], words: structuredClone(words) as never, heard: [], due: null, state: 'kept' };
      past(since, { kind: 'vow.made', where: id, by: LEADER, who: [who], data: { vow: v }, seenBy: [who, LEADER] });
    }
    if (dice.int(1, 10, 'posts', id) <= 3) for (const n of [1, 2]) clerk(r, id, n, -dice.int(5, 60, 'post', id) * (YEAR / 10), table, true);
  }
  // Three powers in four around have taken a place in, and everybody knows it.
  for (const id in powers) if (id !== YOU && dice.int(1, 4, 'door', id) < 4) {
    const seat = powers[id as PowerId]!.seat;
    if (places[seat]?.answersTo === id) past(dice.int(20, 60, 'took', id), { kind: 'place.left', where: seat, data: { from: null, to: id }, seenBy: [] });
  }
  for (const f of old.sort((a, b) => a.at - b.at)) {
    const id = store(s, f);
    if (f.kind === 'place.left' || f.kind === 'place.joined') (s.slices.land.kept[f.where!] ??= []).push(id);
  }
  return { ...r, had };
}
/** A post in somebody's hands who comes from there. Handed over face to face, or by letter. */
export function clerk(r: { s: State; dice: Dice; minds: Realm['minds'] }, at: PlaceId, n: Int, since: Int, table: readonly Weights[], face: boolean): void {
  const id = `j:clerk${n}@${at}` as const, before = r.s.slices.court.posts[id]?.who ?? null;
  const alive = before && r.s.slices.court.people[before]?.dead === null;
  const who = alive ? before : newPerson(r, `p:clerk${n}-${at.slice(2)}-${Math.floor(r.s.slices.time.now / YEAR)}`, at, table);
  r.s.slices.court.posts[id] = { id, of: YOU, at: [at], job: 'judge', who, since, givenBy: LEADER, handedOver: face ? since : null, unpaid: 0 };
}
export const injure = (s: State, who: PersonId, about: PersonId, fact: FactId): void => {
  const mine = (s.slices.mind.stances[who] ??= []);
  let one = mine.find((o) => o.about === about);
  if (!one) mine.push((one = { about, injuries: [] } as never));
  one!.injuries.push({ fact, repairedBy: null });
};
