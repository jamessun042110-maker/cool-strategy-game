import { describe, expect, it } from 'vitest';
import { motifs } from '@holds/contracts/drawn';
import { fits } from '../src/caption.ts';
import { isHeavy, scrapsOf, shown } from '../src/deeds.ts';
import { OBJECTS } from '../src/margin.ts';
import { content } from './bench.ts';

const ids = new Set(motifs.map((m) => m.id)), captions = content.lines.filter((l) => /^caption\.[^.]+\./.test(l.key));
const LONG: Record<string, string> = { a: 'X'.repeat(10), b: 'X'.repeat(10), c: 'X'.repeat(10), place: 'XXXXXXXX XXXXXXX', n: 'TWENTY-EIGHT', m: 'TWENTY-EIGHT', month: content.lines.filter((l) => /^month\.\d+$/.test(l.key)).map((l) => l.text.toUpperCase()).sort((a, b) => b.length - a.length)[0]! };

describe('what the pictures and their words are made of', () => {
  it('has a picture for every deed that can be sewn, and no picture that never comes up', () => {
    expect(shown.filter((x) => !ids.has(`hem.${x}`))).toEqual([]);
    expect([...ids].filter((x) => x.startsWith('hem.') && !shown.includes(x.slice(4)))).toEqual([]);
    expect(shown.length).toBeGreaterThanOrEqual(60);
  });
  it('has eleven captions or more for each, and always one that is true whatever happened', () => {
    for (const x of shown) {
      const all = captions.filter((l) => l.key.split('.')[1] === x);
      expect(all.length, x).toBeGreaterThanOrEqual(11);
      expect(all.some((l) => l.key === `caption.${x}.flat` && !l.when.did && l.slots.length === 0), `${x} needs a flat caption without a condition or a slot`).toBe(true);
    }
  });
  it('says plainly what was done, for every deed but the one that is nothing', () => {
    const plain = (x: string) => captions.filter((l) => l.key.startsWith(`caption.${x}.plain`));
    expect(shown.filter((x) => x !== 'nothing' && plain(x).length === 0)).toEqual([]);
    expect(shown.filter(isHeavy).length).toBe(8);
    for (const x of shown.filter(isHeavy)) expect(plain(x).length, x).toBeGreaterThanOrEqual(4);
  });
  it('has captions for pictures only, and all of them fit the longest names', () => {
    for (const l of captions) {
      const [, shows, tone] = l.key.split('.');
      expect(shown, l.key).toContain(shows);
      expect(['fond', 'flat', 'sour', 'plain'], l.key).toContain(tone);
      expect(fits(l.text.replace(/\{(\w+)\}/g, (_, slot: string) => LONG[slot] ?? 'no such slot at all')), l.text).toBe(true);
    }
    expect(new Set(captions.map((l) => l.text)).size).toBe(captions.length);
  });
  it('sews every deed on some cloth, and every thing in the margin has a picture', () => {
    for (const x of shown) expect(scrapsOf(x).length, x).toBeGreaterThan(0);
    expect(OBJECTS.filter((x) => !ids.has(`margin.${x}`))).toEqual([]);
  });
});
