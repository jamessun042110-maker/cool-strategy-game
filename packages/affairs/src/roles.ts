/**
 * Who is who. A kind speaks of roles, and here a role finds somebody with a name. If a role that the conditions or the wish need finds nobody for
 * whom the conditions hold, the kind does not apply. A role that only one way needs may stay empty: that way is then not open.
 *
 *   p:$me        whoever has the wish            p:$leader   the head they answer to, or the one above that head
 *   p:$ruler     the head of another power near  p:$over     whoever rules the place it is about
 *   p:$foe       who injured them, or stands in the way      p:$rival   who has the post they want
 *   p:$holder    who holds the place it is about p:$voice    whom that place listens to
 *   p:$kin, p:$child, p:$spouse, p:$heir (grown and free), p:$pupil, p:$friend, p:$lender, p:$officer
 *   p:$match, p:$house   somebody of another house who could marry, and the head of that house
 *   p:$captain   leads b:$guests                 p:$under    the head of a power under theirs
 *   l:$home  l:$seat  l:$near (next door)  l:$theirs (of w:$ruler or of p:$foe)  l:$want  l:$lost  l:$empty  l:$crossing  l:$market
 *   w:$mine  w:$ruler  w:$foe     j:$mine  j:$larger  j:$open  j:$foe  j:$stores  j:$rite  j:$trade     b:$band  b:$guests
 *   v:$oath  n:$people  r:$way  f:$deed (their latest finished work)  f:$since (what gave the reason)
 */
import type { AffairKind, FactId, Goal, PersonId, PlaceId, PostId, PowerId, Ref } from '@holds/contracts';
import { isTrue } from './goals.ts';
import { ageOf, alive, base, byId, type C, DAY, grown, headed, isPerson, isPlace, leaderOf, type Look, near, overPlace, powerOf, spotOf, whereIs } from './look.ts';

export type Roles = Partial<Record<string, Ref>>;
type Find = (me: PersonId, r: Roles, l: Look, k: Pick<AffairKind, 'who'>) => (Ref | null | undefined)[];

const people = (l: Look) => l.s.slices.court.people;
const kin = (me: PersonId, l: Look) => people(l)[me]?.kin ?? [];
const place = (at: Ref | undefined | null, l: Look) => (isPlace(at) ? l.s.slices.land.places[base(at)] : undefined);
const posts = (me: PersonId, l: Look) => { const w = powerOf(me, l); return Object.values(l.s.slices.court.posts).filter((j) => j.of === w); };
const holderOf = (at: Ref | undefined, l: Look) => place(at, l)?.holder ?? null;
const married = (who: PersonId, l: Look) => kin(who, l).some((x) => x.as === 'spouse' && alive(x.who, l.s));
const free = (who: PersonId, l: Look) => grown(who, l.s) && !married(who, l);
const card = (me: PersonId, l: Look) => l.s.slices.mind.cards[me];
const injurers = (me: PersonId, l: Look) => (l.s.slices.mind.stances[me] ?? []).filter((x) => x.injuries.some((i) => i.repairedBy === null) && alive(x.about, l.s)).map((x) => x.about);
/** Somebody who has died is meant only where the conditions say so. */
const mayBeDead = (role: string, k: Pick<AffairKind, 'who'>) => k.who.some((g) => g.that === 'dies' && g.who === role && g.what !== 't:health');
const jobs = (list: readonly string[]): Find => (me, _r, l) => l.ask.court.post(me, l.s).filter((j) => list.includes(j.job)).map((j) => j.id);
/** Heads and holders decide for a place, so their home is the place they hold. */
const homeOf = (me: PersonId, l: Look): PlaceId | null => {
  const own = headed(me, l.s);
  if (own) return l.s.slices.rivals.powers[own]?.seat ?? null;
  const home = people(l)[me]?.home;
  if (home && place(home, l)?.holder === me) return base(home);
  for (const x of Object.values(l.s.slices.land.places)) if (x.holder === me) return x.id;
  return home ? base(home) : null;
};
const powersNear = (me: PersonId, r: Roles, l: Look): PowerId[] => {
  const mine = powerOf(me, l), home = (r['l:$home'] as PlaceId | undefined) ?? homeOf(me, l), found: PowerId[] = [];
  if (home) for (const at of near(home, 8, l.s, l.memo)) {
    const w = place(at, l)?.answersTo;
    if (w && w !== mine && !found.includes(w) && l.s.slices.rivals.powers[w]?.head) found.push(w);
  }
  return found;
};

