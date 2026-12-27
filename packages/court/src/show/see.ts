/** What one person can see of all this: themselves, who sits round the map, whom they know and where they think these people are, what was sworn, and names. */
import type { Claim, KnownPerson, Minute, PersonId, PlaceId, Ref, View, Vow } from '@holds/contracts';
import { about, base, byId, type C, isPlace, leaderOf, now, placeOf, type S, seatOf, weighty, YEAR } from '../look.ts';
import { lastHeard } from '../news/heard.ts';
import { outNow, ridersOf } from '../news/riders.ts';
import type { Numbers } from '../numbers.ts';
import { madeBy } from '../say/vows.ts';
import { face } from './face.ts';

/** They have stood before each other, or live in one house. */
const MEETS = new Set(['met', 'said', 'asked', 'answered', 'order.given', 'vow.made', 'post.given', 'shown', 'named']);
export function hasMet(who: PersonId, other: PersonId, s: S): boolean {
  let looked = 0;
  for (const f of about(other, s)) {
    if (++looked > 200) return false;
    if (MEETS.has(f.kind) && f.act?.venue !== 'letter' && f.seenBy.includes(who) && f.seenBy.includes(other)) return true;
  }
  return false;
}
/** Where somebody thinks another person is: what they see, else the last they heard of it with whoever said so, else at home. */
function whereabouts(who: PersonId, other: PersonId, s: S): Claim<PlaceId> {
  const t = now(s), here = placeOf(who, s), there = placeOf(other, s);
  if (here !== null && there === here) return { value: here, saidBy: null, asOf: t, how: 'saw' };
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
  let looked = 0;
  for (const f of about(v.by, s)) {
    if (++looked > 300) break;
    if ((f.kind === 'vow.kept' || f.kind === 'vow.broken' || f.kind === 'vow.released') && f.data.vow === v.id) {
      const h = lastHeard(who, f.id, s);
      return h ? { value: v.state, saidBy: h.from, asOf: h.at, how: h.how } : { value: 'open', saidBy: null, asOf: f.at, how: 'guessed' };
    }
  }
  return { value: 'open', saidBy: null, asOf: now(s), how: 'saw' };
}

export function see(who: PersonId, c: C, n: Numbers): Partial<Pick<View, 'me' | 'table' | 'people' | 'vows' | 'names' | 'riders'>> {
  const s = c.s, t = now(s), me = who === leaderOf(s), here = placeOf(who, s), roof = seatOf(who, s), seen = (x: PersonId): KnownPerson['who'] => face(x, who, 'hall', s, c.ask, c.content);
  const text = (key: string, at: Minute = t): string => c.ask.voice.text({ at, who: null, key, slots: {}, fact: null, because: null }, s);
  const weight = weighty(s), { people, posts } = c.mine, known: KnownPerson[] = [], names: Partial<Record<Ref, string>> = {}, job = new Map<PersonId, string>(), said = new Map<string, string>();
  for (const id in posts) { const p = posts[id as `j:${string}`]!; if (p.who && !job.has(p.who)) job.set(p.who, p.job); }
  /** The same words for the same key, so they are looked up once. */
  const words = (key: string): string => { let x = said.get(key); if (x === undefined) said.set(key, x = text(key)); return x; };
  for (const id in people) {
    const p = people[id as PersonId]!;
    names[p.id] = p.name;
    if (p.dead !== null || p.id === who || !(base(p.home) === roof || placeOf(p.id, s) === here || weight.has(p.id))) continue;
    known.push({ who: seen(p.id), at: whereabouts(who, p.id, s), post: job.has(p.id) ? words(`post.${job.get(p.id)!}`) : null, heard: [] });
  }
  const { places } = s.slices.land, { powers } = s.slices.rivals, { bands } = s.slices.war;
  for (const id in places) names[id as PlaceId] = places[id as PlaceId]!.name;
  for (const id in powers) names[id as `w:${string}`] = powers[id as `w:${string}`]!.name;
  for (const id in bands) names[id as `b:${string}`] = people[bands[id as `b:${string}`]!.captain]?.name ?? id;
  for (const id in s.slices.affairs.spots) if (id.includes('/')) names[id as PlaceId] = text(`phrase.spot-name.${id.slice(id.indexOf('/') + 1)}`);
  for (const id in posts) names[id as `j:${string}`] = words(`post.${posts[id as `j:${string}`]!.job}`);
  for (let i = 1; i <= 7; i++) names[`j:seat-${i}`] = text(`post.seat-${i}`);
  for (const h of c.mine.heard[who] ?? []) names[h.fact] = words(`tell.${s.facts[h.fact]?.kind ?? 'old'}`);
  for (const stock of ['s:grain', 's:silver', 's:hands'] as const) names[stock] = text(`phrase.name.${stock}`);
  const back = outNow(who, s);
  return {
    me: seen(who),
    table: me ? c.mine.seats.map((x) => (x && placeOf(x, s) === here && here !== null && (t >= YEAR || hasMet(who, x, s)) ? seen(x) : null)) : [null, null, null, null, null, null, null],
    people: known, names, riders: { free: Math.max(0, ridersOf(who, s, n) - back.length), back },
    vows: Object.values(c.mine.vows).filter((v) => (v.by === who || v.to.includes(who) || v.heard.includes(who)) && (v.state === 'open' || t - (v.due ?? madeBy(v, s)?.at ?? 0) < YEAR)).sort(byId)
      .map((v) => { const state = claimed(v, who, s); return { vow: { ...v, state: state.value }, state, text: text(`vow.${v.kind}`) }; }),
  };
}
