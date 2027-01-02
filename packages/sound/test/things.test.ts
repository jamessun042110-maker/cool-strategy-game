/** Arrivals, thread and the room. Whether keys sound like keys only an ear can say. That no two things are alike, and that all are short and equally loud, a test can. */
import { describe, expect, it } from 'vitest';
import { LOUD, type Making } from '../src/making.ts';
import { room, type Where } from '../src/room.ts';
import { cut, stitch, unpick } from '../src/thread.ts';
import { arrival, hammering, made, materialOf, THINGS, THING_NAMES, type Somebody, type Thing } from '../src/things.ts';
import { piece } from '../src/score.ts';
import { pitchOf } from '../src/tune.ts';
import { db, peak, RATE, type Samples } from '../src/tone.ts';
import { hull, loudest, middle, spectrum } from './measure.ts';
import { mix } from './mix.ts';

const PEOPLE: Somebody[] = [{ seed: 1207, they: 'she', age: 34 }, { seed: 3310, they: 'he', age: 51 }, { seed: 7743, they: 'he', age: 63 }, { seed: 88, they: 'she', age: 19 }];

describe('arrivals', () => {
  it('are twelve things of eleven materials, so seven people never have to share one', () => {
    expect(THING_NAMES).toHaveLength(12);
    expect(new Set(THING_NAMES.map(materialOf)).size).toBeGreaterThanOrEqual(9);
  });
  it.each([...THING_NAMES, null])('%s: under 1.2 seconds, neither loud nor lost, and no click', (thing) => {
    for (const who of PEOPLE) for (const key of ['one', 'two']) {
      const s = arrival(thing, who, key);
      expect(s.length / RATE).toBeLessThan(1.2);
      expect(peak(s)).toBeLessThan(0.95);
      expect(Math.abs(s[0]!)).toBeLessThan(0.02);
      expect(Math.abs(s.at(-1)!)).toBeLessThan(0.001);
      expect(loudest(s)).toBeGreaterThan(-29.5);
      expect(loudest(s)).toBeLessThan(-21);
    }
  });
  it('one person sounds much the same every time, and two things never do', () => {
    // How the strength lies in eight bands and how it comes and goes, as rows of numbers.
    const seen = THING_NAMES.map((t) => PEOPLE.map((who) => ['a', 'b'].map((key) => shape(made(t, who, key)))));
    for (const [i, own] of seen.entries()) {
      const again = Math.max(...own.map(([a, b]) => apart(a!, b!)));
      for (const [j, other] of seen.entries()) if (i !== j) {
        const nearest = Math.min(...own.map(([a], k) => apart(a!, other[k]![0]!)));
        expect(nearest, `${THING_NAMES[i]} and ${THING_NAMES[j]}`).toBeGreaterThan(again);
      }
    }
  });
  it('the latch comes last', () => {
    for (const thing of ['knock', 'whistle', 'keys'] as Thing[]) {
      const line = hull(arrival(thing, PEOPLE[0]!, 'x'), 0.02), alone = hull(made(thing, PEOPLE[0]!, 'x'), 0.02), ends = alone.findLastIndex((x) => x > Math.max(...alone) * 0.1);
      expect(Math.max(...line.slice(ends + 1))).toBeGreaterThan(Math.max(...line) * 0.04);
    }
  });
});
/** Eight bands of the spectrum and twelve moments, in dB below the strongest, 30 at most. */
function shape(s: Samples): number[] {
  const { at, wide } = spectrum(s), edges = [60, 160, 350, 700, 1200, 1900, 2900, 4500, 8000];
  const bands = edges.slice(1).map((to, i) => { let e = 0; for (let k = Math.ceil(edges[i]! / wide); k * wide < to; k++) e += at[k]! ** 2; return e; });
  const line = hull(s, 0.095).slice(0, 12).map((x) => x * x);
  return [...inDb(bands), ...inDb(line)];
}
/** All of one length, so that they can be compared. */
const long = (s: Samples): Samples => { const all = new Float32Array(Math.round(1.4 * RATE)); all.set(s.subarray(0, all.length)); return all; };
const inDb = (x: number[]): number[] => { const top = Math.max(...x); return x.map((y) => Math.max(-30, 10 * Math.log10(y / top + 1e-9))); };
const apart = (a: number[], b: number[]): number => Math.sqrt(a.reduce((sum, x, i) => sum + (x - b[i]!) ** 2, 0) / a.length);

