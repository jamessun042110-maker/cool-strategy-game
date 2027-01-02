import { describe, expect, it } from 'vitest';
import type { FactId } from '@holds/contracts';
import { AT, chain, content, reign } from '../lab/reigns.ts';
import type { Reign } from '../lab/reigns.ts';
import { rideOut, settle, tentsOf } from '../src/index.ts';
import type { News } from '../src/index.ts';

const run = (seed: number, months: number): Reign => { const r = reign(seed); for (let i = 0; i < months; i++) r.step(); return r; };
const facts = (r: Reign): (News & { at: number; id: FactId })[] => (Object.keys(r.facts) as FactId[]).map((id) => ({ ...r.facts[id]!, id }));
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('a ruler who says nothing', () => {
  it('has a camp that still stands, feeds itself and has changed in five ways after three years, each with a person', () => {
    for (const seed of SEEDS) {
      const r = reign(seed), before = tentsOf(AT, r.s); for (let i = 0; i < 36; i++) r.step();
      expect(tentsOf(AT, r.s) * 100, `tents in world ${seed}`).toBeGreaterThan(before * 60);
      const named = facts(r).filter((f) => f.at >= 0 && f.who !== null && f.what !== 'caravan.came');
      expect(new Set(named.map((f) => `${f.what} ${f.about} ${f.word ?? ''}`)).size, `changes in world ${seed}`).toBeGreaterThanOrEqual(5);
      expect(new Set(named.map((f) => f.what)).size, `kinds of change in world ${seed}`).toBeGreaterThanOrEqual(4);
    }
  });
  it('is not in the way of anybody: every dispute is settled within two months', () => {
    for (const seed of SEEDS.slice(0, 20)) { const r = reign(seed); for (let i = 0; i < 60; i++) { r.step(); for (const d of Object.values(r.s.disputes)) expect(r.at - d.until).toBeLessThan(2 * 43200); } }
  });
});

describe('why', () => {
  it('leads in five links at most to a person, the weather, the traders or the ruler', () => {
    const roots: Record<string, number> = {};
    for (const seed of SEEDS) { const r = run(seed, 60); for (const f of facts(r)) { const links = chain(f.id, r.facts), last = r.facts[links.at(-1)!]!; roots[last.what] = (roots[last.what] ?? 0) + 1; expect(last.who !== null || ['rain.none', 'grass.full', 'winter', 'grass.refused', 'grass.elsewhere'].includes(last.what), `${f.what} ends at ${last.what}`).toBe(true); } for (const q of Object.values(r.s.quarters)) expect(q.why.length).toBeLessThanOrEqual(5); for (const t of Object.values(r.s.crafts)) expect(t.why.length).toBeLessThanOrEqual(5); }
  });
  it('is known for every quarter that is hungry', () => {
    for (const seed of SEEDS) { const r = reign(seed); for (let i = 0; i < 60; i++) { r.step(); for (const q of Object.values(r.s.quarters)) if (q.rung >= 2) expect(q.why.length, `${q.id} in world ${seed}`).toBeGreaterThan(0); } }
  });
});

describe('war', () => {
  it('is felt: in the month after the call at least two crafts make a fifth less, in nine worlds of ten', () => {
    let felt = 0;
    for (const seed of SEEDS) {
      const a = run(seed, 17), b = run(seed, 17); rideOut(AT, b.s, 250); b.army = { riders: 250, craftsmen: true }; a.step(); b.step(); a.step(); b.step();
      const made = (r: Reign): number[] => [...Object.values(r.s.crafts).map((t) => t.made.at(-1) ?? 0), r.s.camps[AT]!.store.charcoal ?? 0], x = made(a), y = made(b);
      if (x.filter((n, i) => n > 3 && y[i]! * 10 <= n * 8).length >= 2) felt++;
    }
    expect(felt).toBeGreaterThanOrEqual(54);
  });
  it('costs the herds nothing in winter and milk in summer', () => {
    const all = (r: Reign): number => Object.values(r.s.quarters).reduce((n, q) => n + q.food, 0);
    /** Days of food for each tent that two months without 250 riders cost, without what those riders would have eaten. */
    const food = (from: number): number => { const a = run(3, from), b = run(3, from); b.army = { riders: 250, craftsmen: false }; for (let i = 0; i < 2; i++) { a.step(); b.step(); } return Math.round((all(a) + 250 * 5 * 2 - all(b)) / tentsOf(AT, a.s)); };
    expect(food(10)).toBe(0); expect(food(4)).toBeGreaterThan(8); expect(food(4)).toBeLessThan(20);
  });
});

describe('the store', () => {
  it('holds whole numbers only, and never less than nothing', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const r = run(seed, 240);
      const walk = (x: unknown, path: string): void => { if (typeof x === 'number') { expect(Number.isInteger(x), path).toBe(true); if (!/since|at$|until|learners/.test(path)) expect(x, path).toBeGreaterThanOrEqual(0); } else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) walk(y, `${path}.${k}`); };
      walk(r.s, `world ${seed}`);
    }
  });
  it('comes out the same for the same world', () => { expect(JSON.stringify(run(7, 120).s)).toBe(JSON.stringify(run(7, 120).s)); });
  it('stays small: a camp after thirty years is under 20 kB', () => { expect(JSON.stringify(run(5, 360).s).length).toBeLessThan(20_000); });
});

describe('crafts', () => {
  it('whose last master is dead come back after years, and not before', () => {
    const r = run(4, 12); for (const t of Object.values(r.s.crafts)) { t.masters = 0; t.learners = []; }
    for (let i = 0; i < 60; i++) r.step(); expect(Object.values(r.s.crafts).every((t) => t.masters === 0)).toBe(true);
    for (let i = 0; i < 60; i++) r.step(); expect(Object.values(r.s.crafts).filter((t) => t.masters > 0).length).toBeGreaterThanOrEqual(5);
    expect(Object.values(r.s.crafts).every((t) => t.masters + t.learners.length > 0)).toBe(true);
  });
  it('stop without traders, and say so', () => {
    const r = run(6, 5); r.roads = false; for (let i = 0; i < 30; i++) r.step();
    const t = Object.values(r.s.crafts).find((x) => x.kind === 'smiths')!; expect(t.narrow.what).toBe('iron'); expect(t.why.map((id) => r.facts[id]!.what)).toContain('caravan.stayed');
  });
});

describe('a word of the ruler', () => {
  it('said three times in the same way settles the fourth case', () => {
    const r = reign(2); let seen = 0, gates: number[] = [];
    for (let i = 0; i < 400 && seen < 6; i++) { r.step(); for (const d of Object.values(r.s.disputes)) if (d.kind === 'grass') { seen++; gates.push(d.gate); r.rule(d, d.sides[1]!); } }
    expect(gates[0]).toBe(4); expect(gates[3]).toBe(0); void settle; void content;
  });
});
