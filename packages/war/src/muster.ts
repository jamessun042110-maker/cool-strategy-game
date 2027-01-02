/** The morning on which everybody sees who has come, and who has not. War.md, section 3. */
import type { FactId, FactOf, Int, PersonId, PlaceId, Scene } from '@holds/contracts';
import { callOf, dayIn, friendsOf, placeIn } from './call.ts';
import { bandsOf, base, type C, DAY, due, here, isFree, lately, nothing, type Out, placeOf, powerOf, standsAt } from './world.ts';

type Call = C['mine']['calls'][number];
/** The men of a call who stand where it was to meet, one captain after the other as they came. The guard was there before anybody. */
function came(x: Call, f: FactOf<'war.called'>, c: C): { who: PersonId; men: Int }[] {
  const at = placeIn(f.act!), own = powerOf(x.by, c.s), sides = own ? friendsOf(own.id, c) : [], when = new Map<string, number>(), men = new Map<PersonId, Int>();
  for (const e of lately(c.s, at, f.at, 'band.arrived')) if (e.where === at && !when.has(e.data.band)) when.set(e.data.band, e.at);
  for (const b of bandsOf(c, (y) => sides.includes(y.of) && standsAt(y) === at).sort((a, b) => (when.get(a.id) ?? 0) - (when.get(b.id) ?? 0))) men.set(b.captain, (men.get(b.captain) ?? 0) + b.men);
  return [...men].map(([who, n]) => ({ who, men: n }));
}
const heldOn = (x: Call, f: FactOf<'war.called'>, c: C): FactOf<'mustered'> | null => { for (const m of lately(c.s, x.by, f.at, 'mustered')) if (m.cause.includes(x.fact)) return m; return null; };

export function mustered(id: FactId, c: C): Out {
  const x = c.mine.calls.find((y) => y.fact === id), f = x && callOf(x, c);
  if (!x || !f || heldOn(x, f, c)) return nothing(c);
  // Whoever has said nothing by now has said it.
  for (const who of f.act!.to) x.answers[who] ??= 'silent';
  return { ...nothing(c), facts: [{ ...here(c.s, placeIn(f.act!), x.by, [id], { who: came(x, f, c).map((y) => y.who).filter((p) => p !== x.by) }), kind: 'mustered', data: null }] };
}
/** If everybody has answered and everybody who said yes is there, nobody waits for the day. */
export function gathers(at: PlaceId, c: C): Out {
  const out = nothing(c), { now } = c.s.slices.time;
  for (const x of c.mine.calls) {
    const f = callOf(x, c);
    if (!f || placeIn(f.act!) !== base(at) || now >= dayIn(f.act!, f.at) || !f.act!.to.every((p) => x.answers[p] !== undefined || !isFree(p, c.s))) continue;
    const there = came(x, f, c).map((y) => y.who);
    if (f.act!.to.every((p) => (x.answers[p] !== 'full' && x.answers[p] !== 'short') || there.includes(p)) && !heldOn(x, f, c)) out.dues.push(due('mustered', now, x.fact));
  }
  return out;
}
/** By eye, to the nearest fifty. Anybody can count fewer than a hundred while they come in. */
export const byEye = (men: Int): { value: Int; how: 'counted' | 'guessed' } => (men < 100 ? { value: men, how: 'counted' } : { value: Math.floor((men + 25) / 50) * 50, how: 'guessed' });
/** The day of the muster, for whoever called and stands there. */
export function scene(who: PersonId, c: C): Scene | null {
  const at = placeOf(who, c.s), { now } = c.s.slices.time;
  if (!at || c.s.slices.affairs.meeting) return null;
  for (const x of c.mine.calls) {
    const f = x.by === who ? callOf(x, c) : null, day = f && placeIn(f.act!) === at ? heldOn(x, f, c) : null;
    if (!f || !day || now - day.at >= DAY) continue;
    const list = came(x, f, c);
    return {
      kind: 'muster', came: list.map((y) => ({ standard: y.who, men: { ...byEye(y.men), saidBy: null, asOf: now } })),
      missing: f.act!.to.filter((p) => !list.some((y) => y.who === p) && isFree(p, c.s)),
    };
  }
  return null;
}
