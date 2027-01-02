/** Riders, and whatever they carry. Whoever has none sends somebody on foot. */
import type { Act, Fact, FactId, Int, Json, Minute, PersonId, PlaceId } from '@holds/contracts';
import {
  about, add, alive, bandOf, base, boundFor, type C, DAY, due, headOf, holdsPlace, isPlace, leaderOf, nothing, now, once, type Out, passes, personOf, placeOf, postsOf, type S, seatOf, shut,
} from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { stationOf } from '../say/posts.ts';
import { lastHeard } from './heard.ts';
import { earOf, tells, type Written } from './tell.ts';

/** Whoever heads a power has several, any other holder, captain or holder of a post has one. */
export const ridersOf = (who: PersonId, s: S, n: Numbers): Int => (headOf(who, s) ? n.ridersOfHead : holdsPlace(who, s) || bandOf(who, s) || postsOf(who, s).length > 0 ? 1 : 0);
/** When those who are out will be back, the first one first. */
export const outNow = (who: PersonId, s: S): Minute[] => (s.slices.court.riders[who] ?? []).filter((x) => x > now(s)).sort((a, b) => a - b);
/** The minute in which a rider of theirs can leave. Null: they have none. */
export function leavesAt(who: PersonId, s: S, n: Numbers): Minute | null {
  const all = ridersOf(who, s, n), out = outNow(who, s);
  return all === 0 ? null : out.length < all ? now(s) : out[out.length - all]!;
}

/** Something on its way. `by`: whose rider carries it. */
export type Load =
  | { what: 'word'; by: PersonId; to: PersonId[]; at: PlaceId; hops: Int; written: Written }
  | { what: 'report'; by: PersonId; to: PersonId; at: PlaceId; hops: Int; facts: FactId[]; written: Written }
  | { what: 'call'; by: PersonId; to: PersonId; at: PlaceId; hops: Int; facts: FactId[]; written: Written; next: Relay[] };
/** What they know of these things while they write. */
export const writes = (by: PersonId, facts: readonly (FactId | null)[], s: S): Written =>
  Object.fromEntries(facts.flatMap((f) => { const h = f && lastHeard(by, f, s); return h ? [[f, { as: h.as, how: h.how }]] : []; }));
/** A call is passed on: whoever has it sends their own rider to the next. */
export interface Relay { who: PersonId; next: Relay[] }
export const loadOf = (x: Json): Load => x as unknown as Load;

/** A rider of theirs who leaves for this place in this very minute. Whatever else is written now goes along. Null: none does. */
export function leavingFor(by: PersonId, to: PlaceId, s: S): Minute | null {
  for (const q of s.slices.time.queue) {
    if (q.began !== now(s) || !('due' in q.what) || q.what.due.to !== 'court' || !CARRIED.includes(q.what.due.what)) continue;
    const l = loadOf(q.what.due.data);
    if (l.by === by && l.at === to && l.hops === 0) return q.at;
  }
  return null;
}
/** The way a rider of theirs would take from where they are, if there is one. Whoever has none sends somebody on foot. */
export function wayFor(by: PersonId, to: PlaceId, leaves: Minute | null, c: C): { minutes: Minute } | null {
  const s = c.s, at = placeOf(by, s), body = s.slices.time.bodies[by]?.at ?? personOf(by, s)?.home;
  return !body || shut(to, s) || (at !== null && shut(at, s)) ? null : c.ask.land.travel(body, to, leaves === null ? 'foot' : 'rider', leaves ?? now(s), s);
}
/** The minute a rider of theirs gets there. Null: there is no way. */
export function rides(c: C, n: Numbers, by: PersonId, to: PlaceId): Minute | null {
  const s = c.s, t = now(s);
  if (placeOf(by, s) === to) return t;
  const same = leavingFor(by, to, s);
  if (same !== null) return same;
  const from = leavesAt(by, s, n), way = wayFor(by, to, from, c);
  if (!way) return null;
  if (from === null) return t + way.minutes;
  c.mine.riders[by] = [...outNow(by, s), from + 2 * way.minutes];
  return from + way.minutes;
}
const CARRIED: readonly string[] = ['arrive.word', 'arrive.report', 'arrive.call'];
export const sends = (l: Load, at: Minute, act?: Act): Out['dues'][number] => due(`arrive.${l.what}`, at, l as unknown as Json, act);

