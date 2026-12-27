/** Somebody says something. In one place it is heard at once, and a letter takes as long as a rider. */
import type { Act, Decision, FactId, Int, PersonId, PlaceId } from '@holds/contracts';
import {
  about, add, alive, base, type C, due, isFact, isPerson, leaderOf, type Made, nothing, now, once, type Out, personOf, placeOf, plain, type S, seatOf, some,
} from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { lastHeard, recent } from '../news/heard.ts';
import { believedAt, follows, keepsBack, type Load, reports, rides, sends, takesIt } from '../news/riders.ts';
import { earOf, tells } from '../news/tell.ts';
import { appointed, dismissed, moves } from './posts.ts';
import { binds, bindsBoth } from './vows.ts';

export function say(a: Act, c: C, n: Numbers): Out {
  const s = c.s, t = now(s), here = placeOf(a.by, s), out = nothing(c), to = a.to.filter((p) => alive(p, s) && p !== a.by);
  if (a.venue !== 'letter') {
    const at = base(a.at), there = to.filter((p) => placeOf(p, s) === here);
    if (there.length > 0) out.dues.push(sends({ what: 'word', by: a.by, to: there, at, hops: 0 }, t, a));
    return out;
  }
  const by = new Map<PlaceId, PersonId[]>();
  for (const p of to) { const at = believedAt(a.by, p, s); by.set(at, [...(by.get(at) ?? []), p]); }
  for (const [at, list] of by) {
    const there = rides(c, n, a.by, at);
    if (there !== null) out.dues.push(sends({ what: 'word', by: a.by, to: list, at, hops: 0 }, there, a));
  }
  return out;
}

/** The leader hears what is said to them if they are in that talk. What anybody says at the leader's house otherwise is heard at the door. */
function hears(a: Act, who: PersonId, at: PlaceId, c: C): PersonId | null {
  if (a.venue === 'letter') return takesIt(who, at, c);
  if (who !== leaderOf(c.s)) return who;
  const talk = c.s.slices.affairs.meeting;
  return talk?.who.includes(a.by) || at !== seatOf(who, c.s) ? who : earOf(c, who);
}
const inRoom = (a: Act): PersonId[] => (a.venue === 'letter' ? [] : [a.by, ...a.before]);
/** The one fact that says an act was done. It alone carries what the act is made of. */
export const spoken = (a: Act, to: PersonId[], ears: PersonId[], c: C) =>
  ({ ...plain(c, a.at, a.cause ?? []), by: a.by, who: to, act: a, charges: c.ask.mind.charge(a, c.s), seenBy: once([...inRoom(a), ...ears]).filter((x) => alive(x, c.s)) });

/** The words are there. Whoever a letter does not find is looked for. */
export function wordArrives(a: Act, l: Extract<Load, { what: 'word' }>, c: C, n: Numbers): Out {
  const out = nothing(c), found: [who: PersonId, ear: PersonId][] = [];
  for (const who of l.to) {
    const ear = alive(who, c.s) ? hears(a, who, l.at, c) : null;
    if (ear) found.push([who, ear]); else if (a.venue === 'letter') add(out, follows(l, who, c, a));
  }
  if (found.length === 0) return out;
  const to = found.map(([who]) => who), common = spoken(a, to, found.map(([, ear]) => ear), c), first = to[0]!;
  const put = (f: Made): void => { out.facts.push(f); };
  switch (a.verb) {
    case 'order': put({ ...common, kind: 'order.given', data: null }); break;
    case 'ask': case 'offer': put({ ...common, kind: 'asked', data: null }); break;
    // A post is offered before it is given. What the act is made of counts when somebody has it.
    case 'appoint': put({ ...common, charges: [], kind: 'asked', data: null }); break;
    case 'show': put({ ...common, kind: 'shown', data: null }); break;
    case 'name': put({ ...common, kind: 'named', data: null }); break;
    case 'judge': put({ ...common, kind: 'judged', data: null }); break;
    case 'promise': case 'swear': case 'threaten': add(out, binds(a, to, common, c)); break;
    case 'dismiss': add(out, dismissed(a, first, common, c)); break;
    case 'seat': add(out, moves(a, first, common, c)); break;
    default: put({ ...common, kind: 'said', data: { claims: a.claims ?? null } });
  }
  // Whoever is told of a thing knows of it from now on, from this person.
  if (a.verb === 'tell' && isFact(a.about)) add(out, tells(c, n, a.by, found.map(([, ear]) => ear), [a.about]));
  // It is heard and read first, and answered in the same minute. The leader answers with an act of their own, and nobody does it for them.
  if (ANSWERED.includes(a.verb)) for (const who of to) if (who !== leaderOf(c.s)) out.dues.push(due('arrive.answer', now(c.s), who, a));
  return out;
}
const ANSWERED: readonly Act['verb'][] = ['order', 'ask', 'offer', 'appoint'];
export const YES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual'];
/** They set about it, the last of them without meaning it. */
const GOES: readonly Decision['does'][] = [...YES, 'says-yes-does-little'];

