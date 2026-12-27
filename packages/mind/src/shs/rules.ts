/**
 * The rules of the SHS study over its number table, line for line. test/golden.test.ts holds them against 6,752 calls with known results.
 * Nothing here knows the game: no person, no fact, no dice of its own. Whoever calls hands in the rolls. A new rule of the game goes elsewhere.
 */
import type { Charge, Decision, Fn, Inner, Int, Letter, ReadyAct, SociType, Stance, TieKind, Venue } from '@holds/contracts';
import {
  T, type AnySetting, type Effect, type Hush, type Job, type Mode, type Place, type Question, type Relation, type Repair, type Role, type Shock,
  type Temper, type Weighed,
} from './table.ts';

/** A code taken apart: "SEE-CNHD-T". */
export interface Psyche { type: SociType; accent: Fn | null; order: [Letter, Letter, Letter, Letter] }
/** A charge as one person takes it. */
export type Hit = Partial<Omit<Charge, 'on' | 'mode'>> & { fn: Fn; mode?: Mode };
export interface Landed {
  badly: boolean; effect: Effect; goesOff: boolean; load: Int; next: Inner; own: boolean; place: Place; step: -1 | 0 | 1; tell: string; tipsInto: Fn | null;
}
export type Roll = (n: Int, key: string) => Int;
export type Eye = Stance['picture'];

const clamp = (x: Int, low: Int, high: Int): Int => (x < low ? low : x > high ? high : x);
const step3 = (x: Int): -1 | 0 | 1 => (x > 0 ? 1 : x < 0 ? -1 : 0);
/** Division, rounded, and a half goes up. */
const round = (n: Int, by: Int): Int => Math.floor((2 * n + by) / (2 * by));
const contactOf = (l: Letter): boolean => T.letter[l].contact;
export const fnAt = (type: SociType, place: Int): Fn => T.row[type][place - 1]![1] as Fn;
export const placeOf = (type: SociType, fn: Fn): Place => (T.row[type].findIndex((x) => x[1] === fn) + 1) as Place;
export const signOf = (type: SociType, fn: Fn): 1 | -1 => (T.row[type][placeOf(type, fn) - 1]![0] === '+' ? 1 : -1);
export const isNear = (venue: Venue): boolean => venue === 'table' || venue === 'road';
export function parse(s: string): Psyche {
  const [type, order, accent] = s.split('-');
  return { type: type as SociType, order: order!.split('') as Psyche['order'], accent: (accent as Fn | undefined) ?? null };
}
const at = <X>(table: Record<SociType, X[][]>, c: Psyche): X =>
  table[c.type][T.pairs.indexOf(c.order[0] + c.order[1])]![T.accents.indexOf(c.accent)]!;

// ------------------------------------------------------------------ load

export const fresh = (): Inner => ({ load: 0, started: 0, fuel: 1, sore: 0, mood: null, eased: 0 });
export const stateOf = (load: Int): 'steady' | 'flaring' | 'bare' | 'broken' => (load >= 10 ? 'broken' : load >= 7 ? 'bare' : load >= 4 ? 'flaring' : 'steady');
export interface RestHow { causeGone?: boolean; atWork?: boolean; from?: Int }
/** What some weeks do. `from` numbers the first of them, and so it makes no difference in how many calls they pass. */
export function rest(c: Psyche, s: Inner, weeks: Int, { causeGone = true, atWork = false, from = 0 }: RestHow = {}): Inner {
  const every = (n: Int): Int => Math.floor((from + weeks) / n) - Math.floor(from / n);
  const slow = (T.group[c.type].static ? 1 : 2) * (atWork ? 2 : 1);
  return {
    load: clamp(s.load - (causeGone ? every(slow) : 0), 0, 10),
    started: (causeGone && !atWork ? weeks >= 1 : every(4) > 0) ? 0 : s.started,
    fuel: clamp(s.fuel - every(4), 0, 3),
    sore: clamp(s.sore - every(8), 0, 3),
    mood: weeks >= 1 ? null : s.mood,
    eased: Math.max(0, s.eased - weeks),
  };
}
export function fit(c: Psyche, post: Job): { score: Int; loadPerSeason: Int; neglects: Fn; frets: Fn; gap: Letter | null } {
  const [score, loadPerSeason] = at(T.post, c)[T.posts.indexOf(post)]!;
  const last = c.order[3], filled = [1, 2].some((p) => T.letter[last].core.includes(fnAt(c.type, p)));
  return { score, loadPerSeason, neglects: fnAt(c.type, 7), frets: fnAt(c.type, 8), gap: filled ? null : last };
}
export const claims = (c: Psyche, post: Job): Int => at(T.claims, c)[T.posts.indexOf(post)]!;
export interface SeasonHow { job?: Job | null; company?: Psyche[]; helped?: boolean; extra?: Int }
export function season(c: Psyche, s: Inner, { job = null, company = [], helped = false, extra = 0 }: SeasonHow = {}): Inner {
  let load = s.load + (job ? fit(c, job).loadPerSeason : -3) + (s.load >= 7 ? -3 : s.load >= 4 ? -1 : 0) + (helped ? -3 : 0) + extra;
  for (const b of company.slice(0, 3)) load += wear(c, b);
  return { ...s, load: clamp(load, 0, 10) };
}

