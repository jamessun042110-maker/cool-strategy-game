/** Who gains by a piece of news, and what they make of it when they tell it. */
import type { Fact, FactData, Heard, Int, PersonId, PowerId } from '@holds/contracts';
import { base, headOf, leaderOf, personOf, powerOf, type S, seatOf, serves, some } from '../look.ts';

/** The powers that stand better once this is believed. */
function better(f: Fact, s: S): (PowerId | null)[] {
  switch (f.kind) {
    case 'field.won': case 'raid.done': return [f.data.of];
    case 'field.lost': case 'place.left': case 'place.joined': return [f.data.to];
    // Whoever is named, whoever is called and what somebody lays claim to are said aloud, so there is nothing to doubt.
    default: return [];
  }
}
/** What somebody may boast of. */
const DEEDS: readonly Fact['kind'][] = ['field.won', 'raid.done'];

/**
 * Whether the teller has something to gain if this listener believes it: their own power looks stronger to somebody of another, or they boast of
 * what they did themselves. Such news is no more than a guess until somebody else says so.
 */
export function gains(teller: PersonId, f: Fact, listener: PersonId, s: S): boolean {
  // Whoever is called hears that they are called. There is nothing to believe in that.
  if (teller === listener || (f.kind === 'war.called' && f.act?.to.includes(listener))) return false;
  if (teller === f.by && DEEDS.includes(f.kind)) return true;
  // A town that has gone over says so itself, and whoever hears it from there believes it.
  if ((f.kind === 'place.left' || f.kind === 'place.joined') && f.where && seatOf(teller, s) === base(f.where)) return false;
  const side = powerOf(teller, s);
  return side !== null && better(f, s).includes(side) && powerOf(listener, s) !== side;
}

/** Up to twenty it is the number itself. Beyond that people say thirty, or a hundred and fifty. */
export function round(n: Int): Int {
  const step = n < 20 ? 1 : n < 200 ? 10 : n < 1000 ? 50 : 100;
  return Math.round(n / step) * step;
}
/** By how many per cent a number grows or shrinks in the mouth of somebody who would rather have it so. An honest person leaves it as it is. */
const BENDS = [50, 35, 20, 10, 0, 0] as const;

/**
 * What somebody makes of a thing when they pass it on. Two people only ever change it: one who cannot count and says about, and one who would like
 * it to be otherwise. Null for the way things are without a number.
 */
export function retold(teller: PersonId, f: Fact, as: Heard['as'], how: Heard['how'], s: S): Heard['as'] {
  // Nobody puts other words into the leader's mouth.
  if (as === null || teller === leaderOf(s)) return as;
  const p = personOf(teller, s), side = powerOf(teller, s), bend = BENDS[p?.honesty ?? 3]!, saw = how === 'saw' || how === 'counted', counts = (p?.skill.count ?? 2) >= 4;
  /** `wish`: 1 if they would like it larger, -1 smaller, 0 if it is all the same to them. */
  const say = (n: Int, wish: Int): Int => {
    const said = Math.floor((n * (100 + wish * bend)) / 100);
    return said === n && saw && counts ? n : Math.max(n > 0 ? 1 : 0, round(said));
  };
  const at = f.where ? s.slices.land.places[base(f.where)]?.answersTo ?? null : null, theirs = side !== null && at === side;
  switch (f.kind) {
    case 'field.won': { const d = as as FactData['field.won'], w = side === d.of ? 1 : side !== null && side === d.over ? -1 : 0; return { ...d, men: [say(d.men[0], -w), say(d.men[1], w)], lost: say(d.lost, -w) }; }
    case 'field.lost': { const d = as as FactData['field.lost'], w = side === d.of ? 1 : side !== null && side === d.to ? -1 : 0; return { ...d, men: [say(d.men[0], -w), say(d.men[1], w)], lost: say(d.lost, -w) }; }
    case 'raid.done': {
      const d = as as FactData['raid.done'], w = side !== null && side === d.of ? -1 : theirs ? 1 : 0, took: FactData['raid.done']['took'] = {};
      for (const k of ['grain', 'silver', 'hands'] as const) if (some(d.took[k])) took[k] = say(d.took[k]!, w);
      return { ...d, took };
    }
    case 'place.burned': { const d = as as FactData['place.burned'], w = f.by && serves(teller, f.by, s) ? -1 : theirs ? 1 : 0; return { ...d, households: say(d.households, w) }; }
    case 'starved': case 'moved-house': { const d = as as FactData['starved']; return { ...d, households: say(d.households, side !== null && headOf(teller, s) ? -1 : theirs ? 1 : 0) }; }
    case 'enemy-in-sight': { const d = as as FactData['enemy-in-sight']; return { ...d, men: say(d.men, theirs ? 1 : 0) }; }
    case 'band.arrived': case 'band.left': { const d = as as FactData['band.arrived']; return some(d.men) ? { ...d, men: say(d.men, 0) } : d; }
    // Whoever had a hand in a death says that it was a fall, or a fever.
    case 'person.died': { const d = as as FactData['person.died']; return d.of === 'violence' && f.by && f.by !== teller && serves(teller, f.by, s) && bend > 0 ? { of: 'accident' } : d; }
    default: return as;
  }
}
