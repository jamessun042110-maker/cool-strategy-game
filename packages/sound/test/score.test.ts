/** The rules of docs/taste/sound.md for the music, read from the notes themselves. No sound is made here, so an hour takes a moment. */
import { describe, expect, it } from 'vitest';
import { sway } from '../src/chance.ts';
import { ANSWERS, PARTS } from '../src/parts.ts';
import { BEAT, piece, type Mood, type Note } from '../src/score.ts';
import { isHome, SCALES, TUNES, tuneOf } from '../src/tune.ts';
import { spread } from './measure.ts';

const SEVEN = ['p:nessit', 'p:dorrem', 'p:oddoc', 'p:ulpet', 'p:harket', 'p:drusk', 'p:mip'];
const seated = (set: number) => SEVEN.map((who, i) => ((set >> i) & 1 ? who : null));
const ALL_SETS = Array.from({ length: 127 }, (_, i) => i + 1);
const name = (set: number) => SEVEN.map((_, i) => ((set >> i) & 1 ? i + 1 : '-')).join('');

/** What is played in so many seconds, asked for in small steps. The page asks every fifth of a second, which is `PAGE`. */
const PAGE = 0.2 / BEAT;
function play(seconds: number, mood: (t: number) => Mood, key = 'one', scale = 0, step = 1) {
  const p = piece(key, { root: 110, scale }), notes: Note[] = [], visits: [number, number][] = [];
  for (let b = step; b * BEAT < seconds; b += step) {
    notes.push(...p.until(b, mood(b * BEAT)));
    const [from, to] = p.visit();
    if (visits.at(-1)?.[0] !== from) visits.push([from, to]);
  }
  return { notes: notes.sort((a, b) => a.at - b.at), visits: visits.filter(([from]) => from * BEAT < seconds) };
}
interface Start { at: number; seat: Note['seat']; note: number }
/** Every beginning of a note, also those inside one breath of a reed. */
const starts = (notes: readonly Note[]): Start[] => notes.filter((n) => n.seat !== 'drone').flatMap((n) => {
  if (n.make.does !== 'blow') return [{ at: n.at, seat: n.seat, note: n.make.does === 'pluck' ? n.make.f : n.note }];
  let at = n.at;
  return n.make.notes.map((b) => { const s = { at, seat: n.seat, note: b.f }; at += b.seconds; return s; });
}).sort((a, b) => a.at - b.at);
const table = (set: number): ((t: number) => Mood) => { const mood: Mood = { seats: seated(set), how: 'table' }; return () => mood; };
const hour = play(3600, table(127));
const firsts = (notes: readonly Note[], from: number, to: number) => PARTS.map((_, i) => notes.find((n) => n.seat === i && n.beat >= from && n.beat < to)?.beat ?? null);
/** Moments in which more than three notes begin within a second, and hands have no part in it. */
const crowds = (notes: readonly Note[]) => { const s = starts(notes); return s.filter((x, i) => s[i + 3] !== undefined && s[i + 3]!.at - x.at < 0.9).length; };

