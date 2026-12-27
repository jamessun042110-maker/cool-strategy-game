/** Somebody says something. In one place it is heard at once, and a letter takes as long as a rider. */
import type { Act, Decision, Fact, FactId, Minute, PersonId, PlaceId, PostId } from '@holds/contracts';
import { about, add, alive, base, type C, due, isFact, isPlace, leaderOf, type Made, nothing, now, once, type Out, placeOf, plain, type S, seatOf } from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { lastHeard } from '../news/heard.ts';
import { believedAt, follows, type Load, rides, ridersOf, sends, takesIt } from '../news/riders.ts';
import { earOf, tells } from '../news/tell.ts';
import { dismissed, gives, moves } from './posts.ts';
import { binds, bindsBoth, foretells } from './vows.ts';

export function say(a: Act, c: C, n: Numbers): Out {
  const s = c.s, t = now(s), here = placeOf(a.by, s), out = nothing(c), to = once(a.to).filter((p) => alive(p, s) && p !== a.by);
  if (a.venue !== 'letter') {
    const there = to.filter((p) => placeOf(p, s) === here);
    if (there.length > 0) out.dues.push(sends({ what: 'word', by: a.by, to: there, at: base(a.at), hops: 0 }, t, a));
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
  if (placeOf(who, c.s) !== at) return null;
  if (who !== leaderOf(c.s)) return who;
  const talk = c.s.slices.affairs.meeting;
  return talk?.who.includes(a.by) || at !== seatOf(who, c.s) ? who : earOf(c, who);
}
/** Whoever stands by and hears it. A name on a list hears nothing if its owner is elsewhere. */
const inRoom = (a: Act, at: PlaceId, s: S): PersonId[] => (a.venue === 'letter' ? [] : [a.by, ...a.before].filter((x) => alive(x, s) && placeOf(x, s) === at));

/** The words are there. Whoever a letter does not find is looked for. */
export function wordArrives(a: Act, l: Extract<Load, { what: 'word' }>, c: C, n: Numbers): Out {
  const out = nothing(c), found: [who: PersonId, ear: PersonId][] = [];
  for (const who of l.to) {
    const ear = alive(who, c.s) ? hears(a, who, l.at, c) : null;
    if (ear) found.push([who, ear]); else if (a.venue === 'letter') add(out, follows(l, who, c, a));
  }
  if (found.length === 0) return out;
  const to = found.map(([who]) => who), heardBy = found.map(([, ear]) => ear), first = to[0]!;
  /** The one fact that says an act was done. It alone carries what the act is made of. */
  const common = { ...plain(c, l.at, a.cause ?? []), by: a.by, who: to, act: a, charges: c.ask.mind.charge(a, c.s), seenBy: once([...inRoom(a, l.at, c.s), ...heardBy]).filter((x) => alive(x, c.s)) };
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
    default:
      put({ ...common, kind: 'said', data: { claims: a.claims ?? null } });
      foretells(a, to, c, out);
  }
  // Whoever is told of a thing knows of it from now on, from this person.
  if (a.verb === 'tell' && isFact(a.about)) add(out, tells(c, n, a.by, once([...inRoom(a, l.at, c.s), ...heardBy]).filter((x) => x !== a.by), [a.about]));
  // It is heard and read first, and answered in the same minute. The leader answers with an act of their own, and nobody does it for them.
  if (ANSWERED.includes(a.verb) || wantsSomething(a)) for (const who of to) if (who !== leaderOf(c.s)) out.dues.push(due('arrive.answer', now(c.s), who, a));
  return out;
}
const ANSWERED: readonly Act['verb'][] = ['order', 'ask', 'offer', 'appoint'];
/** An oath or a promise that asks for something in return is answered too. */
const wantsSomething = (a: Act): boolean => (a.verb === 'swear' || a.verb === 'promise') && a.want.length > 0 && !isFact(a.about);
const YES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual'];
export const saysYes = (does: Decision['does']): boolean => YES.includes(does);

/** The fact in which somebody heard this just now. */
function justHeard(a: Act, who: PersonId, s: S): FactId | null {
  for (const f of about(who, s)) {
    if (f.at < now(s)) return null;
    if ((f.kind === 'order.given' || f.kind === 'asked' || f.kind === 'vow.made') && f.by === a.by && f.who.includes(who) && f.act?.verb === a.verb && f.act.about === a.about) return f.id;
  }
  return null;
}

