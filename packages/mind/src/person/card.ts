/**
 * A life for somebody: one wish, one dread, one thing they refuse. All of it grows out of kin, post, home, debts and neighbours, and
 * the table for their type only makes some of it likelier. The keys of the dice name the person and the type, never the whole code, and nothing here
 * looks at what has happened since the deal, so a card made late is like one made early.
 */
import type { Card, Dice, Fact, Figure, Fn, Goal, Int, Person, PersonId, Place, PlaceId, PostId, PowerId, Ref, Skill } from '@holds/contracts';
import { T } from '../shs/table.ts';
import { bandsOf, DAY, holds, isPerson, leaderOf, placeAt, placeIn, postsOf, read, type S, some, YEAR } from '../who.ts';
import { couldGive, isSo, isVain, toward } from './goals.ts';
import { happens } from './read.ts';

/** Who and what a goal is about, in the words of the table. */
interface Wish { goal: Goal; weight: Int; who: string; what: string }
/** Words of the table that come to the same here. */
const LIKE: Record<string, string> = {
  rule: 'post', trade: 'silver', store: 'grain', land: 'house', harbour: 'house', boat: 'house', road: 'house', tool: 'work', craft: 'work', child: 'company',
  peace: 'war', truth: 'record', secret: 'record', thanks: 'honour', 'place-in-memory': 'honour', rite: 'honour', omen: 'honour', order: 'right',
};
const SAME: Partial<Record<Goal['that'], string>> = { holds: 'gets', returns: 'comes', stays: 'comes' };
const alike = (raw: { that?: string; who: string; what: string }, w: Wish): boolean =>
  (raw.that === undefined || (SAME[raw.that as Goal['that']] ?? raw.that) === (SAME[w.goal.that] ?? w.goal.that)) && raw.who === w.who && (LIKE[raw.what] ?? raw.what) === (LIKE[w.what] ?? w.what);

const wish = (weight: Int, who: string, what: string, that: Goal['that'], of: Ref, thing: Ref | null = null, more: Partial<Goal> = {}): Wish =>
  ({ goal: { that, who: of, what: thing, ...more }, weight, who, what });
/** Which post somebody would be best at, by skill. */
const JOB: Record<Skill, string> = {
  command: 'watch_captain', count: 'steward', build: 'works', heal: 'healer', speak: 'envoy', judge: 'judge', scout: 'listener', trade: 'factor', rite: 'priest', ride: 'horse_master', read: 'doorkeeper',
};
const best = (p: Person): Skill | null => (Object.keys(p.skill) as Skill[]).sort().reduce<Skill | null>((x, y) => (x === null || p.skill[y]! > p.skill[x]! ? y : x), null);
/** Somebody who has died since was alive when the lives were dealt, and whoever was born since was not there. */
const then = (p: Person | undefined): p is Person => !!p && p.born <= 0 && (p.dead === null || p.dead > 0);
const olderThan = (p: Person, years: Int): boolean => p.born <= -years * YEAR;
const job = (id: string, at: PlaceId): PostId => `j:${id}@${at}`;

/** Everything about somebody that the deal has settled. */
interface Life {
  me: Person; s: S; home: PlaceId; here: Place | null; held: Place[]; seat: PlaceId; ruler: PersonId | null; heads: Ref | null; leads: Ref | null; old: Fact[];
  kin: { p: Person; as: string }[]; around: PlaceId[]; mates: PersonId[]; peers: PersonId[]; posts: PostId[];
  /** Dealt anew in the midst of the game, by what is so today. Otherwise only what the deal had fixed counts. */
  today: boolean; alive(p: Person | undefined): p is Person;
}
const now = (p: Person | undefined): p is Person => !!p && p.dead === null;