describe('an hour with everybody at the table', () => {
  it('has music for 15 to 30 minutes, and every silence is longer than the music before it', () => {
    const v = hour.visits.map(([from, to]) => [from * BEAT, Math.min(3600, to * BEAT)] as const), music = v.reduce((sum, [a, b]) => sum + b - a, 0) / 60;
    expect(music).toBeGreaterThan(15);
    expect(music).toBeLessThan(30);
    const rests = v.slice(1).map(([from], i) => from - v[i]![1]);
    rests.forEach((r, i) => expect(r).toBeGreaterThan(v[i]![1] - v[i]![0]));
    for (const a of rests) expect(rests.filter((b) => Math.abs(a - b) < 5)).toHaveLength(1);
    // Nothing sounds in between, the drone neither.
    for (const n of hour.notes) expect(v.some(([a, b]) => n.at > a - 1 && n.at < b + 1)).toBe(true);
  });
  it('never has more than three beginnings in a second', () => {
    const s = starts(hour.notes);
    const crowded = s.filter((x, i) => s[i + 3] !== undefined && s[i + 3]!.at - x.at < 0.94);
    expect(crowded).toEqual([]);
  });
  it('no part doubles another: fewer than one beginning in three falls together', () => {
    const s = starts(hour.notes), by = PARTS.map((_, i) => s.filter((x) => x.seat === i).map((x) => x.at));
    for (const a of by) for (const b of by) if (a !== b) expect(a.filter((x) => b.some((y) => Math.abs(x - y) < 0.04)).length / a.length).toBeLessThan(1 / 3);
  });
});
describe('when the music returns', () => {
  const nine = ['a', 'b', 'c'].flatMap((key) => [127, 0b1101101, 0b1011110].map((set) => ({ key, set, ...play(3600, table(set), key, 0, PAGE) })));
  it('everybody enters in the order of the seats, and nobody late, because a gap would say that the stool is empty', () => {
    for (const { set, notes, visits } of nine) for (const [from, to] of visits.slice(0, -1)) {
      const all = firsts(notes, from, to);
      all.forEach((b, i) => { if ((set >> i) & 1) { expect(b).not.toBeNull(); expect(b! - from - 8 - 7 * i).toBeGreaterThan(-0.01); expect(b! - from - 8 - 7 * i).toBeLessThan(2); } else expect(b).toBeNull(); });
    }
  });
  it('and still never more than three notes begin in a second', () => { for (const { notes } of nine) expect(crowds(notes)).toBe(0); });
  it('the drone is the last that is heard', () => {
    for (const { notes, visits } of nine) for (const [from, to] of visits.slice(0, -1)) {
      const mine = notes.filter((n) => n.beat >= from && n.beat < to + 40), drone = Math.max(...mine.filter((n) => n.seat === 'drone').map((n) => n.at + (n.make.does === 'blow' ? n.make.notes[0]!.seconds : 0)));
      expect(Math.max(...mine.filter((n) => n.seat !== 'drone').map((n) => n.at))).toBeLessThan(drone);
    }
  });
});

/** The greatest share of a minute that comes back somewhere else in the hour. */
function comesBack(notes: readonly Note[]): number {
  const s = starts(notes);
  let most = 0;
  for (let i = 0; i < s.length; i++) {
    const own: Start[] = [];
    for (let k = i; k < s.length && s[k]!.at < s[i]!.at + 60; k++) own.push(s[k]!);
    if (own.length < 6 || own.at(-1)!.at < s[i]!.at + 40) continue;
    for (let j = i + 1; j < s.length; j++) {
      if (s[j]!.seat !== s[i]!.seat || s[j]!.note !== s[i]!.note) continue;
      const by = s[j]!.at - s[i]!.at;
      let same = 0, at = j, missed = 0;
      for (const n of own) {
        while (at > 0 && s[at - 1]!.at >= n.at + by - 0.06) at--;
        while (at < s.length && s[at]!.at < n.at + by - 0.06) at++;
        let found = false;
        for (let k = at; k < s.length && s[k]!.at <= n.at + by + 0.06; k++) if (s[k]!.seat === n.seat && s[k]!.note === n.note) found = true;
        if (found) same++; else if (++missed > own.length * (1 - most)) break;
      }
      most = Math.max(most, same / own.length);
    }
  }
  return most;
}
it.each([127, 0b0011101, 0b0000110, ...PARTS.map((_, i) => 1 << i)].map((s) => [name(s), s] as const))('no minute comes back within an hour: %s', (_, set) => {
  expect(comesBack(set === 127 ? hour.notes : play(3600, table(set)).notes)).toBeLessThanOrEqual(0.9);
});

