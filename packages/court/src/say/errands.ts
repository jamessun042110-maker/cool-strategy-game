/** What somebody who was sent does when they are there. The owner of the aim answers, and these aims are Court's. */
import type { Act, Aim, Because, Fact, FactId, Goal, Int, PersonId, PlaceId, Ref } from '@holds/contracts';
import {
  about, add, alive, bandOf, base, type C, DAY, due, goal, headOf, isFact, isPerson, isPlace, leaderOf, type Made, nothing, now, once, ofWeight, type Out, placeOf, plain, powerOf, present, type S,
} from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { HOLLOW, lastHeard, recent } from '../news/heard.ts';
import { reports } from '../news/riders.ts';
import { ears, tells } from '../news/tell.ts';
import { blankPost, goes, loses, postAt, stationOf } from './posts.ts';

/** The order somebody is carrying out, and whoever gave it. */
export function orderBehind(cause: readonly (FactId | Int)[], s: S): Fact | null {
  for (const id of cause) { const f = typeof id === 'string' ? s.facts[id] : undefined; if (f && (f.kind === 'order.given' || f.kind === 'asked')) return f; }
  return null;
}
const senderOf = (a: Act, s: S): PersonId => { const f = orderBehind(a.cause ?? [], s); return f?.act?.by ?? f?.by ?? a.by; };
/** Rung 1 comes unasked, and 2 if somebody asks face to face. Whoever looks round a place does ask. */
const tellsOf = (who: PersonId, fact: FactId, to: PersonId, s: S): boolean => !(s.slices.mind.silences[who] ?? []).some((x) => x.fact === fact && x.about === to && x.rung > 2);

function result(a: Act, c: C, why: Because | null = null, cause: (FactId | Int)[] = a.cause ?? []): Made {
  const common = { ...plain(c, placeOf(a.by, c.s), cause), by: a.by, act: a, seenBy: [a.by], data: { aim: a.say!.aim } };
  return why ? { ...common, kind: 'order.bent', because: why } : { ...common, kind: 'order.done' };
}
const YES: readonly string[] = ['as-you-would', 'own-way', 'usual'];
const cannot = (line: string): Because => [{ kind: 'cannot', weight: 1, fact: null, fn: null, line }];

/** Whoever looks round a place hears what the people there have heard, and says who said it. */
export function learns(a: Act, c: C, n: Numbers): Out {
  const out = nothing(c), here = base(a.at), ref: Ref = a.say?.about ?? a.about ?? a.at, there = present(here, c.s).filter((p) => p !== a.by && p !== leaderOf(c.s));
  const asked = isPerson(ref) && there.includes(ref) ? [ref] : there.filter((p) => ofWeight(p, c.s) || c.s.slices.court.people[p]?.home === here);
  // Sent to ask about something that was heard, they ask about that first, and then about those it is about.
  const known = isFact(ref) ? c.s.facts[ref] : undefined, subjects = once<Ref>([...(known ? [...(known.where ? [known.where] : []), ...known.who] : [ref]), ...(isPlace(ref) ? [base(ref)] : [])]);
  let found = 0, looked = 0;
  for (const x of [known, ...subjects]) for (const f of !x ? [] : typeof x === 'string' ? about(x, c.s) : [x]) {
    if (++looked > 300 || found >= n.reportMost) break;
    if (f.at === now(c.s) || HOLLOW.has(f.kind) || (lastHeard(a.by, f.id, c.s)?.how ?? 'guessed') !== 'guessed') continue;
    const who = asked.find((p) => { const h = lastHeard(p, f.id, c.s); return h !== null && h.how !== 'guessed' && tellsOf(p, f.id, a.by, c.s); }) ?? asked.find((p) => lastHeard(p, f.id, c.s) !== null && tellsOf(p, f.id, a.by, c.s));
    if (!who) continue;
    add(out, tells(c, n, who, [a.by], [f.id], a.say?.aim === 'count' && lastHeard(who, f.id, c.s)?.how !== 'guessed' ? 'counted' : 'told'));
    found++;
  }
  out.facts.push(result(a, c));
  return out;
}

