/** The ground a battle stands on: who faces whom, who stands beside whom, and small questions about one part. */
import type { Aim, BandId, Field, FieldPart, Int, Move, Part, PersonId, Sentence } from '@holds/contracts';

export type Side = 0 | 1;
export type Front = Exclude<Part, 'reserve'>;
export const SIDES: readonly Side[] = [0, 1];
export const FRONTS: readonly Front[] = ['left', 'middle', 'right'];
export const PARTS: readonly Part[] = [...FRONTS, 'reserve'];
export const other = (side: Side): Side => (side === 0 ? 1 : 0);
/** My left faces their right, and the middles face each other. */
export const FACES: Record<Front, Front> = { left: 'right', middle: 'middle', right: 'left' };
export const BESIDE: Record<Part, readonly Front[]> = { left: ['middle'], middle: ['left', 'right'], right: ['middle'], reserve: FRONTS };

/** A promise to return that is not running yet, because the standard has not left. */
export const NOT_YET = 99;
export const LAST_BREATH = 10;

export const isFront = (part: Part): part is Front => part !== 'reserve';
export const partOf = (ref: unknown): Part | null => (typeof ref === 'string' && ref.startsWith('x:') ? (ref.slice(2) as Part) : null);
export const facing = (f: Field, side: Side, part: Front): FieldPart => f.parts[other(side)][FACES[part]];
export const isSmall = (f: Field): boolean => f.fronts.length === 1;
/** Whether a reserve may go to the left or right: always in a field of three fronts, and round a single one unless it is a gate or a pass. */
export const goesRound = (f: Field): boolean => !isSmall(f) || f.fronts[0]!.width === null;
/** A front is counted from the first side: my left is front 0, and it is their right. */
export const frontAt = (f: Field, side: Side, part: Front): Field['fronts'][number] | null =>
  isSmall(f) ? (part === 'middle' ? f.fronts[0]! : null) : f.fronts[FRONTS.indexOf(side === 0 ? part : FACES[part])]!;

export const inLine = (p: FieldPart): boolean => p.state === 'line';
/** It takes 15 men of a hundred of their side before anybody, friend or enemy, counts on a part. Fewer are there, and change nothing. */
const COUNTS = 15;
export const counts = (f: Field, side: Side, part: Part): boolean => { const p = f.parts[side]; return 100 * p[part].men >= COUNTS * PARTS.reduce((n, x) => n + p[x].men, 0); };
/** Somebody waits behind the line, and there are enough of them to matter. */
export const hasReserve = (f: Field, side: Side): boolean => inLine(f.parts[side].reserve) && counts(f, side, 'reserve');
export const hasGone = (p: FieldPart): boolean => p.state === 'broken' || p.state === 'off';
/** What a part did in the breath before breath `t`. A part writes down its move in every breath until it has gone. */
export const lastMove = (p: FieldPart, t: Int): Move | null => p.memo.moves[t - 2] ?? null;
export const wentIn = (p: FieldPart, breath: Int): boolean => hasGone(p) && p.memo.moves.length === breath;
/** The front of `part` lies open: nobody faces it, or whoever does turned away or stepped back a breath ago. */
export function isOpen(f: Field, side: Side, part: Front, t: Int): boolean {
  const foe = facing(f, side, part), did = lastMove(foe, t);
  return !inLine(foe) || did === 'turn' || did === 'round' || did === 'give';
}
/** The front beside `part` where it could strike somebody from the side: the lowest nerve, then the fewest men, then the left. */
export function sideward(f: Field, side: Side, part: Front, t: Int): Front | null {
  let best: Front | null = null;
  for (const n of BESIDE[part]) {
    if (isOpen(f, side, n, t)) continue;
    const a = facing(f, side, n), b = best && facing(f, side, best);
    if (!b || a.nerve < b.nerve || (a.nerve === b.nerve && a.men < b.men)) best = n;
  }
  return best;
}

/** Somebody whose part has gone in that breath, and the reserve stands where he stood. */
export interface Ran { side: Side; part: Front; how: 'broken' | 'off'; breath: Int; bands: BandId[]; captain: PersonId | null }
/** The side somebody fights on: the one they lead, or the one a part of which they lead, or led until it ran. */
export function sideOf(f: Field & { between?: { ran: Ran[] } }, leads: Leads, who: PersonId): Side | null {
  for (const side of SIDES) if (leads[side] === who) return side;
  for (const side of SIDES) if (PARTS.some((p) => f.parts[side][p].captain === who)) return side;
  return f.between?.ran.find((x) => x.captain === who)?.side ?? null;
}
/** Whoever has the acts of a side: its leader, or the captain who stands in for them. */
export type Leads = [PersonId | null, PersonId | null];
export const standardOf = (f: Field, who: PersonId | null): Field['standards'][number] | null => f.standards.find((x) => x.who === who) ?? null;
export const hasStandard = (f: Field, leads: Leads, side: Side, part: Part): boolean =>
  f.standards.some((x) => x.part === part && sideOf(f, leads, x.who) === side);

/** Whether both sides came on horses, with everything counted that they have with them. */
export const isRiders = (f: Field): boolean => SIDES.every((s) => PARTS.every((p) => f.parts[s][p].men === 0 || f.parts[s][p].riding !== undefined));

/** What an aim means for men who already stand in a line. */
export function wayOf(aim: Aim): 'press' | 'hold' | 'give' {
  if (aim === 'take' || aim === 'cross' || aim === 'chase' || aim === 'raid') return 'press';
  return aim === 'come-back' || aim === 'leave' ? 'give' : 'hold';
}
export const sentence = (aim: Aim, more: Partial<Sentence> = {}): Sentence =>
  ({ aim, about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...more });
export const freshMemo = (): FieldPart['memo'] =>
  ({ moves: [], gone: false, fought: false, stood: false, warned: false, tempted: false, asked: false, helpBy: null, backBy: null });
/** Where nobody stands. In a field of one front the two sides begin like this. */
export const nobody = (): FieldPart => ({ bands: [], captain: null, told: null, nerve: 0, ground: 125, men: 0, state: 'spent', memo: freshMemo() });