function lifeOf(me: Person, s: S, today: boolean): Life {
  const alive = today ? now : then;
  const { places, roads } = s.slices.land, { people } = s.slices.court, { powers } = s.slices.rivals, home = placeIn(me.home), here = placeAt(home, s);
  const own = Object.values(powers).find((w) => w.head === me.id) ?? null, power = own ?? (here?.answersTo ? powers[here.answersTo] : undefined) ?? null;
  const around = roads.flatMap((r) => (r.a === home ? [r.b] : r.b === home ? [r.a] : [])).filter((x) => places[x]);
  const held = holds(me.id, s), leads = bandsOf(me.id, s)[0]?.id ?? null, lead = leaderOf(s);
  const living = (id: PersonId | null | undefined): id is PersonId => !!id && id !== me.id && id !== lead && alive(people[id]) && olderThan(people[id]!, 14);
  const rank = held.length > 0 || own ? around.flatMap((x) => [places[x]!.holder, places[x]!.voice]).concat(Object.values(powers).map((w) => w.head))
    : leads ? Object.values(s.slices.war.bands).filter((b) => b.of === power?.id).map((b) => b.captain) : [here?.holder, here?.voice, ...s.slices.court.seats];
  const mates = Object.values(people).filter((p) => placeIn(p.home) === home).map((p) => p.id).filter(living);
  return {
    me, s, home, here, held, leads, around, today, alive, posts: postsOf(me.id, s).filter((p) => today || p.since <= 0).map((p) => p.id), heads: own?.id ?? null, seat: power?.seat ?? home, ruler: power?.head && power.head !== me.id ? power.head : null,
    old: (s.about[me.id] ?? []).map((id) => s.facts[id]).filter(some).filter((f) => f.at <= 0),
    kin: me.kin.map((k) => ({ p: people[k.who]!, as: k.as as string })).filter((k) => alive(k.p) && k.p.id !== lead),
    mates: mates.length > 0 ? mates : [here?.voice, here?.holder].filter(living), peers: [...new Set([...rank, ...(power?.council ?? [])])].filter(living),
  };
}
const wed = (p: Person): boolean => p.kin.some((k) => k.as === 'spouse');
/** An unmarried grown person near by, whom nobody has to be ashamed of. */
function match(p: Person, l: Life, roll: Roll): PersonId | null {
  const near = [l.home, ...l.around], people = l.s.slices.court.people;
  const free = Object.values(people).filter((x) => x.id !== p.id && x.sex !== p.sex && l.alive(x) && olderThan(x, 18) && !wed(x) && !p.kin.some((k) => k.who === x.id)
    && Math.abs(x.born - p.born) < 12 * YEAR && near.includes(placeIn(x.home)) && !l.me.kin.some((k) => k.who === x.id)).map((x) => x.id);
  return free.length > 0 ? roll.of(free, `match ${p.id}`) : null;
}

// ------------------------------------------------------------------ what a life gives to wish for, to fear and to refuse

const WAR = new Set<Fact['kind']>(['raid.done', 'place.burned', 'siege.set', 'gate.opened']);
/** Within a year somebody has come there with a band. */
const robbed = (home: PlaceId, mine: PersonId, s: S): boolean =>
  (s.about[home] ?? []).slice(-60).some((id) => { const f = s.facts[id]; return !!f && WAR.has(f.kind) && f.where !== null && placeIn(f.where) === home && f.by !== mine && s.slices.time.now - f.at < YEAR; });