// ------------------------------------------------------------------ fetching

/** They have come to where somebody is whom they are to bring. That person is asked first, and goes with them or stays. */
export function fetches(f: Extract<Fact, { kind: 'came' }>, c: C): Out {
  const out = nothing(c), a = f.act, who = a?.say?.about, back = f.by ? c.s.slices.time.bodies[f.by]?.doing?.back : undefined;
  if (!a || !f.by || a.say?.aim !== 'bring' || !isPerson(who) || f.where !== base(a.at) || !back || back === f.where || placeOf(who, c.s) !== f.where || !alive(who, c.s)) return out;
  const ask: Act = { by: senderOf(a, c.s), verb: 'ask', to: [who], venue: 'hall', at: f.where, before: [f.by], about: who, say: null, give: a.give, want: [goal('comes', who, back)], until: null, cause: [f.id] };
  const says = c.ask.mind.decide(who, ask, c.s), goes = YES.includes(says.does);
  out.facts.push({ ...plain(c, f.where, [f.id]), kind: 'answered', by: who, who: [f.by], act: ask, because: says.because, data: { does: says.does, asksFor: says.asksFor }, seenBy: [who, f.by] });
  if (goes) out.acts.push({ by: who, verb: 'go', to: [], venue: 'road', at: back, before: [], about: null, say: null, give: [], want: [], until: null, cause: [f.id] });
  return out;
}
/** They are home again, with what they went for or without it. */
export function brings(a: Act, c: C): Out {
  const out = nothing(c), what = a.say?.about, from = base(a.at), home = placeOf(a.by, c.s) ?? stationOf(a.by, c.s);
  if (isPerson(what)) {
    // Whoever was not there has not been asked, and nobody has brought them.
    let no: Because | null = placeOf(what, c.s) === home && home !== from ? null : cannot('cannot.not-here');
    for (const f of about(what, c.s)) if (f.kind === 'answered' && f.by === what && f.who.includes(a.by)) { if (YES.includes(f.data.does)) { if (alive(what, c.s) && placeOf(what, c.s) !== from) no = null; } else no = f.because ?? cannot('cannot.not-now'); break; }
    out.facts.push(result(a, c, no));
    return out;
  }
  const stock = what === 's:silver' ? 'silver' : what === 's:hands' ? 'hands' : 'grain', store = c.s.slices.land.places[from], asked = a.say?.means.stock[stock];
  const n = Math.min(store?.stock[stock] ?? 0, asked && asked > 0 ? asked : LOAD);
  // What belongs to somebody else is asked for, and there is nobody behind whoever carries it.
  const mine = !store || store.answersTo === null || store.answersTo === powerOf(a.by, c.s) || store.answersTo === powerOf(senderOf(a, c.s), c.s), keeper = store?.holder ?? store?.voice ?? null;
  if (n <= 0 || from === home) { out.facts.push(result(a, c, n <= 0 ? cannot('cannot.not-here') : null)); return out; }
  if (!mine && keeper) {
    const says = c.ask.mind.decide(keeper, { ...a, by: senderOf(a, c.s), verb: 'ask', to: [keeper], before: [a.by], want: [goal('pays', from, `s:${stock}`, n)] }, c.s);
    if (!YES.includes(says.does)) { out.facts.push(result(a, c, says.because)); return out; }
  }
  out.facts.push({ ...plain(c, from, a.cause ?? []), kind: 'stock.drawn', by: a.by, act: a, data: { from, stock, n, to: home }, seenBy: [a.by] });
  out.facts.push(result(a, c));
  return out;
}
/** What one cart carries, if nobody has said how much. */
const LOAD = 20;

// ------------------------------------------------------------------ speaking for somebody

/**
 * An offer, an oath or a promise in the name of whoever sent them. It binds the sender, and whoever hears it answers for themselves. To win a
 * place over, the sender swears to its holder and to its voice, each for themselves, and gives what was brought along.
 */