/** In this order, so that a role may lean on those above it. */
const FIND: Record<string, Find> = {
  'w:$mine': (me, _r, l) => [powerOf(me, l)],
  'p:$leader': (me, _r, l) => [leaderOf(me, l)],
  'l:$home': (me, _r, l, k) => (k.who.some((g) => g.that === 'is-away' && g.who === 'p:$me') ? [people(l)[me]?.home ?? null] : [homeOf(me, l)]),
  'l:$seat': (_me, r, l) => [l.s.slices.rivals.powers[r['w:$mine'] as PowerId]?.seat],
  'j:$mine': (me, _r, l) => l.ask.court.post(me, l.s).map((j) => j.id),
  'j:$stores': jobs(['steward', 'tollmaster']), 'j:$rite': jobs(['priest']), 'j:$trade': jobs(['factor']),
  'b:$band': (me, _r, l) => Object.values(l.s.slices.war.bands).filter((b) => b.captain === me).map((b) => b.id),
  'n:$people': (me, _r, l) => [people(l)[me]?.people],
  'v:$oath': (me, r, l) => Object.values(l.s.slices.court.vows).filter((v) => v.by === me && v.kind === 'oath' && v.state === 'open' && !v.to.includes(r['p:$leader'] as PersonId)).map((v) => v.id),
  'f:$since': (me, r, l) => [r['f:$since'], ...(l.s.slices.mind.stances[me] ?? []).flatMap((x) => x.injuries.filter((i) => i.repairedBy === null).map((i) => i.fact)).reverse()],
  'f:$deed': (me, _r, l) => [...(l.s.about[me] ?? [])].reverse().slice(0, 40).filter((id) => { const f = l.s.facts[id]; return f?.by === me && ['order.done', 'work.done', 'field.won'].includes(f.kind) && f.at > l.s.slices.time.now - 120 * DAY; }).slice(0, 1),

  'p:$spouse': (me, _r, l) => kin(me, l).filter((x) => x.as === 'spouse').map((x) => x.who),
  'p:$kin': (me, _r, l, k) => kin(me, l).map((x) => x.who).filter((x) => (mayBeDead('p:$kin', k) ? !alive(x, l.s) : grown(x, l.s))),
  'p:$child': (me, _r, l) => kin(me, l).filter((x) => (x.as === 'child' || x.as === 'foster') && alive(x.who, l.s) && !grown(x.who, l.s)).map((x) => x.who),
  'p:$heir': (me, _r, l) => kin(me, l).filter((x) => x.as !== 'spouse' && x.as !== 'parent' && free(x.who, l)).map((x) => x.who),
  'p:$friend': (me, r, l) => [...new Set([...(card(me, l)?.caresFor ?? []), ...(card(me, l)?.trusts ?? []), ...(card(me, l)?.talksTo ?? [])])].filter((x) => alive(x, l.s) && x !== me && x !== r['p:$leader']),
  'p:$lender': (me, _r, l) => (l.s.slices.mind.stances[me] ?? []).filter((x) => x.owes.some((o) => o.size > 1) && alive(x.about, l.s)).map((x) => x.about),
  'p:$pupil': (me, _r, l) => {
    const here = whereIs(me, l.s);
    const young = (x: PersonId) => grown(x, l.s) && ageOf(x, l.s) < 40 && ageOf(x, l.s) < ageOf(me, l.s) - 10 && l.ask.court.post(x, l.s).length === 0;
    return [...kin(me, l).map((x) => x.who).filter(young), ...(here ? l.ask.court.under(here, l.s).filter(young) : [])];
  },

  'l:$near': (_me, r, l) => (isPlace(r['l:$home'] ?? r['l:$seat']) ? near((r['l:$home'] ?? r['l:$seat']) as PlaceId, 3, l.s, l.memo).slice(0, 5) : []),
  'l:$crossing': (me, _r, l) => { const at = homeOf(me, l); return [place(at, l)?.gift === 'crossing' ? at : null]; },
  'l:$market': (me, _r, l) => { const at = homeOf(me, l), x = place(at, l); return [x && (x.kind === 'harbour' || x.households >= 300) ? at : null]; },
  'l:$empty': (me, _r, l) => { const at = homeOf(me, l); return at ? near(at, 6, l.s, l.memo).filter((x) => { const y = place(x, l); return !!y && (y.households < 60 || y.holder === null); }) : []; },
  'l:$lost': (me, _r, l) => Object.entries(l.s.slices.land.kept).filter(([at, ids]) => holderOf(at as PlaceId, l) !== me && (ids ?? []).some((id) => {
    const f = l.s.facts[id];
    return f?.kind === 'place.left' && (f.who.includes(me) || f.by === me);
  })).map(([at]) => at as PlaceId),
  'r:$way': (me, _r, l) => { const at = homeOf(me, l); return [l.s.slices.land.roads.find((x) => x.a === at || x.b === at)?.id]; },

  'p:$foe': (me, r, l) => [...injurers(me, l), holderOf(r['l:$near'], l)].filter((x) => x !== me && x !== null),
  'w:$ruler': (me, r, l) => powersNear(me, r, l),
  'p:$ruler': (_me, r, l) => [l.s.slices.rivals.powers[r['w:$ruler'] as PowerId]?.head],
  'w:$foe': (me, r, l) => { const hurt = injurers(me, l).map((x) => headed(x, l.s)); return [...hurt, ...powersNear(me, r, l)].filter((x) => x !== null && x !== r['w:$ruler']); },
  'l:$theirs': (me, r, l) => {
    const at = (r['l:$home'] as PlaceId | undefined) ?? homeOf(me, l);
    const foe = (r['p:$match'] ?? r['p:$foe']) as PersonId | undefined;
    if (foe && !r['w:$ruler']) return [whereIs(foe, l.s)];
    const w = r['w:$ruler'] as PowerId | undefined;
    return at && w ? near(at, 8, l.s, l.memo).filter((x) => place(x, l)?.answersTo === w).slice(0, 3) : [];
  },
  'l:$want': (me, r, l) => {
    const at = homeOf(me, l), mine = r['w:$mine'];
    const wished = card(me, l)?.want.what ?? null;
    return at ? near(at, 8, l.s, l.memo).filter((x) => place(x, l)?.answersTo !== mine).sort((a, b) => Number(b === wished) - Number(a === wished)).slice(0, 6) : [];
  },
  'j:$larger': (me, _r, l) => posts(me, l).filter((j) => j.who !== me).sort((a, b) => Number(a.who !== null) - Number(b.who !== null) || byId(a.id, b.id)).map((j) => j.id),
  'j:$open': (me, _r, l) => posts(me, l).filter((j) => j.who === null).map((j) => j.id),
  'j:$foe': (_me, r, l) => (r['p:$foe'] ? l.ask.court.post(r['p:$foe'] as PersonId, l.s).map((j) => j.id) : []),
  'p:$rival': (_me, r, l) => [l.s.slices.court.posts[r['j:$larger'] as PostId]?.who],
  'p:$holder': (me, r, l) => [holderOf(r['l:$want'] ?? r['l:$near'] ?? r['l:$home'], l)].filter((x) => x !== me),
  'p:$voice': (me, r, l) => [place(r['l:$want'] ?? r['l:$home'], l)?.voice].filter((x) => x !== me),
  'p:$over': (me, r, l) => { const at = r['l:$want'] ?? r['l:$lost'] ?? r['l:$near']; return [isPlace(at) ? overPlace(at, l.s) : null].filter((x) => x !== me); },
  'b:$guests': (_me, r, l) => Object.values(l.s.slices.war.bands).filter((b) => b.of === r['w:$mine'] && b.from !== r['l:$home'] && typeof b.at === 'string' && base(b.at) === r['l:$home']).map((b) => b.id),
  'p:$captain': (_me, r, l) => [l.s.slices.war.bands[r['b:$guests'] as `b:${string}`]?.captain],
  'p:$match': (me, r, l) => {
    const at = homeOf(me, l), mine = new Set([me, ...kin(me, l).map((x) => x.who)]);
    if (!at) return [];
    const close = new Set([at, ...near(at, 4, l.s, l.memo)]);
    return Object.keys(l.s.slices.mind.cards).sort(byId).map((x) => x as PersonId)
      .filter((x) => !mine.has(x) && x !== r['p:$leader'] && free(x, l) && close.has(whereIs(x, l.s) as PlaceId));
  },
  'p:$house': (me, r, l) => {
    const match = r['p:$match'] as PersonId | undefined;
    if (!match) return [];
    const parent = kin(match, l).filter((x) => x.as === 'parent' && alive(x.who, l.s)).map((x) => x.who);
    return [...parent, holderOf(people(l)[match]?.home, l)].filter((x) => x !== null && x !== me && x !== match);
  },
  'p:$under': (_me, r, l) => Object.values(l.s.slices.rivals.powers).filter((w) => w.under !== null && w.under === r['w:$mine']).map((w) => w.head),
  'p:$officer': (me, r, l) => [...(l.s.slices.rivals.powers[r['w:$mine'] as PowerId]?.council ?? [])].filter((x) => x !== me && alive(x, l.s)),
};
const ORDER = Object.keys(FIND);
/** A role that `FIND` cannot find by itself needs these first. */
const LEANS: Record<string, string[]> = {
  'l:$seat': ['w:$mine'], 'v:$oath': ['p:$leader'], 'l:$near': ['l:$home'], 'p:$foe': [], 'p:$ruler': ['w:$ruler'], 'p:$rival': ['j:$larger'], 'j:$foe': ['p:$foe'],
  'b:$guests': ['w:$mine', 'l:$home'], 'p:$captain': ['b:$guests', 'w:$mine', 'l:$home'], 'p:$house': ['p:$match'], 'p:$under': ['w:$mine'], 'p:$officer': ['w:$mine'], 'l:$want': ['w:$mine'],
};