/** Twenty weights are a wish for a life, and not for a power. But it has to be a sum that another ruler could pay out of one store. */
const purse = (l: Life): Int => (l.heads === null ? 20 : Math.max(60, Math.floor((l.here?.households ?? 0) / 8)));
/** In the real country most people follow their herds. They build no walls and have no fields, and horses are what they never have enough of. */
const SETTLED = new Set<Place['kind']>(['town', 'fort', 'market']);
const follows = (p: Place | null): boolean => !!p && p.held !== undefined && !SETTLED.has(p.kind);
/** Whoever else rules, has a land beside one of theirs, and has no more houses than they have. Nobody dreams of ruling people they have never met. */
function lesser(mine: PowerId, s: S): PowerId[] {
  const { places, roads } = s.slices.land, { powers } = s.slices.rivals, houses: Record<string, Int> = {}, beside = new Set<string>();
  for (const p of Object.values(places)) if (p.answersTo) houses[p.answersTo] = (houses[p.answersTo] ?? 0) + p.households;
  for (const { a, b } of roads) for (const [x, y] of [[a, b], [b, a]] as const) if (places[x]?.answersTo === mine && places[y]?.answersTo) beside.add(places[y]!.answersTo!);
  return Object.values(powers).filter((w) => w.id !== mine && w.under === null && w.head !== powers[mine]?.head && beside.has(w.id) && (houses[w.id] ?? 0) <= (houses[mine] ?? 0)).map((w) => w.id);
}
function wishes(l: Life, roll: Roll): Wish[] {
  const { me, home, here, held, seat, ruler, s } = l, out: Wish[] = [], add = (...x: Parameters<typeof wish>): void => { out.push(wish(...x)); };
  const skill = best(me), able = skill ? me.skill[skill]! : 0, lead = held.length > 0 || l.heads !== null;
  for (const { p, as } of l.kin) {
    const grown = olderThan(p, 16), good = best(p);
    if (grown && good && as !== 'parent' && as !== 'spouse') add(4, 'kin', 'post', 'gets', p.id, job(JOB[good], seat));
    if (placeIn(p.home) !== home) add(as === 'child' || as === 'spouse' ? 5 : 3, 'kin', 'company', 'returns', p.id, home);
    const other = as === 'child' || as === 'foster' || as === 'sibling' ? grown && !olderThan(p, 32) && !wed(p) && match(p, l, roll) : null;
    if (other) add(as === 'sibling' ? 3 : 4, 'kin', 'company', 'marries', p.id, other);
    if (l.heads && as === 'child') add(4, 'kin', 'rule', 'gets', p.id, l.heads);
  }
  const old = l.kin.find((x) => (x.as === 'parent' || x.as === 'spouse') && olderThan(x.p, 55));
  if (old) add(4, 'kin', 'health', 'stays', old.p.id);
  for (const f of l.old) {
    if (f.kind === 'person.died' && f.by && f.by !== me.id && f.who.some((x) => me.kin.some((k) => k.who === x))) add(5, 'rival', 'silver', 'pays', f.by, me.id);
    if (f.kind === 'vow.made' && f.by && f.by !== me.id && f.who.includes(me.id)) add(3, 'self', 'promise', 'holds', f.by, f.data.vow);
  }
  if (!wed(me) && olderThan(me, 18) && !olderThan(me, 45)) { const other = match(me, l, roll); if (other) add(3, 'self', 'company', 'marries', me.id, other); }
  if (lead) {
    // Whoever heads a power has a town when it answers to them, whoever holds it.
    const near = l.around.map((x) => s.slices.land.places[x]!).filter((p) => p.holder !== me.id && (l.heads === null || p.answersTo !== l.heads));
    const small = near.length > 0 ? near.reduce((a, b) => (b.households < a.households ? b : a)) : null;
    if (small) add(l.heads ? 5 : 4, 'self', 'land', 'gets', me.id, small.id);
    // Peace is a wish only for whoever has lately been without it. A ruler in quiet years would have nothing left to wish for.
    if (l.heads === null || (l.today && robbed(home, me.id, s))) add(3, 'town', 'peace', 'holds', home, null);
    if (ruler) { add(5, 'town', 'silver', 'pays', home, 's:grain', { not: true }); add(3, 'self', 'right', 'is-asked', me.id, here?.answersTo ?? null); }
    if (follows(here)) add(3, 'town', 'store', 'gets', home, 's:horses', { n: Math.max(50, Math.floor(here!.households / 20)) });
    else if (here && here.wall < 2) add(3, 'town', 'work', 'gets', me.id, `${home}/wall`);
    if (l.heads) {
      const others = lesser(l.heads as PowerId, s);
      if (others.length > 0) add(4, 'self', 'rule', 'holds', roll.of(others, 'lesser'), me.id);
    }
  } else {
    const next = job(skill ? JOB[skill] : 'governor', seat), larger = l.around.concat(home).find((x) => x !== seat && s.slices.land.places[x]!.answersTo === here?.answersTo);
    add(able >= 4 ? 5 : 4, 'self', 'post', 'gets', me.id, l.posts.includes(next) ? job('governor', larger ?? seat) : next);
    if (here?.voice === me.id && here.holder !== me.id) { add(5, 'self', 'rule', 'gets', me.id, home); add(4, 'town', 'silver', 'pays', home, 's:grain', { not: true }); }
    if (seat === home || l.leads) add(3, 'self', 'seat', 'gets', me.id, 't:seat');
    if (follows(here)) add(3, 'self', 'house', 'gets', me.id, 's:horses', { n: 10 }); else add(3, 'self', 'house', 'gets', me.id, `${home}/field`);
    const abroad = l.around.map((x) => s.slices.land.places[x]!).find((x) => x.answersTo !== here?.answersTo);
    if (abroad && skill) add(3, 'self', 'trade', 'gets', me.id, job(JOB[skill], abroad.id));
    if (olderThan(me, 45)) add(4, 'self', 'rest', 'gets', me.id, 't:rest');
    else add(3, 'self', 'freedom', 'gets', me.id, 't:freedom');
    const pupil = skill && olderThan(me, 40) ? l.mates.map((x) => s.slices.court.people[x]!).find((p) => !olderThan(p, 30) && best(p) === skill) : undefined;
    if (pupil && skill) add(4, 'apprentice', 'work', 'gets', pupil.id, job(JOB[skill], seat));
  }
  if (l.leads) add(4, 'people', 'silver', 'gets', l.leads, 's:silver', { n: 20 });
  // What everybody could wish for. Whoever rules has something of their own to want, unless their town is really short.
  if (l.heads === null || (l.today && here && 3 * here.stock.grain < here.larder)) add(4, 'town', 'store', 'gets', home, 's:grain', { n: 200 });
  if (l.heads === null || out.length < 2) add(3, 'self', 'silver', 'gets', me.id, 's:silver', { n: purse(l) });
  return out;
}
function fears(l: Life): Wish[] {
  const { me, home, held, ruler } = l, out: Wish[] = [], add = (...x: Parameters<typeof wish>): void => { out.push(wish(...x)); };
  for (const { p, as } of l.kin) {
    if (as === 'child' || as === 'foster' || as === 'spouse') { add(4, 'kin', 'none', 'dies', p.id); add(3, 'kin', 'company', 'is-away', p.id, home); }
    else if (as === 'parent' || as === 'sibling') add(3, 'kin', 'none', 'dies', p.id);
  }
  for (const f of l.old) {
    if (f.kind === 'vow.made' && f.by === me.id) add(4, 'self', 'promise', 'loses', me.id, f.data.vow);
    if (ruler && f.by === me.id && !f.seenBy.includes(ruler) && f.charges.some((c) => c.harm)) add(5, 'self', 'secret', 'learns', ruler, f.id);
  }
  if (held.length > 0) add(5, 'self', 'rule', 'loses', me.id, held[0]!.id);
  if (l.posts[0]) add(5, 'self', 'post', 'loses', me.id, l.posts[0]);
  if (l.leads) add(4, 'self', 'company', 'loses', me.id, l.leads);
  add(4, 'self', 'honour', 'is-shamed', me.id);
  add(3, 'town', 'grain', 'loses', home, 's:grain');
  add(3, 'self', 'freedom', 'loses', me.id, 't:freedom');
  const thing = held[0]?.id ?? home, rival = l.peers.find((x) => !me.kin.some((k) => k.who === x) && !isSo({ that: 'gets', who: x, what: thing }, l.s));
  if (rival) add(3, 'rival', 'house', 'gets', rival, thing);
  return out;
}
function refusals(l: Life): Wish[] {
  const { me, home, s } = l, out: Wish[] = [], add = (...x: Parameters<typeof wish>): void => { out.push(wish(...x)); };
  const shrine = [home, ...l.around].find((x) => s.slices.land.places[x]?.kind === 'shrine');
  for (const { p, as } of l.kin) {
    add(as === 'child' || as === 'spouse' ? 5 : 3, 'kin', 'freedom', 'loses', p.id, 't:freedom');
    if (as !== 'parent') add(3, 'kin', 'honour', 'is-shamed', p.id);
  }
  for (const f of l.old) if (f.kind === 'vow.made' && f.by === me.id) add(5, 'self', 'promise', 'breaks', me.id, f.data.vow);
  add(4, 'town', 'store', 'loses', home, 's:grain');
  if (shrine && shrine !== home) add(4, 'stranger', 'rite', 'loses', shrine, 's:grain');
  add(4, 'self', 'freedom', 'loses', me.id, 't:freedom');
  add(3, 'self', 'honour', 'is-shamed', me.id);
  for (const x of l.mates.slice(0, 2)) add(3, 'friend', 'peace', 'dies', x);
  if (l.held.length > 0) add(4, 'self', 'land', 'loses', me.id, l.held[0]!.id);
  if (l.leads) add(4, 'people', 'company', 'loses', me.id, l.leads);
  return out;
}

