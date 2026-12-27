/** Who knows what, from whom, and how surely. Nobody in the game knows a thing without a line in here. */
import type { Fact, FactId, Heard, How, Int, Minute, PersonId } from '@holds/contracts';
import { type C, now, type S, serves } from '../look.ts';
import { gains } from './gain.ts';

export interface Told { who: PersonId; news: Heard }

/** The last thing they heard of it. Somebody may first have guessed and later been sure. */
export function lastHeard(who: PersonId, fact: FactId, s: S): Heard | null {
  const list = s.slices.court.heard[who];
  if (!list) return null;
  for (let i = list.length - 1; i >= 0; i--) if (list[i]!.fact === fact) return list[i]!;
  return null;
}

const SURE: Record<How, Int> = { guessed: 0, told: 1, counted: 2, saw: 2 };
export const sameWords = (a: Heard['as'], b: Heard['as']): boolean => JSON.stringify(a) === JSON.stringify(b);
/** They tell the same story. Nobody expects two people to have counted alike. */
const sameStory = (a: Heard['as'], b: Heard['as']): boolean => JSON.stringify(a, (_k, x: unknown) => (typeof x === 'number' ? 0 : x)) === JSON.stringify(b, (_k, x: unknown) => (typeof x === 'number' ? 0 : x));

/**
 * Writes it down, and hands back the line if it was news to them. Nobody hears the same thing twice, with two exceptions: whoever has only guessed
 * until now hears it for sure, or a second voice, which owes the first nothing, says the same.
 */
export function learn(c: C, who: PersonId, f: Fact, how: How, from: PersonId | null, as: Heard['as'], keep: Int): Told | null {
  const old = lastHeard(who, f.id, c.s);
  let sure = how;
  if (old) {
    const second = old.how === 'guessed' && how === 'guessed' && confirms(from, old, f, who, as, c.s);
    if (second) sure = 'told';
    else if (SURE[how] <= SURE[old.how] || (old.how !== 'guessed' && sameWords(old.as, as))) return null;
  }
  const news: Heard = { fact: f.id, as, from: from === who ? null : from, at: now(c.s), how: sure }, list = (c.mine.heard[who] ??= []);
  list.push(news);
  if (list.length >= 2 * keep) list.splice(0, list.length - keep);
  return { who, news };
}
/** Somebody else than the first, who serves neither the first nor themselves by saying it, and tells the same story. */
const confirms = (from: PersonId | null, old: Heard, f: Fact, who: PersonId, as: Heard['as'], s: S): boolean => from !== null && isAnother(from, old, f, who, s) && sameStory(old.as, as);
/** A second voice for whoever has only guessed until now. */
export const isAnother = (from: PersonId, old: Heard, f: Fact, who: PersonId, s: S): boolean =>
  old.from !== null && from !== old.from && from !== who && !serves(from, old.from, s) && !serves(old.from, from, s) && !gains(from, f, who, s);

/** What somebody has heard lately, the newest first and each thing once. */
export function* recent(who: PersonId, s: S, since: Minute): Generator<Heard> {
  const list = s.slices.court.heard[who] ?? [], seen = new Set<FactId>();
  for (let i = list.length - 1; i >= 0 && list[i]!.at >= since; i--) if (!seen.has(list[i]!.fact)) { seen.add(list[i]!.fact); yield list[i]!; }
}