// ------------------------------------------------------------------ distance and ear

export function activeLetter(c: Psyche, venue: Venue, load: Int, act?: ReadyAct): Letter | null {
  if (venue === 'letter' || load >= 7) return null;
  return venue === 'hall' || (act && T.letter[c.order[0]].against.includes(act)) ? c.order[0] : c.order[1];
}
export function ear(c: Psyche, fn: Fn, venue: Venue, s: Inner, mode: Mode): Int {
  const p = placeOf(c.type, fn), l = activeLetter(c, venue, s.load), near = isNear(venue);
  let e = 1;
  if (p === 1 || p === 4 || p === 8) e += 1;
  if ((near && (p === 5 || p === 6)) || (p === 7 && (mode === 'asked' || mode === 'pressed')) || (!near && p === 6 && mode === 'gave')) e += 1;
  if (l) e += T.letter[l].core.includes(fn) ? 2 : T.letter[l].extra === fn ? 1 : 0;
  if (c.accent === fn) e += 3;
  if (s.mood === fn && venue !== 'letter') e += venue === 'road' ? 3 : 1;
  return Math.min(e, 8);
}

// ------------------------------------------------------------------ how an act lands

export function land(c: Psyche, charge: Hit, venue: Venue, s: Inner): Landed {
  const { fn, mode = 'gave', size = 2, sign = 0 } = charge;
  const act = charge.act ? T.acts[charge.act] : null, near = isNear(venue);
  const place = placeOf(c.type, fn), own = !sign || sign === signOf(c.type, fn);
  let [effect, step, load, fuel] = T.landing[place][mode];
  let started = 0, sore = 0, badly = false, tipsInto: Fn | null = null;
  if (mode === 'shown') {
    if (place === 1) step = own ? 1 : -1;
    if (place === 2 && !own) step = 0;
    if (place === 5 && near) step = -1;
    if (place === 6 && (!own || s.fuel >= 3)) { step = 0; load = 0; fuel = 0; }
  }
  if (place === 2 && mode === 'asked' && !own) step = 0;
  if (place === 3 && mode === 'pressed' && s.load >= 4) step = -1;
  if ((mode === 'asked' || mode === 'pressed') && (place === 3 || place >= 7)) load = Math.max(place === 3 ? 0 : 1, load + size - 2);
  if (place === 4 && mode === 'gave') {
    if (near) { step = 0; load = -1; effect = 'eased'; }
    else if (s.started > 0) { step = 0; load = 0; effect = 'mask'; }
    else if (!own) { step = 0; effect = 'mask'; }
    else started = 1;
  }
  if (place === 4 && mode === 'pressed') {
    started = 2;
    if (!near && s.started === 0 && s.load < 7 && size <= 2) { step = 1; load = 1; }
    else { effect = 'shut'; tipsInto = fnAt(c.type, 7); }
  }
  if (place === 5) {
    if (mode === 'asked' && near) { step = 1; load = 0; effect = 'takenup'; }
    if (mode === 'pressed' && size === 1 && venue === 'letter') { step = 0; load = 0; }
    if (mode === 'pressed' && size === 3) load = 2;
  }
  if (place === 6) {
    if (mode === 'gave') {
      if (s.fuel >= 3) { step = 0; load = 0; fuel = 0; effect = 'mask'; }
      else if (!own) { step = fuel = s.fuel === 0 ? 1 : 0; load = 0; if (!step) effect = 'mask'; }
      else load = -size;
    }
    if (mode === 'pressed' && (size === 3 || s.fuel >= 3)) { step = 0; load = 1; }
    if (mode === 'asked' && s.fuel === 0) step = -1;
  }
  const noRoom = place === 7 && s.load >= 7;
  if (place === 7) {
    const trained = s.load < 7 && c.order.slice(0, 2).some((l) => T.letter[l].core.includes(fn));
    if (mode === 'gave' && trained) load = 0;
    if (mode === 'gave' && size === 3) { step = -1; load = 2; }
    if (mode === 'gave' && noRoom) { step = -1; load = Math.max(load, 1); }
    if ((mode === 'asked' || mode === 'pressed') && trained && s.load === 0) { step = 0; load = 1; }
  }
  if (place === 8) {
    if (mode === 'gave') { if (s.eased > 0) step = 0; if (size === 3) load = -2; sore = -1; } else sore = 1;
    if (mode === 'asked') badly = true;
    if ((mode === 'asked' || mode === 'pressed') && s.sore >= 2) load += 1;
  }
  const l = activeLetter(c, venue, s.load, charge.act), only = mode === 'shown' ? undefined : act?.only?.[c.type];
  if (mode === 'pressed' && ((l === 'H' && (fn === 'F' || fn === 'P' || fn === 'E')) || (l === 'C' && fn === 'L'))) load += 1;
  if (only) { step = only.step; load = only.load; badly = false; if (only.effect) effect = only.effect; }
  const goesOff = mode !== 'shown' && c.accent !== null && (charge.act ? T.accentActs[c.accent].includes(charge.act) : c.accent === fn);
  if (goesOff) {
    if (mode === 'gave' && !noRoom) step = 1;
    if (mode === 'pressed') step = -1;
    if (mode !== 'gave') load = Math.max(load, 0) + 1;
  }
  if (s.load >= 10 && place !== 6) step = mode === 'gave' || mode === 'shown' ? 0 : -1;
  if (charge.harm && mode === 'shown') { step = Math.min(step, 0); load = Math.max(load, 0); fuel = Math.min(fuel, 0); }
  if (charge.harm && mode !== 'shown') {
    step = Math.min(step, 0); load = Math.max(load, 1); fuel = Math.min(fuel, 0);
    if (!tipsInto) started = 0;
    if (effect === 'carried' || effect === 'takenup' || effect === 'started' || effect === 'fed' || effect === 'eased') effect = 'sore';
  }
  if ((charge.good || act?.good) && (step < 0 || load > 0)) { step = Math.max(step, 0); load = Math.min(load, 0); effect = 'takenup'; }
  if (charge.flat || act?.flat) { step = Math.min(step, 0); load = Math.max(load, 0); }
  if (mode === 'shown' && load > 0) load = clamp(3 - s.load, 0, load);
  let eased = s.eased;
  if (load < 0) { if (eased > 0) load = 0; else eased = 4; }
  const next: Inner = {
    load: clamp(s.load + load, 0, 10), started: clamp(Math.max(started, s.started), 0, 2), fuel: clamp(s.fuel + fuel, 0, 3),
    sore: clamp(s.sore + sore, 0, 3), mood: goesOff ? c.accent : s.mood, eased,
  };
  return {
    place, effect, own, step: step3(step), load: next.load - s.load, goesOff, tipsInto, badly, tell: tellAfter(c, mode, venue, goesOff, next), next,
  };
}
function tellAfter(c: Psyche, mode: Mode, venue: Venue, goesOff: boolean, next: Inner): string {
  if (goesOff) return T.tells.byAccent[c.accent!][0]!;
  if (next.load >= 10) return 'sleepy';
  if (mode === 'pressed') return next.load >= 7 ? 'own_ground_voice' : contactOf(activeLetter(c, venue, next.load) ?? c.order[0]) ? 'flushes' : 'pales';
  return T.tells.byFunction[next.mood ?? fnAt(c.type, 1)];
}
/** One of the sixteen common acts, with its usual charge. */
export function common(c: Psyche, act: ReadyAct, venue: Venue, s: Inner): Landed {
  const { fn, mode, size, harm } = T.acts[act];
  return land(c, { fn, mode, size, act, ...(harm ? { harm } : {}) }, venue, s);
}

