/** People and men somebody holds: what is asked for them, how they come home, and what is given up without a fight. War.md, sections 11 and 13. */
import type { Act, Captives, Fact, FactId, FactKind, FactOf, Form, Goal, Int, Minute, PersonId, PlaceId, Power, PowerId, Ref } from '@holds/contracts';
import { flee } from './day/end.ts';
import {
  act, also, bandsOf, base, BREATH, byId, type C, charge, DAY, form, here, isFree, lately, leaderOf, type Made, homeOf, menIn, nothing, type Out, placeAt, placeOf, powerOf, reach, say, seatOf, standsAt, under,
} from './world.ts';

const MONTH = 30 * DAY, SEASON = 90 * DAY, TOO_LONG = 180, LETS_GO = 360;
/** Silver for one man, for a captain, and for somebody who rules. It gets less with each month. */
const A_MAN = 3, A_CAPTAIN = 40, A_RULER = 120, MOST = 3000;
const YES: readonly string[] = ['as-you-would', 'own-way', 'usual'];

/** Somebody who is held, or some men of one place: who holds them, who speaks for them, and what "they are home again" means. */
interface Held { about: Ref; by: PowerId; since: Minute; at: PlaceId | null; speaks: PersonId | null; back: Goal; price: Int }
const headOf = (w: PowerId | null, c: C): PersonId | null => (w && c.s.slices.rivals.powers[w]?.head) || null;
/** Who can speak for somebody of one place: whoever rules it, else its holder. Nobody speaks who holds them himself. */
function speaker(at: PlaceId, of: PowerId | null, by: PowerId, c: C): PersonId | null {
  const head = headOf(of, c), holder = placeAt(at, c.s)?.holder ?? null, captor = headOf(by, c);
  return head ?? (holder !== captor ? holder : null);
}
function held(c: C): Held[] {
  const people = (Object.keys(c.mine.taken) as PersonId[]).sort().map((who): Held => {
    const x = c.mine.taken[who]!, at = homeOf(who, c.s);
    return { about: who, ...x, at: placeOf(who, c.s), speaks: speaker(at, under(who, c.s), x.by, c) ?? who, back: { that: 'returns', who, what: at }, price: powerOf(who, c.s) ? A_RULER : A_CAPTAIN };
  });
  const men = c.mine.captives.map((x): Held => ({ about: x.from, by: x.heldBy, since: x.since, at: x.at, speaks: speaker(x.from, placeAt(x.from, c.s)?.answersTo ?? null, x.heldBy, c), back: { that: 'returns', who: x.from, what: 's:hands', n: x.men }, price: A_MAN * x.men }));
  return [...people, ...men];
}
const silver = (to: PersonId, n: Int): Goal => ({ that: 'gets', who: to, what: 's:silver', n });
const chest = (w: PowerId | null, c: C): Int => placeAt((w && seatOf(w, c.s)) ?? 'l:', c.s)?.stock.silver ?? 0;

