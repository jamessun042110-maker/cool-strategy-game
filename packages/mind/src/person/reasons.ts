/** Reasons, and how they are put in order. A reason names a family of lines, by the function it speaks through and where that lies in the person. */
import type { Because, FactId, Fn, Int, PersonId, Reason, ReasonKind } from '@holds/contracts';
import { fnAt, placeOf, type Psyche } from '../shs/rules.ts';
import { codeOf, seat, type S } from '../who.ts';

/**
 * The function through which somebody says a reason. Where one of two or three doubles it, whichever lies further to the front in them.
 * A number is a place. Agreed with Voice, who writes the lines for exactly these. `manner` alone has the function of the loudest charge.
 */
const THROUGH: Record<Exclude<ReasonKind, 'manner'>, Fn[] | Int> = {
  want: ['P', 'I'], owed: ['L', 'R'], 'kept-word': ['R', 'L'], 'trusted-agrees': ['R', 'S'], 'others-will': ['E', 'S'], 'sentence-good': ['E', 'F', 'T'],
  fear: ['T', 'S'], injury: ['F'], 'broken-word': ['L', 'R'], 'hurts-loved': ['R', 'S'], 'others-punished': ['T', 'S'], 'sentence-bad': ['F', 'E', 'L'],
  line: 1, order: 1, habit: 1, tie: 1, burden: 1, cannot: 2, door: 2, season: 2, load: 7, presence: ['F'], 'others-gone': ['E'],
};

/** `fact` is the thing itself, never somebody's reading of it: the line names the deed. */
export function reason(who: PersonId, kind: ReasonKind, weight: Int, fact: FactId | null, s: S, loudest: Fn | null = null): Reason {
  const c = codeOf(who, s), by = kind === 'manner' || loudest ? loudest : THROUGH[kind];
  if (!c || by === null) return { kind, weight, fact, fn: null, line: `because.${kind}` };
  const fn = typeof by === 'number' ? fnAt(c.type, by) : typeof by === 'string' ? by : [...by].sort((a, b) => placeOf(c.type, a) - placeOf(c.type, b))[0]!;
  return { kind, weight, fact, fn, line: `because.${kind === 'want' && weight < 0 ? 'out-of-reach' : kind}.` + seat(c, fn) };
}
/** The key of what somebody comes to think of another. */
export const sentence = (c: Psyche, fn: Fn, good: boolean): string => ['sentence', seat(c, fn), good ? 'good' : 'bad'].join('.');
/** The three heaviest, the heaviest first. What is said of equal ones is what came first. */
export function because(all: readonly Reason[], otherwise: Reason): Because {
  const sorted = all.map((r, i) => ({ r, i })).sort((a, b) => Math.abs(b.r.weight) - Math.abs(a.r.weight) || a.i - b.i).map((x) => x.r).slice(0, 3);
  const [first, ...rest] = sorted;
  return first ? [first, ...rest] : [otherwise];
}
