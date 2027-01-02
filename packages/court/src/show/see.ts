/** What one person can see of all this: themselves, who sits round the map, whom they know and where they think these people are, what was sworn, and names. */
import type { Claim, Fact, FactId, KnownPerson, PersonId, PlaceId, PostId, Ref, View, Vow } from '@holds/contracts';
import { about, base, byId, type C, isFact, isPlace, leaderOf, now, ownPower, placeOf, present, type S, seatOf, weighty, YEAR } from '../look.ts';
import { forgot, lastHeard, mourns } from '../news/heard.ts';
import { outNow, ridersOf } from '../news/riders.ts';
import type { Numbers } from '../numbers.ts';
import { postAt } from '../say/posts.ts';
import { endOf, madeBy } from '../say/vows.ts';
import { face } from './face.ts';
import { counted, mindOf, speaksOf } from './known.ts';

/** Where somebody thinks another person is: what they see, else the last they heard of it with whoever said so, else at home. */
function whereabouts(who: PersonId, other: PersonId, s: S): Claim<PlaceId> {
  const t = now(s), here = placeOf(who, s);
  if (here !== null && s.slices.court.people[other]?.dead === null && placeOf(other, s) === here) return { value: here, saidBy: null, asOf: t, how: 'saw' };
  let looked = 0;
  for (const f of about(other, s)) {
    if (++looked > 40) break;
    if ((f.kind !== 'came' && f.kind !== 'set-out') || f.by !== other) continue;
    const h = lastHeard(who, f.id, s), at = f.kind === 'came' ? f.where : f.data.to;
    if (h && isPlace(at)) return { value: base(at), saidBy: h.from, asOf: f.at, how: h.how };
  }
  return { value: seatOf(other, s), saidBy: null, asOf: t, how: 'guessed' };
}
/** What this person knows of a vow. Nobody is told by the screen that a word was broken. */
function claimed(v: Vow, who: PersonId, s: S): Claim<Vow['state']> {
  if (v.state === 'open') return { value: 'open', saidBy: null, asOf: now(s), how: 'saw' };
  // Nobody comes to say that somebody was right.
  const f = v.kind === 'forecast' && v.state !== 'broken' ? null : endOf(v, s), h = f && lastHeard(who, f.id, s);
  return !f ? { value: 'open', saidBy: null, asOf: now(s), how: 'saw' } : h ? { value: v.state, saidBy: h.from, asOf: h.at, how: h.how } : { value: 'open', saidBy: null, asOf: f.at, how: 'guessed' };
}
/** Somebody who gave their word by letter knows it. Whoever it was given to knows it once the letter is there. A word of long ago is known. */
export const knowsOf = (m: Fact | null, who: PersonId, s: S, keep: number): boolean => m === null || m.kind !== 'vow.made' || m.at < 0 || m.seenBy.includes(who) || lastHeard(who, m.id, s) !== null || forgot(who, m.at, s, keep);

