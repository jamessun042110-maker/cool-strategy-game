/** What the men of one part do in the next breath: their sentence while they keep it, and otherwise their captain. */
import type { Act, Because, Field, FieldPart, Gap, Move, PersonId, Reason, Sentence } from '@holds/contracts';
import { FACES, facing, hasStandard, isOpen, type Front, type Leads, partOf, sentence, type Side, sideward, standardOf, wayOf } from './shape.ts';

/** `MindApi.fill`, with this very field in the State. */
export type Fill = (who: PersonId, told: Sentence, f: Field) => { does: Act[]; because: Because };
/** `to` is the front somebody turns on. `why` is there if the captain chose, and not the sentence. */
export interface Choice { move: Move; to: Front | null; why: Because | null }

const EVERY_GAP: Gap[] = ['about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];
const plain = (move: Move): Choice => ({ move, to: null, why: null });

/** Whether the men still do as they were told. Near breaking they do so only for a standard, or for a promise that still runs. */
export function keeps(f: Field, leads: Leads, side: Side, part: Front): boolean {
  const p = f.parts[side][part];
  if (p.captain && standardOf(f, p.captain)?.part === part) return true;
  return p.nerve >= 3 || (p.nerve === 2 && (hasStandard(f, leads, side, part) || p.memo.helpBy !== null || p.memo.backBy !== null));
}

export function choose(f: Field, leads: Leads, side: Side, part: Front, t: number, fill: Fill): Choice {
  const p = f.parts[side][part], told = p.told ?? sentence('hold'), way = wayOf(told.aim), open = isOpen(f, side, part, t), n = sideward(f, side, part, t);
  const kept = keeps(f, leads, side, part);
  if (told.aim === 'leave') return plain(kept || !p.captain ? 'give' : 'run');
  if (kept) {
    if (!open || way === 'give') return plain(way);
    if (facing(f, side, part).state === 'broken' && p.memo.fought && !p.memo.tempted && p.captain && !standardOf(f, p.captain)) {
      p.memo.tempted = true;
      const { does, because } = fill(p.captain, { ...told, left: told.left.filter((gap) => gap !== 'means') }, f);
      if (does[0]?.say?.aim === 'chase') return { move: 'chase', to: null, why: because };
    }
    return way === 'press' && n ? { move: 'turn', to: n, why: null } : plain('hold');
  }
  // Without a captain nobody is there who could become himself.
  if (!p.captain) return plain('hold');
  const { does: [act], because } = fill(p.captain, { ...told, left: EVERY_GAP }, f), aim = act?.say ? wayOf(act.say.aim) : 'hold';
  if (aim !== 'press') return { move: aim, to: null, why: because };
  const straight = partOf(act!.say!.about) === FACES[part];
  if (straight ? open : n === null) return straight && n ? { move: 'turn', to: n, why: because } : { move: straight || open ? 'hold' : 'charge', to: null, why: because };
  return straight ? { move: 'charge', to: null, why: because } : { move: 'turn', to: n, why: because };
}

/** A part that held and would go now. Some captains answer once a day that they stay where they are. */
export function stays(f: Field, p: FieldPart, fill: Fill): Because | null {
  if (!p.captain || p.memo.asked) return null;
  p.memo.asked = true;
  const { does, because } = fill(p.captain, { ...(p.told ?? sentence('hold')), left: EVERY_GAP }, f);
  return does[0]?.verb === 'stand' ? because : null;
}
export type { Reason };
