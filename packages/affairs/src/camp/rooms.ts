/** What one can do in a matter of the camp: hear both, take one of them aside, go and look, and decide. Every row is a button with a real act behind it. */
import type { Act, Goal, LineKey, PersonId, PlaceId, Ref } from '@holds/contracts';
import { act, type C } from '../look.ts';
import { get, goal, listed } from '../night/keep.ts';
import { type Case, line, waiting } from './book.ts';
import type { Side } from './table.ts';

export const SIDES: readonly Side[] = ['one', 'other'];
export type Room = 'both' | Side;
export interface Row { id: string; act: Act; says: LineKey; follows: LineKey | null; who?: PersonId }

/** The matter that is being talked about, and with whom. */
export function roomOf(c: C): { x: Case; room: Room } | null {
  const m = c.mine.meeting, x = m && waiting(c).find((y) => get(y, 'sits') === '1') ;
  if (!m || !x) return null;
  const here = SIDES.filter((s) => m.who.includes(x.R[s]));
  return here.length === 2 ? { x, room: 'both' } : here.length === 1 && m.who.length === 1 ? { x, room: here[0]! } : null;
}
const want = (x: Case, words: string): Goal => {
  const [who, that, what, not] = words.split(' ') as [string, Goal['that'], string, string | undefined];
  const ref = (w: string): Ref | null => (w === '-' ? null : w === 'seat' ? x.seat : w === 'one' || w === 'other' ? x.R[w] : w.includes(':') ? (w as Ref) : (`s:${w}` as Ref));
  return goal(that, ref(who)!, ref(what), not ? { not: true } : {});
};
const both = (x: Case): PersonId[] => [x.R.one, x.R.other];
const see = (x: Case, to: PersonId[], at: PlaceId, venue: 'hall' | 'table'): Act => act({ by: x.me, verb: 'see', to, at, venue, about: x.f });
const rule = (x: Case, at: PlaceId, wants: Goal[]): Act => act({ by: x.me, verb: 'judge', to: both(x), at, venue: 'hall', about: x.f, want: wants });
const here = (c: C): PlaceId => c.mine.meeting?.at ?? 'l:nowhere';
const lookAt = (x: Case, i: number): PlaceId => `${x.seat}/${x.m.looks[i]!}` as PlaceId;

/** Let them come in, from wherever the leader is in the camp. */
export const hearing = (x: Case): Row => ({ id: 'hear', act: see(x, both(x), x.seat, 'hall'), says: 'camp.do.hear', follows: 'camp.do.hear.then' });
export function rowsOf(x: Case, room: Room): Row[] {
  const { c, m, R } = x, at = here(c), leave: Row = { id: 'leave', act: act({ by: x.me, verb: 'wait', at: x.seat, venue: 'hall' }), says: 'camp.do.leave', follows: line(x, 'nothing') };
  if (room !== 'both') return [
    ...(listed(x, 'enough').includes(room) ? [] : [{ id: `enough.${room}`, act: act({ by: x.me, verb: 'ask', to: [R[room]], at, venue: 'table', about: x.f }), says: 'camp.ask.enough', follows: null, who: R[room] }]),
    { id: 'back', act: see(x, both(x), x.seat, 'hall'), says: 'camp.do.back', follows: null }, leave,
  ];
  const bargain = SIDES.every((s) => listed(x, 'enough').includes(s));
  return [
    ...m.answers.map((a) => ({ id: `rule.${a.id}`, act: rule(x, at, a.want.map((w) => want(x, w))), says: line(x, `do.${a.id}`), follows: line(x, `do.${a.id}.then`) })),
    // What both would be content with can only be said by somebody who has asked both of them. It holds for this once, and nobody learns a rule from it.
    ...(bargain ? [{ id: 'rule.enough', act: rule(x, at, both(x).map((p) => goal('is-asked', p, null))), says: 'camp.do.enough', follows: 'camp.do.enough.then' }] : []),
    ...[0, 1, 2].filter((i) => !listed(x, 'seen').includes(String(i))).map((i) => ({ id: `look.${i}`, act: see(x, both(x), lookAt(x, i), 'hall'), says: line(x, `look.${i + 1}`), follows: null })),
    ...SIDES.filter((s) => !listed(x, 'aside').includes(s)).map((s) => ({ id: `aside.${s}`, act: see(x, [R[s]], at, 'table'), says: 'camp.do.aside', follows: 'camp.do.aside.then', who: R[s] })),
    leave,
  ];
}
