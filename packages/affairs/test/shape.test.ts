import { describe, expect, it } from 'vitest';
import { DAY } from '../src/look.ts';
import { type Coming, isKnot, type Past, shape } from '../src/shape.ts';

const past = (opens: number, closes: number, hurts: Past['hurts'] = 'place'): Past => ({ opens: opens * DAY, closes: closes * DAY, hurts });
const step = (id: string, at: number, hurts: Coming['hurts'] = 'place', fixed = false): Coming => ({ id, at: at * DAY, hurts, fixed });
const NOW = 100 * DAY;

describe('a knot', () => {
  it('is four matters in four days, two of which end in them', () => {
    expect(isKnot([past(10, 12), past(11, 13), past(12, 30), past(13, 30)], 10)).toBe(true);
    expect(isKnot([past(10, 12), past(11, 30), past(12, 30), past(13, 30)], 10)).toBe(false);
    expect(isKnot([past(10, 12), past(11, 13), past(12, 13)], 10)).toBe(false);
  });
});

describe('the one place that may move a step', () => {
  it('leaves everything alone when the year is as it should be', () => {
    expect(shape(NOW, [past(80, 82)], [step('a', 120), step('b', 140)], 10)).toBeNull();
  });
  it('pushes the last one back when eight things would be open in four days', () => {
    const open = Array.from({ length: 6 }, () => past(99, 103)), move = shape(NOW, open, [step('a', 101), step('b', 102.5)], 10);
    expect(move?.id).toBe('b');
    expect(move?.to).toBeGreaterThan(104 * DAY);
  });
  it('brings one forward when a knot nearly comes about, and prefers what is missing', () => {
    const open = [past(99, 102, 'place'), past(99, 103, 'word')], move = shape(NOW, open, [step('same', 106, 'place'), step('other', 108, 'person')], 10);
    expect(move).toEqual({ id: 'other', to: NOW + 3 * DAY });
  });
  it('does not make a second knot within sixty days', () => {
    const knot = [past(60, 61), past(60, 62), past(61, 63), past(61, 63)], open = [past(99, 102), past(99, 103)];
    expect(shape(NOW, [...knot, ...open], [step('a', 106, 'person')], 10)).toBeNull();
  });
  it('brings the next one nearer after five empty weeks', () => {
    expect(shape(NOW, [past(50, 52)], [step('a', 112)], 10)).toEqual({ id: 'a', to: 102 * DAY });
  });
  it('never moves what is fixed, never by more than it may, and never to yesterday', () => {
    for (let n = 0; n < 3000; n++) {
      // A small pattern of numbers is enough: it only has to try many crowds and many gaps.
      const r = (k: number, m: number) => (n * 7919 + k * 104729 + ((n * k) % 97) * 31) % m;
      const known = Array.from({ length: r(1, 9) }, (_, i) => past(90 + r(i + 2, 11), 100 + r(i + 5, 7)));
      const ahead = Array.from({ length: r(3, 8) }, (_, i) => step(`s${i}`, 100.1 + r(i + 11, 200) / 10, (['place', 'person', 'word', null] as const)[r(i, 4)], r(i + 17, 3) === 0));
      const move = shape(NOW, known, ahead, 10);
      if (!move) continue;
      const it = ahead.find((x) => x.id === move.id);
      expect(it?.fixed).toBe(false);
      expect(move.to).toBeGreaterThan(NOW + DAY);
      if ((it?.at ?? 0) > NOW + 2 * DAY) expect(Math.abs(move.to - (it?.at ?? 0))).toBeLessThanOrEqual(10 * DAY);
    }
  });
});