export function speaksFor(a: Act, c: C): Out {
  const out = nothing(c), here = base(a.at), given = orderBehind(a.cause ?? [], c.s), by = senderOf(a, c.s), aim = a.say!.aim, ref = a.say?.about ?? a.about, own = headOf(by, c.s);
  const place = c.s.slices.land.places[here], head = ref?.startsWith('w:') ? c.s.slices.rivals.powers[ref as `w:${string}`]?.head ?? null : null;
  const wanted = isPerson(ref) ? [ref] : head ? [head] : [place?.holder ?? null, place?.voice ?? null];
  const to = once(wanted.filter((x): x is PersonId => x !== null)).filter((x) => x !== a.by && x !== by && alive(x, c.s) && placeOf(x, c.s) === here);
  if (to.length === 0) { out.facts.push(result(a, c, cannot('cannot.not-here'))); return out; }
  const swears = aim === 'win-over' && own !== null && !isPerson(ref) && place?.answersTo !== own.id, stock = a.say?.means.stock ?? {};
  const speak = (who: PersonId[], give: Goal[], want: Goal[], verb: Act['verb']): void => {
    const act: Act = { ...a, by, verb, to: who, venue: 'hall', at: here, before: once([a.by, ...present(here, c.s).filter((x) => ofWeight(x, c.s) && !who.includes(x))]), about: ref ?? here, say: null, give, want };
    out.dues.push(due('arrive.spoken', now(c.s), who, act));
  };
  /** What was sent along for them stands in what is offered, so they know of it when they answer. */
  const brought = (who: PersonId, of: Int): Goal[] => (['silver', 'grain', 'hands'] as const).filter((x) => (stock[x] ?? 0) > 0).map((x) => goal('gets', who, `s:${x}`, Math.max(1, Math.floor(stock[x]! / of)))), named = a.give.length > 0 ? a.give : given?.act?.give ?? [];
  if (swears) for (const who of to) {
    const give = [...named, ...brought(who, to.length)];
    speak([who], give.length > 0 ? give : [goal('holds', who, here)], [goal('gets', own!.id, here)], 'swear');
  } else {
    const give = [...named, ...brought(to[0]!, 1)], want = a.want.length > 0 ? a.want : given?.act?.want.length ? given.act.want : wish(aim, to[0]!, here, by, ref, c.s);
    speak(to, give, want, aim === 'promise' ? 'promise' : 'offer');
  }
  out.dues.push(due('errand.over', now(c.s), null, a));
  return out;
}
/** What somebody who was only told "win them over" asks for. */
function wish(aim: Aim, who: PersonId, here: PlaceId, by: PersonId, ref: Ref | null, s: S): Goal[] {
  const own = headOf(by, s)?.id ?? powerOf(by, s);
  if (aim === 'marry') return isPerson(ref) ? [goal('marries', ref, null)] : [];
  if (aim === 'win-over' && own) return [goal('stays', s.slices.land.places[here]?.holder === who || s.slices.land.places[here]?.voice === who ? here : who, own)];
  if (aim === 'settle') return [goal('stays', who, here)];
  return [];
}
/** Everybody has answered. It is done if one of them said yes, and what was brought for them stays there. */
export function over(a: Act, c: C): Out {
  const out = nothing(c), by = senderOf(a, c.s), here = base(a.at), answers: Extract<Fact, { kind: 'answered' }>[] = [], made: FactId[] = [];
  for (const f of about(by, c.s)) {
    if (f.at < now(c.s)) break;
    if (f.act?.by !== by && f.by !== by) continue;
    if (f.kind === 'answered' && f.act?.before.includes(a.by)) answers.push(f); else if (f.kind === 'vow.made' && f.seenBy.includes(a.by)) made.push(f.id);
  }
  const yes = answers.filter((f) => YES.includes(f.data.does)), told = a.say!.aim === 'promise', home = headOf(by, c.s)?.seat ?? placeOf(by, c.s);
  if (yes.length > 0 && home && home !== here) for (const stock of ['silver', 'grain', 'hands'] as const) {
    const n = Math.min(a.say?.means.stock[stock] ?? 0, c.s.slices.land.places[home]?.stock[stock] ?? 0);
    if (n > 0) out.facts.push({ ...plain(c, here, [yes[0]!.id]), kind: 'stock.drawn', by: a.by, act: a, data: { from: home, stock, n, to: here }, seenBy: once([a.by, ...yes.map((f) => f.by!)]) });
  }
  out.facts.push(result(a, c, yes.length > 0 || told ? null : answers.at(-1)?.because ?? cannot('cannot.not-here'), once([...(a.cause ?? []), ...answers.map((f) => f.id), ...made])));
  return out;
}
/** They pass on a message. Whoever holds the place hears it, or the person it is about. */
export function sendsWord(a: Act, c: C, n: Numbers): Out {
  const out = nothing(c), here = base(a.at), ref = a.say?.about ?? a.about, given = orderBehind(a.cause ?? [], c.s), place = c.s.slices.land.places[here];
  const there = present(here, c.s).filter((x) => x !== a.by), first = a.to.length > 0 ? a.to : isPerson(ref) && there.includes(ref) ? [ref] : once([place?.holder, place?.voice].filter((x): x is PersonId => !!x));
  const to = ears(c, first.filter((x) => there.includes(x)), here), facts = [ref, a.say?.why, ...(a.cause ?? [])].filter((x): x is FactId => typeof x === 'string' && x.startsWith('f:'));
  if (to.length === 0) { out.facts.push(result(a, c, cannot('cannot.not-here'))); return out; }
  const act: Act = { ...a, verb: 'tell', to: first, venue: 'hall', before: [], say: null };
  out.facts.push({ ...plain(c, here, a.cause ?? []), kind: 'said', by: a.by, who: first, act, charges: c.ask.mind.charge(act, c.s), data: { claims: a.claims ?? given?.act?.claims ?? null }, seenBy: once([a.by, ...to]) });
  add(out, tells(c, n, a.by, to, facts));
  out.facts.push(result(a, c));
  return out;
}
/** Somebody looks after a place for a ruler. Everybody there has seen them take the post. */
export function governs(a: Act, c: C): Out {
  const out = nothing(c), here = base(a.at), id = postAt('governor', here), by = senderOf(a, c.s), of = powerOf(by, c.s), before = c.mine.posts[id]?.who ?? null;
  // Nobody governs what does not answer to them.
  if (!of || c.s.slices.land.places[here]?.answersTo !== of) { out.facts.push(result(a, c, cannot('cannot.not-now'))); return out; }
  if (before === a.by) { out.facts.push(result(a, c)); return out; }
  if (before) add(out, loses(id, before, null, a.cause?.filter((x) => typeof x === 'string') ?? [], c, present(here, c.s).filter((x) => ofWeight(x, c.s))));
  const post = (c.mine.posts[id] ??= blankPost(id, of, here));
  Object.assign(post, { of, who: a.by, since: now(c.s), givenBy: by, handedOver: placeOf(by, c.s) === here || orderBehind(a.cause ?? [], c.s)?.act?.venue !== 'letter' ? now(c.s) : null, unpaid: 0 });
  out.facts.push({ ...plain(c, here, a.cause ?? []), kind: 'post.given', by, who: [a.by], act: a, data: { post: id, faceToFace: post.handedOver !== null }, seenBy: once([a.by, ...present(here, c.s).filter((x) => ofWeight(x, c.s))]) });
  out.facts.push(result(a, c));
  return out;
}

