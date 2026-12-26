import { describe, expect, it } from 'vitest';
import type { Motif } from '@holds/contracts';
import { basting, chain, draw, rows, satin, sew, stem, type Canvas2D, type Stitch } from '@holds/cloth';
import { parse, spans } from '../src/path.ts';

const square = 'M100 100H300V300H100Z', ring = `${square}M160 160H240V240H160Z`;
const ends = (all: Stitch[]) => all.flatMap((s) => [[s.x1, s.y1], [s.x2, s.y2]] as const);
const slope = (s: Stitch) => (Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180) / Math.PI;

describe('an outline', () => {
  it('is read with capital and small letters alike', () => {
    expect(parse('m10 10h20v20h-20z', 5)).toEqual(parse('M10 10H30V30H10Z', 5));
    expect(parse('M0 0L10 0M50 50L60 60', 5)).toHaveLength(2);
  });
  it('closes without a double point, and curves stay curves after a Z', () => {
    expect(parse('M0 0L10 0L10 10L0 0Z', 5)[0]!.points).toHaveLength(3);
    expect(parse('M0 0H10V10ZQ5 5 10 0', 5)[1]!.points[0]).toEqual([0, 0]);
  });
  it('makes a circle of two arcs', () => {
    const [circle] = parse('M0 50A50 50 0 0 1 100 50A50 50 0 0 1 0 50Z', 3);
    for (const [x, y] of circle!.points) expect(Math.hypot(x - 50, y - 50)).toBeCloseTo(50, 0);
  });
  it('is refused if numbers are missing', () => expect(() => parse('M0 0L10', 5)).toThrow('1 numbers'));
  it('keeps its holes', () => expect(spans(parse(ring, 5), 200)).toEqual([[100, 160], [240, 300]]));
});

describe('a stitch', () => {
  it('is always sewn the same way, and another thing otherwise', () => {
    expect(rows(square, 45, '#000000', 'a')).toEqual(rows(square, 45, '#000000', 'a'));
    expect(rows(square, 45, '#000000', 'a')).not.toEqual(rows(square, 45, '#000000', 'b'));
  });
  it.each([['rows', rows(ring, 30, '#000000', 'a')], ['field', rows(ring, 135, '#000000', 'a', 'field')], ['satin', satin(ring, 80, '#000000', 'a')]])(
    '%s stay in the outline and out of the hole', (_, all) => {
      expect(all.length).toBeGreaterThan(200);
      for (const [x, y] of ends(all)) {
        expect(Math.min(x, y)).toBeGreaterThan(97);
        expect(Math.max(x, y)).toBeLessThan(303);
        expect(Math.max(Math.abs(x - 200), Math.abs(y - 200))).toBeGreaterThan(36);
      }
    });
  it('lies level in a filling of angle 0 and upright in one of 90, so that a garrison can be read', () => {
    for (const s of rows(square, 0, '#000000', 'a', 'field')) expect(Math.abs(slope(s))).toBeLessThan(16);
    for (const s of rows(square, 90, '#000000', 'a', 'field')) expect(Math.abs(Math.abs(slope(s)) - 90)).toBeLessThan(16);
  });
  it('goes down at the corners of a line', () => {
    const all = ends(stem([[0, 0], [50, 0], [50, 50]], 2.2, '#000000', 'a'));
    for (const [x, y] of [[0, 0], [50, 0], [50, 50]] as const) expect(Math.min(...all.map((e) => Math.hypot(e[0] - x, e[1] - y)))).toBeLessThan(2.5);
  });
  it('leaves more cloth than thread between loose ones, and closes a chain', () => {
    const line = [[0, 0], [400, 0]] as const;
    expect(basting(line, '#000000', 'a').reduce((sum, s) => sum + Math.hypot(s.x2 - s.x1, s.y2 - s.y1), 0)).toBeLessThan(250);
    const loops = chain(square, '#000000', 'a');
    expect(Math.hypot(loops[0]!.x1 - loops.at(-1)!.x2, loops[0]!.y1 - loops.at(-1)!.y2)).toBeLessThan(2);
  });
});

describe('a motif', () => {
  const flag: Motif = {
    id: 'flag', anchors: { pole: [500, 900] },
    strokes: [{ path: 'M500 900V100', stitch: 'stem', thread: 'bone', angle: -1 }, { path: 'M500 100H900V400H500Z', stitch: 'rows', thread: 'owner', angle: 0 }],
  };
  it('takes the threads it is given', () => {
    const all = sew(flag, { x: 0, y: 0, size: 100 }, { owner: 'rose' }, 'k');
    expect(all.length).toBeGreaterThan(30);
    expect(() => sew(flag, { x: 0, y: 0, size: 100 }, {}, 'k')).toThrow('"owner"');
  });
  it('stands where it is put, turned and mirrored', () => {
    const right = (all: Stitch[]) => ends(all).reduce((sum, [x]) => sum + x, 0) > 0;
    expect(right(sew(flag, { x: 0, y: 0, size: 100 }, { owner: 'rose' }, 'k'))).toBe(true);
    expect(right(sew(flag, { x: 0, y: 0, size: 100, mirrored: true }, { owner: 'rose' }, 'k'))).toBe(false);
    expect(right(sew(flag, { x: 0, y: 0, size: 100, turn: 180 }, { owner: 'rose' }, 'k'))).toBe(false);
  });
  it('has far fewer stitches when somebody only says so', () => {
    const count = (loose: boolean) => sew(flag, { x: 0, y: 0, size: 100, loose }, { owner: 'rose' }, 'k').length;
    expect(count(true)).toBeLessThan(count(false) * 0.6);
  });
});

it('paints from one stitch to another, so that sewing and unpicking are the same list', () => {
  let strokes = 0;
  const g = new Proxy({}, { get: (_, name) => (name === 'getTransform' ? () => ({ a: 1, b: 0 }) : () => { if (name === 'stroke') strokes++; }), set: () => true }) as Canvas2D;
  const all = stem([[0, 0], [400, 0]], 2.2, '#000000', 'a');
  draw(g, all);
  const whole = strokes;
  strokes = 0;
  draw(g, all, 10, 20);
  expect(strokes).toBe((whole / all.length) * 10);
});