/** Every morning. After a month, and then each month, somebody says what they want, or what they would give. */
export function month(c: C): Out {
  const outs: Out[] = [nothing(c)], { now } = c.s.slices.time;
  // Whoever held them in the field has gone home, and they had to go along.
  for (const x of c.mine.captives) if (placeAt(x.at, c.s)?.answersTo !== x.heldBy && !bandsOf(c, (b) => b.of === x.heldBy && standsAt(b) === x.at).length) x.at = seatOf(x.heldBy, c.s) ?? x.at;
  for (const x of held(c)) {
    const age = Math.floor((now - x.since) / DAY), captor = headOf(x.by, c), isMan = x.about.startsWith('l:');
    // Nobody is left to hold them, or whoever does is now the one they answer to.
    if (!captor || x.speaks === captor || (!isMan && (age >= LETS_GO || unguarded(x.about as PersonId, x.by, c)))) { outs.push(goes(x, null, [], c)); continue; }
    if (isMan && age === TOO_LONG) outs.push(tooLong(x, captor, c));
    if (age > 0 && age % 30 === 0) outs.push({ ...nothing(c), acts: asks(x, captor, Math.floor(age / 30), c) });
  }
  return also(...outs);
}
/** They are in a place of their own, and the last of those who held them has gone. */
function unguarded(who: PersonId, by: PowerId, c: C): boolean {
  const at = placeOf(who, c.s);
  return at !== null && placeAt(at, c.s)?.answersTo === under(who, c.s) && bandsOf(c, (b) => b.of === by && standsAt(b) === at).length === 0;
}
function asks(x: Held, captor: PersonId, months: Int, c: C): Act[] {
  const me = leaderOf(c.s), who = x.speaks;
  if (!who || who === captor || (!isFree(who, c.s) && x.about !== who)) return [];
  const price = Math.max(1, Math.floor((x.price * Math.max(1, 5 - months)) / 4)), of = under(who, c.s), by = captor === me ? who : captor, to = by === captor ? who : captor;
  if (!isFree(by, c.s) && by !== x.about) return [];
  const has = by === captor ? null : Math.min(price, Math.floor(chest(of, c) / 2)), place = by === captor && powerOf(who, c.s) && x.about === who && months < 3 ? wished(x.by, of, c) : null;
  const pays: Goal = place ? { that: 'gets', who: captor, what: place } : silver(captor, has ?? price);
  const at = placeOf(by, c.s), near = at !== null && placeOf(to, c.s) === at;
  if (!at) return [];
  return [act({ by, verb: 'offer', venue: near ? 'table' : 'letter', at, to: [to], about: x.about, give: by === captor ? [x.back] : has === 0 ? [] : [pays], want: by === captor ? [pays] : [x.back] })];
}
/** A place of theirs that the captor has had in mind before. */
function wished(by: PowerId, of: PowerId | null, c: C): PlaceId | null {
  for (const p of c.s.slices.rivals.plans[by] ?? []) { const at = p.about?.startsWith('l:') ? placeAt(p.about as PlaceId, c.s) : null; if (at && of && at.answersTo === of && at.id !== seatOf(of, c.s)) return at.id; }
  return null;
}
function tooLong(x: Held, captor: PersonId, c: C): Out {
  const at = x.about as PlaceId, p = placeAt(at, c.s), who = [p?.holder ?? null, p?.voice ?? null].filter((q, i, all): q is PersonId => q !== null && all.indexOf(q) === i);
  return { ...nothing(c), facts: [{ ...here(c.s, at, captor, [], { who, charges: [charge('R', 2, -1, 'pressed', who, true)] }), kind: 'after.still-held', data: null }] };
}

