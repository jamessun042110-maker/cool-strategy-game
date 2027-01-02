/** When a war is over, and how anybody can tell. War.md, section 13. */
import type { FactData, FactOf, PlaceId, PowerId } from '@holds/contracts';
import { callOf, dayIn, friendsOf } from './call.ts';
import { alive, also, type C, DAY, here, isFree, lately, nothing, type Out, placeAt, powerOf, seatOf, standsAt } from './world.ts';

type How = FactData['war.over']['how'];
/** Ninety days without a host in the field, and nobody remembers what they were waiting for. */
const LONG = 90 * DAY, MONTHS = 3 * LONG;

/** Every morning, for each call whose war is not over yet. */
export function ends(c: C): Out {
  return also(nothing(c), ...c.mine.calls.map((x) => {
    const f = callOf(x, c), how = f && !told(f, c) ? overBy(f, c) : null;
    if (!f || !how) return nothing(c);
    const foe = foeOf(f, c), head = foe ? c.s.slices.rivals.powers[foe]?.head ?? null : null, who = [...new Set([...f.act!.to.filter((p) => x.answers[p] === 'full' || x.answers[p] === 'short'), ...(head && head !== x.by ? [head] : [])])];
    // Whoever is dead ends nothing. The fact still names them, so that the call is over once.
    const lives = alive(x.by, c.s);
    return { ...nothing(c), facts: [{ ...here(c.s, isFree(x.by, c.s) ? seatOf(powerOf(x.by, c.s)?.id ?? 'w:', c.s) : f.where, lives ? x.by : null, [f.id], { who: lives ? who : [x.by, ...who] }), kind: 'war.over' as const, data: { how } }] };
  }));
}
const told = (f: FactOf<'war.called'>, c: C): boolean => { for (const o of lately(c.s, f.by!, f.at, 'war.over')) if (o.cause.includes(f.id)) return true; return false; };
/** Whoever the call was against. A call to keep one's own is against nobody by name. */
export function foeOf(f: FactOf<'war.called'>, c: C): PowerId | null {
  const about = f.act?.say?.about ?? f.act?.about, mine = f.by ? powerOf(f.by, c.s)?.id ?? null : null;
  if (about?.startsWith('w:')) return about as PowerId;
  if (!about?.startsWith('l:')) return null;
  for (const e of lately(c.s, about as PlaceId, f.at, 'place.left')) if (e.data.from && e.data.from !== mine) return e.data.from;
  const now = placeAt(about as PlaceId, c.s)?.answersTo ?? null;
  return now === mine ? null : now;
}
function overBy(f: FactOf<'war.called'>, c: C): How | null {
  const { now } = c.s.slices.time, own = powerOf(f.by!, c.s), a = f.act!, about = a.say?.about ?? a.about;
  if (!isFree(f.by, c.s) || !own) return 'head-gone';
  const foe = foeOf(f, c), foeHead = foe ? c.s.slices.rivals.powers[foe]?.head : null;
  for (const v of lately(c.s, f.by!, f.at, 'vow.made')) if (foeHead && (v.by === foeHead || v.act?.to.includes(foeHead)) && c.s.slices.court.vows[v.data.vow]?.kind === 'treaty') return 'treaty';
  const day = dayIn(a, f.at);
  if (now <= day + DAY || c.mine.field) return null;
  const sides = friendsOf(own.id, c), out = Object.values(c.mine.bands).filter((b) => sides.includes(b.of) && (b.from !== null || standsAt(b) !== seatOf(b.of, c.s)));
  const met = about?.startsWith('l:') && a.say?.aim !== 'hold' ? placeAt(about as PlaceId, c.s)?.answersTo === own.id : false;
  // The men of the call are at home again, or nobody has stirred for ninety days.
  if (out.some((b) => b.from !== null) || (!met && out.length > 0 && now - f.at < MONTHS)) return null;
  if (met) return 'aim-met';
  if (now - f.at < LONG && !marched(f, day, c)) return null;
  return marched(f, day, c) ? 'gone-home' : 'nobody-marched';
}
/** Somebody has left the place where they met, for anywhere but home. */
function marched(f: FactOf<'war.called'>, day: number, c: C): boolean {
  for (const e of lately(c.s, f.by!, day, 'set-out')) if (e.by === f.by && (e.act?.say?.means.bands.length ?? 0) > 0 && e.act?.say?.aim !== 'come-back') return true;
  for (const e of lately(c.s, powerOf(f.by!, c.s)!.id, f.at, 'field.won', 'field.lost', 'raid.done', 'siege.set')) if (e.at > f.at) return true;
  return false;
}