describe('thread', () => {
  const tight = Array.from({ length: 8 }, (_, i) => stitch(true, `t${i}`)), loose = Array.from({ length: 8 }, (_, i) => stitch(false, `l${i}`));
  it('a tight stitch is louder and higher than a loose one, and no two are the same', () => {
    const mean = (x: Samples[], f: (s: Samples) => number) => x.reduce((sum, s) => sum + f(s), 0) / x.length;
    expect(mean(tight, loudest)).toBeGreaterThan(mean(loose, loudest) + 2);
    expect(mean(tight, (s) => middle(s, 0, 0.6))).toBeGreaterThan(mean(loose, (s) => middle(s, 0, 0.6)) * 1.1);
    expect(new Set([...tight, ...loose].map((s) => s.length)).size).toBeGreaterThanOrEqual(12);
    for (const s of [...tight, ...loose]) expect(s.length / RATE).toBeLessThan(0.8);
  });
  it('unpicking runs faster towards the end, as the picture does', () => {
    const line = hull(unpick('u'), 0.05), half = line.length >> 1;
    expect(Math.max(...line.slice(half - 4, half + 6))).toBeGreaterThan(Math.max(...line.slice(0, 5)));
    expect(unpick('u').length / RATE).toBeLessThan(1.4);
  });
  it('the shears are like nothing else that thread does', () => {
    const s = shape(long(cut('c')));
    for (const other of [...tight, ...loose, unpick('u')]) expect(apart(s, shape(long(other)))).toBeGreaterThan(5);
  });
  it('the hammering is low, loud and over in three seconds', () => {
    expect(hammering('h').length / RATE).toBeLessThan(3);
    expect(middle(hammering('h'), 0, 1)).toBeLessThan(600);
    expect(peak(hammering('h'))).toBeLessThan(0.98);
  });
});

describe('the room', () => {
  const [left, right] = room();
  const falls = (s: Samples, by: number): number => { let all = 0; for (const x of s) all += x * x; let e = all, i = 0; while (10 * Math.log10(e / all) > by) e -= s[i++]! ** 2; return i / RATE; };
  it('is small: a sound is gone in 0.4 to 0.8 seconds', () => {
    for (const s of [left, right]) { const t = (falls(s, -25) - falls(s, -5)) * 3; expect(t).toBeGreaterThan(0.4); expect(t).toBeLessThan(0.8); }
  });
  it('is dull: high tones go first', () => expect(middle(left, 0.15, 0.35)).toBeLessThan(middle(left, 0, 0.05)));
  it('has two sides', () => { let both = 0, l = 0, r = 0; left.forEach((x, i) => { both += x * right[i]!; l += x * x; r += right[i]! ** 2; }); expect(Math.abs(both / Math.sqrt(l * r))).toBeLessThan(0.6); });
});

/** The music lies at -31.5 LUFS. A thing may stand 8 above it at most (docs/taste/sound.md), and whatever somebody has to recognise at least 4. */
describe('as loud as it reaches the ear, room and all', () => {
  const heard = (make: Making, loud: number, where: Where, lasts = 3.4) => loudest(...mix([{ at: 0.1, make, gain: db(loud), pan: 0.28, where }], lasts));
  // A stranger has nothing but the latch, and on a road not even that.
  it.each([...THING_NAMES, 'a stranger', 'a stranger on the road'] as const)('%s, whoever brings it', (what) => {
    const thing = what in THINGS ? (what as Thing) : null, all = Array.from({ length: 8 }, (_, i) => heard({ does: 'arrival', thing, who: { seed: 5 + i * 7001, they: i % 2 ? 'she' : 'he', age: 16 + 6 * i }, latch: what !== 'a stranger on the road', key: `k${i}` }, LOUD.arrival, 'door', 1.9)).sort((a, b) => a - b);
    expect(all.at(-1)).toBeLessThan(-22.9);
    expect(all[0]).toBeGreaterThan(-27.5);
    // The middle half of all people lies within two dB.
    expect(all[5]! - all[2]!).toBeLessThan(2);
  });
  it('two notes side by side, and none jumps out or is swallowed', () => {
    for (const on of ['low', 'middle'] as const) for (const root of [110, 131, 144]) {
      const up = on === 'low' ? 0 : 5, notes = [0, 1, 2, 3, 4, 5].map((n) => heard({ does: 'pluck', on, f: pitchOf(root, 0, up + n), loud: 0.5, key: 'k' }, -16, 'table', 2.5));
      notes.slice(1).forEach((l, i) => expect(Math.abs(l - notes[i]!), `${on} ${root} ${i}`).toBeLessThan(6));
    }
  });
  it('the last stroke of the drum, wherever on the skin it falls', () => {
    const p = piece('drum', { root: 120, scale: 0 }), drums = p.until(900, { seats: [null, 'p:dorrem', null, null, null, null, null], how: 'table' }).filter((n) => n.make.does === 'drum');
    for (const phrase of [...Map.groupBy(drums, (n) => n.phrase).values()].slice(0, 6)) {
      const l = phrase.map((n) => heard(n.make, 20 * Math.log10(n.gain), 'table', 1.6));
      expect(Math.max(...l) - l.at(-1)!).toBeLessThan(6.5);
    }
  });
  it('the hammering, the shears, unpicking, and a stitch that is hardly there', () => {
    const [h, c, u, s] = [heard({ does: 'hammering', key: 'k' }, LOUD.hammering, 'door'), heard({ does: 'cut', key: 'k' }, LOUD.cut, 'table'), heard({ does: 'unpick', key: 'k' }, LOUD.unpick, 'cloth'), heard({ does: 'stitch', tight: true, key: 'k' }, LOUD.stitch, 'cloth')];
    for (const x of [h, c, u]) { expect(x).toBeLessThan(-23); expect(x).toBeGreaterThan(-28); }
    expect(s).toBeLessThan(-29);
    expect(s).toBeGreaterThan(-36);
  });
});
