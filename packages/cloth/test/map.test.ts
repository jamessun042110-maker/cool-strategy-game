import { describe, expect, it } from 'vitest';
import type { KnownPlace, View } from '@holds/contracts';
import { view as night } from '@holds/contracts/canned/night-map';
import { faded, marks, motif, motifs, sew, sewing } from '@holds/cloth';
import { country } from '../bench/region.ts';
import { angleOf, items, patchwork, type Item } from '../src/items.ts';
import { inside, lay } from '../src/lay.ts';
import { parts } from '../src/path.ts';
import { names } from '../src/spots.ts';

const DAY = 1440, seeds = ['a', 'b', 'c', 'd'];
const the = (v: View, id: string): Item => items(v).find((i) => i.id === id)!;
const said = (p: Partial<KnownPlace>): KnownPlace => ({ ...night.places[0]!, ...p });

describe('the lay of the land', () => {
  it.each(seeds)('keeps every patch on its own side of the halfway line, in country %s', (seed) => {
    const l = lay(country(seed)), all = [...l.patches.values()];
    for (const p of all) for (const q of all) if (p !== q) for (const e of p.edge)
      expect(Math.hypot(e[0] - p.at[0], e[1] - p.at[1])).toBeLessThan(Math.hypot(e[0] - q.at[0], e[1] - q.at[1]));
  });
  it.each(seeds)('leads the river past every town and through none it serves, in country %s', (seed) => {
    const v = country(seed), l = lay(v);
    for (const r of v.roads.filter((r) => r.kind === 'river')) for (const id of [r.a, r.b]) {
      const patch = l.patches.get(id)!;
      expect(l.rivers.flatMap((w) => w.line).filter((p) => inside(p, patch.edge) && Math.hypot(p[0] - patch.at[0], p[1] - patch.at[1]) < patch.radius * 0.6)).toEqual([]);
    }
  });
  it.each(seeds)('stands every house on the cloth of its own town, in country %s', (seed) => {
    const v = country(seed), l = lay(v), all = new Map(items(v, l).map((i) => [i.id, i]));
    for (const p of v.places) {
      const patch = l.patches.get(p.id)!, houses = all.get(`houses ${p.id}`);
      if (!houses) continue;
      const on = houses.make().stitches.filter((s) => inside([s.x1, s.y1], patch.edge)).length, many = houses.make().stitches.length;
      expect(on / many, p.id).toBeGreaterThan(p.kind === 'harbour' ? 0.6 : 0.75);
    }
  });
  it('does not move a road when another place becomes known', () => {
    const v = country('a'), few = { ...v, places: v.places.slice(0, 20) }, more = { ...v, places: v.places.slice(0, 30) };
    const lines = (of: typeof v) => new Map(lay(of).ways.map((w) => [w.id, w.line]));
    const after = lines(more);
    for (const [id, line] of lines(few)) expect(after.get(id)).toEqual(line);
  });
});

describe('how a place is sewn', () => {
  const at = { saidBy: null, asOf: night.now, how: 'saw' } as const;
  it('follows the table of the plan', () => {
    const yours = { ...at, value: 'w:you' as const }, soldiers = { ...at, value: true }, none = { ...at, value: false };
    expect(sewing(said({ whose: yours, proven: true, garrisoned: none }))).toBe('proven');
    expect(sewing(said({ whose: yours, proven: true, garrisoned: soldiers }))).toBe('proven-guarded');
    expect(sewing(said({ whose: yours, proven: false, garrisoned: soldiers }))).toBe('guarded');
    expect(sewing(said({ whose: yours, proven: false, garrisoned: none }))).toBe('said');
    expect(sewing(said({ whose: { ...at, value: null } }))).toBe('free');
    expect(sewing(said({ whose: { ...at, value: null, how: 'told' } }))).toBe('heard-of');
    expect(sewing(said({ whose: yours, households: { ...at, value: 0 } }))).toBe('burned');
  });
  it('keeps level thread for soldiers alone, and an edge of loops for what is proven', () => {
    const v = country('a'), p = v.places[3]!, patch = lay(v).patches.get(p.id)!;
    const level = (as: Parameters<typeof patchwork>[2]) => patchwork(p.id, patch, as, '', 0, '');
    const run = (as: Parameters<typeof patchwork>[2]) => { const s = level(as)[40]!; return Math.abs((Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180) / Math.PI); };
    expect(run('guarded')).toBeLessThan(16);
    expect(run('proven-guarded')).toBeLessThan(16);
    expect(run('proven')).toBeGreaterThan(28);
    expect([level('proven').some((s) => s.loop), level('guarded').some((s) => s.loop), level('said').some((s) => s.loop)]).toEqual([true, false, false]);
    expect(level('said').length).toBeLessThan(level('proven').length / 4);
    for (const q of v.places) expect([42, 66, 90]).toContain(angleOf(q.id));
  });
  it('lets old news fade at 30 and at 180 days', () => expect([0, 29, 30, 179, 180].map((d) => faded(0, d * DAY))).toEqual([0, 0, 25, 25, 60]));
});

