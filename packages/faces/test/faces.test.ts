import { describe, expect, it } from 'vitest';
import type { Bearing, Face } from '@holds/contracts';
import { designs, portrait, someone } from '../src/index.ts';

const rest: Bearing = { pose: 'still', at: null, tired: 0, hands: null };
const face = (seed: number, more: Partial<Face> = {}): Face => ({ id: `p:${seed}`, name: 'Somebody', they: 'he', seed, age: 34, people: 'n:river', bearing: rest, wears: [], ...more });
const seat = { w: 170, h: 248, venue: 'hall' as const, look: null };
/** Middle of the dark of both eyes, in pixels. The pupils are the last pieces of felt. */
const pupils = (f: Face, o: Partial<Parameters<typeof portrait>[1]> = {}): number[] => portrait(f, { ...seat, ...o }).felt.filter((p) => p.name === 'pupil').map((p) => p.outline.reduce((a, [x]) => a + x, 0) / p.outline.length).sort((a, b) => a - b);

describe('faces', () => {
  it('has fourteen heads, each around a fact of its own', () => {
    expect(designs).toHaveLength(14);
    expect(new Set(designs.map((d) => d.fact)).size).toBe(14);
  });

  it('draws the same person the same way every time', () => {
    expect(portrait(face(5), seat)).toEqual(portrait(face(5), seat));
  });

  it('keeps head, skin, eyes and haircut through a life', () => {
    for (let seed = 0; seed < 28; seed++) for (const they of ['he', 'she'] as const) {
      const [young, old] = [36, 74].map((age) => someone(face(seed, { age, they })));
      expect([old!.design.id, old!.skin, old!.iris, old!.style?.id, old!.beard?.id, old!.dyes]).toEqual([young!.design.id, young!.skin, young!.iris, young!.style?.id, young!.beard?.id, young!.dyes]);
    }
  });

  it('gives no two halves of a face the same width', () => {
    for (let seed = 0; seed < 60; seed++) expect(Math.abs(someone(face(seed)).uneven.side)).toBeGreaterThanOrEqual(0.03);
  });

  it('turns pupils at least four pixels towards whoever is looked at', () => {
    for (const seed of [0, 3, 6, 9, 12]) {
      const at = (look: number): number => { const p = pupils(face(seed, { bearing: { ...rest, pose: 'looking-at', at: 'p:x' } }), { look }); return p.reduce((a, x) => a + x, 0) / p.length; };
      const ahead = pupils(face(seed)), middle = ahead.reduce((a, x) => a + x, 0) / ahead.length;
      expect(at(0.5) - middle).toBeGreaterThan(4);
      expect(middle - at(-0.5)).toBeGreaterThan(4);
    }
  });

  it('shows something of its own in each of the fifteen poses', () => {
    const poses: Bearing['pose'][] = ['still', 'leaning-in', 'eyes-shut', 'looking-at', 'amused', 'jaw-set', 'nodding-fast', 'looking-down', 'looking-at-door', 'slumped', 'laughing', 'face-in-hands', 'turned-away', 'moved-closer', 'hands-busy'];
    const seen = poses.map((pose) => JSON.stringify(portrait(face(4, { bearing: { ...rest, pose } }), { ...seat, venue: 'table', look: pose === 'looking-at' ? 0.4 : null }).felt));
    expect(new Set(seen).size).toBe(poses.length);
  });
});