// ------------------------------------------------------------------ deciding

/** Two rolls from 0 to 99 deal the two reasons that count double. */
export function reasons(c: Psyche, r1: Int, r2: Int): { double: [Weighed, Weighed]; deaf: Weighed | undefined } {
  const [pro, con, deaf] = at(T.doubles, c);
  const pick = (list: Int[], r: Int): Int => list[r < T.draw[0] ? 0 : r < T.draw[0] + T.draw[1] ? 1 : 2]!;
  const double: [Weighed, Weighed] = [T.reasonsFor[pick(pro, r1)]!, T.reasonsAgainst[pick(con, r2)]!];
  return { double, deaf: deaf.map((i) => T.allReasons[i]!).find((k) => !double.includes(k)) };
}
export interface Sum {
  sum: Int; manner: Int; does: Exclude<Decision['does'], 'asks-for' | 'leaves'>; parts: { kind: string; weight: Int }[];
}
/** `place`: where the function lies in them that is needed for it, 0 if none is. */
export function weigh(on: Weighed[], own: { double: Weighed[]; deaf?: Weighed | undefined }, step: Int, load: Int = 0, place: Int = 0): Sum {
  for (const kind of on) if (!T.allReasons.includes(kind)) throw new Error(`"${kind}" is none of the twelve reasons`);
  if (load >= 10) return { sum: -1, does: place === 8 ? 'says-yes-does-little' : 'stalls', parts: [{ kind: 'load', weight: -1 }], manner: 0 };
  const isFor = (kind: Weighed): boolean => (T.reasonsFor as Weighed[]).includes(kind);
  const parts = [...new Set(on)].map((kind) => ({ kind, weight: kind === own.deaf ? 0 : (isFor(kind) ? 1 : -1) * (own.double.includes(kind) ? 2 : 1) }));
  const manner = clamp(step, -1, 1), caps = (on.includes('fear') ? 1 : 0) + (on.includes('hurts-loved') ? 1 : 0);
  let sum = parts.reduce((x, p) => x + p.weight, manner);
  if (caps) sum = Math.min(sum, 2 - caps);
  return { sum, does: sum >= 2 ? 'as-you-would' : sum === 1 ? 'own-way' : sum === 0 ? 'usual' : 'refuses', parts, manner };
}
/** By which means they do something unasked. */
export const initiative = (c: Psyche): { by: Fn } => ({ by: c.accent ?? fnAt(c.type, 2) });
/** What helps them when they are down. */
export const wayOut = (c: Psyche): Fn => fnAt(c.type, 4);
export const leans = (c: Psyche, question: Question): Int => at(T.leans, c)[T.questions.indexOf(question)]!;
export const tie = (c: Psyche, kind: TieKind): Int => at(T.tie, c)[T.ties.indexOf(kind)]!;
export const movesFirst = (c: Psyche): Int => at(T.movesFirst, c);
export const temper = (c: Psyche): Temper => T.temper[c.type][c.order[0]];
export function repair(c: Psyche, how: Repair, { times = 1, theirs = false }: { times?: Int; theirs?: boolean } = {}): { works: Int; final: boolean } {
  const v = T.repair[c.type][T.repairs.indexOf(how)]!, t = temper(c);
  const final = t.finalAt !== null && times >= t.finalAt + (theirs && t.injury === 'final' ? 2 : 0);
  return { works: final ? Math.min(v, 0) : v, final };
}
/** A roll from 0 to 9. Only the default: what has happened comes first. */
export function silence(c: Psyche, r: Int): { reason: Hush; startsLower: Int } {
  const t = T.silence[c.type];
  return { reason: r < 6 ? t.own : t.byLetter[c.order[0]], startsLower: at(T.startsLower, c) };
}

