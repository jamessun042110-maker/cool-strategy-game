/** The table "A note" in docs/taste/sound.md, measured on the notes themselves. Nobody here can hear, so every limit comes from a real instrument. */
import { describe, expect, it } from 'vitest';
import { drum, rim } from '../src/drum.ts';
import { blow } from '../src/reed.ts';
import { pluck, type StringName } from '../src/string.ts';
import { peak } from '../src/tone.ts';
import { air, colour, middle, partial, pitch, rings, rises } from './measure.ts';

const STRINGS: [StringName, number][] = [['low', 110], ['low', 147], ['low', 220], ['middle', 220], ['middle', 330], ['middle', 440], ['high', 440], ['high', 660], ['high', 1100]];
const REEDS: ['low' | 'high', number][] = [['low', 220], ['low', 294], ['low', 440], ['high', 392], ['high', 660], ['high', 880]];

describe('a string', () => {
  it.each(STRINGS)('%s at %i Hz begins softly, and is gone in one to four seconds', (name, f) => {
    for (const loud of [0.3, 0.6, 0.95]) {
      const s = pluck(name, f, loud, `a/${f}`);
      expect(middle(s, 0, 0.06) / f).toBeLessThan(3);
      expect(middle(s, 0, 0.06) / f).toBeGreaterThan(1.2);
      expect(rings(s, f)).toBeGreaterThan(1);
      expect(rings(s, f)).toBeLessThan(4);
      if (8 * f < 3000) expect(rings(s, 8 * f)).toBeLessThan(rings(s, f) * 0.67);
    }
  });
  it('is brighter when it is plucked hard', () => {
    for (const [name, f] of STRINGS) expect(middle(pluck(name, f, 0.95, 'b'))).toBeGreaterThan(middle(pluck(name, f, 0.25, 'b')) * 1.05);
  });
});

describe('a reed', () => {
  it.each(REEDS)('%s at %i Hz comes in slowly, bending up into the note, and is never quite still', (name, f) => {
    for (const loud of [0.3, 0.6, 0.9]) {
      const s = blow(name, [{ f, seconds: 3 }], loud, `r/${f}`), way = pitch(s, f);
      expect(rises(s)).toBeGreaterThanOrEqual(0.06);
      expect(rises(s)).toBeLessThanOrEqual(0.3);
      expect(way[1]!).toBeLessThan(-6);
      const held = way.slice(25, 125);
      expect(Math.max(...held) - Math.min(...held)).toBeGreaterThan(4);
      expect(Math.max(...held) - Math.min(...held)).toBeLessThan(16);
      expect(air(s, f, 1, 2.5)).toBeGreaterThan(-46);
      expect(air(s, f, 1, 2.5)).toBeLessThan(-30);
    }
  });
  it('is darker and has more air when it is blown softly', () => {
    for (const [name, f] of REEDS) {
      const soft = blow(name, [{ f, seconds: 3 }], 0.2, 'c'), hard = blow(name, [{ f, seconds: 3 }], 0.95, 'c');
      expect(colour(soft, f, 1, 2.5)).toBeLessThan(colour(hard, f, 1, 2.5) * 0.92);
      expect(air(soft, f, 1, 2.5)).toBeGreaterThan(air(hard, f, 1, 2.5));
    }
  });
  it('the high pipe is darker than the low one', () => expect(colour(blow('high', [{ f: 440, seconds: 3 }], 0.6, 'd'), 440, 1, 2.5)).toBeLessThan(colour(blow('low', [{ f: 440, seconds: 3 }], 0.6, 'd'), 440, 1, 2.5)));
  it('carries several notes on one breath without breaking off', () => {
    const s = blow('low', [{ f: 220, seconds: 1 }, { f: 247.5, seconds: 1 }, { f: 220, seconds: 1.4 }], 0.6, 'e');
    const second = partial(s, 247.5, 0.05, 0.1);
    expect(Math.max(...second.slice(24, 36))).toBeGreaterThan(Math.max(...second.slice(4, 16)) * 5);
  });
});

describe('the drone', () => {
  const s = blow('drone', [{ f: 110, seconds: 20 }], 0.5, 'drone');
  it('swells and sinks, and nothing in it is steady above 2,000 Hz', () => {
    const strong = (at: number) => Math.max(...partial(s, 110, 0.1, 0.2).slice(at * 10, at * 10 + 5));
    expect(strong(8)).toBeGreaterThan(strong(1) * 3);
    expect(strong(8)).toBeGreaterThan(strong(18) * 3);
    expect(20 * Math.log10(middleless(s))).toBeLessThan(-60);
  });
  it('is still there on a small speaker', () => {
    // Everything under 250 Hz taken away.
    let low = 0, high = 0;
    for (let n = 1; n < 18; n++) { const p = Math.max(...partial(s, 110 * n, 0.5, 0.3)) ** 2; if (110 * n < 250) low += p; else high += p; }
    expect(10 * Math.log10(high / (low + high))).toBeGreaterThan(-9);
  });
});
/** The strongest single tone above 2,000 Hz against the strongest of all. */
function middleless(s: Float32Array): number {
  let top = 0, all = 0;
  for (let f = 110; f < 6000; f += 55) { const p = Math.max(...partial(s, f, 1, 0.4)); all = Math.max(all, p); if (f > 2000) top = Math.max(top, p); }
  return top / all;
}

it('no two notes are alike, and one note is always the same', () => {
  const make = [(k: string) => pluck('middle', 330, 0.6, k), (k: string) => blow('low', [{ f: 220, seconds: 1 }], 0.6, k), (k: string) => drum(0.2, 0.6, k), (k: string) => rim(0.2, 0.6, k)];
  for (const m of make) {
    expect(m('one')).toEqual(m('one'));
    const a = m('one'), b = m('two');
    let off = 0, all = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) { off += (a[i]! - b[i]!) ** 2; all += a[i]! ** 2; }
    expect(off / all).toBeGreaterThan(0.01);
  }
});
it('a skin struck in the middle is deeper than at the edge, and wood is higher than skin', () => {
  expect(middle(drum(0.05, 0.6, 'a'), 0, 0.2)).toBeLessThan(middle(drum(0.9, 0.6, 'a'), 0, 0.2) * 0.75);
  expect(middle(rim(0.5, 0.6, 'a'), 0, 0.1)).toBeGreaterThan(middle(drum(0.9, 0.6, 'a'), 0, 0.1));
});
it('nothing is too loud for the page, and nothing begins or ends with a click', () => {
  for (const s of [pluck('low', 110, 1, 'x'), pluck('high', 1100, 1, 'x'), blow('low', [{ f: 220, seconds: 1 }], 1, 'x'), drum(0, 1, 'x'), rim(1, 1, 'x')]) {
    expect(peak(s)).toBeLessThan(1);
    expect(Math.abs(s[0]!)).toBeLessThan(0.02);
    expect(Math.abs(s[s.length - 1]!)).toBeLessThan(0.001);
  }
});