/** They are free. `by`: whoever let them go or fetched them. Null: nobody holds them any more. */
function goes(x: Pick<Held, 'about' | 'by' | 'back'>, by: PersonId | null, cause: Made['cause'], c: C, charges: Made['charges'] = []): Out {
  const out = nothing(c);
  if (x.about.startsWith('l:')) {
    let n = x.back.n ?? MOST;
    for (const y of c.mine.captives) if (y.from === x.about && y.heldBy === x.by && n > 0) { const m = Math.min(n, y.men); y.men -= m; n -= m; }
    c.mine.captives = c.mine.captives.filter((y) => y.men > 0);
    const holder = placeAt(x.about as PlaceId, c.s)?.holder;
    out.facts.push({ ...here(c.s, x.about as PlaceId, by, cause, { who: holder ? [holder] : [], charges }), kind: 'after.men-home', data: null });
    return out;
  }
  const who = x.about as PersonId, at = placeOf(who, c.s), home = homeOf(who, c.s);
  delete c.mine.taken[who];
  out.facts.push({ ...here(c.s, at, by, cause, { who: [who], charges }), kind: 'after.free', data: null });
  if (who !== leaderOf(c.s) && at !== null && at !== base(home)) out.acts.push(act({ by: who, verb: 'go', venue: 'road', at: home, about: home, say: say({ aim: 'come-back', about: home }) }));
  return out;
}
/** Somebody's own people hold the place now where they were kept, or have won the day there. */
export function rescues(at: PlaceId | null, by: PowerId, lead: PersonId | null, cause: Made['cause'], c: C): Out {
  const found = held(c).filter((x) => x.by !== by && at && (x.about.startsWith('l:') ? c.mine.captives.some((y) => y.from === x.about && y.heldBy === x.by && y.at === base(at)) && placeAt(x.about as PlaceId, c.s)?.answersTo === by : placeOf(x.about as PersonId, c.s) === base(at) && under(x.about as PersonId, c.s) === by));
  return also(nothing(c), ...found.map((x) => goes(x, lead, cause, c, x.about.startsWith('p:') && lead && lead !== x.about ? [charge('F', 3, 1, 'gave', [x.about as PersonId])] : [])));
}
/** With the war, the men go home whom one side holds of the other. After a treaty everybody does. */
export function overWith(f: FactOf<'war.over'>, c: C): Out {
  const own = (f.by && powerOf(f.by, c.s)?.id) ?? Object.values(c.s.slices.rivals.powers).find((w) => w.seat === f.where)?.id ?? null;
  return frees(f, own, f.who.map((p) => powerOf(p, c.s)?.id), f.data.how === 'treaty', c);
}
/** Two rulers have given each other their word, and nobody had to be called out for it. */
export const peace = (f: FactOf<'vow.made'>, c: C): Out => (f.by && c.s.slices.court.vows[f.data.vow]?.kind === 'treaty' ? frees(f, powerOf(f.by, c.s)?.id ?? null, (f.act?.to ?? f.who).map((p) => powerOf(p, c.s)?.id), true, c) : nothing(c));
/** Whoever is held between one power and the others goes home. Without a treaty only those without a name do. */
function frees(f: Fact, own: PowerId | null, others: readonly (PowerId | undefined)[], all: boolean, c: C): Out {
  const between = (x: Held): boolean => { const of = x.about.startsWith('l:') ? placeAt(x.about as PlaceId, c.s)?.answersTo : under(x.about as PersonId, c.s); return own !== null && ((of === own && others.includes(x.by)) || (x.by === own && others.includes(of ?? undefined))); };
  return also(nothing(c), ...held(c).filter((x) => between(x) && (all || x.about.startsWith('l:'))).map((x) => goes(x, headOf(x.by, c), [f.id], c)));
}
/** A sack a month for each of them, and one guard for ten, out of what the guards have left. Whoever has neither has to let them go. */
export function boards(paid: readonly Made[], c: C): Out {
  const outs: Out[] = [nothing(c)];
  for (const of of [...new Set(c.mine.captives.map((x) => x.heldBy))].sort()) {
    const mine = (): Captives[] => c.mine.captives.filter((x) => x.heldBy === of), seat = placeAt(seatOf(of, c.s) ?? 'l:', c.s), gone = paid.reduce((n, f) => n + (f.kind === 'stock.drawn' && f.data.from === seat?.id && f.data.stock === 'grain' ? f.data.n : 0), 0), most = Math.max(0, Math.min(10 * menIn(bandsOf(c, (b) => b.of === of && b.from === null)), (seat?.stock.grain ?? 0) - gone));
    for (let x = mine()[0]; x && menIn(mine()) > most; x = mine()[0]) outs.push(goes({ about: x.from, by: of, back: { that: 'returns', who: x.from, what: 's:hands', n: Math.min(x.men, menIn(mine()) - most) } }, null, [], c));
    const n = menIn(mine()), lead = headOf(of, c);
    if (n > 0 && seat) outs.push({ ...nothing(c), facts: [{ ...here(c.s, seat.id, lead, [], { seenBy: lead ? [lead] : [] }), kind: 'stock.drawn', data: { from: seat.id, stock: 'grain', n, to: null } }] });
  }
  return also(...outs);
}

// ------------------------------------------------------------------ what somebody agrees to

