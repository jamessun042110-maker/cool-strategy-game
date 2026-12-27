/** A captain in a battle: near breaking the letter goes first and then the type, and a broken enemy tempts. */
import type { Act, Because, Decision, Field, Part, PersonId, PlaceId, Sentence, SociType } from '@holds/contracts';
import { leans } from '../shs/rules.ts';
import { codeOf, innerOf, leaderOf, type S } from '../who.ts';
import { because, reason } from './reasons.ts';
import { jobOf, temptation } from './fill.ts';

const OPPOSITE: Record<Part, Part> = { left: 'right', middle: 'middle', right: 'left', reserve: 'middle' };
const BESIDE: Record<Part, Part> = { left: 'middle', middle: 'left', right: 'middle', reserve: 'left' };
type Move = 'charge' | 'turn' | 'hold' | 'give';
/** Where the letters are gone, the type does what its group does. */
const GROUP: Record<SociType, Move> = {
  ESE: 'charge', EIE: 'charge', LIE: 'charge', LSE: 'charge', ILE: 'turn', SLE: 'turn', SEE: 'turn', IEE: 'turn',
  LII: 'hold', LSI: 'hold', ESI: 'hold', EII: 'hold', SEI: 'give', IEI: 'give', ILI: 'give', SLI: 'give',
};
/** When a job goes badly the four groups do the same as in a battle: again, elsewhere, stand, or away whole. */
export const whenBadly = (type: SociType): Move => GROUP[type];
const OF_LETTER = { D: 'charge', C: 'turn', N: 'hold', H: 'give' } as const;

function partOf(who: PersonId, field: Field): { side: 0 | 1; part: Part } | null {
  for (const side of [0, 1] as const) for (const part of ['left', 'middle', 'right', 'reserve'] as const) if (field.parts[side][part].captain === who) return { side, part };
  return null;
}
/** Null if this person stands in no battle. */
export function stand(who: PersonId, told: Sentence, s: S, answer?: Decision['does']): { does: Act[]; because: Because } | null {
  const field = s.slices.war.field, c = codeOf(who, s), mine = field && partOf(who, field);
  if (!field || !mine || !c || field.breath < 1) return null;
  const p = field.parts[mine.side][mine.part], load = innerOf(who, s).load, opposite = OPPOSITE[mine.part], plain = reason(who, 'habit', 1, null, s);
  const tell = (aim: Sentence['aim'], about: Part | null): Act => ({
    by: who, verb: 'order', to: [], venue: 'hall', at: field.at, before: [], about: about ? `x:${about}` : null, give: [], want: [], until: null,
    say: { ...told, aim, about: about ? `x:${about}` : told.about, at: field.at, doNot: null, ifThen: null, tellMe: null, left: [] },
  });
  if (told.left.length < 8) {
    // The line before them has broken, and they still have their wits about them: do they run after it?
    const chase = tell('chase', opposite), line = field.fronts.length === 1 ? 0 : ['left', 'middle', 'right'].indexOf(mine.part), wet = !!field.fronts[line]?.wet;
    const from = field.parts[mine.side === 0 ? 1 : 0][opposite].bands.map((b) => s.slices.war.bands[b]?.at).find((x) => typeof x === 'string') ?? field.at;
    const job = { say: told, by: s.slices.rivals.powers[field.sides[mine.side]]?.head ?? leaderOf(s), does: answer ?? jobOf(who, s)?.does ?? 'usual' };
    const t = temptation(who, { ...chase, verb: 'go', at: from as PlaceId, say: { ...chase.say!, at: from as PlaceId } }, job, s, wet);
    return { does: [t.sum >= 1 ? chase : tell('hold', null)], because: t.because };
  }
  if (p.nerve === 0) {
    if (c.type !== 'LSI' && c.type !== 'ESI') return { does: [], because: [plain] };
    return { does: [{ ...tell('hold', null), verb: 'stand', say: null }], because: [reason(who, 'order', 2, null, s)] };
  }
  const bare = p.nerve <= 1 || load >= 7, move = bare ? GROUP[c.type] : OF_LETTER[c.order[0]];
  const why = because([bare ? reason(who, 'load', -2, null, s) : { ...plain, weight: Math.max(1, Math.abs(leans(c, 'hold_alone'))) }], plain);
  if (move === 'charge') return { does: [tell('take', opposite)], because: why };
  if (move === 'turn') return { does: [tell('take', BESIDE[opposite])], because: why };
  return { does: [tell(move === 'hold' ? 'hold' : 'come-back', null)], because: why };
}
