/** Somebody says something. In one place it is heard at once, and a letter takes as long as a rider. */
import type { Act, Decision, Fact, FactId, Minute, PersonId, PlaceId, PostId } from '@holds/contracts';
import {
  about, add, alive, base, type C, due, isFact, isPlace, leaderOf, type Made, nothing, now, once, type Out, passes, placeOf, plain, present, type S, seatOf,
} from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { HOLLOW, lastHeard } from '../news/heard.ts';
import { believedAt, follows, type Load, rides, ridersOf, sends, takesIt, writes } from '../news/riders.ts';
import { earOf, tells, type Written } from '../news/tell.ts';
import { whyOf } from './errands.ts';
import { dismissed, gives, isPost, moves, quits } from './posts.ts';
import { binds, bindsBoth, foretells, isTreaty, takesOver } from './vows.ts';

/** Whoever is spoken to does not also stand by. */
const spoken = (a: Act): Act => ({ ...a, before: a.before.filter((x) => x !== a.by && !a.to.includes(x)) });
export function say(act: Act, c: C, n: Numbers): Out {
  const a = spoken(act), s = c.s, here = placeOf(a.by, s), out = nothing(c), to = once(a.to).filter((p) => p !== a.by);
  if (a.venue !== 'letter') {
    const there = to.filter((p) => alive(p, s) && placeOf(p, s) === here);
    if (there.length > 0 || a.verb === 'name') out.dues.push(sends({ what: 'word', by: a.by, to: there, at: base(a.at), hops: 0, written: {} }, now(s), a));
    return out;
  }
  return writesTo(a, to, c, n);
}
/** One rider for each place. Nobody knows yet whether those they write to are alive. */
export function writesTo(a: Act, to: readonly PersonId[], c: C, n: Numbers): Out {
  const out = nothing(c), by = new Map<PlaceId, PersonId[]>(), written = writes(a.by, [isFact(a.about) ? a.about : null], c.s);
  for (const p of to) { const at = believedAt(a.by, p, c.s); by.set(at, [...(by.get(at) ?? []), p]); }
  for (const [at, list] of by) {
    const there = rides(c, n, a.by, at);
    if (there !== null) out.dues.push(sends({ what: 'word', by: a.by, to: list, at, hops: 0, written }, there, a));
  }
  return out;
}
/** Somebody comes with a question of their own: across the room if the other is there, by letter if not. */
export const puts = (a: Act, c: C, n: Numbers): Out =>
  (placeOf(a.by, c.s) !== null && placeOf(a.by, c.s) === placeOf(a.to[0]!, c.s) ? { ...nothing(c), dues: [due('arrive.spoken', now(c.s), a.to, { ...a, venue: 'table' })] } : writesTo({ ...a, venue: 'letter' }, a.to, c, n));

/** The leader hears what is said to them if they are in that talk. What anybody says at the leader's house otherwise is heard at the door. */
function hears(a: Act, who: PersonId, at: PlaceId, c: C): PersonId | null {
  if (a.venue === 'letter') return takesIt(who, at, c);
  if (placeOf(who, c.s) !== at) return null;
  if (who !== leaderOf(c.s)) return who;
  const talk = c.s.slices.affairs.meeting;
  return talk?.who.includes(a.by) || at !== seatOf(who, c.s) ? who : earOf(c, who);
}
/** Whoever stands by and hears it. A name on a list hears nothing if its owner is elsewhere. */
const inRoom = (a: Act, at: PlaceId, s: S): PersonId[] => (a.venue === 'letter' ? [] : [a.by, ...a.before].filter((x) => alive(x, s) && placeOf(x, s) === at));

const OURS: ReadonlySet<Act['verb']> = new Set<Act['verb']>(['ask', 'tell', 'show', 'order', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'appoint', 'dismiss', 'seat', 'judge', 'name']);
/**
 * A letter whose verb is not Court's: surrendering a place, sharing something. The rider is Court's all the same. A call goes out as soon as it is
 * called, and in a battle a rider needs a breath, which War counts.
 */
