/** Marriages, children, whom somebody brings up, illness and death. */
import type { Charge, Fact, FactId, Goal, Int, Person, PersonId, PlaceId, Vow } from '@holds/contracts';
import {
  about, add, ageOf, alive, base, type C, DAY, due, headOf, isKin, isPerson, isPlace, leaderOf, nothing, now, ofWeight, once, type Out, personOf, placeOf, plain, postsOf, present, type S,
  seatOf, WATCH, YEAR, holdsPlace,
} from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { grown, makes, related, settingOf, spouseOf } from './person.ts';

const travels = (who: PersonId, to: PlaceId, cause: FactId[]): Out['acts'][number] =>
  ({ by: who, verb: 'go', to: [], venue: 'road', at: to, before: [], about: null, say: null, give: [], want: [], until: null, cause });
/** Whoever is there to see it: the people of weight in that place, and the ones it is about. */
const witnesses = (at: PlaceId | null, who: PersonId[], s: S): PersonId[] => once([...who.filter((x) => alive(x, s) && placeOf(x, s) === at), ...(at ? present(at, s).filter((x) => ofWeight(x, s) || personOf(x, s)!.home === at) : [])]);
/** Somebody has a new home, and goes there. */
function movesTo(who: PersonId, home: PlaceId, cause: FactId[], c: C): Out {
  const p = c.mine.people[who], out = nothing(c);
  if (!p || p.home === home) return out;
  p.home = home;
  if (placeOf(who, c.s) !== base(home) && who !== leaderOf(c.s)) out.acts.push(travels(who, base(home), cause));
  return out;
}
/** A child goes where whoever brings them up goes. */
const minors = (of: Person, c: C): PersonId[] => of.kin.filter((k) => k.as === 'child' && !grown(c.mine.people[k.who], now(c.s), 16) && alive(k.who, c.s) && c.mine.people[k.who]!.home === of.home).map((k) => k.who);

// ------------------------------------------------------------------ marriage

export const mayMarry = (a: PersonId, b: PersonId, c: C): boolean => {
  const x = c.mine.people[a], y = c.mine.people[b], t = now(c.s);
  return !!x && !!y && a !== b && grown(x, t) && grown(y, t) && spouseOf(x, c) === null && spouseOf(y, c) === null && !isKin(a, b, c.s);
};
const pairOf = (g: Goal, v: Vow): [PersonId, PersonId] | null => {
  if (g.that !== 'marries' || g.not || !isPerson(g.who)) return null;
  const other = isPerson(g.what) ? g.what : g.who === v.by ? v.to[0] : v.by;
  return other && other !== g.who ? [g.who, other] : null;
};
/**
 * Somebody has given their word on a marriage. It takes place once both have said yes themselves. Whoever promised it for somebody else asks them,
 * and both can refuse.
 */