describe('whoever sits there', () => {
  it('all 127 tables play, and none falls silent for long while the drone sounds', () => {
    for (const set of ALL_SETS) {
      const { notes, visits } = play(700, table(set)), [from, to] = visits[0]!, s = starts(notes).filter((x) => x.at < (to - 60) * BEAT);
      expect(s.length, name(set)).toBeGreaterThan(8);
      // From the moment when the last of them has come in.
      const all = from + 8 + 7 * 7, gaps = s.map((x, i) => (s[i + 1]?.at ?? x.at) - x.at).filter((_, i) => s[i]!.at > all * BEAT);
      expect(Math.max(...gaps), name(set)).toBeLessThan(set === 1 << 4 ? 62 : 42);
      expect(new Set(s.map((x) => x.seat))).toEqual(new Set(seated(set).flatMap((w, i) => (w ? [i] : []))));
    }
  });
  it('an empty stool is a gap of two entries', () => {
    const { notes, visits } = play(200, table(0b1110111)), from = visits[0]![0], first = (i: number) => notes.find((n) => n.seat === i)!.beat - from;
    expect(notes.some((n) => n.seat === 3)).toBe(false);
    expect(first(4) - first(2)).toBeGreaterThanOrEqual(13);
  });
  it('a part stops at the end of its repeat when somebody goes, and the others play on', () => {
    for (let gone = 0; gone < 7; gone++) {
      const when = 140, { notes } = play(230, (t) => ({ seats: t < when ? seated(127) : seated(127 & ~(1 << gone)), how: 'table' }));
      const after = notes.filter((n) => n.seat === gone && n.at > when);
      // The top string answers itself once in its long repeat.
      expect(Math.max(when, ...after.map((n) => n.at)) - when).toBeLessThan((PARTS[gone]!.every > 40 ? ANSWERS + 7 : PARTS[gone]!.every) * BEAT + 1);
      expect(new Set(notes.filter((n) => n.at > when + 30).map((n) => n.seat)).size).toBeGreaterThan(5);
    }
  });
  it('somebody new comes in within a few beats, with notes of their own', () => {
    for (let i = 0; i < 7; i++) {
      const when = 150, { notes } = play(200, (t) => ({ seats: seated(127).map((w, k) => (k === i ? (t < when ? null : 'p:new') : w)), how: 'table' }));
      expect(notes.filter((n) => n.seat === i)[0]!.at).toBeGreaterThan(when - 1);
      expect(notes.filter((n) => n.seat === i)[0]!.at).toBeLessThan(when + 6);
    }
  });
  it('and on the beat that everybody shares, in a later visit too', () => {
    for (let i = 0; i < 7; i++) {
      const [from] = play(1500, table(127), `late${i}`).visits[1]!, when = (from + 80.3) * BEAT;
      const { notes } = play(when + 60, (t) => ({ seats: seated(127).map((w, k) => (k === i ? (t < when ? null : 'p:new') : w)), how: 'table' }), `late${i}`, 0, PAGE);
      const theirs = notes.filter((n) => n.seat === i && n.beat > from);
      expect(theirs.length).toBeGreaterThan(0);
      for (const n of theirs) expect(Math.abs(((n.beat - from) * 2) - Math.round((n.beat - from) * 2))).toBeLessThan(1e-6);
    }
  });
  it('silence ends soon after somebody has come, and not before a minute after somebody has gone or the music has ended', () => {
    const p = piece('wake', { root: 110, scale: 0 }), mood: Mood = { seats: seated(127), how: 'table' };
    let b = 0;
    const go = (to: number) => { while (b < to) p.until(++b, mood); };
    go(p.visit()[1] + 100);
    p.wake('coming');
    expect(p.visit()[0]).toBe(b + 6);
    p.wake('going');
    expect(p.visit()[0]).toBe(b + 60);
    // Nor if somebody else takes the empty stool at once.
    go(b + 5);
    p.wake('coming');
    expect(p.visit()[0]).toBe(b + 55);
    go(p.visit()[1] + 10);
    const end = b;
    p.wake('coming');
    expect(p.visit()[0]).toBeGreaterThan(end + 40);
    expect(p.visit()[0]).toBeLessThan(end + 60);
  });
});

