/** What a leader does whom nobody plays. The same acts as the player's, one a breath, and nothing cleverer than section 9 of war.md. */
import type { Act, PartId, PersonId, PlaceId } from '@holds/contracts';
import type { Fight } from './breath.ts';
import { FACES, type Front, goesRound, hasGone, hasReserve, inLine, isSmall, other, type Side, standardOf } from './shape.ts';

export const order = (by: PersonId, verb: Act['verb'], at: PlaceId, about: PartId | null = null, more: Partial<Act> = {}): Act =>
  ({ by, verb, to: [], venue: 'hall', at, before: [], about, say: null, give: [], want: [], until: null, ...more });

/** If two places need the reserve equally, the middle comes first. */
const NEEDS: readonly Front[] = ['middle', 'left', 'right'];

/** Where the reserve is wanted: at a part that went, then at the lowest one near breaking that has met the enemy, then round a side once their reserve is spent. */
export function wanted(fight: Fight, side: Side): Front | null {
  const f = fight.field, mine = f.parts[side];
  const gone = NEEDS.find((part) => hasGone(mine[part]));
  if (gone) return gone;
  let low: Front | null = null;
  for (const part of NEEDS) { const p = mine[part]; if (inLine(p) && p.nerve <= 2 && p.memo.fought && (!low || p.nerve < mine[low].nerve)) low = part; }
  if (low) return low;
  if (!isSmall(f) || !goesRound(f) || hasReserve(f, other(side))) return null;
  // Round the side where nobody stands yet.
  return (['left', 'right'] as const).find((part) => mine[part].state === 'spent' && f.parts[other(side)][FACES[part]].state === 'spent') ?? null;
}
export function leader(fight: Fight, side: Side): Act | null {
  const who = fight.leads[side], f = fight.field;
  if (!who) return null;
  const ready = inLine(f.parts[side].reserve) && !fight.coming.some((x) => x.side === side && x.act.verb === 'loose');
  const part = ready ? wanted(fight, side) : null;
  if (part) return order(who, 'loose', f.at, `x:${part}`);
  return standardOf(f, who) ? order(who, 'stand', f.at) : null;
}