/** The line that is nothing but the name of whatever it is about. */
const THING = 'thing.band.arrived';
/** What somebody could wish to have built, open or watched, before anything has happened there. */
const SPOTS: readonly string[] = ['gate', 'wall', 'granary', 'bridge', 'bank', 'store', 'market'];
/** What has been put into words already. A fact never changes, so what it is called does not either, and a plain word is the same all through. */
export interface Named { words: Map<string, string>; things: WeakMap<object, string> }
export function see(who: PersonId, c: C, n: Numbers, had: Named): Partial<Pick<View, 'me' | 'table' | 'people' | 'vows' | 'names' | 'riders'>> {
  const s = c.s, t = now(s), me = who === leaderOf(s), here = placeOf(who, s), roof = seatOf(who, s), talk = me ? s.slices.affairs.meeting : null;
  const seen = (x: PersonId): KnownPerson['who'] => face(x, who, talk?.who.includes(x) ? talk.venue : 'hall', s, c.ask, c.content);
  const text = (key: string, slots: Record<string, string> = {}, fact: Fact['id'] | null = null): string => c.ask.voice.text({ at: t, who: null, key, slots, fact, because: null }, s);
  const weight = weighty(s), own = me ? ownPower(s) : null, { people, posts } = c.mine, known: KnownPerson[] = [], names: Partial<Record<Ref, string>> = {}, job = new Map<PersonId, string>();
  for (const id in posts) { const p = posts[id as PostId]!; if (p.who && !job.has(p.who)) job.set(p.who, p.job); }
  const words = (key: string): string => { let x = had.words.get(key); if (x === undefined) had.words.set(key, x = text(key)); return x; };
  for (const id in people) {
    const p = people[id as PersonId]!;
    names[p.id] = p.name;
    if (p.id === who) continue;
    // The dead of the last year stay, without a place. Whoever has not heard of it yet still thinks of them as they were.
    const gone = mourns(who, p.id, s, n.keepHeard);
    if (gone ? t - p.dead! >= YEAR : !(base(p.home) === roof || weight.has(p.id) || (p.dead === null ? placeOf(p.id, s) === here : counted(p.id, s)))) continue;
    const post = job.get(p.id) ?? (p.dead === null || gone ? null : servedAs(p.id, s));
    known.push({ who: seen(p.id), at: gone ? null : whereabouts(who, p.id, s), post: gone || !post ? null : words(`post.${post}`), heard: [] });
  }
  const { places } = s.slices.land, { powers } = s.slices.rivals, { bands } = s.slices.war;
  for (const id in places) names[id as PlaceId] = places[id as PlaceId]!.name;
  for (const id in powers) names[id as `w:${string}`] = powers[id as `w:${string}`]!.name;
  for (const id in bands) names[id as `b:${string}`] = people[bands[id as `b:${string}`]!.captain]?.name ?? id;
  /** A corner that Voice has no words for yet goes by the place it is in. */
  const spot = (at: PlaceId): void => { const x = words(`phrase.spot-name.${at.slice(at.indexOf('/') + 1)}`); names[at] = x.startsWith('(') ? names[base(at)] ?? x : x; };
  if (me) for (const id in places) for (const x of SPOTS) spot(`${id as PlaceId}/${x}`);
  for (const id in s.slices.affairs.spots) if (id.includes('/')) spot(id as PlaceId);
  // People live in corners of a place too, and a wish can be about one where nobody can be met.
  if (me) {
    for (const id in people) { const { home } = people[id as PersonId]!; if (home.includes('/')) spot(home); }
    for (const a of Object.values(s.slices.affairs.open)) for (const x of [a.wish.who, a.wish.what, ...Object.values(a.roles ?? {})]) if (x?.startsWith('l:') && x.includes('/')) spot(x as PlaceId);
  }
  for (const id in posts) names[id as PostId] = words(`post.${posts[id as PostId]!.job}`).replace(/^The /, 'the ');
  // These two stand nowhere until somebody has them: whoever governs a place, and whoever comes after the leader.
  if (own) { names[postAt('warden', own.seat)] = words('post.warden'); for (const id in places) if (places[id as PlaceId]!.answersTo === own.id) names[postAt('governor', id as PlaceId)] = words('post.governor').replace(/^The /, 'the '); }
  for (let i = 1; i <= 7; i++) names[`j:seat-${i}`] = words(`post.seat-${i}`);
  for (const stock of ['s:grain', 's:silver', 's:hands'] as const) names[stock] = words(`phrase.name.${stock}`);
  if (s.slices.war.field) for (const x of ['left', 'middle', 'right', 'reserve'] as const) names[`x:${x}`] = words(`phrase.name.x:${x}`);

  const vows = Object.values(c.mine.vows).flatMap((v) => {
    if (!(v.by === who || v.to.includes(who) || v.heard.includes(who))) return [];
    // What somebody only said would happen is over when its day is over, unless they were wrong.
    if (v.kind === 'forecast' && v.state !== 'open' && v.state !== 'broken' && t >= (v.due ?? 0)) return [];
    const first = madeBy(v, s);
    return (v.state === 'open' || t - (v.due ?? first?.at ?? 0) < YEAR) && knowsOf(first, who, s, n.keepHeard) ? [v] : [];
  }).sort(byId);
  /** What people call a thing that has happened, in the middle of a sentence. Something nobody has words for goes by whom or where it is about. */
  const small = (x: string): string => x.replace(/^(?:The|What|You|Your|Those|A) /, (w) => w.toLowerCase());
  const once = (x: object, put: () => string): string => { let y = had.things.get(x); if (y === undefined) had.things.set(x, y = put()); return y; };
  /** Men who serve nobody have no name that stands for them. Then it goes by whom or where it is about. */
  const nameless = (f: Fact): boolean => Object.values(f.data ?? {}).some((x) => typeof x === 'string' && x.startsWith('w:') && !x.startsWith('w:own:') && !powers[x as `w:${string}`]);
  const called = (f: Fact): string => (nameless(f) || text(`thing.${f.kind}`, {}, f.id).startsWith('(') ? names[f.who.find((p) => p !== who) ?? f.by ?? f.where ?? who] ?? words(`tell.${f.kind}`) : small(text(THING, { thing: f.id })));
  if (me) {
    const spot = talk?.at ?? here, mind = mindOf(who, spot === null ? [] : present(base(spot), s), c, n), { asked } = mind, spoken = spot === null ? [] : speaksOf(who, mind, s);
    const put = (id: FactId): void => { const f = s.facts[id]; if (f && names[id] === undefined) names[id] = f.kind.startsWith('band.') ? called(f) : once(f, () => called(f)); };
    // What a demand is about can be long ago, and so can the last thing of its kind that somebody heard of.
    const list = c.mine.heard[who] ?? [], kinds = new Set<Fact['kind']>();
    for (const id of [...spoken, ...s.slices.affairs.demands.flatMap((d) => (isFact(d.about) ? [d.id, d.about] : [d.id]))]) if (lastHeard(who, id, s)) put(id);
    for (let i = list.length - 1; i >= 0; i--) { const { fact } = list[i]!, f = s.facts[fact]; if (f && (list.length - i <= RECENT || !kinds.has(f.kind))) { kinds.add(f.kind); put(fact); } }
    // Somebody asks that a thing stays between them, and that is the first time the leader hears that there is such a thing.
    for (const f of asked) for (const g of [...f.act!.want, ...f.act!.give]) for (const x of [g.who, g.what]) if (isFact(x)) put(x);
  }
  for (const v of vows) names[v.id] = once(v, () => small(text(THING, { thing: v.id })));
  if (me) {
    const wishes = { now: t, names, people: known, places: [], powers: [] };
    for (const a of Object.values(s.slices.affairs.open)) if (a.kind === 'undertaking' && a.of === who) names[a.id] = c.ask.voice.phrase(wishes, 'want', a.wish);
  }
  const back = outNow(who, s);
  return {
    me: seen(who),
    table: me ? c.mine.seats.map((x) => (x && placeOf(x, s) === here && here !== null ? seen(x) : null)) : [null, null, null, null, null, null, null],
    people: known, names, riders: { free: Math.max(0, ridersOf(who, s, n) - back.length), back },
    vows: vows.map((v) => { const { state: _hidden, ...vow } = v; return { vow, state: claimed(v, who, s), text: names[v.id]! }; }),
  };
}
/** The last things heard that have a name of their own, also if nobody would bring them up. */
const RECENT = 40;
/** What work the dead had, as far as somebody knows who has not heard that they are dead. */
function servedAs(dead: PersonId, s: S): string | null {
  for (const f of about(dead, s)) if (f.kind === 'post.empty' && f.who.includes(dead)) return s.slices.court.posts[f.data.post]?.job ?? null;
  return null;
}
