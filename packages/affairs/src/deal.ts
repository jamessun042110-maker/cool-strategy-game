/** The campaign begins in the middle (time-and-trouble.md, section 6, "The deal starts in the middle"). */
import type { Affair, PersonId, Setup } from '@holds/contracts';
import { birth } from './birth.ts';
import { touches } from './demand.ts';
import { byId, type C, DAY, headed, powerOf } from './look.ts';
import type { Out } from './out.ts';
import { isKnot } from './shape.ts';
import { set } from './step.ts';

/** Forty-five people are already at something. Then the days are dealt until the first weeks are neither empty nor impossible. */
export function deal(_setup: Setup, c: C, o: Out): void {
  const own = headed(c.s.slices.court.leader, c.s), l = { s: c.s, ask: c.ask };
  const all = (Object.keys(c.s.slices.mind.cards) as PersonId[]).filter((x) => x !== c.s.slices.court.leader);
  const rank = new Map(all.map((x) => [x, c.dice.int(0, 999, 'deal-order', x) + (own !== null && powerOf(x, l) === own ? 0 : 400)]));
  all.sort((a, b) => (rank.get(a) as number) - (rank.get(b) as number) || byId(a, b));
  for (const who of all) { if (Object.keys(c.mine.open).length >= c.tune('affairs.start')) break; birth(who, c, o, { dealt: 0 }); }
  const begun = Object.values(c.mine.open).filter((a) => a.next);
  const near = begun.filter((a) => a.next && touches(a.next, c));
  for (let n = 0; n < 300; n++) {
    for (const a of begun) a.notBefore = day(a, n, c);
    if (fair(near)) break;
  }
  for (const a of begun) set(a, c, o);
}
const day = (a: Affair, n: number, c: C): number => c.dice.int(3, 75, 'deal', a.id, String(n)) * DAY + c.dice.int(7, 17, 'deal-hour', a.id) * 60;
function fair(near: readonly Affair[]): boolean {
  const by = (d: number) => near.filter((a) => a.notBefore < d * DAY).length;
  if (by(11) < 1 || by(26) < 2 || by(61) < 4 || by(61) > 6) return false;
  const past = near.map((a) => ({ opens: a.notBefore, closes: a.notBefore + 3 * DAY, hurts: 'place' as const }));
  for (let d = 45; d <= 80; d++) if (isKnot(past, d)) return true;
  return false;
}
