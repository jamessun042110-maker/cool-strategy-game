import { describe, expect, it } from 'vitest';
import { palette, rows, type Canvas2D, type Stitch } from '@holds/cloth';
import { turned } from '../src/border.ts';
import { cellOf, differ, holes, moved, scene, seam, SEAM, signs, wall, type CountryView, type Held, type Ruler, type World } from '../src/realm.ts';
import { contours, depth, gridOver, label } from '../src/reach.ts';
import { onCloth } from '../src/where.ts';
import { steppe } from '@holds/contracts/content';

const world = steppe as World, owner = new Map(world.realms.flatMap((r) => r.lands.map((l) => [l.at as string, r.id as string])));
const rulers: Ruler[] = world.realms.map(({ id, name }) => ({ id, big: id === 'w:you' ? 'YOU' : name.toUpperCase(), near: true }));
const start: Held[] = world.lands.map(({ id }) => ({ id, whose: owner.get(id) ?? null }));
const won = (id: string, whose: string | null): Held[] => start.map((l) => (l.id === id ? { id, whose } : l));
const view = (held: Held[], more: Partial<CountryView> = {}): CountryView => ({ size: { w: 850, h: 640 }, ground: 'alder', frame: 'first', you: 'w:you', rulers, lands: held, ...more });
const pen = { font: '', measureText: (t: string) => ({ width: t.length * 7 }) } as unknown as Canvas2D;

describe('a border on the grid', () => {
  const grid = gridOver({ left: 0, top: 0, right: 200, bottom: 200 }), at = label(grid, [[{ points: [[20, 20], [180, 20], [180, 180], [20, 180]], closed: true }]]), deep = depth(grid, (i) => at[i] === 0);
  it('knows how far each place lies from it', () => {
    expect(deep[cellOf(grid, 100, 100)]).toBeCloseTo(80, -0.5);
    expect(deep[cellOf(grid, 30, 100)]).toBeCloseTo(10, -0.5);
    expect(deep[cellOf(grid, 5, 5)]).toBe(0);
  });
  it('has two lines at the same distance all the way round', () => {
    const [ring, ...more] = contours(grid, deep, 9);
    expect(more).toHaveLength(0);
    for (const [x, y] of ring!) { const d = Math.min(x - 20, 180 - x, y - 20, 180 - y); expect(Math.abs(d - 9)).toBeLessThan(2.5); }
  });
});

describe('the country', () => {
  const whole = scene(view(start, { frame: 'all', size: { w: 1280, h: 720 } }), world, 1);
  it('shows every land of the first map, and its main place lies in it', () => {
    const wrong = whole.lands.filter((l, i) => { const [x, y] = l.at; return x > 0 && y > 0 && x < 1280 && y < 720 && whole.label[cellOf(whole.grid, x, y)] !== i; });
    expect(wrong.map((l) => l.id)).toEqual([]);
    const seen = new Set(whole.label);
    expect(whole.lands.filter((_, i) => !seen.has(i)).map((l) => l.id)).toEqual([]);
  });
  it('puts a place on the globe where its river runs', () => {
    const s = scene(view(start), world, 1), [x, y] = s.to(onCloth([109.4, 47.9]));
    expect(x).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
    expect(s.back(s.to([12, 34])).map(Math.round)).toEqual([12, 34]);
  });
  it('sews the seam of each ruler inside that ruler’s own land', () => {
    for (const [n, { id }] of whole.view.rulers.entries()) for (const t of seam(whole, id).flat()) {
      const own = [-3, 0, 3].some((u) => [-3, 0, 3].some((v) => whole.lands[whole.label[cellOf(whole.grid, t.x1 + u, t.y1 + v)]!]?.held.whose === id));
      if (!own) throw new Error(`${id} ${n} at ${t.x1}, ${t.y1}`);
    }
  });
});