// ------------------------------------------------------------------ dealing

interface Roll { int(low: Int, high: Int, what: string): Int; of<X>(from: readonly X[], what: string): X }
/** What the table names for their type weighs so much more. */
const OWN = 1;
/**
 * Weighted by what the life gives and by what lies in their type. Everything that could be drawn has dice of its own, as many as it weighs, and the
 * highest wins. So a wish that comes or goes with the years moves only itself, and a card made late is the one that was made early.
 */
function draw(from: Wish[], rows: { that?: string; who: string; what: string }[], roll: Roll, what: string): Wish | null {
  let best: Wish | null = null, high = -1;
  for (const w of from) {
    const { that, who, what: thing, not } = w.goal, key = `${what} ${that} ${who} ${thing} ${not ? 'not' : ''}`, n = w.weight + (rows.some((r) => alike(r, w)) ? OWN : 0);
    for (let i = 0; i < n; i++) { const x = roll.int(0, 999999, `${key} ${i}`); if (x > high) { high = x; best = w; } }
  }
  return best;
}
/** Not more than `n` of them, in the order of the dice, those named first before the others. */
function some2(first: PersonId[], then: PersonId[], n: Int, roll: Roll, what: string): PersonId[] {
  const out: PersonId[] = [];
  for (const list of [first, then]) {
    const left = [...new Set(list)].filter((x) => !out.includes(x));
    while (out.length < n && left.length > 0) out.push(...left.splice(roll.int(0, left.length - 1, `${what} ${out.length}`), 1));
  }
  return out;
}
/** What was wished for has come about, or never can: they wish for something else, and dread to lose what they have. `n` makes it another deal. */
export function renew(card: Card, me: Person, s: S, dice: Dice, n: Int): Card {
  const now = s.slices.time.now, dead = (x: Ref | null): boolean => isPerson(x) && s.slices.court.people[x]?.dead !== null && s.slices.court.people[x] !== undefined;
  // Every year has a day of its own for some, and nobody guards the dead.
  const dated = card.ownDate !== null && card.ownDate.at < now, date = card.ownDate && dated ? { ...card.ownDate, at: card.ownDate.at + (Math.floor((now - card.ownDate.at) / YEAR) + 1) * YEAR } : card.ownDate;
  const old: Card = dated || dead(card.protects) ? { ...card, ownDate: date, protects: dead(card.protects) ? null : card.protects } : card;
  const so = isSo(card.want, s), other = so || isVain(card.want, s), smaller = other || isSo(card.settlesFor, s) || isVain(card.settlesFor, s), past = isOver(card.fear, s);
  if (!smaller && !past) return old;
  const fresh = makeCard(me, s, dice, String(n), { line: card.line }), { that, who, what } = card.want, held = so && what !== null && (that === 'gets' || that === 'holds') && !what.startsWith('s:');
  const fear: Goal = held ? { that: 'loses', who, what } : past && !isOver(fresh.fear, s) ? fresh.fear : card.fear;
  const want = other ? fresh.want : card.want, clash = toward(want, fresh.settlesFor) !== 0 || isSo(want, s);
  return clash || !smaller ? { ...old, fear: toward(old.want, fear) > 0 ? old.fear : fear } : { ...old, want, settlesFor: fresh.settlesFor, fear };
}
/** What was feared has come about, or whoever it was about is dead: they have nothing more to fear from it. */
function isOver(g: Goal, s: S): boolean {
  if (isVain(g, s) || (g.that === 'dies' && isPerson(g.who) && s.slices.court.people[g.who]?.dead !== null)) return true;
  return g.that === 'loses' ? !!g.what && /^(?:[jb]:|l:[^/]*$)/.test(g.what) && !isSo({ that: 'gets', who: g.who, what: g.what }, s) : g.that === 'gets' && !!g.what && /^[jbl]:/.test(g.what) && isSo(g, s);
}
/** What is known of the wishes of somebody who really lived. */
export type Known = Figure['card'];
/**
 * `again` names another deal: then somebody looks at the world as it is today. The first card sees only what the deal had fixed, whenever it is made.
 * What is `known` of them stands as it is, and the rest is dealt so that it does not speak against it.
 */
