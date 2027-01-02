/**
 * The piece. It decides which notes come next from who sits at the table, a little ahead of the ear and never further, because the
 * table may change at any moment. A part stops at the end of its repeat. The music goes away for longer than it stays, and when it
 * comes back the parts enter in the order of the seats. An empty stool is then a gap, where somebody should have come in.
 *
 * Time is counted in beats from the first note. The same key and the same table always give the same piece.
 */
import { about, between, hand, hash, pick, sway, wander, type Hand } from './chance.ts';
import type { Making, Sounding } from './making.ts';
import { ANSWERS, PARTS, SEATS, type Form, type Part } from './parts.ts';
import { db } from './tone.ts';
import { isHome, pitchOf, tuneOf } from './tune.ts';

/** Seconds. 66 to the minute. */
export const BEAT = 60 / 66;
/** Who sits where. Null is an empty stool. */
export type Seats = readonly (string | null)[];
/** What the moment asks of the music. */
export interface Mood {
  seats: Seats;
  /** `table`: comes and goes. `talk`: only those who are in the room, over the hand on the drum. `run`: the drone and one part, at half strength. `vigil`: stays, for those who come at the end. `still`: ends soon and stays away. */
  how: 'table' | 'talk' | 'run' | 'vigil' | 'still';
  /** In the room now. Only a talk asks for it. */
  here?: readonly string[];
  winter?: boolean;
}
export interface Look { root: number; scale: number }
/** One note as it stands in the piece: whose, on which beat, and how it is made. */
export interface Note extends Sounding { beat: number; seat: number | 'drone' | 'nobody'; note: number; phrase: number }

/** Beats. All of it first guesses that nobody has heard. */
export const SHAPE: { drone: number; enter: number; plays: [number, number]; away: [number, number]; soon: number; least: number; first: number } = {
  /** The drone is alone for so long, then the first seat enters, and each next one so much later. */
  drone: 8, enter: 7,
  /** How long everybody plays, and how much longer than the whole visit the silence after it is. */
  plays: [190, 330], away: [1.25, 2.1],
  /** After somebody has come, silence ends so soon, if it has lasted at least that long. */
  soon: 6, least: 60,
  first: 20,
};
/** Beats: when the notes of somebody who is gone come, and how much later everybody else enters then. */
const RETURN = { at: 5, room: 14 } as const;
const DRONE = { lasts: [17, 27], over: 0.38 } as const;
/** In dB: what belongs to nobody. */
const GAIN = { drone: -22.5, stroke: -10 } as const;
/** No more than this many notes begin in one second, whoever plays. The second is a little short, because hands are not exact. */
const MOST = 3, SECOND = 1 / BEAT - 0.05;
/** Seconds by which a hand can be off at most. Mostly it is a third of that. */
const SWAY = 0.03;

/** `began`: its last phrase. `entered`: its first repeat of this visit has come, with somebody on the stool or nobody. */
interface Seat { next: number; began: number; turn: number; who: string | null; rested: boolean; entered: boolean; leaves: number }
export interface Piece {
  /** All notes that begin before this beat and have not been given out yet. */
  until(beat: number, mood: Mood): Note[];
  /** The table has changed. After a coming the music does not stay away much longer. After a going it is quiet for a good while first. */
  wake(after: 'coming' | 'going'): void;
  /** Somebody who is gone. When the music returns, their notes are heard once, alone, on another instrument than theirs. */
  remember(who: string): void;
  /** Where the visit that is on, or the next one, begins and ends. */
  visit(): readonly [from: number, to: number];
}

