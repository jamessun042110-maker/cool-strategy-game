/** What can be seen and heard of somebody: how they speak here and now, and how they sit. No screen ever sees the letter behind it. */
import type { Bearing, Int, Kit, Letter, Manner, PersonId, Venue } from '@holds/contracts';
import { activeLetter, fnAt, isNear, temper } from '../shs/rules.ts';
import { T } from '../shs/table.ts';
import { cardOf, codeOf, DAY, distance, innerOf, isKin, leaderOf, openInjury, type S, stanceOf } from '../who.ts';
import { nearer, outcome } from './goals.ts';
import { impact } from './read.ts';

const SPEAKS: Record<Letter, { words: [Int, Int]; directness: Int; asks: Int }> = {
  D: { words: [5, 16], directness: 3, asks: 1 }, C: { words: [8, 28], directness: 1, asks: 3 }, N: { words: [3, 18], directness: 2, asks: 2 }, H: { words: [8, 22], directness: 1, asks: 6 },
};
export function manner(who: PersonId, venue: Venue, s: S, to: PersonId = leaderOf(s)): Manner {
  const c = codeOf(who, s), load = innerOf(who, s).load;
  if (!c) return { fn: 'R', letter: null, pull: null, state: 'steady', speaks: { words: [5, 18], directness: 2, asks: 2, reachesFor: ['R', 'S'], never: 'F' } };
  const letter = activeLetter(c, distance(who, to, venue, s), load), state = load >= 10 ? 'broken' : load >= 7 ? 'bare' : load >= 4 ? 'flaring' : 'steady';
  const tone = state === 'broken' ? { words: [0, 0] as [Int, Int], directness: 0, asks: 0 } : state === 'bare' ? { words: [1, 8] as [Int, Int], directness: 3, asks: 0 }
    : letter ? SPEAKS[letter] : { words: [8, 28] as [Int, Int], directness: 2, asks: 2 };
  return { fn: load >= 7 ? fnAt(c.type, 5) : c.accent ?? fnAt(c.type, 2), letter, pull: c.accent, state, speaks: { ...tone, reachesFor: [fnAt(c.type, 1), fnAt(c.type, 2)], never: fnAt(c.type, 7) } };
}

const HALL: Record<Letter, NonNullable<Bearing['habit']>> = { D: 'square', C: 'sideways', N: 'upright', H: 'set-back' };
const CLOSE: Record<Letter, NonNullable<Bearing['habit']>> = { D: 'good-seat', C: 'feet-up', N: 'sleeves-up', H: 'cup-in-hands' };

export function bearing(k: Kit, who: PersonId, venue: Venue, s: S, to: PersonId = leaderOf(s)): Bearing {
  const c = codeOf(who, s), inner = innerOf(who, s), room = isNear(venue);
  if (!c) return { pose: 'still', at: null, tired: 0, hands: null };
  const where = distance(who, to, venue, s), letter = activeLetter(c, where, inner.load), shows = T.letter[letter ?? c.order[0]].showsAt;
  const tired = inner.load >= 10 ? 3 : inner.load < shows ? (inner.load >= 7 && shows < 8 ? 2 : 0) : inner.load >= 7 ? 2 : 1, hands = c.accent ? `gesture.${c.accent}` : null;
  const pose = poseOf(k, who, room, letter, s, to), habit = letter ? (isNear(where) ? CLOSE : HALL)[letter] : undefined;
  return { ...pose, tired, hands, ...(habit ? { habit } : {}) };
}
function poseOf(k: Kit, who: PersonId, room: boolean, letter: Letter | null, s: S, to: PersonId): Pick<Bearing, 'pose' | 'at'> {
  const c = codeOf(who, s)!, load = innerOf(who, s).load, now = s.slices.time.now, m = s.slices.affairs.meeting, inIt = !!m && m.who.includes(who), x = stanceOf(who, to, s), card = cardOf(who, s);
  const is = (pose: Bearing['pose'], at: PersonId | null = null): Pick<Bearing, 'pose' | 'at'> => ({ pose, at });
  if (inIt && m.patience[who] === 1) return is('looking-at-door');
  const last = s.slices.mind.landed[who], f = last && s.facts[last.fact], fresh = !!f && f.by === to && (now - f.at < 240 || (inIt && m.said.includes(f.id))), step = fresh ? last!.step : 0;
  if (room) {
    // The breath in which the talk turns.
    if (inIt && m.breath === 2 && distance(who, to, 'table', s) === 'table' && !isKin(who, to, s)) return step < 0 ? is('turned-away', to) : is('moved-closer', to);
    if (load >= 10 || mourns(who, s)) return is('face-in-hands');
    if (load >= 7) return is('slumped');
    if (openInjury(x)) return is('turned-away', to);
    if (step > 0) return letter === 'C' ? is('laughing') : is('moved-closer', to);
  }
  const quiet = !room && temper(c).visible === 'hardly', calm = room ? is('hands-busy') : is('still');
  if (fresh && nearer(card.fear, outcome(f, s))) return quiet ? calm : is('nodding-fast');
  const took = fresh ? impact(k, who, c, f, undefined, s).noticed[0] : undefined;
  const present = fresh ? f.who.find((y) => y !== who && y !== to && (card.caresFor.includes(y) || card.watches.includes(y))) : undefined;
  if (present) return quiet ? calm : is('looking-at', present);
  if (openInjury(x) || step < 0 || (took?.on && took.charge.mode === 'pressed' && (took.place === 1 || took.place === 5))) return quiet ? calm : is('jaw-set', to);
  if (took && (took.place === 7 || took.place === 8)) return is('eyes-shut');
  if (took && (took.place === 2 || took.place === 6)) return is('leaning-in', to);
  if (letter === 'C' && step > 0) return is('amused');
  if ((s.slices.mind.silences[who] ?? []).some((q) => q.about === to && q.rung >= 3)) return is('looking-down');
  return calm;
}
/** Somebody of theirs has died within the week. */
function mourns(who: PersonId, s: S): boolean {
  const heard = s.slices.court.heard[who] ?? [], now = s.slices.time.now, card = cardOf(who, s);
  for (let i = heard.length - 1; i >= 0 && now - heard[i]!.at < 7 * DAY; i--) {
    const f = s.facts[heard[i]!.fact];
    if (f?.kind === 'person.died' && f.who.some((x) => isKin(who, x, s) || card.caresFor.includes(x))) return true;
  }
  return false;
}