/** The fact in which somebody heard this just now. */
function justHeard(a: Act, who: PersonId, s: S): FactId | null {
  for (const f of about(who, s)) {
    if (f.at < now(s)) return null;
    if ((f.kind === 'order.given' || f.kind === 'asked') && f.by === a.by && f.who.includes(who) && f.act?.verb === a.verb && f.act.about === a.about) return f.id;
  }
  return null;
}

export function answers(a: Act, who: PersonId, c: C, n: Numbers): Out {
  const out = nothing(c), s = c.s;
  if (!alive(who, s)) return out;
  const heard = justHeard(a, who, s), asked: Act = { ...a, cause: heard ? [heard] : a.cause ?? [] }, says = c.ask.mind.decide(who, asked, s), yes = YES.includes(says.does);
  const letter = a.venue === 'letter', room = letter ? [] : [a.by, ...a.before], at = placeOf(who, s);
  const common = { ...plain(c, at, asked.cause), by: who, who: [a.by], act: asked, because: says.because, seenBy: once([who, ...room]).filter((x) => alive(x, s)) };
  if (a.verb === 'appoint' && yes) add(out, appointed(asked, who, says.because, c, n));
  else out.facts.push({ ...common, kind: 'answered', data: { does: says.does, asksFor: says.asksFor } });
  if (GOES.includes(says.does) && a.say) out.acts.push(...c.ask.mind.fill(who, a.say, s, says).does.map((x) => ({ ...x, cause: asked.cause ?? [] })));
  if (yes && (a.verb === 'offer' || a.verb === 'ask') && a.give.length + a.want.length > 0) add(out, bindsBoth(asked, who, c));
  if (a.verb === 'ask' && a.about && !a.say) add(out, letter ? reports(c, n, who, a.by, knownOf(a, who, s), a.at) : tells(c, n, who, room, knownOf(a, who, s)));
  if (a.verb === 'appoint' && !yes && s.slices.court.posts[a.about as `j:${string}`]?.who === who) return out;
  return out;
}
/** Asked about a thing, somebody says what they have heard of it, the latest first, and leaves out what they hold back from whoever asks. */
function knownOf(a: Act, who: PersonId, s: S): FactId[] {
  const alone = a.venue !== 'letter' && a.before.every((x) => x === a.by || x === who), out: FactId[] = [];
  if (isFact(a.about)) return lastHeard(who, a.about, s) ? [a.about] : [];
  let looked = 0;
  for (const f of about(a.about, s)) {
    if (++looked > 200 || out.length >= 3) break;
    if (HOLLOW.includes(f.kind) || f.id === a.cause?.[0] || !lastHeard(who, f.id, s) || lastHeard(a.by, f.id, s)) continue;
    const kept = (s.slices.mind.silences[who] ?? []).find((x) => x.fact === f.id && x.about === a.by);
    if (!kept || kept.rung === 1 || (kept.rung === 2 && alone)) out.push(f.id);
  }
  return out;
}
/** Nobody answers a question with these. */
const HOLLOW: readonly string[] = ['asked', 'answered', 'set-out', 'came', 'wake', 'met', 'told', 'waited', 'cannot', 'said', 'order.given'];

/** Whoever was sent brings the word back, with what they have learnt on the way. */
export function comesBack(f: Extract<Made, { by: unknown }> & { id: FactId }, c: C, n: Numbers): Out {
  const s = c.s, given = f.cause.map((x) => (typeof x === 'string' ? s.facts[x] : undefined)).find((x) => x && (x.kind === 'order.given' || x.kind === 'asked')), sender = given?.by;
  if (!f.by || !given || !sender || sender === f.by) return nothing(c);
  const more: FactId[] = [];
  for (const h of recent(f.by, s, given.at)) if (h.how !== 'saw' && h.fact !== f.id && !lastHeard(sender, h.fact, s)) more.push(h.fact);
  return reports(c, n, f.by, sender, [f.id, ...more]);
}
export const nameOf = (who: PersonId, s: S): string => personOf(who, s)?.name ?? who;
export const firstPerson = (list: readonly (string | null)[]): PersonId | null => list.filter(some).find(isPerson) ?? null;
export type { Int };