export function weds(v: Vow, made: Fact, c: C): Out {
  const out = nothing(c);
  if (v.kind !== 'promise' && v.kind !== 'oath') return out;
  for (const g of v.words.give) {
    const pair = pairOf(g, v);
    if (!pair || !mayMarry(...pair, c)) continue;
    // Whoever asked for it wanted it, and whoever says yes has said so.
    const agreed = (x: PersonId): boolean => x === v.by || (v.to.includes(x) && asksForIt(x, pair, made, c.s)) || Object.values(c.mine.vows).some((o) => o.state === 'open' && o.by === x && o.words.give.some((y) => { const p = pairOf(y, o); return p !== null && p.includes(pair[0]) && p.includes(pair[1]); }));
    const missing = pair.filter((x) => !agreed(x));
    if (missing.length === 0) { add(out, marries(pair, v, made, c)); return out; }
    if (!pair.includes(v.by)) for (const x of missing) out.acts.push(proposal(v.by, x, pair, made, c));
  }
  return out;
}
function asksForIt(who: PersonId, pair: [PersonId, PersonId], made: Fact, s: S): boolean {
  return made.cause.some((id) => { const f = s.facts[id]; return f?.kind === 'asked' && f.by === who && [...(f.act?.give ?? []), ...(f.act?.want ?? [])].some((g) => g.that === 'marries' && pair.includes(g.who as PersonId)); });
}
function proposal(by: PersonId, to: PersonId, pair: [PersonId, PersonId], made: Fact, c: C): Out['acts'][number] {
  const together = placeOf(by, c.s) === placeOf(to, c.s);
  return {
    by, verb: 'ask', to: [to], venue: together ? 'table' : 'letter', at: placeOf(by, c.s) ?? seatOf(by, c.s), before: [], about: pair.find((x) => x !== to) ?? null, say: null, give: [],
    want: [{ that: 'marries', who: to, what: pair.find((x) => x !== to) ?? null }], until: null, cause: [made.id],
  };
}
function marries(pair: [PersonId, PersonId], v: Vow, made: Fact, c: C): Out {
  const out = nothing(c), [a, b] = pair, stays = (x: PersonId): Int => (headOf(x, c.s) ? 3 : holdsPlace(x, c.s) ? 2 : ofWeight(x, c.s) ? 1 : 0);
  // Whoever has less to stay for moves. If it is the same for both, the one who was asked for does.
  const moves = stays(a) > stays(b) ? b : a, home = c.mine.people[moves === a ? b : a]!.home, where = placeOf(moves === a ? b : a, c.s) ?? base(home);
  related(a, b, 'spouse', c);
  const kids = minors(c.mine.people[moves]!, c);
  out.facts.push({ ...plain(c, where, [made.id]), kind: 'person.married', who: [a, b], act: v.words, data: null, seenBy: once([a, b, ...witnesses(where, [a, b], c.s)]) });
  for (const x of [moves, ...kids]) add(out, movesTo(x, home, [made.id], c));
  return out;
}

// ------------------------------------------------------------------ bringing up

/** Somebody promises that a child will live under another roof. */
export function fosters(v: Vow, made: Fact, c: C): Out {
  const out = nothing(c), t = now(c.s);
  for (const g of v.words.give) {
    if ((g.that !== 'stays' && g.that !== 'comes') || g.not || !isPerson(g.who)) continue;
    const child = c.mine.people[g.who], roof = isPerson(g.what) ? seatOf(g.what, c.s) : isPlace(g.what) ? base(g.what) : null, by = isPerson(g.what) ? g.what : v.to[0];
    if (!child || child.dead !== null || grown(child, t, 16) || !roof || base(child.home) === roof || !by || !alive(by, c.s)) continue;
    related(child.id, by, 'foster', c);
    const where = placeOf(child.id, c.s) ?? base(child.home);
    out.facts.push({ ...plain(c, where, [made.id]), kind: 'person.fostered', by: v.by, who: [child.id, by], act: v.words, data: null, seenBy: witnesses(where, [child.id, v.by], c.s) });
    add(out, movesTo(child.id, roof, [made.id], c));
  }
  return out;
}

// ------------------------------------------------------------------ the year