/** They have heard it and read it, and now they answer. A letter is answered by the rider who brought it. */
export function answers(a: Act, who: PersonId, c: C, n: Numbers): Out {
  const out = nothing(c), s = c.s;
  if (!alive(who, s)) return out;
  const at = placeOf(who, s) ?? base(a.at), letter = a.venue === 'letter', heard = justHeard(a, who, s), asked: Act = { ...a, cause: heard ? [heard] : a.cause ?? [] };
  const says = c.ask.mind.decide(who, asked, s), yes = saysYes(says.does), room = inRoom(a, at, s);
  const common = { ...plain(c, at, asked.cause), by: who, who: [a.by], act: asked, because: says.because, seenBy: once([who, ...room]) };
  const back = letter ? wayBack(a, at, c, n) : null;
  if (a.verb === 'appoint' && yes && !letter) return add(out, gives(a.about as PostId, asked, who, says.because, true, c, { ...common, by: a.by, who: [who] }));
  out.facts.push({ ...common, kind: 'answered', data: { does: says.does, asksFor: says.asksFor } });
  if (a.verb === 'appoint' && yes && back !== null) out.dues.push(due('post.back', back, { who, because: says.because as never }, asked));
  if ((yes || says.does === 'says-yes-does-little') && a.say && !a.say.about?.startsWith('f:')) out.acts.push(...c.ask.mind.fill(who, a.say, s, says).does.map((x) => ({ ...x, cause: asked.cause ?? [] })));
  if (yes && (a.verb === 'offer' || a.verb === 'ask' || wantsSomething(a)) && a.give.length + a.want.length > 0) add(out, bindsBoth(asked, who, heard, c, common));
  if (a.verb === 'ask' && a.about && !a.say) {
    const facts = knownOf(a, who, s);
    if (!letter) add(out, tells(c, n, who, room, facts));
    else if (back !== null && facts.length > 0) out.dues.push(sends({ what: 'report', by: who, to: a.by, at: base(a.at), hops: 0, facts }, back));
  }
  return out;
}
/** Asked about a thing, somebody says what they have heard of it, the latest first, and leaves out what they hold back from whoever asks. */
function knownOf(a: Act, who: PersonId, s: S): FactId[] {
  const alone = a.venue !== 'letter' && a.before.every((x) => x === a.by || x === who), out: FactId[] = [];
  const open = (f: FactId): boolean => { const kept = (s.slices.mind.silences[who] ?? []).find((x) => x.fact === f && x.about === a.by); return !kept || kept.rung === 1 || (kept.rung === 2 && alone); };
  if (isFact(a.about)) return lastHeard(who, a.about, s) && open(a.about) ? [a.about] : [];
  let looked = 0;
  for (const f of about(isPlace(a.about) ? base(a.about) : a.about, s)) {
    if (++looked > 200 || out.length >= 3) break;
    if (!HOLLOW.has(f.kind) && lastHeard(who, f.id, s) && !lastHeard(a.by, f.id, s) && open(f.id)) out.push(f.id);
  }
  return out;
}
/** Nobody answers a question with these. */
export const HOLLOW: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>([
  'asked', 'answered', 'set-out', 'came', 'wake', 'met', 'told', 'told-late', 'held', 'waited', 'cannot', 'said', 'order.given', 'order.done', 'shown', 'unattended', 'person.changed',
]);

// ------------------------------------------------------------------ the rider's way back

/** The minute in which whoever took the letter is back where it was written. */
function wayBack(a: Act, from: PlaceId, c: C, n: Numbers): Minute | null {
  const way = from === base(a.at) ? { minutes: 0 } : c.ask.land.travel(from, base(a.at), ridersOf(a.by, c.s, n) > 0 ? 'rider' : 'foot', now(c.s), c.s);
  return way ? now(c.s) + way.minutes : null;
}
/** A letter that only says something brings back that it was read. */
const READ: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['said', 'shown', 'named', 'judged', 'vow.made', 'post.taken']);
/** Whoever writes a letter hears from their rider that it was read, and what was answered. */
export function ridesBack(f: Fact, c: C, n: Numbers): Out {
  const out = nothing(c), a = f.act, letter = f.cause.map((x) => c.s.facts[x]).find((x) => x?.kind === 'asked' || x?.kind === 'order.given' || (x?.kind === 'vow.made' && x.by !== f.by));
  if (a?.venue !== 'letter' || !f.by || !f.where) return out;
  // What an answer has made goes back with it.
  const answer = letter?.act?.venue === 'letter' && letter.by !== null && letter.at === f.at && (f.kind === 'answered' || f.kind === 'vow.made');
  if (!answer && !READ.has(f.kind)) return out;
  const writer = answer ? letter.by! : f.by, reader = answer ? letter.who.find((x) => x === f.by || f.who.includes(x)) : f.who[0], at = answer ? letter.act! : a;
  const t = reader && writer !== reader && alive(writer, c.s) ? wayBack(at, f.where, c, n) : null;
  if (t !== null) out.dues.push(sends({ what: 'report', by: reader!, to: writer, at: base(at.at), hops: 0, facts: answer ? [letter.id, f.id] : [f.id] }, t));
  return out;
}
