/** Who lives where when the game begins: everybody somebody has asked for, their families, and the house the leader comes into. */
import type { Casting, Int, Kin, Person, PersonId, PlaceId, PostId, PowerId, Setting, Skill } from '@holds/contracts';
import { byId, type C, DAY, nothing, now, type Out, YEAR } from '../look.ts';
import { makes, related, settingOf } from '../life/person.ts';

/** The ages somebody is dealt from, by what they were asked for. */
const AGES: Record<Casting['as'], [Int, Int]> = { head: [36, 62], holder: [30, 62], voice: [28, 66], heir: [18, 34], council: [28, 62], captain: [26, 48], household: [18, 50] };
export const YOU: PowerId = 'w:you';
export const age = (p: Person | undefined): Int => (p ? Math.floor(-p.born / YEAR) : 40);

/** Ages are whole years and a day somewhere in the year, so a parent of nineteen more is never younger than eighteen at the birth. */
const PARENT = 19;
/** A child is 18 to 38 years younger, a sibling at most 15 one way or the other. */
export function fitting(as: Kin, other: Int, c: C, id: string): Int {
  const roll = (a: Int, b: Int): Int => c.dice.int(a, Math.max(a, b), 'age', id);
  switch (as) {
    case 'child': return roll(Math.max(0, other - 38), Math.max(0, other - PARENT));
    case 'parent': return roll(other + PARENT, Math.min(other + 38, 78));
    case 'sibling': return roll(Math.max(16, other - 14), other + 14);
    case 'spouse': return roll(Math.max(18, other - 10), other + 8);
    default: return roll(Math.max(4, other - 34), Math.max(5, other - 20));
  }
}
/** Somebody is needed in the middle of a reign, for example a voice for a place where nobody of that house is left. */
export function cast(list: Casting[], c: C): Out {
  asked(c, list);
  return nothing(c);
}
/** Everybody Land, Rivals and War need. Whoever has a grown child in the cast is old enough for one. */
export function asked(c: C, cast: Casting[]): void {
  const years = (p: Person): Int => Math.floor((now(c.s) - p.born) / YEAR);
  const parents = new Set(cast.filter((x) => x.kinOf?.as === 'child').map((x) => x.kinOf!.who)), left = cast.filter((x) => !c.mine.people[x.id]);
  // Whoever is somebody's kin comes after them.
  for (let round = 0; left.length > 0 && round < 5; round++) for (const x of [...left]) {
    const of = x.kinOf ? c.mine.people[x.kinOf.who] : undefined;
    if (x.kinOf && !of && round < 4) continue;
    left.splice(left.indexOf(x), 1);
    const [low, high] = AGES[x.as], grown = x.as === 'household' || x.as === 'heir' ? 0 : 18;
    const old = x.kinOf && of ? Math.max(grown, fitting(x.kinOf.as, years(of), c, x.id)) : c.dice.int(parents.has(x.id) ? Math.max(low, 42) : low, high, 'age', x.id);
    makes({ id: x.id, at: x.at, people: x.people, age: old, setting: settingOf(x.at, x.as, c), ...(WORK[x.as] ? { work: WORK[x.as]! } : {}) }, c);
    if (x.kinOf && of) related(x.kinOf.who, x.id, x.kinOf.as, c);
  }
}
const WORK: Partial<Record<Casting['as'], Skill>> = { captain: 'command', holder: 'judge', voice: 'speak' };

