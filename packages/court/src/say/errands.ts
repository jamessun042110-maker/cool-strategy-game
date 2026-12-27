/** What somebody who was sent does when they are there. The owner of the aim answers, and these aims are Court's. */
import type { Act, Aim, Because, Fact, FactId, Goal, Int, PersonId, PlaceId, Ref } from '@holds/contracts';
import {
  about, add, alive, base, type C, due, goal, headOf, isPerson, isPlace, leaderOf, type Made, nothing, now, once, ofWeight, type Out, placeOf, plain, powerOf, present, type S,
} from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { lastHeard, recent } from '../news/heard.ts';
import { reports } from '../news/riders.ts';
import { ears, tells } from '../news/tell.ts';
import { blankPost, postAt, stationOf } from './posts.ts';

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
const cannot = (line: string): Because => [{ kind: 'cannot', weight: 1, fact: null, fn: null, line }];

/** Whoever looks round a place hears what the people there have heard, and says who said it. */
export function learns(a: Act, c: C, n: Numbers): Out {
  const out = nothing(c), here = base(a.at), ref: Ref = a.say?.about ?? a.about ?? a.at, there = present(here, c.s).filter((p) => p !== a.by && p !== leaderOf(c.s));
  const asked = isPerson(ref) && there.includes(ref) ? [ref] : there.filter((p) => ofWeight(p, c.s) || c.s.slices.court.people[p]?.home === here);
  const subjects = once<Ref>([ref, ...(isPlace(ref) ? [base(ref)] : [])]);
  let found = 0, looked = 0;
  for (const x of subjects) for (const f of about(x, c.s)) {
    if (++looked > 300 || found >= n.reportMost) break;
    if (f.at === now(c.s) || HOLLOW.includes(f.kind) || (lastHeard(a.by, f.id, c.s)?.how ?? 'guessed') !== 'guessed') continue;
    const who = asked.find((p) => { const h = lastHeard(p, f.id, c.s); return h !== null && h.how !== 'guessed' && tellsOf(p, f.id, a.by, c.s); }) ?? asked.find((p) => lastHeard(p, f.id, c.s) !== null && tellsOf(p, f.id, a.by, c.s));
    if (!who) continue;
    add(out, tells(c, n, who, [a.by], [f.id], a.say?.aim === 'count' && lastHeard(who, f.id, c.s)?.how !== 'guessed' ? 'counted' : 'told'));
    found++;
  }
  out.facts.push(result(a, c));
  return out;
}
const HOLLOW: readonly Fact['kind'][] = ['set-out', 'came', 'wake', 'met', 'told', 'waited', 'cannot', 'asked', 'answered', 'order.given', 'held', 'told-late'];

// ------------------------------------------------------------------ fetching