/** Where somebody would look for another person: where they stand, where they were last seen or sent, or where their work is. Letters to the leader go to the seat. */
export function believedAt(knower: PersonId, who: PersonId, s: S): PlaceId {
  const here = placeOf(knower, s), home = who === leaderOf(s) ? seatOf(who, s) : stationOf(who, s);
  if (here !== null && alive(who, s) && placeOf(who, s) === here) return here;
  if (who === leaderOf(s)) return home;
  // This is asked for everybody who can be written to, whenever the leader looks at anything.
  const list = s.about[who] ?? [];
  for (let i = list.length - 1, last = Math.max(0, list.length - 400); i >= last; i--) {
    const f = s.facts[list[i]!];
    if (!f || (f.kind !== 'came' && f.kind !== 'set-out' && f.kind !== 'order.given')) continue;
    const to = f.kind === 'came' && f.by === who ? f.where : f.kind === 'set-out' && f.by === who ? f.data.to : f.kind === 'order.given' && f.by === knower && f.who.includes(who) ? f.act?.say?.at ?? null : null;
    if (isPlace(to) && lastHeard(knower, f.id, s)) return to.split('/')[0] as PlaceId;
  }
  return home;
}
/** Whoever is not where the rider looked is followed, four times at most. After that the rider waits where their way ends. */
export function follows(l: Load, who: PersonId, c: C, n: Numbers, act?: Act): Out {
  const out = nothing(c), s = c.s, body = s.slices.time.bodies[who], at = body?.at, on = at && typeof at !== 'string' ? at : null, last = l.hops >= 4;
  const doing = body?.doing, end = last && who !== leaderOf(s) && doing?.act.verb === 'go' ? doing : null, to = who === leaderOf(s) ? seatOf(who, s) : end ? base(end.act.at) : boundFor(who, s);
  if (l.hops >= 6 || !alive(who, s) || !to || (to === l.at && !on)) return out;
  // It was meant for somebody next door, and they are not there. So no rider has left yet, and now one does.
  if (l.hops === 0 && l.at !== to && placeOf(l.by, s) === l.at) { const t = rides(c, n, l.by, to); return t === null ? out : { ...out, dues: [sends({ ...l, at: to, hops: 1, to: l.what === 'word' ? [who] : who } as Load, t, act)] }; }
  const way = to === l.at ? { minutes: 0 } : c.ask.land.travel(l.at, to, 'rider', now(s), s);
  if (!way) return out;
  // Whoever only waits here for somebody who is on the way has not looked in vain.
  const there = Math.max(now(s) + way.minutes, end ? end.ends : on ? on.due : 0), next = { ...l, at: to, hops: l.hops + (to === l.at && there > now(s) ? 0 : 1), to: l.what === 'word' ? [who] : who } as Load;
  return { ...out, dues: [sends(next, there, act)] };
}
/** Who can be handed something here: the person, or for the leader whoever keeps the door of the house. */
export function takesIt(who: PersonId, at: PlaceId, c: C): PersonId | null {
  if ((placeOf(who, c.s) === at || passes(who, at, c.s)) && (who !== leaderOf(c.s) || at !== seatOf(who, c.s))) return who;
  if (who !== leaderOf(c.s) || at !== seatOf(who, c.s)) return null;
  const ear = earOf(c, who);
  return ear !== who || placeOf(who, c.s) === at ? ear : null;
}

// ------------------------------------------------------------------ a word brought back

