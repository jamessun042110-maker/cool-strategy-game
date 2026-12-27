/**
 * What somebody does about a wish of their own, when none of the forty kinds is there for them. The wish is written on their card, by whoever they
 * are. Here stands only what a wish of that sort lets anybody try. A way with `busy` is one they keep for a time when the leader is not looking.
 */
import type { AffairKind, Aim, Goal, Ref, Verb } from '@holds/contracts';
import { sort } from './look.ts';
import type { Try } from './step.ts';

interface Deed { verb: Verb; aim: Aim; about?: 'who'; busy?: true }
const DEEDS: Partial<Record<string, readonly Deed[]>> = {
  'gets l': [{ verb: 'go', aim: 'take', busy: true }], 'holds l': [{ verb: 'go', aim: 'guard', about: 'who' }],
  'returns l': [{ verb: 'go', aim: 'bring', about: 'who' }], 'marries p': [{ verb: 'go', aim: 'marry' }],
  'gets s': [{ verb: 'go', aim: 'collect', busy: true }], 'pays p': [{ verb: 'go', aim: 'collect', about: 'who' }],
  'gets j': [{ verb: 'go', aim: 'govern', busy: true }], 'gets w': [{ verb: 'go', aim: 'win-over', busy: true }], 'holds p': [{ verb: 'go', aim: 'win-over', about: 'who' }],
};
const away: Goal = { that: 'is-away', who: 'p:$leader', what: null };
export function ownWays(kind: AffairKind, wish: Goal): Try[] {
  const about = (d: Deed): Ref | undefined => (d.about ? wish.who : undefined);
  const deeds = (DEEDS[`${wish.that} ${sort(wish.what ?? wish.who)}`] ?? []).map((d): Try => {
    const x = about(d);
    return { verb: d.verb, aim: d.aim, needs: d.busy ? [away] : [], sign: `${kind.ways[0]?.sign.replace(/\.\d+$/, '') ?? 'sign.own-wish'}.${d.aim}`, ...(x ? { about: x } : {}) };
  });
  return [...deeds, ...kind.ways];
}