/** Families of those who hold a place, speak for one, or rule: whom they married, their children, a few who have lost somebody, a few who live elsewhere. */
export function families(c: C, cast: Casting[]): void {
  const places = Object.values(c.s.slices.land.places).sort(byId), mine = cast.find((x) => x.as === 'head' && x.of === YOU)?.at;
  const chance = (perMille: Int, ...key: string[]): boolean => c.dice.chance(perMille, 'family', ...key);
  for (const x of [...cast].sort(byId)) {
    if (x.of === YOU && x.as === 'head') continue;
    if (x.at === mine || (x.as !== 'holder' && x.as !== 'voice' && x.as !== 'head')) continue;
    const p = c.mine.people[x.id]!, years = age(p), who = x.id.slice(2), had = (as: Kin): boolean => p.kin.some((k) => k.as === as), at = p.home, setting = settingOf(at, null, c);
    if (years >= 22 && !had('spouse') && chance(x.as === 'voice' ? 500 : 750, who, 'spouse')) {
      const mate = makes({ id: `p:mate-${who}`, at, people: p.people, age: fitting('spouse', years, c, `mate-${who}`), setting, sex: p.sex === 'f' ? 'm' : 'f' }, c);
      related(p.id, mate.id, 'spouse', c);
      // A grown child who was there before is theirs too if the years allow it. Otherwise it is a second marriage.
      for (const k of p.kin) if (k.as === 'child' && age(mate) - age(c.mine.people[k.who]) >= PARENT) related(mate.id, k.who, 'child', c);
    }
    const mate = p.kin.find((k) => k.as === 'spouse')?.who ?? null, young = Math.min(years, mate ? age(c.mine.people[mate]) : years), mother = p.sex === 'f' ? years : mate ? age(c.mine.people[mate]) : years, most = mate ? (x.as === 'voice' ? 2 : 3) : 0;
    for (let i = 0; i < most && young >= PARENT; i++) {
      if (!chance(550, who, 'child', String(i))) continue;
      const id: PersonId = `p:child-${who}-${i + 1}`, had = p.kin.filter((k) => k.as === 'child').map((k) => k.who);
      // Two of one mother are two years apart, or there is one less.
      const years = [0, 1, 2, 3].map((x) => c.dice.int(Math.max(0, Math.min(mother - LAST, young - PARENT)), Math.min(young - PARENT, 30), 'age', id, String(x))).find((x) => had.every((y) => Math.abs(age(c.mine.people[y]) - x) >= 2));
      if (years === undefined) continue;
      makes({ id, at, people: p.people, age: years, setting }, c);
      for (const y of had) related(id, y, 'sibling', c);
      related(p.id, id, 'child', c);
      if (mate) related(mate, id, 'child', c);
    }
    // In one marriage of twelve one of them has died, after the youngest was born.
    const other = mate ? c.mine.people[mate]! : null, days = Math.floor(Math.min(4 * YEAR, ...p.kin.filter((k) => k.as === 'child').map((k) => -c.mine.people[k.who]!.born)) / DAY);
    if (other && !cast.some((y) => y.id === mate) && days > 30 && chance(80, who, 'widowed')) other.dead = -c.dice.int(30, days, 'widowed-since', who) * DAY;
  }
  // Some children live with somebody else than their parents. That holds two houses together as long as it lasts.
  let raised = 0;
  for (const p of places) {
    if (raised >= FOSTERED || !p.holder || p.id === mine) continue;
    const child = c.mine.people[p.holder]?.kin.find((k) => k.as === 'child' && age(c.mine.people[k.who]) >= 6 && age(c.mine.people[k.who]) < 15)?.who, there = near(p.id, c).find((x) => x !== mine && c.s.slices.land.places[x]!.holder);
    if (!child || !there || !chance(400, child, 'fostered')) continue;
    const by = c.s.slices.land.places[there]!.holder!;
    c.mine.people[child]!.home = c.mine.people[by]!.home;
    related(child, by, 'foster', c);
    raised++;
  }
}
const FOSTERED = 5;
/** No woman has a child after this age. */
const LAST = 44;
/** The places next to this one, the nearest first. */
export const near = (at: PlaceId, c: C): PlaceId[] =>
  c.s.slices.land.roads.filter((r) => r.a === at || r.b === at).sort((a, b) => a.days.summer - b.days.summer || byId(a, b)).map((r) => (r.a === at ? r.b : r.a));

// ------------------------------------------------------------------ the leader's town

export interface House { seat: PlaceId; captain: PersonId; vacant: string; candidates: PersonId[] }
interface One { id: PersonId; setting: Setting; at: PlaceId; ages: [Int, Int]; work?: Skill }
/** The posts that townspeople hold. One of them is empty when the game begins. */
const TOWN: readonly [job: string, house: string, setting: Setting, skill: Skill][] = [['tollmaster', 'toll-house', 'market', 'count'], ['horse_master', 'stables', 'camp', 'ride'], ['works', 'yard', 'workshop', 'build']];