export function piece(key: string, look: Look): Piece {
  const plan = hand(`${key}/visits`), drift = wander(`${key}/tempo`, 0.045);
  const hands = PARTS.map((_, i) => sway(`${key}/hand${i}`)), will = PARTS.map((_, i) => wander(`${key}/will${i}`, 0.021));
  const seats: Seat[] = PARTS.map(() => ({ next: 0, began: -99, turn: 0, who: null, rested: false, entered: false, leaves: 0 }));
  const started: number[] = [];
  const owed: string[] = [], had = new Map<string, number>();
  let now = 0, from = 0, to = 0, gone = -SHAPE.least, visits = 0, drone = 0, breath = 0, stroke = 0, lifted = 1, phrases = 0;
  begin(SHAPE.first);

  function begin(at: number): void {
    from = at;
    to = from + SHAPE.drone + SHAPE.enter * SEATS + between(plan, SHAPE.plays[0], SHAPE.plays[1]);
    drone = from;
    stroke = from + SHAPE.drone;
    lifted = 1;
    // They enter by seat. They leave in another order each time, and the drone is the last.
    const order = hash(`${key}/order${visits++}`);
    seats.forEach((s, i) => Object.assign(s, { next: from + SHAPE.drone + SHAPE.enter * i, entered: false, leaves: 14 + ((order >>> (i * 3)) % 8) * 4.5 }));
  }

  function later(by: number): void { from += by; to += by; drone += by; stroke += by; for (const s of seats) s.next += by; }

  function until(end: number, mood: Mood): Note[] {
    const out: Note[] = [];
    if (mood.how === 'still') { if (now >= from) to = Math.min(to, now + 10); else if (from < end + SHAPE.least) later(end + SHAPE.least - from); }
    if (mood.how === 'vigil') { if (now < from) begin(now + 1); to = Math.max(to, end + 60); }
    while (now < end) {
      if (now >= to) { gone = to; begin(to + (to - from) * between(plan, SHAPE.away[0], SHAPE.away[1])); }
      const stop = Math.min(end, now < from ? from : to);
      if (now >= from) play(out, stop, mood);
      now = stop;
    }
    return out;
  }

  function play(out: Note[], end: number, mood: Mood): void {
    if (owed.length > 0 && now === from && mood.how === 'table') {
      const who = owed.shift()!, h = hand(`${key}/return/${who}`), i = pick(h, [0, 2, 3, 4, 6].filter((k) => k !== had.get(who)));
      for (const s of seats) s.next += RETURN.room;
      to += RETURN.room;
      phrase(out, i, PARTS[i]!, who, from + RETURN.at, h, mood);
    }
    while (drone < end && drone < to - 8) {
      const h = hand(`${key}/drone${breath}`), lasts = Math.min(between(h, DRONE.lasts[0], DRONE.lasts[1]), to + 6 - drone), low = breath % 2 === 0, n = low ? 0 : 3;
      put(out, { does: 'blow', on: 'drone', notes: [{ f: pitchOf(look.root, look.scale, n), seconds: lasts * BEAT }], loud: 0.5, key: `${key}/drone${breath}` }, drone, 'drone', n, GAIN.drone, low ? -0.12 : 0.12);
      breath += 1;
      // The next breath rises while this one sinks, so root and fifth lean on each other.
      drone += lasts * (1 - DRONE.over) - (low ? lasts * 0.16 : 0);
    }
    for (; stroke < end; stroke += 7) {
      // The hand on the drum in a talk is nobody's. It only says that time passes.
      if (mood.how === 'talk' && stroke < to - 10 && started.push(stroke)) put(out, { does: 'drum', at: 0.05, loud: 0.32, key: `${key}/stroke${stroke}` }, stroke, 'nobody', 0, GAIN.stroke, 0);
    }
    const many = seats.filter((_, i) => sounds(i, mood)).length;
    seats.forEach((s, i) => {
      // Somebody new on a stool does not wait for a long repeat to come round.
      const who = mood.seats[i] ?? null;
      if (s.entered && who !== null && who !== s.who) s.next = Math.min(s.next, Math.max(Math.ceil(now) + 2, s.began + PARTS[i]!.every * 0.6));
      // The first thing anybody does is not to rest.
      if (who !== s.who) s.rested = true;
      if (who !== null) had.set(who, i);
      s.who = who;
    });
    // Each part is thought of when its repeat begins, the earliest first, so nobody plays into a second that is already full.
    for (;;) {
      const i = seats.reduce((first, s, k) => (s.next < end && (first < 0 || s.next < seats[first]!.next) ? k : first), -1);
      if (i < 0) break;
      const s = seats[i]!, part = PARTS[i]!, at = s.next, entered = s.entered;
      s.next += part.every;
      s.turn += 1;
      s.entered = true;
      if (at >= to - s.leaves || s.who === null || !sounds(i, mood)) continue;
      // Of the strength that is lost when somebody leaves, a third comes back within a minute.
      lifted += ((SEATS / Math.max(1, many)) ** 0.15 - lifted) * Math.min(1, part.every / 40);
      const h = hand(`${key}/${i}/${s.turn}`);
      s.rested = entered && !s.rested && (h() * 100 < part.rests || (mood.winter === true && s.turn % 2 === 1));
      if (s.rested) continue;
      s.began = at;
      phrase(out, i, part, s.who, at, h, mood);
      if (part.every > 40) phrase(out, i, part, s.who, at + ANSWERS, h, mood);
    }
  }
  /** In a talk only those play who are in the room, and while time runs only one. */
  function sounds(i: number, mood: Mood): boolean {
    const who = mood.seats[i] ?? null;
    if (who === null) return false;
    if (mood.how === 'talk') return mood.here?.includes(who) ?? false;
    return mood.how !== 'run' || i === mood.seats.findIndex((x, k) => x != null && PARTS[k]!.every > 7);
  }

  function phrase(out: Note[], i: number, part: Part, who: string, begins: number, h: Hand, mood: Mood): void {
    const { plays } = part, form = free(pick(h, part.forms), h), blown = plays.does === 'blow', last = form.at.length - 1;
    // Everybody makes room: if a second is full, the phrase begins a little later.
    const wait = [0, 0.5, 1, 1.5].find((w) => !crowded(begins + w + form.at[0]!) && !crowded(begins + w + form.at[last]!));
    if (wait === undefined) return;
    const at = form.at.map((b) => begins + wait + b), notes = line(tuneOf(who), form, part.up, blown && look.scale > 0);
    const gain = part.gain + (mood.how === 'run' ? -6 : 0), mind = 0.52 + 0.14 * will[i]!(begins);
    // The first and the last note of a phrase are kept, or it would have no end. Those between them give way in a full second.
    phrases += 1;
    started.push(at[0]!, at[last]!);
    const kept = at.map((_, k) => k).filter((k) => k === 0 || k === last || (!crowded(at[k]!) && started.push(at[k]!)));
    if (blown) {
      const blow = kept.map((k, j) => ({ f: pitchOf(look.root, look.scale, notes[k]!), seconds: ((kept[j + 1] === undefined ? at[last]! + form.held! : at[kept[j + 1]!]!) - at[k]!) * BEAT }));
      put(out, { ...plays, notes: blow, loud: mind, key: `${key}/${i}/${at[0]!}` }, at[0]!, i, notes[0]!, gain, part.pan);
    } else for (const k of kept) {
      const n = notes[k]!, loud = Math.max(0.15, Math.min(0.95, mind + (k === 0 ? 0.06 : 0) - 0.05 * k + about(h, 0.06))), id = `${key}/${i}/${at[k]!}`;
      put(out, plays.does === 'pluck' ? { ...plays, f: pitchOf(look.root, look.scale, n), loud, key: id } : { does: plays.does, at: Math.max(0, Math.min(1, n / 5)), loud, key: id }, at[k]!, i, n, gain, part.pan);
    }
    if (started.length > 240) started.splice(0, 80);
  }
  /** Would one more note here make more than the most in some second? */
  function crowded(beat: number): boolean {
    const near = [...started.filter((b) => Math.abs(b - beat) < SECOND), beat].sort((a, b) => a - b);
    return near.some((b, k) => near[k + MOST] !== undefined && near[k + MOST]! - b < SECOND);
  }
  function put(out: Note[], make: Making, beat: number, seat: Note['seat'], note: number, gain: number, pan: number): void {
    // The whole table breathes a little in its time, and every hand has a way of its own to be late.
    const late = typeof seat === 'number' ? hands[seat]!(beat) * SWAY : 0;
    out.push({ at: Math.max(0, (beat + 0.09 * drift(beat)) * BEAT + late), beat, seat, note, phrase: phrases, make, gain: db(gain) * (seat === 'drone' ? 1 : lifted), pan, where: 'table' });
  }
  return { until, wake: (after) => { if (now < from) { const soon = Math.max(now + (after === 'going' ? SHAPE.least : SHAPE.soon), gone + SHAPE.least); if (soon < from || after === 'going') begin(soon); } }, remember: (who) => void owed.push(who), visit: () => [from, to] };
}
/** A player takes small liberties: a note in the middle comes half a beat sooner or later, or the last is held longer. */
function free(f: Form, h: Hand): Form {
  const at = [...f.at], k = 1 + Math.floor(h() * (at.length - 1)), by = pick(h, [-0.5, 0, 0.5, 0.5]);
  const room = by < 0 ? at[k]! + by - at[k - 1]! : (at[k + 1] ?? at[k]! + 9) - at[k]! - by;
  if (room >= 0.5) at[k]! += by;
  return f.held === undefined ? { of: f.of, at } : { of: f.of, at, held: f.held + pick(h, [-0.5, 0, 0.5]) };
}
/** A step is best, the same note once more is nearly as good, and a leap is the last resort. */
const cost = (by: number): number => (by === 0 ? 1.5 : Math.abs(by));
/** The notes of a form, higher or lower as the part lies. The last goes to the nearest note that is home. */
export function line(tune: readonly number[], f: Form, up: number, clean: boolean): number[] {
  const notes = f.of.map((k) => tune[k]! + up), last = notes.length - 1, before = notes[last - 1]!, wish = notes[last]!;
  if (!isHome(wish)) notes[last] = [wish - 1, wish + 1, wish - 2, wish + 2].filter(isHome).sort((a, b) => cost(a - before) - cost(b - before))[0]!;
  // Two of the scales hold one sour pair. A reed holds its notes, so it leaves out the upper one of the two and takes the fifth.
  return clean ? notes.map((n) => (((n % 5) + 5) % 5 === 4 ? n - 1 : n)) : notes;
}
