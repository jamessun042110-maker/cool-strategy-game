/** How the charges of one act land on one person: what they notice, how loud it is, and what it does to them. Life comes later, in read.ts. */
import type { Charge, Fn, Inner, Int, Letter, PersonId, Stance, Venue } from '@holds/contracts';
import { activeLetter, ear, isNear, land, placeOf, type Psyche } from '../shs/rules.ts';
import { T } from '../shs/table.ts';
import { clamp, early, QUARTER } from '../who.ts';
import { louder } from './charge.ts';

/** One charge as this person met it. `times`: 1 to 3, by how loud it was. */
export interface Noticed { charge: Charge; on: boolean; place: Int; loud: Int; times: Int; step: -1 | 0 | 1; load: Int }
export interface Taken {
  /** The loudest first. */
  noticed: Noticed[];
  /** -3 to 3. */
  part: Int;
  step: -1 | 0 | 1;
  load: Int;
  inner: Inner;
  pleased: Fn[];
  /** Done against them, or it cost them something. */
  harmed: boolean;
}
export interface TakeHow {
  now: Int;
  stance?: Stance | undefined;
  /** A letter, or an order that gives no reason: it takes nothing off. */
  heavy?: boolean;
  /** What an order asks within their own post has been paid for by the post, and so has being told without a reason. */
  usual?: boolean;
  /** They have heard a threat from the same person within thirty days, and words wear out. */
  worn?: boolean;
  /** They were asked something by the same person within the month: a second plain question weighs nothing. */
  asked?: boolean;
  /** Under sixteen the second letter is silent, and under thirteen the type is. */
  age?: Int;
}
const timesOf = (loud: Int): Int => (loud >= 14 ? 3 : loud >= 8 ? 2 : loud >= 4 ? 1 : 0);

/** For one reader one charge per function: what is done to them before what they only see, and of the same kind the larger. */
export function facing(who: PersonId, charges: readonly Charge[]): { charge: Charge; on: boolean }[] {
  const best = new Map<Fn, { charge: Charge; on: boolean }>();
  for (const charge of charges) {
    const on = charge.on.includes(who), old = best.get(charge.fn);
    if (!old || (on && !old.on) || (on === old.on && louder(charge, old.charge))) best.set(charge.fn, { charge, on });
  }
  return [...best.values()];
}

export function take(who: PersonId, whole: Psyche, charges: readonly Charge[], at: Venue, inner: Inner, how: TakeHow): Taken {
  const harmed = charges.some((c) => c.harm && c.on.includes(who)), side = isNear(at) ? 'near' : 'far', child = how.age !== undefined && how.age < 13;
  const code = how.age !== undefined && how.age < 16 ? early(whole) : whole, first = early(whole);
  // Some acts bring the first letter out up close as well, and then it hears everything that was in them.
  const out = isNear(at) && charges.some((c) => c.act && c.on.includes(who) && code.order[0] !== code.order[1] && activeLetter(code, at, inner.load, c.act) === code.order[0]);
  const fresh = (fn: Fn): boolean => { const last = how.stance?.pleased[fn]; return last === undefined || how.now - last >= QUARTER; };
  const one = (charge: Charge, on: boolean, was: Inner): Pick<Noticed, 'step' | 'load'> & { next: Inner } => {
    // That it came without a reason is one thing, and what it asks for another: only the first is what some take otherwise.
    const { act: _bare, ...asks } = charge, plain = charge.act === 'order_bare' && charge.mode === 'asked' ? asks : charge;
    const hit = { ...plain, mode: on ? charge.mode : 'shown' as const, ...(harmed && !(on && charge.harm) ? { flat: true as const } : {}) };
    const r = child ? asChild(code, hit, was) : land(code, hit, at, was);
    let { step, load } = r, next = r.next;
    const again = !fresh(charge.fn), paid = how.usual && on && (charge.mode === 'asked' || charge.act === 'order_bare');
    if (again && step > 0) step = 0;
    if (paid || (load > 0 && ((how.worn && charge.act === 'threatened') || (how.asked && charge.mode === 'asked'))) || (load < 0 && (again || how.heavy))) { load = 0; next = { ...next, load: was.load, eased: was.eased }; }
    return { step, load, next };
  };

  const noticed: Noticed[] = [];
  for (const { charge: raw, on } of facing(who, charges)) {
    const seen = how.stance?.picture[side][raw.fn] ?? 0, against = raw.sign !== 0 && Math.abs(seen) >= 2 && seen > 0 !== raw.sign > 0;
    const charge: Charge = against && raw.size < 3 ? { ...raw, size: (raw.size + 1) as 2 | 3 } : raw, mode = on ? charge.mode : 'shown';
    const loud = charge.size * (child ? childEar(code, charge.fn, inner) : Math.max(ear(code, charge.fn, at, inner, mode), out ? ear(first, charge.fn, at, inner, mode) : 0));
    let times = timesOf(loud);
    if (on) times = Math.max(1, times);
    else if (raw.sign !== 0 && seen !== 0 && seen > 0 === raw.sign > 0) times -= Math.abs(seen);
    if (times > 0) noticed.push({ charge, on, place: placeOf(code.type, charge.fn), loud, times, ...one(charge, on, inner) });
  }
  noticed.sort((a, b) => b.loud - a.loud || a.place - b.place);

  let state = inner, part = 0, load = 0;
  const pleased: Fn[] = [];
  for (const n of noticed.filter((x) => x.step !== 0 || x.load !== 0).slice(0, 2)) {
    const r = one(n.charge, n.on, state);
    part += r.step * n.times;
    load += r.load;
    if (r.step > 0 || r.load < 0) pleased.push(n.charge.fn);
    state = r.next;
  }
  load = clamp(load, -3, 3);
  const most = how.age !== undefined && how.age < 16 ? 6 : 10;
  return { noticed, part: clamp(part, -3, 3), step: noticed[0]?.step ?? 0, load, inner: { ...state, load: clamp(inner.load + load, 0, most) }, pleased, harmed };
}

/** A child has a manner and one string, and no type yet. */
function childEar(c: Psyche, fn: Fn, s: Inner): Int {
  const l = T.letter[c.order[0]];
  return Math.min(8, 1 + (l.core.includes(fn) ? 2 : l.extra === fn ? 1 : 0) + (c.accent === fn ? 3 : 0) + (s.mood === fn ? 1 : 0));
}
function asChild(c: Psyche, hit: Pick<Charge, 'fn' | 'harm' | 'flat'> & { mode: Charge['mode'] | 'shown' }, s: Inner): { step: -1 | 0 | 1; load: Int; next: Inner } {
  const main = T.letter[c.order[0]].core.includes(hit.fn), step = main && hit.mode === 'gave' && !hit.harm && !hit.flat ? 1 : main && hit.mode === 'pressed' ? -1 : 0;
  const load = hit.harm && hit.mode !== 'shown' ? 1 : step < 0 ? 1 : 0;
  return { step, load, next: { ...s, load: clamp(s.load + load, 0, 6), mood: c.accent === hit.fn && hit.mode !== 'shown' ? c.accent : s.mood } };
}
/** The letter that answers here, for whoever draws or writes. */
export const letterHere = (code: Psyche, venue: Venue, load: Int): Letter | null => activeLetter(code, venue, load);