export function household(c: C, cast: Casting[]): House {
  const head = cast.find((x) => x.as === 'head' && x.of === YOU), me = head?.id ?? 'p:you', seat = head?.at ?? (Object.keys(c.s.slices.land.places).sort()[0] as PlaceId);
  const people = head?.people ?? c.s.slices.land.places[seat]!.people, voice = cast.find((x) => x.as === 'voice' && x.at === seat)?.id, known = cast.find((x) => x.as === 'captain' && x.of === YOU)?.id;
  const upper: PlaceId = `${seat}/upper-house`, lower: PlaceId = `${seat}/lower-house`, captain = known ?? 'p:captain-you';
  const [vacant, , trade, skill] = c.dice.pick(TOWN, 'vacant'), from = near(seat, c)[0] ?? seat;
  const roll = (what: string, low: Int, high: Int): Int => c.dice.int(low, high, 'house', what);
  makes({ id: me, at: seat, people, age: roll('you', 27, 36), setting: 'court', code: null }, c);
  // The twelve of the first circle. Nobody in it is like another, and the first seven are never of one kind.
  const circle: One[] = [
    { id: 'p:steward', setting: 'court', at: seat, ages: [36, 58], work: 'count' }, { id: captain, setting: 'camp', at: seat, ages: [28, 46], work: 'command' },
    { id: 'p:priest', setting: 'temple', at: seat, ages: [34, 64], work: 'rite' }, { id: 'p:boatmaster', setting: 'market', at: seat, ages: [30, 56], work: 'trade' },
    { id: 'p:doorkeeper', setting: 'court', at: seat, ages: [22, 60], work: 'read' }, { id: voice ?? 'p:head-upper', setting: 'town', at: upper, ages: [46, 60], work: 'speak' },
    { id: 'p:head-lower', setting: 'market', at: lower, ages: [46, 60], work: 'trade' }, { id: 'p:heir-upper', setting: trade, at: upper, ages: [20, 26], work: skill },
    { id: 'p:heir-lower', setting: trade, at: lower, ages: [20, 26], work: skill }, { id: 'p:stranger', setting: trade, at: from, ages: [26, 44], work: skill },
    { id: 'p:healer', setting: 'temple', at: `${seat}/healers`, ages: [30, 62], work: 'heal' }, { id: 'p:sewer', setting: 'workshop', at: seat, ages: [60, 70] },
  ];
  const codes = c.ask.mind.drawCircle(c.dice, circle.length, circle.map((x) => x.setting));
  for (const [i, x] of circle.entries()) {
    const p = makes({ id: x.id, at: x.at, people: x.at === from ? c.s.slices.land.places[from]!.people : people, age: roll(x.id, ...x.ages), setting: x.setting, code: codes[i]!, ...(x.work ? { work: x.work } : {}), ...(x.id === 'p:sewer' ? { sex: 'f' as const } : {}) }, c);
    if (x.id === 'p:healer') p.skill.heal = Math.max(4, p.skill.heal ?? 0);
    // Able, and the only one of the three who does not ask.
    if (x.id === 'p:stranger') p.skill[skill] = Math.max(4, p.skill[skill] ?? 0);
  }
  const heads: [PersonId, PersonId, PlaceId][] = [[voice ?? 'p:head-upper', 'p:heir-upper', upper], ['p:head-lower', 'p:heir-lower', lower]];
  for (const [first, next, at] of heads) {
    const p = c.mine.people[first]!, name = at === upper ? 'upper' : 'lower', years = age(p);
    p.home = at;
    const mate = makes({ id: `p:mate-${name}`, at, people, age: roll(`mate-${name}`, Math.max(42, age(c.mine.people[next]) + PARENT), 54), setting: 'town', sex: p.sex === 'f' ? 'm' : 'f' }, c);
    related(first, mate.id, 'spouse', c);
    related(first, next, 'child', c);
    related(mate.id, next, 'child', c);
    const child = makes({ id: `p:child-${name}`, at, people, age: roll(`child-${name}`, 12, Math.min(19, years - 20)), setting: 'town' }, c);
    for (const x of [first, mate.id]) related(x, child.id, 'child', c);
    related(next, child.id, 'sibling', c);
  }
  // Two of the three trades have somebody.
  for (const [job, house, setting, work] of TOWN) if (job !== vacant) makes({ id: `p:${job.replace('_', '-')}`, at: `${seat}/${house}`, people, age: roll(job, 28, 58), setting, work }, c);
  // A child without anybody. She or he will sew one day.
  makes({ id: 'p:child', at: seat, people, age: 9, setting: 'workshop' }, c);
  return { seat, captain, vacant, candidates: ['p:heir-upper', 'p:heir-lower', 'p:stranger'] };
}
/**
 * Jobs follow kin. The steward is sister or brother to somebody who holds a place near here, the boatmaster comes from elsewhere and still has a
 * house there, and one of those with a trade has grown kin without any work. At other seats some have a brother or sister who holds a place.
 */