/** What the bearer keeps to themselves: whatever they hold back from this person, unless it comes unasked. */
export const keepsBack = (who: PersonId, from: PersonId, fact: FactId, s: S): boolean => (s.slices.mind.silences[who] ?? []).some((x) => x.fact === fact && x.about === from && x.rung > 1);
/** Somebody sends word of something to somebody. */
export function reports(c: C, n: Numbers, by: PersonId, to: PersonId, facts: readonly FactId[], at: PlaceId = believedAt(by, to, c.s)): Out {
  const out = nothing(c), list = once(facts).slice(0, n.reportMost), t = list.length > 0 ? rides(c, n, by, at) : null;
  if (t !== null) out.dues.push(sends({ what: 'report', by, to, at, hops: 0, facts: list, written: writes(by, list, c.s) }, t));
  return out;
}
export function reportArrives(l: Extract<Load, { what: 'report' | 'call' }>, c: C, n: Numbers): Out {
  const ear = takesIt(l.to, l.at, c);
  if (!ear) return follows(l, l.to, c, n);
  const out = tells(c, n, l.by, [ear], l.facts.filter((f) => !keepsBack(l.by, l.to, f, c.s)), undefined, l.written);
  if (l.what === 'call') { const gone: Gone = new Map(); for (const r of l.next) add(out, relays(l.to, l.facts, r, c, n, gone)); }
  return out;
}

// ------------------------------------------------------------------ a call, passed on

type Gone = Map<PlaceId, Minute | null>;
/** `gone`: where a rider of theirs has left for already in this minute. */
const relays = (by: PersonId, facts: FactId[], r: Relay, c: C, n: Numbers, gone: Gone): Out => {
  const at = believedAt(by, r.who, c.s), t = gone.get(at) ?? rides(c, n, by, at);
  gone.set(at, t);
  return t === null ? nothing(c) : { ...nothing(c), dues: [sends({ what: 'call', by, to: r.who, at, hops: 0, facts, written: writes(by, facts, c.s), next: r.next }, t)] };
};
/**
 * The riders at home go to those who are nearest, and each of these sends one on to the next. Everybody is reached by the way that is quickest
 * for them, as far as whoever calls knows where they are.
 */
export function calls(f: Fact, c: C, n: Numbers): Out {
  const out = nothing(c), by = f.by;
  if (!by || !f.act) return out;
  const left = f.act.to.filter((x) => !f.seenBy.includes(x)), at = (x: PersonId): PlaceId => (x === by ? placeOf(by, c.s) ?? seatOf(by, c.s) : believedAt(by, x, c.s));
  const root: Relay = { who: by, next: [] }, have: { r: Relay; at: Minute; free: Int }[] = [{ r: root, at: now(c.s), free: Math.max(1, ridersOf(by, c.s, n) - outNow(by, c.s).length) }];
  while (left.length > 0) {
    // The leader answers a call with an act of their own, and nobody at that house sends it on. So the last rider never goes there first.
    const last = left.length > 1 && have.reduce((sum, x) => sum + x.free, 0) === 1;
    let best: { from: (typeof have)[number]; to: PersonId; at: Minute } | null = null;
    for (const from of have) for (const to of from.free > 0 ? left : []) {
      if (last && to === leaderOf(c.s)) continue;
      const way = c.ask.land.travel(at(from.r.who), at(to), 'rider', from.at, c.s), t = way ? from.at + way.minutes : null;
      if (t !== null && (!best || t < best.at || (t === best.at && to < best.to))) best = { from, to, at: t };
    }
    if (!best) break;
    const { from, to } = best, r: Relay = { who: to, next: [] };
    from.free -= 1;
    from.r.next.push(r);
    have.push({ r, at: best.at, free: to === leaderOf(c.s) ? 0 : 1 });
    left.splice(left.indexOf(to), 1);
  }
  const gone: Gone = new Map();
  for (const r of root.next) add(out, relays(by, [f.id], r, c, n, gone));
  return out;
}