export function makeCard(me: Person, s: S, dice: Dice, again?: string, known: Known = {}): Card {
  const code = read(me.code!), rows = T.goals[code.type], key = ['card', me.id, code.type, ...(again ? [again] : [])];
  const roll: Roll = { int: (low, high, what) => dice.int(low, high, ...key, what), of: (from, what) => dice.pick(from, ...key, what) };
  const l = lifeOf(me, s, again !== undefined), all = wishes(l, roll), giver = l.ruler ?? leaderOf(s);
  const sure = (goal: Goal | undefined): Wish | null => (goal ? { goal, weight: 0, who: '', what: '' } : null);
  // Nobody wishes for what they are known to dread, to refuse, or to be content with.
  const fits = (w: Wish): boolean => [known.fear, known.line].every((g) => !g || (toward(g, w.goal) < 1 && toward(w.goal, g) < 1)) && (!known.settlesFor || toward(w.goal, known.settlesFor) === 0);
  const open = all.filter(fits), want = sure(known.want) ?? draw(open.length > 0 ? open : all, rows.wants, roll, 'want')!;
  const less = open.filter((w) => w !== want && toward(w.goal, want.goal) === 0 && couldGive(giver, w.goal, s, l.today));
  const settles = sure(known.settlesFor) ?? draw(less, rows.settles, roll, 'settles') ?? (want.goal.what === 's:silver' ? wish(3, 'town', 'store', 'gets', l.home, 's:grain', { n: 200 }) : wish(3, 'self', 'silver', 'gets', me.id, 's:silver', { n: purse(l) }));
  // Nobody fears or refuses what they want.
  const apart = (list: Wish[]): Wish[] => list.filter((w) => toward(want.goal, w.goal) <= 0 && toward(settles.goal, w.goal) <= 0);
  const fear = sure(known.fear) ?? draw(apart(fears(l)), rows.fears, roll, 'fear')!, line = sure(known.line) ?? draw(apart(refusals(l)).filter((w) => toward(fear.goal, w.goal) === 0), rows.lines, roll, 'line');
  const kinOf = (...as: string[]): PersonId[] => l.kin.filter((x) => as.includes(x.as)).map((x) => x.p.id);
  const close = kinOf('spouse', 'child', 'foster'), far = kinOf('parent', 'sibling'), others = l.mates.filter((x) => !me.kin.some((y) => y.who === x));
  const caresFor = some2(close, [...far, ...others], roll.int(1, 3, 'cares'), roll, 'care');
  const trusts = some2([...kinOf('spouse', 'sibling'), ...others.slice(0, 3)], [...l.peers, ...l.mates], roll.int(1, 2, 'trusts'), roll, 'trust');
  return {
    want: want.goal, settlesFor: settles.goal, fear: fear.goal, line: (line ?? wish(3, 'self', 'honour', 'is-shamed', me.id)).goal,
    protects: known.protects !== undefined ? known.protects : guarded(l, caresFor, rows.protects, roll), believesWrongly: known.believesWrongly !== undefined ? known.believesWrongly : mistake(l, roll), elsewhere: doors(l, roll),
    ownDate: roll.int(0, 9, 'dated') < 4 ? { at: roll.int(20, 340, 'date') * DAY, what: roll.of([...close, ...far, home(l)], 'what') } : null,
    talksTo: some2([...others, ...close], [...far, ...l.peers], roll.int(2, 3, 'talks'), roll, 'talk'), trusts, caresFor,
    watches: some2(l.peers.filter((x) => !close.includes(x)), others, roll.int(2, 3, 'watches'), roll, 'watch'),
    rolls: { pro: roll.int(0, 99, 'pro'), con: roll.int(0, 99, 'con'), silence: roll.int(0, 9, 'silence') },
    goodLeader: row(rows.goodLeader, true, roll.int(0, rows.goodLeader.length - 1, 'good')), cannotRespect: row(rows.contempt, false, roll.int(0, rows.contempt.length - 1, 'contempt')),
  };
}
/** The row that was rolled, or the next one that something in this game can fit. */
function row(all: readonly { verb: string; fn: Fn }[], hope: boolean, from: Int): Int {
  for (let i = 0; i < all.length; i++) if (happens(all[(from + i) % all.length]!, hope)) return (from + i) % all.length;
  return from;
}
const home = (l: Life): Ref => l.home;
/** What they keep a hand over for too long. */
function guarded(l: Life, loved: PersonId[], rows: { who: string; what: string }[], roll: Roll): Ref | null {
  const what: Wish[] = [wish(3, 'town', 'grain', 'holds', l.home)];
  for (const x of loved) what.push(wish(4, l.kin.some((k) => k.p.id === x) ? 'kin' : 'friend', 'peace', 'holds', x));
  if (l.leads) what.push(wish(5, 'people', 'company', 'holds', l.leads));
  if (l.held.length > 0) what.push(wish(3, 'self', 'rule', 'holds', l.held[0]!.id));
  const oath = l.old.find((f) => f.kind === 'vow.made' && f.by === l.me.id);
  if (oath?.kind === 'vow.made') what.push(wish(4, 'self', 'promise', 'holds', oath.data.vow));
  return roll.int(0, 9, 'guards') < 7 ? draw(what, rows, roll, 'protects')!.goal.who : null;
}
/** One false thing about a neighbour that they would act on, as a goal they take to be so already. */
function mistake(l: Life, roll: Roll): Card['believesWrongly'] {
  const near = l.around.map((x) => l.s.slices.land.places[x]!), out: { about: Ref; value: Goal }[] = [];
  for (const p of near) {
    // What lies in a store changes with every week. What people say about it does not.
    const full = l.today ? p.stock.grain * 2 < p.larder : roll.int(0, 1, `mistaken ${p.id}`) === 0;
    if (full || !l.today || p.stock.grain > p.larder) out.push({ about: p.id, value: { that: full ? 'holds' : 'loses', who: p.id, what: 's:grain' } });
    if (p.voice && p.holder && p.voice !== p.holder && p.voice !== l.me.id && p.holder !== l.me.id) out.push({ about: p.id, value: { that: 'holds', who: p.voice, what: p.id } });
  }
  return out.length > 0 && roll.int(0, 9, 'mistaken') < 6 ? (roll.of(out, 'mistake') as unknown as Card['believesWrongly']) : null;
}
/** Where else they could go: kin in another place, another ruler near by, or work that is wanted everywhere. */
function doors(l: Life, roll: Roll): Ref[] {
  const skill = best(l.me), kin = l.kin.find((x) => placeIn(x.p.home) !== l.home), own = l.here?.answersTo ?? null, out: Ref[] = [];
  if (kin && roll.int(0, 9, 'to kin') < 6) out.push(placeIn(kin.p.home));
  const other = l.around.map((x) => l.s.slices.land.places[x]!.answersTo).find((w) => w && w !== own);
  if (other && (l.held.length > 0 || l.leads) && roll.int(0, 9, 'to another') < 5) out.push(other);
  if (skill && l.me.skill[skill]! >= 4 && l.around.length > 0 && roll.int(0, 9, 'by trade') < 6) out.push(roll.of(l.around, 'trade'));
  return [...new Set(out)];
}