export function officers(c: C, cast: Casting[], seat: PlaceId): { who: PersonId; home: PlaceId }[] {
  const { places } = c.s.slices.land, { people } = c.mine, here = places[seat], sibling = (a: Person, b: Person): boolean => {
    if (a.id === b.id || a.people !== b.people || Math.abs(age(a) - age(b)) > 14 || a.kin.some((k) => k.as === 'sibling' || k.as === 'parent') || b.kin.some((k) => k.as === 'sibling' || k.as === 'parent')) return false;
    related(a.id, b.id, 'sibling', c);
    return true;
  };
  const far = (p: { x: number; y: number }): number => (here ? (p.x - here.x) * (p.x - here.x) + (p.y - here.y) * (p.y - here.y) : 0), round = Object.values(places).filter((p) => p.id !== seat).sort((a, b) => far(a) - far(b) || byId(a, b)).slice(0, 12);
  const steward = people['p:steward']!, alike = [...round.filter((p) => p.people === steward.people), ...round.filter((p) => p.people !== steward.people)];
  alike.some((p) => p.holder !== null && people[p.holder] !== undefined && sibling(steward, people[p.holder]!));
  const trade = ['p:tollmaster', 'p:horse-master', 'p:works'].map((x) => people[x as PersonId]).find((x) => x !== undefined);
  if (trade) {
    const old = age(trade) >= 18 + PARENT, kin = makes({ id: `p:kin-${trade.id.slice(2)}`, at: trade.home, people: trade.people, age: old ? c.dice.int(18, Math.min(26, age(trade) - PARENT), 'age', 'kin', trade.id) : c.dice.int(18, age(trade) + 3, 'age', 'kin', trade.id), setting: 'town' }, c);
    related(trade.id, kin.id, old ? 'child' : 'sibling', c);
  }
  for (const x of [...cast].sort(byId)) {
    const p = people[x.id];
    if (!p || x.of === YOU || !x.of || (x.as !== 'council' && x.as !== 'captain') || !c.dice.chance(300, 'family', x.id, 'elsewhere')) continue;
    Object.values(places).sort(byId).some((y) => y.answersTo === x.of && y.holder !== null && !!people[y.holder] && !cast.some((z) => z.id === y.holder && z.as === 'head') && sibling(p, people[y.holder]!));
  }
  const from = round[0];
  return from && people['p:boatmaster'] ? [{ who: 'p:boatmaster', home: from.id }] : [];
}
/** Before the old warden died somebody next door gave a child into this house, so that both would keep the peace. The child is still here. */
export function surety(c: C, seat: PlaceId): PersonId | null {
  const { places } = c.s.slices.land, all = [...near(seat, c), ...Object.keys(places).sort() as PlaceId[]].filter((x) => x !== seat && places[x]!.holder && places[x]!.answersTo !== YOU);
  for (const at of all) {
    const holder = places[at]!.holder!, p = c.mine.people[holder];
    if (!p || p.home.split('/')[0] === seat) continue;
    const id = p.kin.find((k) => k.as === 'child' && age(c.mine.people[k.who]) >= 11 && age(c.mine.people[k.who]) <= 20 && c.mine.people[k.who]!.home === p.home)?.who ?? another(p, seat, c);
    if (!id) continue;
    c.mine.people[id]!.home = seat;
    related(id, c.mine.leader, 'foster', c);
    return id;
  }
  return null;
}
/** A child of theirs between twelve and nineteen, if they are of an age to have one. */
function another(p: Person, seat: PlaceId, c: C): PersonId | null {
  const id: PersonId = 'p:surety', parents = [p, ...p.kin.filter((x) => x.as === 'spouse').map((x) => c.mine.people[x.who]!)], mother = parents.find((x) => x.sex === 'f');
  const low = Math.max(12, mother ? age(mother) - LAST : 0), high = Math.min(19, ...parents.map((x) => age(x) - PARENT));
  if (high < low) return null;
  const older = p.kin.filter((x) => x.as === 'child').map((x) => x.who);
  makes({ id, at: seat, people: p.people, age: c.dice.int(low, high, 'age', id), setting: 'town' }, c);
  for (const x of parents) related(x.id, id, 'child', c);
  for (const x of older) related(x, id, 'sibling', c);
  return id;
}
export type { PostId };