// ------------------------------------------------------------------ two people

const letterValue = (p: Letter, q: Letter, first: boolean): Int => T.letterValue[p < q ? p + q : q + p]![first ? 0 : 1];
/** What b is to a. `known` is false in the first three months. */
export function relate(a: Psyche, b: Psyche, venue: Venue, known: boolean = true): { relation: Relation; comfort: Int; kinds: Int; energy: Int } {
  const relation = T.relation[a.type][b.type], r = T.relations[relation], far = !isNear(venue), kinds = far ? r.first : T.comfort[a.type][b.type];
  const string = b.accent ? T.accentOn[placeOf(a.type, b.accent)]! : 0;
  const comfort = venue === 'hall' ? kinds + 2 * letterValue(a.order[0], b.order[0], !known)
    : venue === 'letter' ? kinds + string
      : kinds + letterValue(a.order[1], b.order[1], false) + string;
  return { relation, comfort: clamp(comfort, -8, 8), kinds, energy: r.energy };
}
/** Load a season that daily company of b puts on a. */
export const wear = (a: Psyche, b: Psyche): Int => clamp(-round(relate(a, b, 'table').comfort, 3), -3, 3) + 0;
export interface PairHow { months: Int; venue: Venue; hardship: boolean; flipsAt: Int; parts?: boolean }
export type Stage = 'early' | 'settled' | 'late';
/** Comfort of a with b now. `months`: how long they have been near each other. `flipsAt`: the month of their turn. */
export function contact(a: Psyche, b: Psyche, { months, venue, hardship, flipsAt, parts = false }: PairHow): { comfort: Int; stage: Stage; turned: boolean; fails: boolean; parts: boolean } {
  const relation = T.relation[a.type][b.type], dual = relation === 'dual';
  const stage: Stage = months < 3 || (dual && !hardship) ? 'early' : months < 24 ? 'settled' : 'late', known = stage !== 'early';
  const r = relate(a, b, known || venue === 'letter' ? venue : 'hall', known);
  const clash = (i: 0 | 1): boolean => {
    const x = a.order[i], y = b.order[i];
    return (x === 'D' && y === 'D') || (x === 'C' && y === 'N') || (x === 'N' && y === 'C');
  };
  const fails = dual && (clash(0) || clash(1));
  const due = stage === 'late' && months >= flipsAt, turned = due && (fails || months < flipsAt + 12);
  const flip = T.relations[relation].flip;
  const comfort = turned && isNear(venue) ? clamp(r.comfort - T.comfort[a.type][b.type] + kindsOf(flip, a, b), -8, 8) : r.comfort;
  return { comfort, stage, turned, fails, parts: due && parts && (relation === 'reviser' || relation === 'revised') };
}
/** What the types add to comfort in a relation these two do not have by nature. Needed while it is turned round. */
function kindsOf(relation: Relation, a: Psyche, b: Psyche): Int {
  const x = T.group[a.type], y = T.group[b.type];
  let v = T.relations[relation].comfort;
  if (relation === (x.rational ? 'mirage' : 'semidual')) v -= 1;
  if (relation === 'reviser' || relation === 'revised') v += x.logical !== y.logical ? 1 : x.logical ? -1 : 0;
  return v;
}

