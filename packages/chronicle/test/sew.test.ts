import { beforeAll, describe, expect, it } from 'vitest';
import type { FactId, Kernel, Picture, State } from '@holds/contracts';
import { copy, PARTS, whole } from '@holds/whole';
import { make } from '../src/index.ts';
import { shown } from '../src/deeds.ts';
import { MIDWINTER, yearOf } from '../src/look.ts';
import { Reign } from '../../whole/test/play.ts';
import { content, DAY, YOU } from './bench.ts';

const YEAR = 360 * DAY;
let k: Kernel, last: Reign;
const midwinters: { s: State; hem: Picture[] }[] = [], heard = new Set<FactId>();
/** Four years of somebody who does anything that can be done, looked at after every midwinter. */
beforeAll(() => {
  k = whole(content, PARTS, { instead: { chronicle: make }, watched: true });
  last = new Reign(k, 8);
  for (let i = 0; i < 6000 && midwinters.length < 4 && !last.s.slices.chronicle.end; i++) {
    const year = yearOf(last.now);
    last.random(1, i);
    for (const h of last.s.slices.court.heard[YOU]!) heard.add(h.fact);
    if (yearOf(last.now) !== year) midwinters.push({ s: copy(last.s), hem: last.view.hem });
  }
}, 120_000);

describe('the hem of a played reign', () => {
  it('has one to six pictures for each year, and at midwinter all are finished', () => {
    expect(midwinters.length).toBeGreaterThanOrEqual(3);
    midwinters.forEach(({ hem }, i) => {
      const before = i === 0 ? 0 : midwinters[i - 1]!.hem.length;
      expect(hem.length - before).toBeGreaterThanOrEqual(1);
      expect(hem.length - before).toBeLessThanOrEqual(6);
      expect(hem.every((p) => p.finished)).toBe(true);
    });
  });
  it('keeps what was sewn as it was sewn', () => {
    const [first] = midwinters, still = midwinters.at(-1)!.hem.slice(0, first!.hem.length);
    expect(still.map((p) => [p.at, p.shows, p.caption.text, p.margin])).toEqual(first!.hem.map((p) => [p.at, p.shows, p.caption.text, p.margin]));
  });
  it('shows a known picture with a caption that names nobody by a gap', () => {
    for (const p of midwinters.at(-1)!.hem) {
      expect(shown).toContain(p.shows);
      expect(p.caption.text).toMatch(/^[A-Z][A-Z0-9 .,'?&-]+$/);
      expect(p.sizes).toHaveLength(p.cast.length);
      expect(p.caption.key).toMatch(new RegExp(`^caption\\.${p.shows}\\.`));
    }
  });
  it('sews nothing the leader has not heard, and says on the back only what really was so', () => {
    let lines = 0;
    for (const { s, hem } of midwinters) for (const p of hem) {
      if (p.caption.fact) expect(heard.has(p.caption.fact), `${p.shows} is not known to the leader`).toBe(true);
      expect(p.back.length).toBeLessThanOrEqual(3);
      for (const l of p.back) {
        const f = s.facts[l.fact as FactId]!;
        lines++;
        expect(p.behind).toContain(f.id);
        expect([l.who, l.at]).toEqual([f.by, f.at]);
        expect(['back.deed', f.because?.[0].line]).toContain(l.key);
      }
    }
    expect(lines).toBeGreaterThan(0);
  });
  it('keeps the reasons for as long as the picture hangs there, though everything else is forgotten after three years', () => {
    for (const p of midwinters.at(-1)!.hem) for (const id of p.behind) expect(last.s.facts[id], `${p.shows} has lost ${id}`).toBeDefined();
  });
  it('goes on from a copy as if it had never been saved', () => {
    const at = midwinters[0]!.s, one = new Reign(k, 8, copy(at)).random(80, 50), two = new Reign(k, 8, copy(at)).random(80, 50);
    expect(k.hash(one.s)).toBe(k.hash(two.s));
    expect(k.hash(at)).toBe(k.hash(midwinters[0]!.s));
  });
  it('is sewn by midwinter of the leader\'s first year too', () => {
    expect(midwinters[0]!.s.slices.time.now).toBeGreaterThanOrEqual(MIDWINTER);
    expect(midwinters[0]!.s.slices.time.now).toBeLessThan(MIDWINTER + YEAR);
  });
});