describe('what the moment asks', () => {
  it('a talk has the drone, one hand on the drum, and those who are there', () => {
    const { notes } = play(300, () => ({ seats: seated(127), how: 'talk', here: ['p:oddoc', 'p:somebody'] }));
    expect(new Set(notes.map((n) => n.seat))).toEqual(new Set(['drone', 'nobody', 2]));
  });
  it('the hand on the drum covers no part, and leaves a full second alone', () => {
    for (const key of ['a', 'b', 'c', 'd']) for (const here of [SEVEN, [SEVEN[1]!, SEVEN[3]!], [SEVEN[0]!, SEVEN[2]!, SEVEN[3]!]]) {
      const { notes } = play(600, () => ({ seats: seated(127), how: 'talk', here }), key, 0, PAGE), strokes = notes.filter((n) => n.seat === 'nobody'), drum = notes.filter((n) => n.seat === 1);
      expect(strokes.length).toBeGreaterThan(12);
      expect(strokes.filter((s) => drum.some((d) => Math.abs(d.at - s.at) < 0.05)).length / strokes.length).toBeLessThan(0.05);
      expect(crowds(notes)).toBe(0);
    }
  });
  it('a run is at half strength from its first beat to its last, and somebody plays, whoever is there', () => {
    const run = (set: number) => play(400, (t) => ({ seats: seated(set), how: t < 130 ? 'table' : 'run' }), 'run', 0, PAGE).notes;
    const seven = run(127).filter((n) => n.at > 150 && n.seat === 0).map((n) => n.gain);
    expect(Math.max(...seven) / Math.min(...seven)).toBeLessThan(1.02);
    const drone = run(127).filter((n) => n.seat === 'drone');
    expect(drone.at(-1)!.gain / drone[0]!.gain).toBeCloseTo(0.5, 2);
    expect(new Set(run(0b0100010).filter((n) => n.at > 150).map((n) => n.seat))).toEqual(new Set(['drone', 1]));
  });
  it('while time runs one part plays, more softly', () => {
    const run = play(300, () => ({ seats: seated(0b1111010), how: 'run' })).notes, quiet = run.filter((n) => n.seat !== 'drone');
    expect(new Set(run.map((n) => n.seat))).toEqual(new Set(['drone', 3]));
    const full = play(300, table(0b0001000)).notes.filter((n) => n.seat === 3);
    expect(quiet[0]!.gain).toBeLessThan(full[0]!.gain * 0.6);
  });
  it('in winter every part rests every second time', () => {
    const count = (winter: boolean) => starts(play(420, () => ({ seats: seated(127), how: 'table', winter })).notes).length;
    expect(count(true)).toBeLessThan(count(false) * 0.8);
  });
  it('a vigil begins at once and does not end', () => {
    const { notes } = play(1500, () => ({ seats: seated(127), how: 'vigil' })), s = notes.map((n) => n.at);
    expect(s[0]).toBeLessThan(4);
    expect(Math.max(...s.map((x, i) => (s[i + 1] ?? x) - x))).toBeLessThan(12);
    expect(s.at(-1)).toBeGreaterThan(1480);
  });
  it('a vigil begins also after a long stillness, as at the end of every reign', () => {
    for (const quiet of [3, 12, 60, 300]) for (const key of ['a', 'b', 'c']) {
      const { notes } = play(200 + quiet, (t) => ({ seats: seated(127), how: t < 60 ? 'table' : t < 60 + quiet ? 'still' : 'vigil' }), key, 0, PAGE), s = notes.filter((n) => n.at > 60 + quiet).map((n) => n.at);
      expect(s[0]).toBeLessThan(60 + quiet + 14);
      expect(new Set(notes.filter((n) => n.at > 60 + quiet).map((n) => n.seat)).size).toBeGreaterThan(6);
    }
  });
  it('stillness comes within seconds and stays', () => {
    for (let begins = 100; begins < 180; begins += 7) {
      const { notes } = play(400, (t) => ({ seats: seated(127), how: t < begins ? 'table' : 'still' }), 'still', 0, PAGE);
      expect(notes.some((n) => n.at > begins - 10)).toBe(true);
      expect(notes.at(-1)!.at).toBeLessThan(begins + 14);
    }
  });
});