describe('a border that moves', () => {
  const before = scene(view(start), world, 1), id = 'l:khorkhonag', after = scene(view(won(id, 'w:you')), world, 1, before);
  it('touches only the two who have changed', () => {
    for (const r of rulers) expect(before.of.get(r.id) === after.of.get(r.id), r.id).toBe(r.id !== 'w:you' && r.id !== 'w:jadaran');
    expect(after.grid).toBe(before.grid);
    expect(after.to([0, 0])).toEqual(before.to([0, 0]));
  });
  it('is the same picture as if it had been drawn at once', () => {
    const fresh = scene(view(won(id, 'w:you')), world, 1, scene(view(start), world, 1));
    expect(seam(after, 'w:you')).toEqual(seam(fresh, 'w:you'));
  });
  it('moves where the land was won, and nowhere else', () => {
    const part = differ(before, after)!, gone = seam(before, 'w:you').flat().filter((t) => moved(before, after, 'w:you', t));
    expect(gone.length).toBeGreaterThan(8);
    for (const t of gone) expect(t.x1 > part.left && t.x1 < part.right && t.y1 > part.top && t.y1 < part.bottom).toBe(true);
    expect(gone.length).toBeLessThan(seam(before, 'w:you').flat().length * 0.7);
    expect(differ(before, scene(view(start), world, 1, before))).toBeNull();
  });
  it('sews a seam again when its ruler becomes a neighbour, and leaves its line where it is', () => {
    const far = scene(view(start, { rulers: rulers.map((r) => (r.id === 'w:merkit' ? { ...r, near: false } : r)) }), world, 1, before), [a, b] = [before, far].map((s) => seam(s, 'w:merkit').flat());
    expect(far.grid).toBe(before.grid);
    expect(a!.length).toBeGreaterThan(20);
    expect(b!.map((t) => [t.x1, t.y1])).toEqual(a!.map((t) => [t.x1, t.y1]));
    expect(b![0]!.thread).not.toBe(a![0]!.thread);
    expect(seam(far, 'w:you')).toBe(seam(before, 'w:you'));
  });
  it('has something to dye only if a land on the page has changed hands', () => {
    expect(turned(before, after).length).toBeGreaterThan(20);
    expect(new Set(turned(before, after).map((p) => p.whose))).toEqual(new Set(['w:you']));
    const claimed = scene(view(start.map((l) => (l.id === id ? { ...l, claimedBy: 'w:you' } : l))), world, 1, before);
    expect(differ(before, claimed)).not.toBeNull();
    expect(turned(before, claimed)).toEqual([]);
  });
  it('knows where the holes of the old line lie', () => {
    expect(holes(after)).toBeNull();
    expect(holes(scene(view(won(id, 'w:you'), { was: start }), world, 1, before))).toEqual(differ(before, after));
    expect(holes(scene(view(start, { was: start }), world, 1, before))).toBeNull();
  });
  it('leaves you the sight of your home when you have lost everything', () => {
    const lost = (rs: Ruler[]): CountryView => view(start.map((l) => (l.whose === 'w:you' ? { ...l, whose: 'w:tayichiud' } : l)), { rulers: rs });
    for (const v of [lost(rulers.map((r) => ({ ...r, near: false }))), lost([]), { ...lost([]), you: 'w:nobody' }]) {
      const s = scene(v, world, 1);
      expect(Number.isFinite(s.k) && s.k > 0).toBe(true);
      expect(s.back(s.to([12, 34])).map(Math.round)).toEqual([12, 34]);
    }
  });
  it('comes through the loss of everything', () => {
    const none = scene(view(start.map((l) => (l.whose === 'w:jadaran' ? { ...l, whose: 'w:you' } : l))), world, 1, before);
    expect(none.of.has('w:jadaran')).toBe(false);
    expect(seam(none, 'w:jadaran')).toEqual([]);
  });
});

it('has the gaps of the long ditch in the same places of the country at every size', () => {
  const ends = (w: number): Map<number, number> => {
    const s = scene(view(start, { frame: 'all', size: { w, h: (w * 9) / 16 } }), world, 1), all = new Map<number, [number, number]>();
    for (const [built, n] of [[1, 1], [0.5, 0]] as const) for (const t of wall(s, 'w:jin', built)) { const at = Math.round(s.back([t.x1, t.y1])[0] / 60), had = all.get(at) ?? [0, 0]; had[n]++; all.set(at, had); }
    return new Map([...all].filter(([, [, whole]]) => whole > 80).map(([at, [part, whole]]) => [at, part / whole]));
  };
  const [small, large] = [ends(1000), ends(1600)], both = [...small].filter(([at]) => large.has(at));
  expect(both.length).toBeGreaterThan(3);
  for (const [at, share] of both) expect(Math.abs(share - large.get(at)!), `at ${at * 60}`).toBeLessThan(0.3);
});

describe('names', () => {
  it('lie in nobody else’s way, and never on a tent', () => {
    for (const size of [{ w: 690, h: 640 }, { w: 850, h: 640 }, { w: 1280, h: 720 }]) {
      const s = scene(view(start, { size, frame: size.w > 1000 ? 'all' : 'first' }), world, 1), all = signs(pen, s);
      expect(all.length).toBeGreaterThan(rulers.length / 2);
      for (const [i, a] of s.taken.entries()) for (const b of s.taken.slice(i + 1)) if (Math.abs(a.x - b.x) * 2 < a.w + b.w - 8 && Math.abs(a.y - b.y) * 2 < a.h + b.h - 8) throw new Error(JSON.stringify([size, a, b]));
    }
  });
  it('are the same when nothing has changed', () => {
    const s = scene(view(start), world, 1), key = (): string[] => signs(pen, s).map((t) => t.key);
    expect(key()).toEqual(key());
    expect(new Set(key()).size).toBe(key().length);
  });
});

it('lays the stitches of a field where they lay before when the field grows', () => {
  const box = (w: number) => [[0, 0], [w, 0], [w, 100], [0, 100]] as const, small = rows(box(100), 24, palette.sky, 'f', 'field', 1, 1, true), large = rows(box(200), 24, palette.sky, 'f', 'field', 1, 1, true);
  const at = (t: Stitch): string => [t.x1, t.y1, t.x2, t.y2, t.w].map((v) => v.toFixed(3)).join(), there = new Set(large.map(at)), inner = small.filter((t) => Math.max(t.x1, t.x2) < 80 && Math.min(t.x1, t.x2) > 20 && Math.min(t.y1, t.y2) > 10 && Math.max(t.y1, t.y2) < 90);
  expect(inner.length).toBeGreaterThan(60);
  expect(inner.filter((t) => !there.has(at(t)))).toEqual([]);
});
