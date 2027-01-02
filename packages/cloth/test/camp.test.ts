import { describe, expect, it } from 'vitest';
import { planned, type CampKind, type CampPlace, type CampView } from '../src/camp.ts';

const KINDS: CampKind[] = ['khan', 'felt', 'families', 'smiths', 'bows', 'stores', 'newcomers', 'horses', 'traders'];
const places = (tents: number, much: 0 | 1 | 2 | 3): CampPlace[] => KINDS.map((kind) => ({ id: kind, kind, tents: kind === 'stores' ? 0 : tents, busy: much, stock: much }));
const view = (more: Partial<CampView> = {}): CampView => ({ size: { w: 850, h: 640 }, ground: 'alder', places: places(60, 2), ...more });
const count = (v: CampView, ...ids: string[]): number => planned(v).things.filter((t) => ids.includes(t.id)).length;

describe('the camp', () => {
  it('grows with what there is, and stands empty when there is nothing', () => {
    expect(planned(view({ places: places(0, 0) })).things.map((t) => t.id).sort()).toEqual(['guard', 'guard', 'smoke', 'standard-lance', 'tent-khan']);
    expect(count(view({ places: places(60, 0) }), 'forge', 'horse', 'horse-grazing', 'mare', 'sheep', 'cart-chest')).toBe(0);
    expect(count(view({ places: places(90, 2) }), 'tent')).toBeGreaterThan(count(view({ places: places(30, 2) }), 'tent'));
    expect(count(view({ places: places(60, 3) }), 'smith')).toBe(3);
    expect(count(view({ places: places(60, 1) }), 'smith')).toBe(1);
  });
  it('gives milk from June to September, and makes felt from July to September', () => {
    const when = (...ids: string[]): number[] => Array.from({ length: 12 }, (_, i) => i + 1).filter((month) => count(view({ month }), ...ids) > 0);
    expect(when('milker', 'milk-skin')).toEqual([6, 7, 8, 9]);
    expect(when('felt-beater', 'felt-roll', 'felt-lying')).toEqual([7, 8, 9]);
    expect(when('hide-beater')).toEqual([4, 5, 6, 10]);
  });
  it('stands nearly empty in the cold, with a fire in every tent', () => {
    const people = /smith|sewer|beater|milker|archer|bowyer|scribe|old-woman|child|wrestler|rider$/, cold = planned(view({ month: 1, places: places(60, 3) })).things;
    expect(cold.filter((t) => people.test(t.id))).toEqual([]);
    expect(cold.filter((t) => t.id === 'smoke').length).toBe(cold.filter((t) => /^tent(-khan|-worn|-trader)?$/.test(t.id)).length);
  });
  it('has at most five people before your door, each a spot of their own', () => {
    for (const [waiting, seen] of [[0, 0], [1, 1], [5, 5], [40, 5], [-3, 0]] as const) {
      const p = planned(view({ waiting }));
      expect(p.things.filter((t) => t.id.startsWith('waiting')).length).toBe(seen);
      expect(p.spots.filter((s) => s.id.startsWith('waiting ')).length).toBe(seen);
    }
  });
  it('shows something strange only if somebody has a reason for it', () => {
    expect(count(view(), 'forge-cold', 'cart-no-wheels')).toBe(0);
    const p = planned(view({ places: places(60, 3), odd: [{ id: 'a', what: 'cold-fire' }, { id: 'b', what: 'no-wheels' }, { id: 'c', what: 'stranger' }] }));
    expect(p.spots.slice(-3).map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(p.things.filter((t) => t.id === 'forge').length).toBe(3);
  });
  it.each([{ w: 850, h: 640 }, { w: 690, h: 640 }, { w: 1280, h: 720 }, { w: 390, h: 300 }])('lies inside $w by $h, whatever grows', (size) => {
    for (const tents of [9, 60, 400]) for (const month of [1, 8]) {
      const { spots, things, left, top, k } = planned(view({ size, month, places: places(tents, 3), waiting: 5 }));
      for (const s of spots) {
        expect(s.x >= -1 && s.x + s.w <= size.w + 1 && s.y + s.h <= size.h + 1, `${s.id} ${JSON.stringify(s)}`).toBe(true);
        expect(s.label[1]).toBeGreaterThan(top + 100 * k);
      }
      for (const t of things) for (const q of t.make()) if (q.x1 * k + left < -4 || q.x1 * k + left > size.w + 4 || q.y1 * k + top > size.h + 4) throw new Error(`${t.id} ${q.x1} ${q.y1}`);
    }
  });
  it('takes any number as the nearest of its four', () => {
    for (const [odd, like] of [[4, 3], [-1, 0], [1.4, 1], [Number.NaN, 2]] as const) for (const month of [1, 8]) expect(planned(view({ month, places: places(60, odd as 0) })).things.map((t) => t.id)).toEqual(planned(view({ month, places: places(60, like) })).things.map((t) => t.id));
  });
  it('keeps the tents of a great khan out of everybody else’s place', () => {
    for (const tents of [104, 160, 400]) {
      const { things, spots } = planned(view({ places: [{ id: 'khan', kind: 'khan', tents }, ...places(0, 0).slice(1)] })), feet = things.filter((t) => t.id === 'tent').map((t) => t.shadow![0]);
      expect(feet.length).toBeGreaterThan(11);
      expect(feet.filter(([x, y]) => spots.some((s) => s.id !== 'khan' && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h))).toEqual([]);
    }
  });
  it('lets a finger find every horse, sheep and herder', () => {
    for (const much of [1, 2, 3] as const) for (const month of [1, 8]) {
      const { things, spots: [s] } = planned(view({ month, places: [{ id: 'horses', kind: 'horses', tents: 30, busy: much, stock: much }] }));
      for (const t of things) { if (!t.shadow || /carrier/.test(t.id)) continue; const [x, y] = t.shadow[0]; expect(x > s!.x && x < s!.x + s!.w && y > s!.y && y < s!.y + s!.h, `${t.id} ${x} ${y}`).toBe(true); }
    }
  });
  it('is always the same camp', () => expect(planned(view()).things.map((t) => [t.id, t.y])).toEqual(planned(view()).things.map((t) => [t.id, t.y])));
});