// ------------------------------------------------------------------ the leader has a picture

export function observe(picture: Eye, charge: Pick<Hit, 'fn' | 'sign' | 'size'>, venue: Venue): Eye {
  const side = isNear(venue) ? 'near' : 'far', was = picture[side][charge.fn], d = (charge.sign || 1) * (charge.size === 3 ? 2 : 1);
  // A turn from one half to the other never passes through 0: that would say nobody has seen anything.
  const now = was !== 0 && was > 0 !== d > 0 && Math.abs(d) >= Math.abs(was) ? Math.sign(d) : clamp(was + d, -3, 3);
  return { ...picture, [side]: { ...picture[side], [charge.fn]: now } };
}
export function pictureLetters(picture: Eye): Letter[] {
  const best = (v: Record<Fn, Int>): Letter[] => {
    const s = (l: Letter): Int => 2 * (Math.abs(v[T.letter[l].core[0]!]) + Math.abs(v[T.letter[l].core[1]!])) + Math.abs(v[T.letter[l].extra]);
    return [...T.letters].sort((a, b) => s(b) - s(a));
  };
  const far = best(picture.far), order = [far[0]!, best(picture.near).find((l) => l !== far[0])!];
  return [...order, ...far.filter((l) => !order.includes(l))];
}
/** What the leader is to this person, from the picture this person has. */
export function relatePicture(c: Psyche, picture: Eye, venue: Venue): { comfort: Int; kinds: Int } {
  const near = isNear(venue), p = near ? picture.near : picture.far, worth = near ? T.near : T.far, i = near ? 1 : 0;
  let sum = 0, seen = 0;
  for (const f of T.functions) {
    const v = p[f];
    seen += Math.abs(v);
    sum += Math.abs(v) * worth[(v > 0 ? 1 : -1) === signOf(c.type, f) ? 'own' : 'other'][placeOf(c.type, f)]!;
  }
  const kinds = clamp(near ? sum : round(sum, 10), -8, 8) + 0;
  const letters = seen < 3 || venue === 'letter' ? 0 : letterValue(c.order[i], pictureLetters(picture)[i]!, !near) * (near ? 1 : 2);
  return { comfort: clamp(kinds + letters, -8, 8), kinds };
}
/** After a reign: the code this conduct comes nearest to, or null if nobody has seen anything. */
export function nearestCode(picture: Eye): Psyche | null {
  if (T.functions.every((f) => !picture.far[f] && !picture.near[f])) return null;
  const order = pictureLetters(picture) as Psyche['order'];
  const sides = [[picture.far, T.seen.hall], [picture.near, T.seen.table]] as const;
  const like = (type: SociType): [bigint, bigint] => {
    let dot = 0, size = 0;
    for (const [p, seen] of sides) for (const f of T.functions) {
      const place = placeOf(type, f);
      let e = T.placeEnergy[place - 1]! * seen.floor[place - 1]!;
      order.forEach((l, i) => { if (T.letter[l].core.includes(f)) e += seen.core[i]!; if (T.letter[l].extra === f) e += seen.extra[i]!; });
      dot += Math.abs(p[f]) * (p[f] === 0 || (p[f] > 0 ? 1 : -1) === signOf(type, f) ? 5 : 3) * e;
      size += e * e;
    }
    return [BigInt(dot), BigInt(size)];
  };
  let best = T.types[0]!, [dot, size] = like(best);
  for (const type of T.types.slice(1)) {
    const [d, z] = like(type);
    if (d * d * size > dot * dot * z) { best = type; dot = d; size = z; }
  }
  return { type: best, order, accent: null };
}

