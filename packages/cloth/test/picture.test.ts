import { describe, expect, it } from 'vitest';
import type { Picture, View } from '@holds/contracts';
import { view as wave } from '@holds/contracts/canned/wave';
import { figure, letters, motif, motifs, palette, pictureSize, poses, scene, unroll, width } from '@holds/cloth';
import { behind } from '../src/back.ts';
import { lines } from '../src/picture.ts';
import { compositions } from '../src/stand-in.ts';

const hem = (wave as View).hem, looks = { head: 'short', 'cloth-a': 'rose', 'cloth-b': 'clay', skin: palette.skin[3]!, hair: palette.hair[1]! };
/** The captions of look-sound-words.md, section 7. */
const CAPTIONS = [
  'NOBODY ASKED TESKE.', 'FORTY PROMISED. ELEVEN CAME.', 'DORL GAVE BACK THIRTY SACKS OF THIRTY-FOUR.', 'THE WARDEN RODE LEFT AND THE MIDDLE RAN.', 'THE BRIDGE AT OXWAIT. THREE MEN ARE UNDER IT.',
  'THE GATE WAS SHUT ON SIXTY PEOPLE. IT FROZE.', 'TWO WOMEN HELD THE STAIR. ONE IS ME.', "THE KING'S ENVOY WAITED FROM NOON TO DARK.", 'NINE GRAVES CAME OVER AND SENT ITS TERMS.',
];

/** What came after "Plain words": first what happened, who did it and to whom, and then the remark. At most 90 letters. */
const PLAIN = [
  'THE WARDEN PROMISED KEMMU OF OXWAIT FORTY SACKS OF GRAIN AND SENT ELEVEN.', 'DORREM HELD THE GATE WITH ELEVEN MEN WHILE THE RIDERS CROSSED. NOBODY THANKED HIM.',
  'ULPET AND HARKET SWORE PEACE OVER THE FIELD. IT LASTED UNTIL THE HARVEST WAS IN THE BARN.', 'THE TOWN OF THIN ACRE LEFT THE WARDEN AFTER THE LOST BATTLE AT GREY STAIRS. SO DID I.',
];

describe('words under a picture', () => {
  it('stand in four lines of 18 at most, or of 24 if there are many, and no word is cut', () => {
    for (const text of [...CAPTIONS, ...PLAIN, ...hem.map((p) => p.caption.text)]) {
      const all = lines(text);
      expect(all.length, text).toBeLessThanOrEqual(4);
      for (const l of all) expect(l.length, text).toBeLessThanOrEqual(text.length > 66 ? 24 : 18);
      expect(all.join(' ').replace(/- (?=[A-Z0-9])/g, '-')).toBe(text.toUpperCase());
    }
    expect(lines('he gave thirty-four sacks for it')).toEqual(['HE GAVE THIRTY-', 'FOUR SACKS FOR IT']);
    expect(lines('A WORDTHATISLONGERTHANANYLINECOULDEVERBE')).toHaveLength(2);
  });
  it('are legible under every picture, however many there are', () => {
    for (const text of [...CAPTIONS, ...PLAIN]) for (const l of lines(text)) expect((22 * 384) / width(l, 22), l).toBeGreaterThan(16);
    // The last line still lies on the cloth.
    expect(pictureSize(420).h).toBeGreaterThan(392 + 3 * 33 + 6);
  });
  it('have a letter for every sign of a caption', () => {
    for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'-?&") { expect(letters(c, [0, 0], 22, 'bone').length, c).toBeGreaterThan(0); expect(width(c, 22), c).toBeGreaterThan(3); }
    expect(letters('é', [0, 0], 22, 'bone')).toHaveLength(letters('E', [0, 0], 22, 'bone', 'é').length);
  });
  it('are 22 px high and as wide as they say', () => {
    const all = letters('HELD THE STAIR', [0, 0], 22, 'bone'), ys = all.flatMap((s) => [s.y1, s.y2]), xs = all.flatMap((s) => [s.x1, s.x2]);
    expect(Math.min(...ys)).toBeGreaterThan(-24.5);
    expect(Math.max(...ys)).toBeLessThan(1.5);
    expect(Math.abs(Math.max(...xs) - width('HELD THE STAIR', 22))).toBeLessThan(5);
  });
});

describe('people in thread', () => {
  it.each(poses)('can be sewn as somebody who %s', (pose) => {
    const all = figure(pose, [100, 200], 180, looks, 'x'), other = figure(pose, [100, 200], 180, looks, 'x', { mirrored: true });
    const xs = all.flatMap((s) => [s.x1, s.x2]), ys = all.flatMap((s) => [s.y1, s.y2]);
    expect(Math.max(...ys)).toBeLessThan(212);
    expect(Math.min(...ys)).toBeGreaterThan(-6);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(230);
    expect(other).toHaveLength(all.length);
  });
  it('keep their colours apart from their pose', () => {
    const blue = figure('gives', [0, 0], 100, { ...looks, 'cloth-a': 'deep-woad' }, 'x'), red = figure('gives', [0, 0], 100, looks, 'x');
    expect(blue).toHaveLength(red.length);
    expect(blue.map((s) => s.thread)).not.toEqual(red.map((s) => s.thread));
  });
});

