/** What a leader does whom nobody plays. The same acts as the player's, one a breath, and nothing cleverer than section 9 of war.md. */
import type { Act, Field, PartId, PersonId, PlaceId } from '@holds/contracts';
import type { Fight } from './breath.ts';
import { FACES, facing, type Front, goesRound, hasGone, hasReserve, inLine, isFront, isSmall, other, sentence, type Side, standardOf } from './shape.ts';

export const order = (by: PersonId, verb: Act['verb'], at: PlaceId, about: PartId | null = null, more: Partial<Act> = {}): Act =>
  ({ by, verb, to: [], venue: 'hall', at, before: [], about, say: null, give: [], want: [], until: null, ...more });

/** If two places need the reserve equally, the middle comes first. */
const NEEDS: readonly Front[] = ['middle', 'left', 'right'], PATIENT = 4;

/** Where the others can be broken in one blow: they are strung out, or they waver in front of somebody who stands. */
export const gap = (f: Field, side: Side): Front | null =>
  NEEDS.find((part) => { const e = f.parts[other(side)][FACES[part]]; return inLine(e) && inLine(f.parts[side][part]) && e.riding !== undefined && (e.riding.strung > 0 || (e.memo.fought && e.nerve <= 2)); }) ?? null;
/** Where the reserve is wanted: at a part that went, then at the lowest one near breaking that has met the enemy, then round a side once their reserve is spent. */
export function wanted(fight: Fight, side: Side): Front | null {
  const f = fight.field, mine = f.parts[side];
  const gone = NEEDS.find((part) => hasGone(mine[part])), told = mine.reserve.told;
  if (gone) return gone;
  if (mine.reserve.riding) {
    // They lie in wait for something. Nobody calls them away from it before the morning is half over.
    if (told?.ifThen && f.breath <= PATIENT) return null;
    const open = told?.aim === 'take' ? gap(f, side) : null;
    if (open) return open;
  }
  let low: Front | null = null;
  for (const part of NEEDS) { const p = mine[part]; if (inLine(p) && p.nerve <= 2 && p.memo.fought && (!low || p.nerve < mine[low].nerve)) low = part; }
  if (low) return low;
  if (!isSmall(f) || !goesRound(f) || hasReserve(f, other(side))) return null;
  // Round the side where nobody stands yet.
  return (['left', 'right'] as const).find((part) => mine[part].state === 'spent' && f.parts[other(side)][FACES[part]].state === 'spent') ?? null;
}
/** Where he stands himself, he sees when they waver, and does not need to be told that this is the moment. */
function strikes(f: Field, side: Side, who: PersonId): Act | null {
  const part = standardOf(f, who)?.part, p = part && f.parts[side][part];
  if (!p || !part || !isFront(part) || !inLine(p) || !p.riding || p.riding.wind < 1 || p.riding.strung > 0 || p.nerve < 2 || p.told?.aim === 'take') return null;
  const e = facing(f, side, part);
  return inLine(e) && e.memo.fought && (e.riding!.strung > 0 || e.nerve <= 1) && 2 * p.men >= e.men ? order(who, 'shout', f.at, `x:${part}`, { say: sentence('take') }) : null;
}
export function leader(fight: Fight, side: Side): Act | null {
  const who = fight.leads[side], f = fight.field;
  if (!who) return null;
  const ready = inLine(f.parts[side].reserve) && !fight.coming.some((x) => x.side === side && x.act.verb === 'loose');
  const part = ready ? wanted(fight, side) : null;
  if (part) return order(who, 'loose', f.at, `x:${part}`);
  return strikes(f, side, who) ?? (standardOf(f, who) ? order(who, 'stand', f.at) : null);
}