/** "l:$near/field" is the role "l:$near", or null if the ref names no role. */
export const roleIn = (ref: string | null | undefined): string | null => (ref?.includes('$') ? (ref.startsWith('l:') ? base(ref as PlaceId) : ref) : null);
const rolesOf = (goals: readonly Goal[]): string[] => goals.flatMap((g) => [roleIn(g.who), roleIn(g.what)]).filter((x) => x !== null);

export function put<R extends Ref>(ref: R, r: Roles): R | null {
  const role = roleIn(ref);
  if (role === null || role === 'j:$any') return ref;
  const found = r[role];
  if (!found) return null;
  return (isPlace(found) && spotOf(ref as PlaceId) ? `${found}/${spotOf(ref as PlaceId)}` : found) as R;
}
export function putGoal(g: Goal, r: Roles): Goal | null {
  const who = put(g.who, r), what = g.what === null ? null : put(g.what, r);
  return who === null || (g.what !== null && what === null) ? null : { ...g, who, what };
}

/** Finds names for all roles so that the conditions hold, or null. At most a few hundred looks: each role tries its first eight.
 * `first`: what has just happened to whom, where and by whom. */
export function bind(kind: Pick<AffairKind, 'id' | 'who' | 'wish' | 'ways'>, me: PersonId, start: Roles, l: Look, dice: C['dice'], first?: ReadonlySet<Ref>): Roles | null {
  const wish = kind.wish as Goal | null, must = new Set(['p:$me', ...rolesOf(wish ? [...kind.who, wish] : kind.who)]);
  must.delete('j:$any');
  for (let grew = true; grew;) { grew = false; for (const x of [...must]) for (const y of LEANS[x] ?? []) if (!must.has(y)) { must.add(y); grew = true; } }
  const order = ORDER.filter((x) => must.has(x)), roles: Roles = { ...Object.fromEntries(Object.entries(start).filter(([x]) => must.has(x))), 'p:$me': me };
  const month = Math.floor(l.s.slices.time.now / (30 * DAY));
  let looks = 0;
  const holds = (): boolean => kind.who.every((g) => { const so = putGoal(g, roles); return so === null || isTrue(so, l); });
  /** Only kin and a husband or wife can be meant after they have died, and then the conditions say so. */
  const lives = (role: string, x: Ref): boolean => !isPerson(x) || role === 'p:$kin' || role === 'p:$spouse' || alive(x, l.s);
  const step = (n: number): boolean => {
    if (++looks > 400 || !holds()) return false;
    const role = order[n];
    if (!role) return true;
    if (start[role]) return step(n + 1);
    const all = [...new Set((FIND[role] as Find)(me, roles, l, kind).filter((x): x is Ref => !!x && lives(role, x)))];
    // Whoever and whatever is on their mind comes first.
    const here = first ? all.filter((x) => first.has(x)) : [], found = [...here, ...all.filter((x) => !here.includes(x))].slice(0, 8);
    const from = found.length > 1 && here.length === 0 ? dice.int(0, Math.min(2, found.length - 1), 'role', me, kind.id, role, String(month)) : 0;
    for (let i = 0; i < found.length; i++) {
      roles[role] = found[(i + from) % found.length] as Ref;
      if (step(n + 1)) return true;
    }
    delete roles[role];
    return false;
  };
  if (!step(0)) return null;
  // Roles that only a way needs. If one finds nobody, that way is not open.
  const extra = new Set(kind.ways.flatMap((w) => [roleIn(w.to), roleIn(w.about), ...rolesOf(w.needs)]).filter((x) => x !== null));
  for (const x of [...extra]) for (const y of LEANS[x] ?? []) extra.add(y);
  for (const role of ORDER) if (extra.has(role) && !roles[role]) { const found = start[role] ?? (FIND[role] as Find)(me, roles, l, kind).find((x) => !!x && x !== me && lives(role, x)); if (found) roles[role] = found; }
  return roles;
}