export const letter = (a: Act, c: C, n: Numbers): Out => (a.verb === 'call' || a.verb === 'send-rider' ? { ...nothing(c), carried: [a] } : writesTo(spoken(a), once(a.to).filter((p) => p !== a.by), c, n));
/** The words are there. Whoever a letter does not find is looked for. */
export function wordArrives(a: Act, l: Extract<Load, { what: 'word' }>, c: C, n: Numbers): Out {
  const out = nothing(c), found: [who: PersonId, ear: PersonId][] = [];
  for (const who of l.to) {
    if (a.venue === 'letter' && !alive(who, c.s)) { add(out, tooLate(a, who, l.at, c, n)); continue; }
    const ear = alive(who, c.s) ? hears(a, who, l.at, c) : null;
    if (ear) found.push([who, ear]); else if (a.venue === 'letter') add(out, follows(l, who, c, n, a));
  }
  // A name needs nobody who hears it, and the last words of a leader have nobody.
  if (found.length === 0 && !(a.verb === 'name' && l.to.length === 0)) return out;
  // Somebody else answers for what this letter does. It is there now, and that is all.
  if (!OURS.has(a.verb)) return { ...out, carried: [...(out.carried ?? []), { ...a, to: found.map(([who]) => who) }] };
  const to = found.map(([who]) => who), heardBy = found.map(([, ear]) => ear), first = to[0]!;
  /** The one fact that says an act was done. It alone carries what the act is made of. */
  const common = { ...plain(c, l.at, a.cause ?? []), by: a.by, who: to, act: a, charges: c.ask.mind.charge(a, c.s), seenBy: once([...inRoom(a, l.at, c.s), ...heardBy]).filter((x) => alive(x, c.s)) };
  const put = (f: Made): void => { out.facts.push(f); };
  switch (a.verb) {
    case 'order': put({ ...common, kind: 'order.given', data: null }); break;
    case 'ask': case 'offer': put({ ...common, kind: 'asked', data: null }); break;
    // A post is offered before it is given. What the act is made of counts when somebody has it.
    case 'appoint':
      if (!isPost(a.about)) { put({ ...common, kind: 'said', data: { claims: null } }); return out; }
      put({ ...common, charges: [], kind: 'asked', data: null });
      break;
    case 'show': put({ ...common, kind: 'shown', data: null }); break;
    case 'name': put({ ...common, kind: 'named', data: null }); break;
    case 'judge': put({ ...common, kind: 'judged', data: null }); break;
    case 'promise': case 'swear': case 'threaten': add(out, binds(a, to, common, c)); break;
    case 'dismiss': add(out, dismissed(a, first, common, c)); break;
    case 'seat': add(out, moves(a, first, common, c)); break;
    default:
      put({ ...common, kind: 'said', data: { claims: a.claims ?? null } });
      foretells(a, to, c, out);
      if (a.verb === 'refuse' && isFact(a.about) && c.s.facts[a.about]) add(out, takesOver(c.s.facts[a.about]!, a.by, false, common, c) ?? nothing(c));
  }
  // Whoever is told of a thing knows of it from now on, from this person.
  if (a.verb === 'tell' && isFact(a.about)) add(out, tells(c, n, a.by, once([...inRoom(a, l.at, c.s), ...heardBy]).filter((x) => x !== a.by), [a.about], undefined, l.written));
  // It is heard and read first, and answered in the same minute. The leader answers with an act of their own, and nobody does it for them.
  if (ANSWERED.includes(a.verb) || wantsSomething(a)) for (const who of to) if (who !== leaderOf(c.s)) out.dues.push(due('arrive.answer', now(c.s), who, a));
  return out;
}
/** A letter to somebody who has died. Whoever is there tells the rider, and the rider brings that back. */
function tooLate(a: Act, who: PersonId, at: PlaceId, c: C, n: Numbers): Out {
  for (const f of about(who, c.s)) {
    if (f.kind !== 'person.died' || !f.who.includes(who)) continue;
    const by = present(at, c.s).find((x) => x !== a.by && lastHeard(x, f.id, c.s) !== null), back = by && alive(a.by, c.s) ? wayBack(a, at, c, n) : null;
    return by && back !== null ? { ...nothing(c), dues: [sends({ what: 'report', by, to: a.by, at: base(a.at), hops: 0, facts: [f.id], written: writes(by, [f.id], c.s) }, back)] } : nothing(c);
  }
  return nothing(c);
}
const ANSWERED: readonly Act['verb'][] = ['order', 'ask', 'offer', 'appoint'];
/** An oath or a promise that asks for something in return is answered too. */
const wantsSomething = (a: Act): boolean => (a.verb === 'swear' || a.verb === 'promise') && a.want.length > 0 && !isFact(a.about);
const YES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual'];
export const saysYes = (does: Decision['does']): boolean => YES.includes(does);

