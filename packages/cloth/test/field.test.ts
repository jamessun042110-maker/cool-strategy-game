import { describe, expect, it } from 'vitest';
import type { FieldScene, Part, View } from '@holds/contracts';
import { view as breath } from '@holds/contracts/canned/battle-breath-four';
import { palette } from '@holds/cloth';
import { bounds, groups, layout, spots } from '../src/field.ts';

type Seen = FieldScene['see'][number];
const v = breath as View, f = v.scene as FieldScene, stances = ['straight', 'leaning', 'bunching', 'leaking', 'running', 'gone'] as const, parts = ['left', 'middle', 'right', 'reserve'] as const;
const saw = (part: Part, side: Seen['side'], stance: Seen['stance']): Seen => ({ part, side, stance, how: 'saw', asOf: v.now });
/** What War gives to somebody who stands in `mine`: that part and the one opposite as they see them, the others as a rider told it. */
const scene = (mine: Part | null, ours: Seen['stance'], theirs: Seen['stance'], more: Partial<FieldScene> = {}): FieldScene => ({
  ...f, mine, ...more,
  see: mine === 'reserve' ? parts.map((p) => saw(p, 'ours', p === 'reserve' ? 'straight' : ours)) : [
    ...parts.filter((p) => p !== mine).map((p): Seen => ({ part: p, side: 'ours', stance: ours, how: 'told', asOf: v.now - 30 })), ...(mine ? [saw(mine, 'ours', ours), saw(mine, 'theirs', theirs)] : []),
  ],
});
const sizes = [{ w: 716, h: 436 }, { w: 836, h: 616 }, { w: 836, h: 800 }, { w: 1400, h: 760 }], room = ({ w, h }: { w: number; h: number }) => ({ left: 0, top: 0, right: w, bottom: h });
const drawn = (s: FieldScene, size = sizes[1]!) => { const plan = layout(s, room(size)); return { plan, all: groups({ ...v, scene: s }, s, plan, {}) }; };

describe('a field', () => {
  it('is always sewn the same way', () => { expect(drawn(scene('middle', 'leaning', 'bunching')).all).toEqual(drawn(scene('middle', 'leaning', 'bunching')).all); });
  it('shows men only where you see them, and an outline everywhere else', () => {
    const { all } = drawn(scene('left', 'leaning', 'straight')), threads = (id: string) => new Set(all.find((x) => x.id === id)!.things.flatMap((t) => t.stitches.map((s) => s.thread)));
    for (const id of ['ours middle', 'ours right', 'ours reserve']) expect(threads(id).size, id).toBe(1);
    for (const id of ['ours left', 'theirs left']) expect(threads(id).size, id).toBeGreaterThan(20);
    for (const p of drawn(scene(null, 'leaking', 'straight')).all.filter((x) => x.id !== 'ours you')) expect(new Set(p.things.flatMap((t) => t.stitches.map((s) => s.thread))).size, p.id).toBe(1);
  });
  it('gives each stance a picture of its own, seen or told', () => {
    for (const id of ['ours middle', 'theirs middle', 'ours left']) expect(new Set(stances.map((s) => JSON.stringify(drawn(scene('middle', s, s)).all.find((x) => x.id === id)!.things.map((t) => [Math.round(t.y), t.stitches.length, t.holes?.length])))).size, id).toBe(6);
  });
  it('leaves you standing when your part has gone', () => {
    for (const s of stances) expect(drawn(scene('middle', s, 'straight')).all.find((x) => x.id === 'ours you')!.things[0]!.stitches.some((t) => t.thread === palette.saffron), s).toBe(true);
    expect(drawn(scene('middle', 'gone', 'straight')).all.find((x) => x.id === 'ours middle')!.things.some((t) => (t.holes?.length ?? 0) > 200)).toBe(true);
  });
  it('gives nobody else your bright thread', () => {
    const { all } = drawn(scene('middle', 'straight', 'straight'));
    expect(all.find((x) => x.id === 'theirs middle')!.things.flatMap((t) => t.stitches).filter((s) => s.thread === palette.saffron)).toEqual([]);
  });
  it.each(sizes)('has everybody and every name inside $w by $h', (size) => {
    for (const mine of [...parts, null]) for (const s of stances) for (const phase of ['day', 'after', 'eve'] as const) {
      const { plan, all } = drawn(scene(mine, s, s, { phase }), size), names = spots(plan, all);
      for (const p of all) for (const t of p.things) if (!t.cords) {
        const b = bounds(t), where = `${mine} ${s} ${phase} ${p.id}`;
        expect(b.left, where).toBeGreaterThan(-6); expect(b.right, where).toBeLessThan(size.w + 6); expect(b.top, where).toBeGreaterThan(0); expect(b.bottom, where).toBeLessThan(size.h + 3);
      }
      for (const n of names) { expect(n.name[1], `${mine} ${s} ${phase} ${n.part}`).toBeLessThan(size.h - 10); expect(n.name[0]).toBeGreaterThan(20); expect(n.name[0]).toBeLessThan(size.w - 20); }
      expect(new Set(names.map((n) => `${n.side} ${n.part}`)).size).toBe(names.length);
    }
  });
});