/** For each thousand people of that age: how many fall ill in a year so that it can end badly. */
const ILL: readonly [upTo: Int, perMille: Int][] = [[14, 12], [40, 10], [50, 18], [60, 40], [70, 90], [200, 180]];
/** At most so many children live in one house. */
const CHILDREN = 5;
/** Once a year it is dealt who falls ill and who has a child, each on a day of their own. */
export function yearBegins(c: C, n: Numbers): Out {
  const out = nothing(c), t = now(c.s), year = Math.floor(t / YEAR);
  for (const id in c.mine.people) {
    const p = c.mine.people[id as PersonId]!, age = ageOf(p, t), key = String(year);
    if (p.dead !== null || p.id === leaderOf(c.s)) continue;
    if (c.dice.chance(ILL.find(([upTo]) => age < upTo)![1], 'ill', id, key)) out.dues.push(due('body.ill', t + c.dice.int(1, 359, 'ill-day', id, key) * DAY + 8 * 60, p.id));
    const mate = p.sex === 'f' && age >= 18 && age < 42 ? spouseOf(p, c) : null;
    if (!mate || c.mine.people[mate]!.home !== p.home || p.kin.filter((k) => k.as === 'child' && alive(k.who, c.s)).length >= CHILDREN) continue;
    if (c.dice.chance(n.birthsPerMille, 'child', id, key)) out.dues.push(due('body.child', t + c.dice.int(1, 359, 'child-day', id, key) * DAY + 5 * 60, { mother: p.id, father: mate }));
  }
  for (const id in c.mine.people) { const day = seeks(c.mine.people[id as PersonId]!, String(year), c); if (day !== null) out.dues.push(due('life.asks', t + day * DAY + 17 * 60, id)); }
  prune(c);
  out.dues.push(due('year.begins', (year + 1) * YEAR));
  return out;
}
/** Whoever is grown and alone may look for somebody. Rulers and their children have others who think about that. */
function seeks(p: Person, year: string, c: C): Int | null {
  const age = ageOf(p, now(c.s));
  if (p.dead !== null || p.id === leaderOf(c.s) || age < 18 || age >= 45 || spouseOf(p, c) !== null || headOf(p.id, c.s) || p.kin.some((k) => k.as === 'parent' && headOf(k.who, c.s))) return null;
  return c.dice.chance(250, 'seeks', p.id, year) ? c.dice.int(1, 359, 'seeks-day', p.id, year) : null;
}
/** They ask somebody of their own place, or of one next to it, who is alone too. That person can say no. */
export function asksInMarriage(who: PersonId, c: C): Out {
  const out = nothing(c), p = c.mine.people[who], at = placeOf(who, c.s);
  if (!p || at === null || p.dead !== null) return out;
  const near = new Set([at, ...c.s.slices.land.roads.flatMap((r) => (r.a === at ? [r.b] : r.b === at ? [r.a] : []))]), found: PersonId[] = [];
  for (const id in c.mine.people) {
    const x = c.mine.people[id as PersonId]!, there = placeOf(x.id, c.s);
    if (x.sex !== p.sex && there !== null && near.has(there) && x.id !== leaderOf(c.s) && !headOf(x.id, c.s) && Math.abs(x.born - p.born) <= 12 * YEAR && mayMarry(who, x.id, c)) found.push(x.id);
  }
  if (found.length === 0) return out;
  const to = c.dice.pick(found.sort(), 'asks', who, String(now(c.s))), here = placeOf(to, c.s) === at;
  out.acts.push({ by: who, verb: 'offer', to: [to], venue: here ? 'table' : 'letter', at, before: [], about: null, say: null, give: [{ that: 'marries', who, what: to }], want: [{ that: 'marries', who: to, what: who }], until: null, cause: [] });
  return out;
}
/** What was said three years ago and is settled, nobody points to any more. */
function prune(c: C): void {
  for (const id in c.mine.vows) {
    const v = c.mine.vows[id as Vow['id']]!, at = /^v:(\d+)-/.exec(id);
    if (v.state !== 'open' && at && now(c.s) - Math.max(Number(at[1]), v.due ?? 0) > 3 * YEAR) delete c.mine.vows[id as Vow['id']];
  }
}
export function childBorn(mother: PersonId, father: PersonId, c: C): Out {
  const out = nothing(c), m = c.mine.people[mother], f = c.mine.people[father];
  if (!m || m.dead !== null || !f) return out;
  let n = 1;
  while (c.mine.people[`p:born-${now(c.s)}-${n}`]) n++;
  const id: PersonId = `p:born-${now(c.s)}-${n}`, at = placeOf(mother, c.s) ?? base(m.home), older = m.kin.filter((k) => k.as === 'child').map((k) => k.who);
  makes({ id, at: m.home, people: c.s.slices.land.places[base(m.home)]?.people ?? m.people, age: 0, setting: settingOf(base(m.home), null, c), kin: [{ who: mother, as: 'parent' }, { who: father, as: 'parent' }] }, c);
  c.mine.people[id]!.born = now(c.s);
  for (const x of older) related(id, x, 'sibling', c);
  out.facts.push({ ...plain(c, at), kind: 'person.born', who: [id, mother, father], data: null, seenBy: witnesses(at, [mother, father], c.s) });
  return out;
}