/** Somebody has said yes to an offer that brings people home, or has given their word on it. It is done at once. */
export function deal(f: Fact, c: C): Out {
  const a = f.act;
  if (!a || !f.by) return nothing(c);
  if (f.kind === 'answered') return (a.verb === 'offer' || a.verb === 'ask') && YES.includes(f.data.does) ? strikes(a.by, f.by, a.give, a.want, [f.id], c) : nothing(c);
  const other = a.to[0];
  // Nobody has to say yes to being let go for nothing.
  if (f.kind === 'asked') return other && a.verb === 'offer' && a.want.length === 0 && a.give.length > 0 && a.give.every((g) => g.that === 'returns') ? strikes(a.by, other, a.give, [], [f.id], c) : nothing(c);
  if (f.kind !== 'vow.made' || !other) return nothing(c);
  for (const o of lately(c.s, a.by, f.at - SEASON, 'asked')) {
    if (o.by !== other || !o.who.includes(a.by) || !o.act || ![...o.act.give, ...o.act.want].some((g) => g.that === 'returns')) continue;
    // A nod to what was asked, or all of it in their own words. Less than that is their own promise, and brings nobody home.
    const all = o.act.want.every((g) => a.give.some((x) => x.that === g.that && x.what === g.what && (x.n ?? 1) >= (g.n ?? 1)));
    if (a.give.length === 0 ? a.about === o.id : o.act.want.length > 0 && all) return strikes(other, a.by, o.act.give, o.act.want, [f.id], c);
  }
  return nothing(c);
}
function strikes(a: PersonId, b: PersonId, gives: readonly Goal[], wants: readonly Goal[], cause: FactId[], c: C): Out {
  const all = [...gives.map((g) => ({ g, from: powerOf(a, c.s), to: b })), ...wants.map((g) => ({ g, from: powerOf(b, c.s), to: a }))], has = held(c);
  const back = (g: Goal, by: Power): Held | undefined => (g.that === 'returns' ? has.find((x) => x.about === g.who && x.by === by.id) : undefined);
  const can = ({ g, from }: (typeof all)[number]): boolean => {
    if (!from) return false;
    if (g.that === 'returns') return back(g, from) !== undefined;
    if (g.that !== 'gets') return true;
    return g.what === 's:silver' ? chest(from.id, c) >= (g.n ?? 1) : g.what?.startsWith('l:') ? isTheirs(g.what as PlaceId, from, c) : true;
  };
  if (!all.some((x) => x.g.that === 'returns') || !all.every(can)) return nothing(c);
  // Whoever is let go for nothing knows what that is.
  const free = all.every((x) => x.g.that === 'returns' && x.from?.head === a);
  return also(nothing(c), ...all.map(({ g, from, to }) => {
    const x = back(g, from!), seat = from!.seat, home = seatOf(powerOf(to, c.s)?.id ?? 'w:', c.s);
    if (x) { const on = x.about.startsWith('p:') ? x.about as PersonId : x.speaks; return goes({ ...x, back: { ...x.back, ...(g.n === undefined ? {} : { n: Math.min(g.n, x.back.n ?? g.n) }) } }, from!.head, cause, c, free && on ? [charge('R', 3, 1, 'gave', [on])] : []); }
    if (g.that === 'gets' && g.what === 's:silver') return { ...nothing(c), facts: [{ ...here(c.s, seat, from!.head, cause, { who: [to], seenBy: [from!.head!, to] }), kind: 'stock.drawn' as const, data: { from: seat, stock: 'silver' as const, n: g.n ?? 1, to: home } }] };
    return g.that === 'gets' && g.what?.startsWith('l:') ? handsOver(g.what as PlaceId, from!, to, null, cause, c) : nothing(c);
  }));
}
const isTheirs = (at: PlaceId, w: Power, c: C): boolean => { const p = placeAt(at, c.s); return p !== null && p.answersTo === w.id && p.id !== w.seat; };

/** A place, or everything, is given to somebody else without a fight. */
function handsOver(at: PlaceId | null, from: Power, to: PersonId, a: Act | null, cause: Made['cause'], c: C): Out {
  const w = powerOf(to, c.s), p = at && placeAt(at, c.s), was = c.mine.taken[from.head ?? 'p:'];
  if (!w || !from.head) return nothing(c);
  const out: Out = { ...nothing(c), facts: [{ ...here(c.s, p ? p.id : placeOf(from.head, c.s), from.head, cause, { act: a, who: [...new Set([to, ...(p && p.holder ? [p.holder] : [])])].filter((x) => x !== from.head), charges: [charge('F', p ? 2 : 3, 1, 'gave', [to])] }), kind: 'yielded', data: { to: w.id, place: p ? p.id : null } }] };
  if (p) { c.mine.sieges = c.mine.sieges.filter((x) => x.at !== p.id); return also(out, flee(bandsOf(c, (b) => b.of === from.id && b.from !== p.id && standsAt(b) === p.id), p.id, c)); }
  // Whoever has given up everything is held no longer.
  return was?.by === w.id ? also(out, goes({ about: from.head, by: w.id, back: { that: 'returns', who: from.head, what: from.seat } }, to, [0], c)) : out;
}
/** `yield` outside a field: a place of yours, or yourself with all that answers to you. */
export function gives(a: Act, c: C): Out {
  const own = powerOf(a.by, c.s), to = a.to[0], at = a.about?.startsWith('l:') ? base(a.about as PlaceId) : null;
  return !own || !to || (at ? !isTheirs(at, own, c) : a.about !== own.id) ? nothing(c) : handsOver(at, own, to, a, a.cause ?? [], c);
}

