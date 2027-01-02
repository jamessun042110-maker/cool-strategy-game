/** Rulers who answer to another ruler: how they come under, and how they go. What one of them pays is Land's, and who they bring is War's. */
import type { Due, Fact, FactId, FactOf, Minute, NewFact, PersonId, Power, PowerId } from '@holds/contracts';
import { base, byId, DAY, due, headed, nothing, YEAR, type C, type Out } from '../half.ts';
import { realm, waits } from './house.ts';
import { alive, lately, powerOf, present, refusal, turned } from './words.ts';

type S = Pick<C, 's'>;
/** A ruler has given up their whole power, and not a place or a field. Then it is said about that power. */
const whole = (f: Fact, of: PowerId): f is FactOf<'yielded'> => f.kind === 'yielded' && f.data.place === null && f.act?.about === of;
/** When the one who rules now last gave in, as far back as that minute. Nobody inherits it. */
function gave(c: S, w: Power, since: Minute): FactOf<'yielded'> | null {
  for (const f of lately(c, w.id, since)) if (f.by === w.head && whole(f, w.id)) return f;
  return null;
}
/** Since that minute they have given in to one of these, or to somebody under one of these. Whoever was under them before said yes all the same. */
export function bowed(c: S, who: PersonId | null, to: readonly (PowerId | undefined)[], since: Minute): boolean {
  const w = who ? powerOf(c, who) : null, f = w && gave(c, w, since);
  return !!f && (to.includes(f.data.to) || (w.under !== null && to.includes(w.under)));
}
/** Whom a ruler spares without a treaty: whoever they answer to, whoever answers to them, and if both answer to a third, whoever one of them gave in to. */
export function near(c: S, me: Power): PowerId[] {
  const mine = me.under ? gave(c, me, 0)?.data.to : null;
  return Object.values(c.s.slices.rivals.powers).filter((w) => w.id !== me.id && (w.id === me.under || w.under === me.id || (me.under !== null && w.under === me.under && (mine === w.id || gave(c, w, 0)?.data.to === me.id)))).map((w) => w.id);
}

/**
 * Somebody has given themselves up with everything that answers to them. They go on ruling it, under whoever they gave it to. Nobody answers to
 * somebody who answers to somebody else. What the two had sworn to each other before is over with this, and nobody has broken it.
 */
export function gaveIn(f: FactOf<'yielded'>, c: C): Out {
  const { powers } = c.mine, me = f.by ? headed(powers, f.by) : null, to = powers[f.data.to];
  if (!me || !whole(f, me.id) || !to || to.id === me.id) return nothing(c);
  // If the other one answered to them until now, he is free first, and stands above them from now on.
  const freed = frees(c, me.id, f), over = to.under ?? to.id, facts = [...freed, answers(c, me, over, f)];
  const both = [me.head, powers[over]?.head], { vows } = c.s.slices.court;
  const peace = Object.values(vows).filter((v) => v.kind === 'treaty' && v.state === 'open' && (v.words.about === me.id || v.words.about === me.under) && both.includes(v.by) && both.includes(v.to[0]));
  return { ...nothing(c), facts, dues: peace.map((v): Due => ({ at: c.s.slices.time.now, to: 'court', what: 'vow.ends', data: { vow: v.id, state: 'released', cause: [f.id], by: null } })) };
}
/** From now on this power answers to that one, or to nobody. Whoever saw what it came from has seen this too, and otherwise whoever is at home there. */
function answers(c: C, w: Power, to: PowerId | null, f: Fact | undefined): NewFact<'ruler.under'> {
  const from = w.under, other = to ?? from, high = other ? c.mine.powers[other]?.head : null;
  w.under = to;
  return {
    kind: 'ruler.under', at: c.s.slices.time.now, where: f?.where ?? w.seat, by: w.head, who: high ? [high] : [], act: f?.act ?? null, data: { of: w.id, from, to }, charges: [],
    cause: f ? [f.id] : [], seenBy: f ? [...new Set([...f.seenBy, ...(f.by ? [f.by] : [])])] : present(c, w.seat),
  };
}
/** Nobody answers to this power any more. */
export const frees = (c: C, of: PowerId, f?: Fact): NewFact<'ruler.under'>[] => Object.values(c.mine.powers).filter((w) => w.under === of).sort(byId).map((w) => answers(c, w, null, f));
/** One of the two has said to the other that it is over, and now the other knows. It is said about the lesser one's own power, so that no treaty is meant by it. */
export function goes(who: PersonId, f: FactOf<'said'>, c: C): Out {
  const a = f.act, out = nothing(c);
  if (a?.verb !== 'refuse' || !a.to.includes(who) || !a.about?.startsWith('w:')) return out;
  const one = headed(c.mine.powers, a.by), other = headed(c.mine.powers, who);
  for (const [low, high] of [[one, other], [other, one]]) {
    if (!low || !high || low.under !== high.id || a.about !== low.id) continue;
    // Whoever has given in again since it was written is under them by the newer word.
    const way = a.venue === 'letter' ? c.ask.land.travel(base(a.at), other!.seat, 'rider', f.at, c.s) : null;
    if (!gave(c, low, f.at - (way?.minutes ?? 0))) out.facts.push(answers(c, low, null, f));
  }
  return out;
}
/** Whoever has lost their last place has nobody under them any more, and answers to nobody if it went to the one above them. */
export function gone(f: Fact, c: C): Out {
  const place = turned(f), w = place?.from ? c.mine.powers[place.from] : null;
  if (!w || realm(c, w).length > 0) return nothing(c);
  return { ...nothing(c), facts: [...frees(c, w.id, f), ...(w.under !== null && w.under === place!.to ? [answers(c, w, null, f)] : [])] };
}
export interface Weighing { of: PowerId; cause: FactId | null }
/**
 * Once a year, and when somebody new rules over them, they ask themselves whether they would rather answer to nobody. In the first year after they
 * gave in nobody does, unless it is somebody new. `cause` is the news of them.
 */
export function weighs({ of, cause }: Weighing, c: C): Out {
  const w = c.mine.powers[of], over = w?.under ? c.mine.powers[w.under] : null, who = w?.head, out = nothing(c), { now } = c.s.slices.time;
  if (!w || !who || !over?.head || who === c.s.slices.court.leader || !alive(c, who)) return out;
  const yes = gave(c, w, 0);
  if (!cause && (yes?.at ?? 0) > now - YEAR) return out;
  const { land, mind } = c.ask, holds = mind.hold(who, over.id, land.ties(who, over.id, c.s), land.burdens(who, over.id, c.s), land.doors(who, c.s), [], c.s);
  if (holds.margin >= 0) return out;
  const act = refusal(c.view(who), who, over.head, w.id, [...(cause ? [cause] : []), ...holds.because.flatMap((r) => r.fact ?? []), ...(yes ? [yes.id] : [])]);
  // Whoever is on the road or has no rider left thinks about it again tomorrow.
  if (act) out.acts.push(act);
  else if (!waits<Weighing>(c, 'heir.weigh').some((x) => x.of === of)) out.dues.push(due('heir.weigh', now + DAY, { of, cause }));
  return out;
}