// ------------------------------------------------------------------ a room

export interface Seated { id: string; code: Psyche; job?: Job }
/** Leave the leader out, who has no code. */
export function group(people: Seated[]): { roles: Record<Role, string | null>; heat: Int; closure: Int; hearing: Int } {
  const all = [...people].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)), n = (l: Letter): Int => all.filter((p) => p.code.order[0] === l).length;
  const suits = (p: Seated, r: Role, l: Letter): Int => 200 * [4, 2, 1, 0][p.code.order.indexOf(l)]! + T.part[p.code.type][r] + (p.job ? T.partOfPost[p.job][r] : 0);
  const who = (r: Role, l: Letter): string | null => (all.length > 1 ? [...all].sort((x, y) => suits(y, r, l) - suits(x, r, l))[0]!.id : null);
  return {
    roles: { proposes: who('proposes', 'C'), decides: who('decides', 'D'), finishes: who('finishes', 'N'), mends: who('mends', 'H') },
    heat: n('D') + n('C') - n('N') - n('H'), closure: n('D') + n('N') - n('C') - n('H'), hearing: n('D') + n('H') - n('C') - n('N'),
  };
}

// ------------------------------------------------------------------ what a body shows, never in a letter

export function tells(c: Psyche, venue: Venue, s: Inner): string[] {
  const l = activeLetter(c, venue, s.load), a = l ?? c.order[0], out: string[] = [];
  if (l) out.push(T.letter[l].tell);
  if (c.accent) out.push(...T.tells.byAccent[c.accent]);
  out.push(T.tells.byFunction[s.mood ?? fnAt(c.type, s.load >= 7 ? 5 : 1)]);
  if (s.load >= T.letter[a].showsAt) { if (l) out.push(contactOf(l) ? 'flushes' : 'pales'); out.push('mask_slips'); }
  else if (s.load >= 4) out.push(a === 'N' ? 'checks_twice' : 'looks_at_the_door');
  if (s.load >= 7 && s.load < 10) out.push('own_ground_voice');
  if (s.load >= 10) out.push('sleepy');
  return [...new Set(out)];
}
const URGENT = ['sleepy', 'own_ground_voice', 'mask_slips', 'looks_at_the_door', 'checks_twice'];
/** The study's own poses. The game draws other ones (docs/plan/people.md, section 17), so this stands here for the golden calls and for the Lab. */
export function bearing(c: Psyche, venue: Venue, s: Inner): { pose: string; tired: 0 | 1 | 2 | 3; tells: string[] } {
  const ids = tells(c, venue, s), plain = s.load >= T.letter[activeLetter(c, venue, s.load) ?? c.order[0]].showsAt;
  const shown = URGENT.find((id) => ids.includes(id)) ?? ids.find((id) => T.tells.pose[id]);
  return { pose: (shown && T.tells.pose[shown]) ?? 'still', tired: !plain ? 0 : s.load >= 10 ? 3 : s.load >= 7 ? 2 : 1, tells: ids };
}
export function manner(c: Psyche, venue: Venue, s: Inner): { state: ReturnType<typeof stateOf>; letter: Letter; pull: Fn | null; fn: Fn } {
  const reachesFor = c.accent ?? fnAt(c.type, 2);
  return { state: stateOf(s.load), letter: activeLetter(c, venue, s.load) ?? c.order[0], pull: c.accent, fn: s.load >= 7 ? fnAt(c.type, 5) : reachesFor };
}