describe('phrases', () => {
  const long = [0, 1, 2].map((scale) => play(3600, table(127), `phrases${scale}`, scale).notes);
  const phrases = (notes: readonly Note[], seat: number) => [...Map.groupBy(notes.filter((n) => n.seat === seat), (n) => n.phrase).values()].map((p) => p.sort((a, b) => a.beat - b.beat));
  it('have at most seven notes, and end on the root or the fifth', () => {
    for (const notes of long) for (const seat of [0, 3, 6]) for (const p of phrases(notes, seat)) {
      expect(p.length).toBeLessThanOrEqual(7);
      expect(isHome(p.at(-1)!.note)).toBe(true);
    }
  });
  it('have at least three notes, but for a few, and then a rest as long as themselves', () => {
    let short = 0, hasty = 0, all = 0;
    for (const notes of long) PARTS.forEach((_, seat) => {
      const ps = phrases(notes, seat).map((p) => { const { make } = p[0]!; return make.does === 'blow' ? { from: p[0]!.beat, to: p[0]!.beat + make.notes.reduce((s, n) => s + n.seconds, 0) / BEAT, n: make.notes.length } : { from: p[0]!.beat, to: p.at(-1)!.beat, n: p.length }; });
      all += ps.length;
      short += ps.filter((p) => p.n < 3).length;
      hasty += ps.filter((p, i) => ps[i + 1] !== undefined && ps[i + 1]!.from - p.to < p.to - p.from - 0.51).length;
    });
    expect(short / all).toBeLessThan(0.02);
    expect(hasty / all).toBeLessThan(0.02);
  });
  it('go by steps, four times in five', () => {
    const moves = long.flatMap((notes) => [0, 3, 6].flatMap((seat) => phrases(notes, seat).flatMap((p) => p.slice(1).map((n, i) => Math.abs(n.note - p[i]!.note)))));
    expect(Math.max(...moves)).toBeLessThanOrEqual(3);
    expect(moves.filter((m) => m <= 1).length / moves.length).toBeGreaterThan(0.8);
  });
  it('reeds end at home, and never hold the sour pair of a scale', () => {
    long.forEach((notes, scale) => {
      for (const n of notes) if (n.make.does === 'blow' && n.seat !== 'drone') {
        const steps = n.make.notes.map((b) => { const r = b.f / 110, o = r / 2 ** Math.floor(Math.log2(r) + 1e-9); return SCALES[scale]!.findIndex((x) => Math.abs(x - o) < 1e-6); });
        expect([0, 3]).toContain(steps.at(-1));
        if (scale > 0) expect(steps).not.toContain(4);
      }
    });
  });
  it('are followed by a rest at least as long', () => {
    for (const p of PARTS) for (const f of p.forms) {
      const lasts = f.at.at(-1)! - f.at[0]! + (f.held ?? 0);
      expect((p.every > 40 ? ANSWERS : p.every) - lasts).toBeGreaterThanOrEqual(lasts);
    }
  });
});

it('a person keeps five notes for life, and few people share them', () => {
  expect(tuneOf('p:nessit')).toBe(tuneOf('p:nessit'));
  expect(TUNES.length).toBeGreaterThan(50);
  const all = Array.from({ length: 400 }, (_, i) => tuneOf(`p:${i}`).join(''));
  for (const t of new Set(all)) expect(all.filter((x) => x === t).length).toBeLessThan(36);
});
it('hands are late and early by a few hundredths of a second, each time much as the time before', () => {
  const s = sway('hand'), ms = Array.from({ length: 3000 }, (_, i) => s(i) * 30);
  expect(spread(ms)).toBeGreaterThan(6);
  expect(spread(ms)).toBeLessThan(15);
  const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
  expect(ms.slice(1).reduce((sum, x, i) => sum + (x - mean) * (ms[i]! - mean), 0) / ms.reduce((sum, x) => sum + (x - mean) ** 2, 0)).toBeGreaterThan(0.5);
});

describe('somebody who is gone', () => {
  const seats = ['p:a', null, 'p:c', 'p:d', null, 'p:f', null], look = { root: 120, scale: 0 };
  it('comes back once: alone over the drone, on another instrument, before anybody else enters', () => {
    const p = piece('return', look), first = p.until(700, { seats, how: 'table' });
    expect(first.length).toBeGreaterThan(20);
    p.remember('p:d', 3);
    const [from] = p.visit(), then = p.until(from + 160, { seats: seats.map((x) => (x === 'p:d' ? null : x)), how: 'table' }).filter((n) => n.beat >= from && typeof n.seat === 'number');
    const theirs = then.filter((n) => n.beat < from + 14);
    expect(theirs.length).toBeGreaterThan(0);
    expect(new Set(theirs.map((n) => n.phrase)).size).toBe(1);
    expect(theirs[0]!.seat).not.toBe(3);
    expect(then.filter((n) => n.phrase !== theirs[0]!.phrase).every((n) => n.beat >= from + 20)).toBe(true);
    const next = p.visit()[0] > from ? p.visit()[0] : p.visit()[1];
    expect(next).toBeGreaterThan(from);
  });
});
