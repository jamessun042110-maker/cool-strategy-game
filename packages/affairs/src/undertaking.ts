/** Something the leader wants and nobody asked for (time-and-trouble.md, section 6, "Undertakings"). An affair like any other, whose `of` is the leader. */
import type { Affair, AffairId, Aim, Fact, Goal, PersonId, Ref, Verb } from '@holds/contracts';
import { base, type C, isPerson, isPlace, overPlace, sort } from './look.ts';
import type { Out } from './out.ts';
import { plan, type Try } from './step.ts';

/** What serves a wish of this sort, beside what others would try who want the like. */
const SERVES: Partial<Record<string, readonly (readonly [Verb, Aim | null])[]>> = {
  'holds l': [['go', 'find-out'], ['go', 'win-over'], ['offer', null], ['go', 'build']], 'gets l': [['go', 'win-over'], ['go', 'find-out'], ['offer', null], ['go', 'take']],
  'comes r': [['go', 'build'], ['ask', null]], 'stays p': [['offer', null], ['go', 'settle'], ['ask', null]], 'marries p': [['go', 'marry'], ['offer', null], ['ask', null]],
  'returns p': [['go', 'bring'], ['ask', null], ['offer', null]], 'moves n': [['go', 'settle'], ['offer', null]], 'learns p': [['go', 'find-out'], ['ask', null]],
};
/** What each way costs the leader. A step waits until somebody has given it. */
const COSTS: Partial<Record<Aim | Verb, readonly [Ref, number]>> = { build: ['s:hands', 20], take: ['s:hands', 40], offer: ['s:silver', 10], marry: ['s:silver', 15], settle: ['s:grain', 30], 'win-over': ['s:silver', 5] };

const sortOf = (g: Goal): string => sort(g.what ?? g.who);
/** Who can say yes to it: the person it is about, or whoever rules or holds the place. */
function other(a: Affair, c: C): PersonId | null {
  const { who, what } = a.wish, leader = c.s.slices.court.leader;
  const at = isPlace(what) ? what : isPlace(who) ? who : null;
  const land = at ? c.s.slices.land.places[base(at)] : undefined;
  return [what, who, land?.holder, at ? overPlace(at, c.s) : null].find((x): x is PersonId => isPerson(x as Ref) && x !== leader && x !== a.inCharge) ?? null;
}
export function ways(a: Affair, c: C): Try[] {
  const found = new Map<string, Try>(), to = other(a, c), about = a.wish.what ?? a.wish.who;
  const add = (verb: Verb, aim: Aim | null, sign: string) => {
    const key = `${verb} ${aim ?? ''}`;
    if (found.has(key) || (verb !== 'go' && !to)) return;
    found.set(key, { verb, aim, about, needs: [], sign, ...(verb === 'go' || !to ? {} : { to }) });
  };
  for (const [verb, aim] of SERVES[`${a.wish.that} ${sortOf(a.wish)}`] ?? [['go', 'find-out'], ['ask', null]] as const) add(verb, aim, `sign.undertaking.${aim ?? verb}`);
  for (const k of c.content.affairs) if (k.wish.that === a.wish.that && sortOf(k.wish) === sortOf(a.wish)) for (const w of k.ways) if (['go', 'offer', 'ask'].includes(w.verb) && w.aim !== 'collect' && w.aim !== 'govern') add(w.verb, w.aim, w.sign);
  return [...found.values()];
}
export const priceOf = (a: Affair): Goal | null => {
  const x = COSTS[(a.next?.say?.aim ?? a.next?.verb) as Aim];
  return x && a.inCharge ? { that: 'gets', who: a.inCharge, what: x[0], n: x[1] } : null;
};

export const mineOpen = (c: C): Affair[] => Object.values(c.mine.open).filter((a) => a.kind === 'undertaking');
/** "Somebody ought to build a bridge here, and it is you." Said to one person, with others listening. */
export function begins(f: Fact, c: C, o: Out): void {
  const a = f.act, leader = c.s.slices.court.leader;
  if (f.kind !== 'order.given' || f.by !== leader || a?.by !== leader) return;
  if (a.say?.aim === 'leave' && a.say.about && sort(a.say.about) === 'a') { delete c.mine.open[a.say.about as AffairId]; return; }
  const wish = a.want[0];
  if (!wish || a.before.length === 0 || !a.to[0] || mineOpen(c).length >= c.tune('undertaking.most')) return;
  const { now } = c.s.slices.time, id = `a:${now}.undertaking.${sort(wish.what ?? wish.who)}${mineOpen(c).length}` as AffairId;
  const u: Affair = { id, kind: 'undertaking', of: leader, inCharge: a.to[0], wish, next: null, notBefore: now, needs: [], signs: [], since: f.id, moved: now, tried: [], roles: {} };
  c.mine.open[id] = u;
  plan(u, c, o);
}