describe('the things on the map', () => {
  it('are sewn anew only if what the leader knows of them has changed', () => {
    const v = country('b'), before = new Map(items(v).map((i) => [i.id, i.sig])), p = v.places[7]!;
    const after = items({ ...v, places: v.places.map((q) => (q === p ? { ...p, whose: { ...p.whose, value: 'w:4' as const, asOf: v.now } } : q)) });
    const changed = after.filter((i) => before.get(i.id) !== i.sig).map((i) => i.id);
    expect(changed.length).toBeGreaterThan(0);
    for (const id of changed) expect(id.endsWith(p.id)).toBe(true);
    expect(items({ ...v, now: v.now + 60 }).filter((i) => before.get(i.id) !== i.sig)).toEqual([]);
  });
  it.each(seeds)('stay in their boxes and on the cloth, in country %s', (seed) => {
    for (const item of items(country(seed))) for (const s of item.make().stitches) {
      expect(Math.min(s.x1, s.x2), item.id).toBeGreaterThanOrEqual(item.box.left);
      expect(Math.max(s.x1, s.x2), item.id).toBeLessThanOrEqual(item.box.right);
      expect(Math.min(s.y1, s.y2), item.id).toBeGreaterThanOrEqual(item.box.top);
      expect(Math.max(s.y1, s.y2), item.id).toBeLessThanOrEqual(item.box.bottom);
    }
  });
  it('put the riders of the first night across the river, where Nessit saw them', () => {
    const l = lay(night), band = items(night, l).find((i) => i.id.startsWith('band '))!, at: [number, number] = [(band.box.left + band.box.right) / 2, band.box.bottom - 12];
    expect(night.bands[0]!.at.value).toBe('l:eel-weir/far-bank');
    expect(l.rivers.some((r) => parts(r.line, at, l.patches.get('l:eel-weir')!.at))).toBe(true);
  });
  it('draw the first night only as far as Nessit has told it', () => {
    expect(items(night).filter((i) => i.held)).toHaveLength(night.places.length);
    expect(the(night, 'patch l:eel-weir').held!.whose).toBe('w:you');
    expect(the(night, 'me')).toBeDefined();
  });
});

describe('somebody cuts a town out of the cloth', () => {
  const v = country('c'), l = lay(v), id = v.roads[0]!.a, all = items(v, l, new Map(), new Set([id])), hole = all.find((i) => i.id === `cut ${id}`)!.make().gone!;
  it('and nothing of it is left: no thread, no house, no mark, not even the holes', () => {
    expect(all.filter((i) => i.held?.place === id || new RegExp(`^(houses|mark|standard) ${id}$`).test(i.id))).toEqual([]);
    for (const q of l.patches.get(id)!.edge) expect(inside(q, hole.edge)).toBe(true);
  });
  it('and of every road that led there a thread hangs over the edge, two or three stitches long', () => {
    const roads = l.ways.filter((w) => w.road.a === id || w.road.b === id).length;
    expect(roads).toBeGreaterThan(0);
    expect(hole.hanging.length).toBeGreaterThanOrEqual(roads * 2);
    expect(hole.hanging.filter((s) => inside([s.x2, s.y2], hole.edge)).length).toBeGreaterThan(hole.hanging.length * 0.8);
  });
  it('and every other place stays as it was', () => {
    const of = (list: readonly Item[]) => list.filter((i) => i.held && i.held.place !== id).map((i) => `${i.id} ${i.sig}`);
    expect(of(all)).toEqual(of(items(v, l)));
  });
});

describe('the names', () => {
  const v = country('c'), l = lay(v), things = items(v, l);
  it('have room for the date that is written behind them', () => {
    const said = v.places.map((p, i) => (i % 3 ? p.name : `${p.name} the 7th of the fifth month`)), spots = names(v, l, 1, things, said);
    const boxes = spots.map((s, i) => { const w = said[i]!.length * 8, x = s.name.x - (s.name.align === 'left' ? 0 : s.name.align === 'right' ? w : w / 2); return { left: x, right: x + w, top: s.name.y - 8, bottom: s.name.y + 8 }; });
    const crossed = boxes.filter((a, i) => boxes.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
    expect(crossed).toEqual([]);
  });
  it('stay on their side when a band goes and the needles with it, unless what still stands has come to lie there', () => {
    const stood = new Map(), first = names(v, l, 1, things, undefined, stood), later = { ...v, matters: [], bands: v.bands.slice(1) };
    const next = names(later, l, 1, items(later, l), undefined, stood), moved = first.filter((s, i) => Math.hypot(s.name.x - next[i]!.name.x, s.name.y - next[i]!.name.y) > 1);
    expect(moved.length).toBeLessThan(2);
  });
});

describe('every motif', () => {
  it.each([...motifs.values()])('$id has at most 40 strokes and can be sewn', (m) => {
    expect(m.strokes.length).toBeLessThanOrEqual(40);
    const roles = { owner: 'saffron', mark: 'bone', skin: 'clay', hair: 'clay', 'cloth-a': 'rose', 'cloth-b': 'bone' };
    const all = sew(m, { x: 0, y: 0, size: 64 }, roles, 'test');
    // A full stop is a single stitch.
    expect(all.length).toBeGreaterThan(m.id.startsWith('letter.') ? 0 : 2);
    for (const s of all) for (const n of [s.x1, s.y1, s.x2, s.y2]) expect(Math.abs(n)).toBeLessThan(38);
    for (const p of m.strokes) expect(p.path).not.toMatch(/\./);
  });
  it('has the ten house marks', () => { for (const name of marks) expect(motif(`mark.${name}`)).toBeDefined(); });
});
