/** What a ruler can do about their ties, at the prices of docs/plan/time-and-trouble.md, section 3. Each deed changes the world as the game would. */
import type { Act, FactId, Int, PersonId, Place, PlaceId, TieKind } from '@holds/contracts';
import { serves } from '../../src/ties/bonds.ts';
import { daysBetween, ways } from '../../src/ways.ts';
import type { Weights } from '../mind.ts';
import type { Sim } from '../sim.ts';
import { both, clerk, DAY, fact, GIVEN, goal, injure, LEADER, YEAR, YOU, type Realm } from './realm.ts';

export type Purse = TieKind | 'all';
export interface Own {
  seed: Int; script: string; had: PlaceId[]; minds: Realm['minds'];
  /** Silver, kept apart for each kind of tie the script believes in. */
  purse: Partial<Record<Purse, number>>;
  at: PlaceId; busy: boolean; road: Int; raidsStop: Int; quietUntil: Int; ruling: boolean; turn: Int; lastField: Int;
  /** The newest oath to somebody, and when a place last saw something done for its people. */
  oaths: Record<PersonId, `v:${string}`>; deeds: Record<PlaceId, Int[]>;
  lost: { at: PlaceId; day: Int; households: Int; root: Int }[];
  bad: { day: Int; root: Int }[];
  /** One ride somebody asked for from outside, to see what it would have saved. */
  ride: { to: PlaceId; day: Int } | null;
}
export interface Lab { own: Own; sim: Sim; r: Realm; table: readonly Weights[]; kinds: readonly TieKind[]; reader: boolean }

export const now = (l: Lab): Int => l.sim.s.slices.time.now;
export const place = (l: Lab, at: PlaceId): Place => l.sim.s.slices.land.places[at]!;
export const mine = (l: Lab): Place[] => l.own.had.map((id) => place(l, id)).filter((p) => p.answersTo === YOU);
export const seat = (l: Lab): PlaceId => l.sim.s.slices.rivals.powers[YOU]!.seat;
export const foot = (l: Lab, a: PlaceId, b: PlaceId): Int => daysBetween(ways(l.sim.s.slices.land), a, b);
/** Three marching days a day on a horse. */
export const rideTime = (l: Lab, to: PlaceId): Int => foot(l, l.own.at, to) * 480;
export const pay = (l: Lab, kind: TieKind, silver: number): boolean => {
  const from: Purse = l.reader ? 'all' : kind;
  if ((l.own.purse[from] ?? 0) < silver) return false;
  l.own.purse[from] = l.own.purse[from]! - silver;
  return true;
};
export const purse = (l: Lab, kind: TieKind): number => l.own.purse[l.reader ? 'all' : kind] ?? 0;
const act = (verb: Act['verb'], to: PersonId[], at: PlaceId, give: Act['give'], venue: Act['venue'] = 'table'): Act =>
  ({ by: LEADER, verb, to, venue, at, before: [], about: null, say: null, give, want: [], until: null });

/** An oath with something of their own in it, or the same words for everybody. */
export function swear(l: Lab, p: Place, who: PersonId, venue: 'table' | 'letter', same = false): void {
  const { s } = l.sim, card = s.slices.mind.cards[who]!, t = now(l), n = Object.keys(s.slices.court.vows).length;
  const id = `v:${n}` as const, words = act('swear', [who], p.id, [same ? goal('holds', who, p.id) : card.want], venue);
  const before = l.own.oaths[who];
  if (before && s.slices.court.vows[before]?.state === 'open') s.slices.court.vows[before]!.state = 'released';
  s.slices.court.vows[id] = { id, kind: 'oath', by: LEADER, to: [who], words, heard: [], due: t + 500 * DAY, state: 'open' };
  l.own.oaths[who] = id;
  l.sim.emit(fact({ kind: 'vow.made', at: t, where: p.id, by: LEADER, who: [who], act: words, data: { vow: id }, seenBy: [who, LEADER] }));
  l.sim.later(t + 500 * DAY, 'owed', { vow: id, who, at: p.id });
}
export const canServe = (l: Lab, who: PersonId): boolean => serves(l.sim.s.slices.mind.cards[who]!.want, l.sim.s.slices.mind.cards[who]) && l.sim.s.slices.mind.cards[who]!.want.that !== 'dies';
export const hasOath = (l: Lab, who: PersonId): boolean => { const v = l.own.oaths[who]; return !!v && l.sim.s.slices.court.vows[v]?.state === 'open' && l.sim.s.slices.court.vows[v]!.due! > now(l); };
/** The day has come on which something was promised. */
export function owed(l: Lab, d: { vow: `v:${string}`; who: PersonId; at: PlaceId }): void {
  const v = l.sim.s.slices.court.vows[d.vow]!, p = place(l, d.at);
  if (v.state !== 'open') return;
  if (!l.own.ruling || p.answersTo !== YOU || !both(p).includes(d.who)) { v.state = 'released'; return; }
  if (!pay(l, 'word', GIVEN.wantSilver)) return breakWord(l, d);
  v.state = 'kept';
  l.sim.emit(fact({ kind: 'vow.kept', at: now(l), where: d.at, by: LEADER, who: [d.who], data: { vow: d.vow }, seenBy: [d.who, LEADER] }));
  if (l.r.dice.int(1, GIVEN.costsAnother, 'costs', d.vow) > 1) return;
  const others = mine(l).filter((q) => q.id !== d.at && foot(l, q.id, d.at) <= 4).flatMap(both).filter((x) => x !== LEADER);
  if (others.length > 0) injure(l.sim.s, l.r.dice.pick(others, 'whom', d.vow), LEADER, l.sim.data.s.about[d.who]!.at(-1)!);
}
export function breakWord(l: Lab, d: { vow: `v:${string}`; who: PersonId; at: PlaceId }): void {
  l.sim.s.slices.court.vows[d.vow]!.state = 'broken';
  const f = l.sim.emit(fact({ kind: 'vow.broken', at: now(l), where: d.at, by: LEADER, who: [d.who], data: { vow: d.vow }, seenBy: [d.who] }));
  injure(l.sim.s, d.who, LEADER, f);
}
export const wellFilled = (l: Lab, at: PlaceId): Int => {
  const { posts, people } = l.sim.s.slices.court;
  return [1, 2].filter((n) => { const j = posts[`j:clerk${n}@${at}`]; return j?.who && j.handedOver !== null && people[j.who]!.dead === null; }).length;
};
export function fillPosts(l: Lab, p: Place, face: boolean): void {
  for (const n of [1, 2]) {
    const j = l.sim.s.slices.court.posts[`j:clerk${n}@${p.id}`];
    if (j?.who && l.sim.s.slices.court.people[j.who]!.dead === null && (j.handedOver !== null || !face)) continue;
    clerk(l.r, p.id, n, now(l), l.table, face);
  }
}
/** Something for their people, before their eyes. */
export function gift(l: Lab, p: Place): void {
  (l.own.deeds[p.id] ??= []).push(now(l));
  l.sim.emit(fact({ kind: 'shared', at: now(l), where: p.id, by: LEADER, who: both(p), act: act('share', both(p), seat(l), [goal('gets', p.id, 's:silver', 80)]), seenBy: both(p) }));
}
export const giveGrain = (l: Lab, p: Place): FactId =>
  l.sim.emit(fact({ kind: 'shared', at: now(l), where: p.id, by: LEADER, who: both(p), act: act('share', both(p), seat(l), [goal('gets', p.id, 's:grain', Math.ceil(p.households / 8) * 4)]), seenBy: both(p) }));