describe('a deed on the hem', () => {
  it.each(hem.map((p) => [p.shows, p] as const))('%s is always sewn the same way, inside its scrap', (_, p) => {
    const all = scene(p);
    expect(all).toEqual(scene(p));
    expect(all.length).toBeGreaterThan(300);
    const { w, h } = pictureSize(420);
    for (const s of all) { expect(s.x1).toBeGreaterThan(0); expect(s.x1).toBeLessThan(w); expect(s.y1).toBeLessThan(h); }
  });
  it('is only basted if she has it from hearsay', () => {
    const p = hem.find((q) => !q.loose)!;
    expect(scene({ ...p, loose: true }).length).toBeLessThan(scene(p).length * 0.6);
  });
  it('makes somebody she cannot stand a fifth smaller', () => {
    const p: Picture = { ...hem[1]!, cast: ['p:keth'], shows: 'nobody-thought-of-it' }, high = (sizes: number[]) => { const ys = scene({ ...p, sizes }).flatMap((s) => [s.y1, s.y2]); return Math.max(...ys) - Math.min(...ys); };
    expect(high([8]) / high([10])).toBeCloseTo(0.8, 1);
  });
  it('shows somebody even if nobody has thought of a picture for it, or of an end to the cast', () => {
    for (let n = 1; n <= 7; n++) expect(scene({ ...hem[0]!, shows: 'nothing-like-it', cast: Array.from({ length: n }, (_, i) => `p:${i}` as const) }).length).toBeGreaterThan(500);
    expect(scene({ ...hem[0]!, cast: [] }).length).toBeGreaterThan(300);
  });
  it('makes a child two thirds as tall as whoever stands beside it', () => {
    const tall = (how: string) => { compositions['one'] = { id: 'hem.one', strokes: [], anchors: { [`cast-1.stands${how}`]: [500, 900] } }; const ys = scene({ ...hem[0]!, cast: ['p:tam'], sizes: [10], shows: 'one' }).flatMap((s) => [s.y1, s.y2]); delete compositions['one']; return Math.max(...ys) - Math.min(...ys); };
    expect(tall('.small') / tall('')).toBeCloseTo(0.66, 1);
    expect(tall('.left.small')).toBeCloseTo(tall('.small.left'), 0);
  });
  it('knows every pose, thing and object it names', () => {
    for (const m of [...Object.values(compositions), ...[...motifs.values()].filter((x) => x.id.startsWith('hem.'))]) for (const name of Object.keys(m.anchors)) {
      const [who, what] = name.split('.') as [string, string?];
      if (what) expect(motifs.has(`${who.startsWith('put') ? 'thing' : 'body'}.${what}`), `${m.id} ${name}`).toBe(true);
    }
    for (const p of hem) if (p.margin) expect(motif(`margin.${p.margin.replace(/ /g, '-')}`)).toBeDefined();
  });
});

describe('the whole reign as one cloth', () => {
  it.each([0, 1, 2, 7, 23, 60, 63, 140])('finds room for %i pictures that no browser refuses', (many) => {
    const { w, h, px, columns, at } = unroll(many, 156), size = pictureSize(px);
    expect(at.length).toBe(many);
    expect(px).toBeGreaterThanOrEqual(300);
    if (many <= 63) expect(w * h).toBeLessThanOrEqual(16_000_000);
    expect(Math.max(w, h)).toBeLessThan(16_384);
    at.forEach(([x, y], i) => {
      expect(x + size.w).toBeLessThanOrEqual(w); expect(y + size.h).toBeLessThanOrEqual(h);
      const right = at[i + 1], under = at[i + columns];
      if (right && (i + 1) % columns !== 0) expect(right[0]).toBeGreaterThanOrEqual(x + size.w);
      if (under) expect(under[1]).toBeGreaterThanOrEqual(y + size.h);
    });
  });
});

describe('the back of the cloth', () => {
  const front = scene(hem[0]!), back = behind(front, 420, 0.95, 'x');
  it('is the other way round, stitch by stitch, and nothing leaves the cloth', () => {
    const middle = (all: readonly { x1: number; x2: number }[]) => all.reduce((sum, s) => sum + (s.x1 + s.x2) / 2, 0) / all.length;
    expect(middle(back.stitches)).toBeCloseTo(420 - middle(front), -1);
    for (const s of back.stitches) { expect(Math.min(s.x1, s.x2)).toBeGreaterThan(0); expect(Math.max(s.x1, s.x2)).toBeLessThan(420); }
  });
  it('has threads that run across and ends that were never cut, and is the same every time', () => {
    expect(back.floats.length).toBeGreaterThan(3);
    expect(back.ends.length).toBeGreaterThan(1);
    expect(behind(front, 420, 0.95, 'x')).toEqual(back);
  });
  it('of something sewn with care has neither', () => expect([behind(front, 420, 0.95, 'x', 1).floats, behind(front, 420, 0.95, 'x', 1).ends]).toEqual([[], []]));
});
