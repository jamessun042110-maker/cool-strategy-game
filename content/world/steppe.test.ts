/** What the real map promises to everybody who draws it, rides over it or begins from it. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Edge, Figure, Land, Mark, Realm, Road, Sheet } from '@holds/contracts';

const all = <T>(kind: string): T[] => JSON.parse(readFileSync(path.join(import.meta.dirname, kind, 'steppe.json'), 'utf8')) as T[];
const [sheet] = all<Sheet>('sheets'), lands = all<Land>('lands'), edges = all<Edge>('edges'), marks = all<Mark>('marks'), ways = all<Road>('ways'), realms = all<Realm>('realms'), figures = all<Figure>('figures');
const ids = lands.map((l) => l.id), { x, y, width, height } = sheet!;
const inside = ([a, b]: readonly [number, number]): boolean => a >= x && a <= x + width && b >= y && b <= y + height;
/** The edges of a land laid end to end: every end is an end of exactly two of them. */
const ends = (mine: Edge[]): string[] => mine.flatMap((e) => [e.path[0]!, e.path.at(-1)!]).map(String);

describe('the map', () => {
  it('has an edge all round every land, or up to the rim of the sheet', () => {
    const open = lands.flatMap((l) => {
      const at = ends(edges.filter((e) => e.sides.includes(l.id))), once = [...new Set(at)].filter((p) => at.filter((q) => q === p).length % 2 === 1);
      return once.length === 0 ? [] : [`${l.id}: ${once.join(' and ')}`];
    });
    expect(open).toEqual([]);
  });
  it('holds everything that is drawn on it', () => {
    for (const l of lands) expect(inside([l.x, l.y]), l.id).toBe(true);
    for (const e of [...edges, ...marks]) expect(e.path.every(inside), e.id).toBe(true);
    for (const e of edges) expect(e.path.length, e.id).toBeGreaterThan(1);
  });
  it('has its main place inside its own edge', () => {
    for (const l of lands) {
      let crossings = 0;
      for (const e of edges) if (e.sides.includes(l.id)) e.path.slice(1).forEach(([bx, by], i) => {
        const [ax, ay] = e.path[i]!;
        if (ay > l.y !== by > l.y && l.x < ((bx - ax) * (l.y - ay)) / (by - ay) + ax) crossings++;
      });
      expect(crossings % 2, l.id).toBe(1);
    }
  });
  it('has roads between lands that touch, and every land can be reached', () => {
    for (const r of ways) {
      const edge = edges.find((e) => e.id === r.over);
      expect(edge?.sides.slice().sort(), r.id).toEqual([r.a, r.b].sort());
    }
    const seen = new Set([ids[0]!]);
    for (let n = 0; n < seen.size; n++) { const at = [...seen][n]!; for (const r of ways) { if (r.a === at) seen.add(r.b); if (r.b === at) seen.add(r.a); } }
    expect(ids.filter((l) => !seen.has(l))).toEqual([]);
  });
});

describe('who holds it', () => {
  it('gives every land to one ruler at most, and no empty one to anybody', () => {
    const held = realms.flatMap((w) => w.lands.map((l) => l.at));
    expect(held.filter((l, i) => held.indexOf(l) !== i || !ids.includes(l))).toEqual([]);
    expect(held.filter((l) => lands.find((x) => x.id === l)!.people === null)).toEqual([]);
    for (const w of realms) expect(w.lands.find((l) => l.at === w.seat)?.held, w.id).toBe('own');
    expect(realms.filter((w) => w.id === 'w:you').map((w) => w.head)).toEqual([null]);
  });
  it('knows everybody it names', () => {
    for (const w of realms) {
      if (w.head) expect(figures.find((f) => f.id === w.head)).toMatchObject({ of: w.id, home: w.seat, as: 'head' });
      if (w.heir) expect(figures.map((f) => f.id)).toContain(w.heir);
      if (w.under) expect(realms.map((v) => v.id)).toContain(w.under);
    }
    for (const f of figures) { expect(ids, f.id).toContain(f.home); expect(f.born, f.id).toBeLessThan(1190); }
  });
});