/** They have come to where somebody is whom they are to bring. That person is asked first, and goes with them or stays. */
export function fetches(f: Extract<Fact, { kind: 'came' }>, c: C): Out {
  const out = nothing(c), a = f.act, who = a?.say?.about, back = f.by ? c.s.slices.time.bodies[f.by]?.doing?.back : undefined;
  if (!a || !f.by || a.say?.aim !== 'bring' || !isPerson(who) || f.where !== base(a.at) || !back || back === f.where || placeOf(who, c.s) !== f.where || !alive(who, c.s)) return out;
  const ask: Act = { by: senderOf(a, c.s), verb: 'ask', to: [who], venue: 'hall', at: f.where, before: [f.by], about: who, say: null, give: a.give, want: [goal('comes', who, back)], until: null, cause: [f.id] };
  const says = c.ask.mind.decide(who, ask, c.s), goes = says.does === 'as-you-would' || says.does === 'own-way' || says.does === 'usual';
  out.facts.push({ ...plain(c, f.where, [f.id]), kind: 'answered', by: who, who: [f.by], act: ask, because: says.because, data: { does: says.does, asksFor: says.asksFor }, seenBy: [who, f.by] });
  if (goes) out.acts.push({ by: who, verb: 'go', to: [], venue: 'road', at: back, before: [], about: null, say: null, give: [], want: [], until: null, cause: [f.id] });
  return out;
}
/** They are home again, with what they went for or without it. */
export function brings(a: Act, c: C): Out {
  const out = nothing(c), what = a.say?.about, from = base(a.at), home = placeOf(a.by, c.s) ?? stationOf(a.by, c.s);
  if (isPerson(what)) {
    let no: Because | null = null;
    for (const f of about(what, c.s)) if (f.kind === 'answered' && f.by === what && f.who.includes(a.by)) { if (!['as-you-would', 'own-way', 'usual'].includes(f.data.does)) no = f.because ?? cannot('cannot.not-now'); break; }
    out.facts.push(result(a, c, no ?? (placeOf(what, c.s) === from && from !== home ? cannot('cannot.not-here') : null)));
    return out;
  }
  const stock = what === 's:silver' ? 'silver' : what === 's:hands' ? 'hands' : 'grain', store = c.s.slices.land.places[from], asked = a.say?.means.stock[stock];
  const n = Math.min(store?.stock[stock] ?? 0, asked && asked > 0 ? asked : LOAD);
  // What belongs to somebody else is asked for, and there is nobody behind whoever carries it.
  const mine = !store || store.answersTo === null || store.answersTo === powerOf(a.by, c.s) || store.answersTo === powerOf(senderOf(a, c.s), c.s), keeper = store?.holder ?? store?.voice ?? null;
  if (n <= 0 || from === home) { out.facts.push(result(a, c, n <= 0 ? cannot('cannot.not-here') : null)); return out; }
  if (!mine && keeper) {
    const says = c.ask.mind.decide(keeper, { ...a, by: senderOf(a, c.s), verb: 'ask', to: [keeper], before: [a.by], want: [goal('pays', from, `s:${stock}`, n)] }, c.s);
    if (says.does !== 'as-you-would' && says.does !== 'own-way' && says.does !== 'usual') { out.facts.push(result(a, c, says.because)); return out; }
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
  if (swears) for (const who of to) {
    const brought = (['silver', 'grain', 'hands'] as const).filter((x) => (stock[x] ?? 0) > 0).map((x) => goal('gets', who, `s:${x}`, Math.max(1, Math.floor(stock[x]! / to.length)))), give = a.give.length > 0 ? a.give : given?.act?.give ?? [];
    speak([who], brought.length + give.length > 0 ? [...give, ...brought] : [goal('holds', who, here)], [goal('gets', own!.id, here)], 'swear');
  } else {
    const give = a.give.length > 0 ? a.give : given?.act?.give ?? [], want = a.want.length > 0 ? a.want : given?.act?.want.length ? given.act.want : wish(aim, to[0]!, here, by, ref, c.s);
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
  const yes = answers.filter((f) => ['as-you-would', 'own-way', 'usual'].includes(f.data.does)), told = a.say!.aim === 'promise', home = headOf(by, c.s)?.seat ?? placeOf(by, c.s);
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
  const there = present(here, c.s).filter((x) => x !== a.by), first = a.to.length > 0 ? a.to : isPerson(ref) && there.includes(ref) ? [ref] : [place?.holder, place?.voice].filter((x): x is PersonId => !!x);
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
  const out = nothing(c), here = base(a.at), id = postAt('governor', here), by = senderOf(a, c.s), of = powerOf(by, c.s), post = (c.mine.posts[id] ??= blankPost(id, of ?? 'w:nobody', here));
  if (post.who === a.by) { out.facts.push(result(a, c)); return out; }
  Object.assign(post, { of: of ?? post.of, who: a.by, since: now(c.s), givenBy: by, handedOver: placeOf(by, c.s) === here || orderBehind(a.cause ?? [], c.s)?.act?.venue !== 'letter' ? now(c.s) : null, unpaid: 0 });
  out.facts.push({ ...plain(c, here, a.cause ?? []), kind: 'post.given', by, who: [a.by], act: a, data: { post: id, faceToFace: post.handedOver !== null }, seenBy: once([a.by, ...present(here, c.s).filter((x) => ofWeight(x, c.s))]) });
  out.facts.push(result(a, c));
  return out;
}

// ------------------------------------------------------------------ and home again

/** After these there is nothing left to do there. */
const GOES_HOME: ReadonlySet<Aim> = new Set<Aim>(['find-out', 'count', 'settle', 'win-over', 'marry', 'promise', 'send-word', 'feed', 'spend', 'collect', 'open']);
/** Whoever was sent brings the word back, with what they have learnt there. */
export function comesBack(f: Extract<Fact, { kind: 'order.done' | 'order.bent' }>, c: C, n: Numbers): Out {
  const s = c.s, given = orderBehind(f.cause, s), sender = given?.act?.by ?? given?.by, who = f.by, out = nothing(c);
  if (!who) return out;
  const here = placeOf(who, s), home = stationOf(who, s), body = s.slices.time.bodies[who];
  if (here && here !== home && GOES_HOME.has(f.data.aim) && who !== leaderOf(s) && !headOf(who, s) && body && body.then.length === 0)
    out.acts.push({ by: who, verb: 'go', to: [], venue: 'road', at: home, before: [], about: null, say: null, give: [], want: [], until: null, cause: [f.id] });
  if (!sender || sender === who) return out;
  const more: FactId[] = f.cause.filter((x) => { const k = s.facts[x]?.kind; return k === 'answered' || k === 'vow.made'; });
  for (const h of recent(who, s, given!.at)) if (h.how !== 'saw' && h.fact !== f.id && !lastHeard(sender, h.fact, s)) more.push(h.fact);
  return add(out, reports(c, n, who, sender, [f.id, ...more]));
}
