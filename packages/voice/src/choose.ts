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
  /** Whom the speaker has, as `sibling.m`. A line about a brother is not for somebody whose brother the player may know. */
  kin: readonly string[];
}
export interface Memory { used: ReadonlySet<string>; opens: readonly string[] }

const WORTH = { reason: 8, fn: 5, state: 4, letter: 3, venue: 2, people: 1, type: 5, did: 5, length: -2, asks: 2, step: -3, frame: -3, any: -12, slot: 4, used: -6, opens: -2, vague: -20 } as const;
/** What a line without a single fact in it is silent about, although the speaker knows it. Whoever reads it quickly has to hear what is meant. */
/** Here a line has to tell what it is about. At the end of a reign somebody may as well say only that they are glad to have come. */
const TELLS = /^(?:tell|answer|because|why|quiet|done|bent|say|ask|unknown|vow|demand|sentence)\./;
/** These words only stand in for others. */
const STAND = new Set(['he', 'him', 'his', 'you']);
const SAYS = ['deed', 'do', 'thing', 'hope', 'fear', 'line', 'word', 'ask', 'want', 'give', 'claim'];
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
  if (has.some(([asked, holds]) => asked && !holds) || m.line.slots.some((slot) => !(slot in x.slots)) || m.mine.some((k) => x.kin.includes(k))) return null;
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
 * The best member of a family, or of a wider one: first the place goes, then the function. Every step wider costs a line something, so that one
 * made for this person still beats one that anybody could say about this very thing.
 * What fits any news at all is said when nothing is left that speaks of this one, and "Somebody has died" only by somebody who knows no more.
 * The more of what is known a line says, the better. One that was heard lately, or begins like one of the last three, has to say more than the others.
 * `most`: how many words are left.
 */
export function choose(lines: Lines, family: LineKey, x: Speaks, memory: Memory, dice: Dice, key: string[], most = 50): Member | null {
  const asks = x.manner ? dice.chance(x.manner.speaks.asks * 100, 'asks', ...key) : false;
  const fits = wider(family).flatMap((wide, step) => lines.of(wide).flatMap((m) => {
    if (length(m, x.slots) > most) return [];
    const worth = score(m, x, asks), heard = (memory.used.has(m.id) ? WORTH.used : 0) + (memory.opens.includes(m.opens) ? WORTH.opens : 0);
    const says = m.line.slots.filter((slot) => !STAND.has(slot)).length, tells = !TELLS.test(wide) ? 0 : says > 0 ? says * WORTH.slot : SAYS.some((slot) => slot in x.slots) ? WORTH.vague : 0;
    return worth === null ? [] : [{ m, worth: worth + heard + tells + step * WORTH.step + (!/\.(?:any|small)$/.test(wide) ? 0 : m.line.when.type ? WORTH.frame : WORTH.any) }];
  }));
  const top = Math.max(...fits.map((f) => f.worth)), best = fits.filter((f) => f.worth === top);
  return best.length > 0 ? dice.pick(best, 'line', family, ...key).m : null;
}