// ------------------------------------------------------------------ who lives here, and what years do

/** `roll(n, key)` gives a whole number from 0 to n - 1. */
function weighted<K extends string>(weights: Record<K, Int>, roll: Roll, key: string): K {
  const keys = (Object.keys(weights) as K[]).filter((k) => weights[k] > 0);
  let r = roll(keys.reduce((s, k) => s + weights[k], 0), key);
  for (const k of keys) { r -= weights[k]; if (r < 0) return k; }
  return keys[keys.length - 1]!;
}
/** Two letters that differ only in how they finish, two that complete each other, or two that clash. */
function kindOfPair(a: Letter, b: Letter): keyof typeof T.second {
  const x = T.letter[a], y = T.letter[b];
  if (x.contact === y.contact) return 'order';
  return x.terminal === y.terminal ? 'dual' : 'revision';
}
export function drawCode(roll: Roll, setting: AnySetting = 'town'): Psyche {
  const o = T.odds[setting], type = weighted(o.types, roll, 'type'), a = weighted(o.first[type], roll, 'first');
  const others = T.letters.map((l) => [l, l === a ? 0 : T.second[kindOfPair(a, l)]]);
  const b = weighted(Object.fromEntries(others) as Record<Letter, Int>, roll, 'second');
  const left = T.letters.filter((l) => l !== a && l !== b), quiet = !contactOf(a) && !contactOf(b);
  const c: Letter = quiet ? (roll(10, 'third') < 6 ? 'C' : 'D') : left[roll(2, 'third')]!, d = left.find((l) => l !== c)!;
  return { type, order: [a, b, c, d], accent: roll(10000, 'accent') < T.accentShare ? weighted(T.accentOdds, roll, 'string') : null };
}
/** The first circle, dealt in one go: nobody shares both the type and the first letter with another, and no type fills more than a third. */
export function drawCircle(roll: Roll, n: Int, settings: AnySetting[]): { code: Psyche; setting: AnySetting }[] {
  const out: { code: Psyche; setting: AnySetting }[] = [], used = new Set<string>(), per: Partial<Record<SociType, Int>> = {}, cap = Math.max(1, Math.floor(n / 3));
  for (let k = 0; out.length < n && k < 5000; k++) {
    const setting = settings[out.length % settings.length]!, code = drawCode((m, key) => roll(m, `${k}|${key}`), setting), shell = code.type + code.order[0];
    if (used.has(shell) || (per[code.type] ?? 0) >= cap) continue;
    used.add(shell);
    per[code.type] = (per[code.type] ?? 0) + 1;
    out.push({ code, setting });
  }
  return out;
}
/** One year of a life. `age`: the age they reach in it. `shocks`: what kinds of shock it held. */
export function drift(c: Psyche, age: Int, shocks: Shock[], roll: Roll): Psyche {
  const order: Psyche['order'] = [...c.order], turning = T.drift.turningAges.some(([a, b]) => age >= a && age <= b) ? T.drift.turning : 100;
  const swap = (i: 0 | 1 | 2): void => { const x = order[i]; order[i] = order[(i + 1) as 1 | 2 | 3]; order[(i + 1) as 1 | 2 | 3] = x; };
  let accent = c.accent;
  for (const kind of shocks) {
    const k = T.shocks[kind], i = order.indexOf(k.letter), chance = order[0] === 'H' && k.letter === 'D' ? Math.floor(k.chance / 2) : k.chance;
    if (i > 0 && roll(10000, kind) < chance) swap((i - 1) as 0 | 1 | 2);
    if (k.accent && !accent && roll(10000, `${kind}|accent`) < k.accentChance) accent = k.accent;
  }
  if (roll(10000, 'third') < T.drift.third) swap(2);
  if (roll(10000, 'second') * 100 < T.drift.second * turning) swap(1);
  if (roll(10000, 'first') * 100 < T.drift.first * turning) swap(0);
  return { type: c.type, order, accent };
}