const sameAsk = (x: Act, y: Act): boolean => x.verb === y.verb && x.about === y.about && JSON.stringify([x.say, x.give, x.want]) === JSON.stringify([y.say, y.give, y.want]);
/** The fact in which somebody heard this just now. */
function justHeard(a: Act, who: PersonId, s: S): FactId | null {
  for (const f of about(who, s)) {
    if (f.at < now(s)) return null;
    if ((f.kind === 'order.given' || f.kind === 'asked' || f.kind === 'vow.made') && f.by === a.by && f.who.includes(who) && f.act && sameAsk(f.act, a)) return f.id;
  }
  return null;
}

/** They have heard it and read it, and now they answer. A letter is answered by the rider who brought it. */
export function answers(a: Act, who: PersonId, c: C, n: Numbers): Out {
  const out = nothing(c), s = c.s, body = s.slices.time.bodies[who]?.at, at0 = body && typeof body !== 'string' ? base(body.road[0]) : base(a.at);
  if (!alive(who, s)) return out;
  const at = placeOf(who, s) ?? at0, letter = a.venue === 'letter', heard = justHeard(a, who, s), asked: Act = { ...a, cause: heard ? [heard] : a.cause ?? [] };
  const says = c.ask.mind.decide(who, asked, s), yes = saysYes(says.does), room = inRoom(a, at, s);
  const common = { ...plain(c, at, asked.cause), by: who, who: [a.by], act: asked, because: says.because, seenBy: once([who, ...room]) };
  const back = letter ? wayBack(a, at, c, n) : null;
  if (a.verb === 'appoint' && yes && !letter) return add(out, gives(a.about as PostId, asked, who, says.because, true, c, { ...common, by: a.by, who: [who] }));
  out.facts.push({ ...common, kind: 'answered', data: { does: says.does, asksFor: says.asksFor } });
  if (a.verb === 'appoint' && yes && back !== null) out.dues.push(due('post.back', back, { who, because: says.because as never }, asked));
  if (says.does === 'leaves') add(out, quits(who, a.by, { ...common, cause: once([...common.cause]) }, c));
  // Only whoever is told or asked to do a thing goes and does it. The sentence of an offer or an oath is about whoever makes it.
  if ((yes || says.does === 'says-yes-does-little') && a.say && (a.verb === 'order' || a.verb === 'ask')) out.acts.push(...c.ask.mind.fill(who, a.say, s, says).does.map((x) => ({ ...x, cause: asked.cause ?? [] })));
  if (yes && (a.verb === 'offer' || a.verb === 'ask' || wantsSomething(a)) && (isTreaty(a, s) || a.give.length + a.want.length > 0)) add(out, bindsBoth(asked, who, heard, c, common));
  if (a.verb === 'ask' && a.about && !a.say) {
    const facts = knownOf(a, who, s);
    if (!letter) add(out, tells(c, n, who, room, facts));
    else if (back !== null && facts.length > 0) out.dues.push(sends({ what: 'report', by: who, to: a.by, at: base(a.at), hops: 0, facts, written: writes(who, facts, s) }, back));
  }
  return out;
}
/** Asked about a thing, somebody says what they have heard of it, the latest first, and leaves out what they hold back from whoever asks. */
function knownOf(a: Act, who: PersonId, s: S): FactId[] {
  const alone = a.venue !== 'letter' && a.before.every((x) => x === a.by || x === who), out: FactId[] = [];
  const open = (f: FactId): boolean => { const kept = (s.slices.mind.silences[who] ?? []).find((x) => x.fact === f && x.about === a.by); return !kept || kept.rung === 1 || (kept.rung === 2 && alone); };
  // Asked about something that has happened, they say what they know of it, and of why it came about.
  const it = isFact(a.about) ? s.facts[a.about] : undefined;
  if (isFact(a.about)) return it && lastHeard(who, it.id, s) && open(it.id) ? [it.id, ...whyOf(it, who, s).filter((x) => !HOLLOW.has(s.facts[x]!.kind) && open(x))] : [];
  let looked = 0;
  for (const f of about(isPlace(a.about) ? base(a.about) : a.about, s)) {
    if (++looked > 200 || out.length >= 3) break;
    if (!HOLLOW.has(f.kind) && lastHeard(who, f.id, s) && !lastHeard(a.by, f.id, s) && open(f.id)) out.push(f.id);
  }
  return out;
}

