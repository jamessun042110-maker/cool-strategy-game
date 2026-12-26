/** Which line of a family somebody says. A condition that conflicts rules a line out, one that matches raises it, and dice settle a tie. */
import type { Dice, Int, LineKey, Manner, PeopleId, Reason, Venue } from '@holds/contracts';
import { placeOf, typeOf, wider } from './lines.ts';
import type { Lines, Member } from './lines.ts';
import { fill } from './words.ts';
import type { Slots } from './words.ts';

export interface Speaks {
  manner: Manner | null;
  venue: Venue;
  people: PeopleId | null;
  reason: Reason | null;
  /** The act or the kind of fact behind it. */
  did: string[];
  slots: Slots;
}
export interface Memory { used: ReadonlySet<string>; opens: readonly string[] }

const WORTH = { reason: 8, fn: 5, state: 4, letter: 3, venue: 2, people: 1, type: 5, did: 5, length: -4, asks: 2 } as const;
/** Null: a condition of the line does not hold, or it needs a word that this speaker does not have. */
function score(m: Member, x: Speaks, asks: boolean): Int | null {
  const { when } = m.line, { manner } = x;
  const type = manner && typeOf(manner.speaks.reachesFor), fn = x.reason?.fn ?? manner?.fn ?? null;
  // The place in a key such as because.owed.R4 has already been compared. Here it is the place a line asks for by itself.
  const has: [boolean, boolean, Int][] = [
    [when.reason !== undefined, when.reason === x.reason?.kind, WORTH.reason],
    [when.fn !== undefined, when.fn === fn, WORTH.fn],
    [when.pos !== undefined, when.pos === placeOf(type, when.fn ?? fn ?? ''), 0],
    [when.pull !== undefined, when.pull === manner?.pull, WORTH.fn],
    [when.type !== undefined, when.type === type, WORTH.type],
    [when.letter !== undefined, when.letter === manner?.letter, WORTH.letter],
    [when.state !== undefined, when.state === (manner?.state ?? 'steady'), WORTH.state],
    [when.venue !== undefined, when.venue === x.venue, WORTH.venue],
    [when.people !== undefined, when.people === x.people, WORTH.people],
    [when.did !== undefined, when.did !== undefined && x.did.includes(when.did), WORTH.did],
  ];
  if (has.some(([asked, holds]) => asked && !holds) || m.line.slots.some((slot) => !(slot in x.slots))) return null;
  let sum = has.reduce((all, [asked, , worth]) => all + (asked ? worth : 0), 0);
  if (manner) {
    const words = length(m, x.slots), [low, high] = manner.speaks.words;
    if (manner.state === 'bare' && words > high) return null;
    if (words < low || words > high) sum += WORTH.length;
    if (when.letter === undefined && m.line.text.includes('?') === asks) sum += WORTH.asks;
  }
  return sum;
}
const length = (m: Member, slots: Slots): Int => fill(m.line.text, slots).split(/\s+/).length;

/**
 * The best member of the first family that has one. A family without a member that fits is widened: first the place goes, then the function.
 * `most`: how many words are left. Lines that were used in this reign, or begin like one of the last three, are passed over.
 */
export function choose(lines: Lines, family: LineKey, x: Speaks, memory: Memory, dice: Dice, key: string[], most = 30): Member | null {
  const asks = x.manner ? dice.chance(x.manner.speaks.asks * 100, 'asks', ...key) : false;
  for (const wide of wider(family)) {
    const fits = lines.of(wide).flatMap((m) => {
      if (memory.used.has(m.id) || memory.opens.includes(m.opens) || length(m, x.slots) > most) return [];
      const worth = score(m, x, asks);
      return worth === null ? [] : [{ m, worth }];
    });
    const top = Math.max(...fits.map((f) => f.worth));
    const best = fits.filter((f) => f.worth === top);
    if (best.length > 0) return dice.pick(best, 'line', wide, ...key).m;
  }
  return null;
}