export const giveSilver = (l: Lab, p: Place, silver: Int): FactId =>
  l.sim.emit(fact({ kind: 'shared', at: now(l), where: p.id, by: LEADER, who: both(p), act: act('share', both(p), seat(l), [goal('gets', p.id, 's:silver', silver)]), seenBy: both(p) }));
/** A watch with somebody who was hurt. */
export function heal(l: Lab, who: PersonId): void {
  for (const o of l.sim.s.slices.mind.stances[who] ?? []) for (const i of o.injuries) if (o.about === LEADER && !i.repairedBy && l.r.dice.int(1, 100, 'heal', who, String(now(l))) <= GIVEN.healed) { i.repairedBy = i.fact; return; }
}
export const hurts = (l: Lab, who: PersonId): Int => (l.sim.s.slices.mind.stances[who] ?? []).filter((o) => o.about === LEADER).reduce((n, o) => n + o.injuries.filter((i) => !i.repairedBy).length, 0);

/** Puts a band somewhere, or moves it there. Zero men send it home. */
export function station(l: Lab, n: Int, men: Int, at: PlaceId | null): void {
  const { s } = l.sim, id = `b:guard${n}` as const, had = s.slices.war.bands[id], captain: PersonId = had?.captain ?? `p:captain${n}-${now(l) / DAY}`;
  if (!s.slices.court.people[captain]) s.slices.court.people[captain] = { ...s.slices.court.people[LEADER]!, id: captain, home: seat(l), kin: [] };
  const from = had && typeof had.at === 'string' ? had.at : null;
  if (from && from !== at) l.sim.emit(fact({ kind: 'band.left', at: now(l), where: from, by: captain, data: { band: id, of: YOU, men: had!.men }, seenBy: both(place(l, from)) }));
  if (men <= 0 || !at) { delete s.slices.war.bands[id]; return; }
  const moved = from !== at || had!.men !== men;
  s.slices.war.bands[id] = { id, of: YOU, captain, from: null, men, mounted: false, at, homeBy: null, food: 0, unpaid: 0 };
  if (moved) l.sim.emit(fact({ kind: 'band.arrived', at: now(l), where: at, by: captain, data: { band: id, of: YOU, men }, seenBy: both(place(l, at)) }));
}
/** The call goes out, and a month later there is a field. Whoever holds a place comes, with men from there. */
export function callToWar(l: Lab): void {
  l.own.lastField = now(l);
  const who = mine(l).flatMap(both).filter((x) => x !== LEADER);
  l.sim.emit(fact({ kind: 'war.called', at: now(l), where: seat(l), by: LEADER, who: mine(l).map((p) => p.holder!).filter((x) => x !== LEADER), seenBy: [LEADER] }));
  l.sim.later(now(l) + 35 * DAY, 'field', { who });
}
export function lose(l: Lab, by: PersonId, where: PlaceId, to: `w:${string}` | null): void {
  l.own.bad.push({ day: now(l) / DAY, root: now(l) });
  l.sim.emit(fact({ kind: 'field.lost', at: now(l), where, by, who: [by], data: { of: YOU, to, men: [400, 500], lost: 60 }, seenBy: [LEADER] }));
}
export const since = (l: Lab, minute: Int): number => (now(l) - minute) / YEAR;