// ------------------------------------------------------------------ the rider's way back

/** The minute in which whoever took the letter is back where it was written. */
function wayBack(a: Act, from: PlaceId, c: C, n: Numbers): Minute | null {
  const way = from === base(a.at) ? { minutes: 0 } : c.ask.land.travel(from, base(a.at), ridersOf(a.by, c.s, n) > 0 ? 'rider' : 'foot', now(c.s), c.s);
  return way ? now(c.s) + way.minutes : null;
}
/** A letter that only says something brings back that it was read. */
const READ: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['said', 'shown', 'named', 'judged', 'vow.made', 'post.taken', 'yielded', 'shared']);
/** What comes of an answer goes back with it. */
const WITH_IT: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['answered', 'vow.made', 'person.married', 'person.fostered']);
/** Whoever writes a letter hears from their rider that it was read, and what was answered. */
export function ridesBack(f: Fact, c: C, n: Numbers): Out {
  const s = c.s, out = nothing(c), before = (x: Fact): Fact[] => x.cause.flatMap((id) => (typeof id === 'string' && s.facts[id] ? [s.facts[id]!] : []));
  const word = f.kind === 'person.married' || f.kind === 'person.fostered' ? before(f).find((x) => x.kind === 'vow.made') : f, a = word?.act;
  if (!word || a?.venue !== 'letter' || !word.by || !f.where) return out;
  const letter = before(word).find((x) => x.act?.venue === 'letter' && x.at === f.at && x.by !== null && (x.kind === 'asked' || x.kind === 'order.given' || (x.kind === 'vow.made' && x.by !== word.by)));
  if (letter ? !WITH_IT.has(f.kind) : !READ.has(word.kind)) return out;
  // Whoever was not there is the one who wrote.
  const sides = [word.by, ...word.who], writer = letter ? letter.by! : sides.find((x) => !f.seenBy.includes(x)), reader = letter ? letter.who.find((x) => sides.includes(x)) : sides.find((x) => x !== writer);
  if (!writer || !reader || writer === reader || !alive(writer, s)) return out;
  const to = letter ? base(letter.act!.at) : a.by === writer ? base(a.at) : believedAt(reader, writer, s), t = wayBack({ ...a, by: writer, at: to }, f.where, c, n);
  const by = f.seenBy.includes(reader) ? reader : f.seenBy[0], facts = letter ? [letter.id, f.id] : [f.id];
  if (t !== null && by) out.dues.push(sends({ what: 'report', by, to: writer, at: to, hops: 0, facts, written: writes(by, facts, s) }, t));
  return out;
}