export function can(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s), list: Form[] = [];
  if (!own || !at || c.mine.field) return list;
  const all = held(c), powers = Object.values(c.s.slices.rivals.powers).sort(byId), heads = powers.flatMap((w) => (w.head && w.head !== who ? [w.head] : []));
  const places = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === own.id && p.id !== own.seat).map((p) => p.id).sort();
  list.push(...reach(who, heads, at, c, (to) => ({ verb: 'yield', to, about: [...places, own.id] })));
  // Somebody who has won the day has set terms, and gives his word on them or not.
  for (const f of lately(c.s, who, c.s.slices.time.now - 4 * BREATH, 'after.terms' as FactKind)) if (f.by && f.by !== who && powerOf(f.by, c.s)) list.push(form({ verb: 'promise', at, venue: 'hall', to: [f.by], about: [powerOf(f.by, c.s)!.id], aims: ['promise'], goals: { give: [{ that: 'stays', who, what: own.id }] } }));
  for (const x of all) {
    const captor = headOf(x.by, c);
    if (!captor || !x.speaks || captor === x.speaks || (who === leaderOf(c.s) && !told(x, who, c))) continue;
    if (who === captor) list.push(...reach(who, [x.speaks], at, c, (to) => ({ verb: 'offer', to, about: [x.about], goals: { give: [x.back], want: [silver(who, MOST), ...wantsOf(x, who, c)] } })));
    if (who !== x.speaks) continue;
    const price = [silver(captor, Math.max(1, chest(own.id, c))), ...places.map((p): Goal => ({ that: 'gets', who: captor, what: p }))], swap = all.filter((y) => y.by === own.id && y.speaks === captor).map((y) => y.back);
    const terms = [...lately(c.s, captor, c.s.slices.time.now - SEASON, 'asked')].find((f) => f.by === captor && f.who.includes(who) && f.act?.about === x.about)?.id;
    for (const verb of ['offer', 'promise'] as const) list.push(...reach(who, [captor], at, c, (to) => ({ verb, to, about: [x.about, ...(verb === 'promise' && terms ? [terms] : [])], ...(verb === 'promise' ? { aims: ['promise' as const] } : {}), goals: { give: [...price, ...swap], ...(verb === 'offer' ? { want: [x.back] } : {}) } })));
  }
  return list;
}
/** Nobody bargains for somebody before they have seen them or word of it has come. After ten days it has. */
function told(x: Held, who: PersonId, c: C): boolean {
  if (x.at === placeOf(who, c.s) || c.s.slices.time.now - x.since > 10 * DAY) return true;
  return (c.s.slices.court.heard[who] ?? []).some((h) => { const f = c.s.facts[h.fact]; return f !== undefined && (f.act?.about === x.about || (f.at === x.since && (f.kind === 'person.taken' ? f.who.includes(x.about as PersonId) : f.kind === 'field.won' || f.kind === 'field.lost'))); });
}
/** What the captor could ask of somebody who rules: any place but the seat. */
const wantsOf = (x: Held, who: PersonId, c: C): Goal[] => { const of = x.speaks === x.about ? powerOf(x.speaks as PersonId, c.s) : null; return of ? Object.values(c.s.slices.land.places).filter((p) => p.answersTo === of.id && p.id !== of.seat).sort(byId).map((p) => ({ that: 'gets', who, what: p.id })) : []; };