// ------------------------------------------------------------------ illness

/** It turns on a day that is dealt when it begins. */
export function fallsIll(who: PersonId, c: C): Out {
  const out = nothing(c), at = placeOf(who, c.s);
  if (!alive(who, c.s)) return out;
  // On the road nobody lies down. It comes when they have arrived.
  if (at === null) return { ...out, dues: [due('body.ill', now(c.s) + 2 * DAY, who)] };
  out.facts.push({ ...plain(c, at), kind: 'body.ill', who: [who], data: null, seenBy: witnesses(at, [who], c.s), charges: [] });
  out.dues.push(due('body.turn', now(c.s) + c.dice.int(3, 9, 'turns', who, String(now(c.s))) * DAY, { who }));
  return out;
}
/** Somebody who can heal has been there for a watch. */
function nursed(who: PersonId, c: C): boolean {
  const at = placeOf(who, c.s), t = now(c.s);
  if (!at) return false;
  return present(at, c.s).some((x) => {
    if (x === who || (personOf(x, c.s)?.skill.heal ?? 0) < 3) return false;
    for (const f of about(x, c.s)) { if (f.at <= t - WATCH) return true; if (f.kind === 'came' && f.by === x && f.where === at) return false; }
    return true;
  });
}
export function turns(who: PersonId, c: C): Out {
  const out = nothing(c), at = placeOf(who, c.s) ?? base(personOf(who, c.s)?.home ?? 'l:nowhere');
  if (!alive(who, c.s)) return out;
  let began: Fact | null = null;
  for (const f of about(who, c.s)) if (f.kind === 'body.ill' && f.who[0] === who) { began = f; break; }
  if (nursed(who, c)) { out.facts.push({ ...plain(c, at, began ? [began.id] : []), kind: 'body.better', who: [who], data: null, seenBy: witnesses(at, [who], c.s) }); return out; }
  return dies([who], ageOf(personOf(who, c.s)!, now(c.s)) >= 60 ? 'age' : 'illness', at, began ? [began.id] : [], c);
}

/** What a death is to those who were near. */
export function grief(who: PersonId[], s: S): Charge[] {
  const on = once(who.flatMap((x) => [...(personOf(x, s)?.kin.map((k) => k.who) ?? []), ...postsOf(x, s).flatMap((p) => (p.givenBy ? [p.givenBy] : []))])).filter((x) => alive(x, s) && !who.includes(x));
  return [{ fn: 'R', size: 3, sign: -1, mode: 'pressed', on }, { fn: 'T', size: 2, sign: -1, mode: 'pressed', on }];
}
export function dies(who: PersonId[], of: 'age' | 'illness' | 'hunger', at: PlaceId | null, cause: FactId[], c: C): Out {
  const left = who.filter((x) => alive(x, c.s));
  if (left.length === 0) return nothing(c);
  return { ...nothing(c), facts: [{ ...plain(c, at, cause), kind: 'person.died', who: left, data: { of }, charges: grief(left, c.s), seenBy: witnesses(at, [], c.s).filter((x) => !left.includes(x)) }] };
}
/** The heir has the seat now. In that minute they live there, with whoever they live with. */
export function takesTheSeat(who: PersonId, seat: PlaceId, cause: FactId, c: C): Out {
  const p = c.mine.people[who], out = nothing(c);
  if (!p) return out;
  const spouse = spouseOf(p, c);
  for (const x of [who, ...(spouse && c.mine.people[spouse]!.home === p.home && !holdsPlace(spouse, c.s) ? [spouse] : []), ...minors(p, c)]) add(out, movesTo(x, seat, [cause], c));
  return out;
}