// ------------------------------------------------------------------ and home again

/** Whoever was sent to do one of these stays where they did it. After anything else there is nothing left for them to do there. */
const STAYS: ReadonlySet<Aim> = new Set<Aim>(['hold', 'guard', 'govern', 'open', 'take', 'leave', 'come-back']);
const OWN_STEPS: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['band.arrived', 'band.left', 'stock.drawn']);
/** Too small for a rider who can carry six things. */
const NOISE: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['order.bent', 'field.breath', 'nerve.lost', 'mustered']);
const FOUGHT: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['field.won', 'field.lost', 'raid.done']);
/** What this person knows of why a thing came about, two reasons at most. */
export const whyOf = (f: Fact, who: PersonId, s: S): FactId[] => f.cause.filter((x): x is FactId => { const y = typeof x === 'string' ? s.facts[x] : undefined; return !!y && y.at >= f.at - 2 * DAY && lastHeard(who, y.id, s) !== null; }).slice(0, 2);
/** Whoever was sent brings the word back, with what they have learnt there. */
export function comesBack(f: Extract<Fact, { kind: 'order.done' | 'order.bent' }>, c: C, n: Numbers): Out {
  const s = c.s, given = orderBehind(f.cause, s), sender = given?.act?.by ?? given?.by, who = f.by, out = nothing(c);
  if (!who) return out;
  const here = placeOf(who, s), home = stationOf(who, s), body = s.slices.time.bodies[who];
  if (here && here !== home && !STAYS.has(f.data.aim) && who !== leaderOf(s) && !headOf(who, s) && !bandOf(who, s) && body && body.then.length === 0) out.acts.push(goes(who, home, [f.id]));
  if (!sender || sender === who) return out;
  // After a battle they say how it ended, and why, as far as they know it themselves.
  const more: FactId[] = f.cause.flatMap((x) => { const y = s.facts[x]; return !y ? [] : y.kind === 'answered' || y.kind === 'vow.made' ? [y.id] : FOUGHT.has(y.kind) ? [y.id, ...whyOf(y, who, s)] : []; });
  // What they have seen counts first: a field lost, a town that burned. Where they went and what they were told there, nobody asks.
  const heard = [...recent(who, s, given!.at)].filter((h) => { const x = s.facts[h.fact]; return !!x && h.fact !== f.id && !HOLLOW.has(x.kind) && !NOISE.has(x.kind) && !(x.by === who && OWN_STEPS.has(x.kind)) && !lastHeard(sender, h.fact, s); });
  more.push(...heard.filter((h) => h.how === 'saw' || h.how === 'counted').map((h) => h.fact), ...heard.filter((h) => h.how !== 'saw' && h.how !== 'counted').map((h) => h.fact));
  return add(out, reports(c, n, who, sender, [f.id, ...more]));
}
const IDLE = 10 * DAY, LOOKS = 5 * DAY;
/** Whoever works for the leader and has had nothing to do somewhere else for ten days goes home without being told. Those who wait for a post or travel with the leader do not. */
export function strays(waits: ReadonlySet<PersonId>, c: C): Out {
  const s = c.s, t = now(s), me = leaderOf(s), own = headOf(me, s), out: Out = { ...nothing(c), dues: [due('house.strays', t + LOOKS)] }, beside = placeOf(me, s), { bodies } = s.slices.time;
  if (own) for (const id in bodies) {
    const who = id as PersonId, body = bodies[who]!, here = placeOf(who, s);
    if (who === me || here === null || here === beside || body.doing || body.then.length > 0 || waits.has(who) || s.slices.war.taken[who] || !alive(who, s) || here === stationOf(who, s)) continue;
    if (powerOf(who, s) !== own.id || bandOf(who, s) || headOf(who, s) || busyThere(who, here, t, s)) continue;
    out.acts.push(goes(who, stationOf(who, s), []));
  }
  return out;
}
/** They came there a short while ago, or were told to stay. */
function busyThere(who: PersonId, here: PlaceId, t: Int, s: S): boolean {
  for (const f of about(who, s)) {
    if (f.by !== who || (f.kind !== 'came' && f.kind !== 'order.done' && f.kind !== 'order.bent')) continue;
    return f.at > t - IDLE || (f.kind === 'order.done' && f.where === here && STAYS.has(f.data.aim));
  }
  return false;
}
