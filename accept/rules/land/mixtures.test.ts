/**
 * Is one mixture of ties always safe, and are realms glass or stone? (docs/plan/land-and-rivals.md, section 17.) The ruler, the rival and the
 * years are in reign.ts. Twenty-three reigns of twenty-five years in each world, so this runs only when somebody asks for a number of worlds:
 *   HOLDS_PROVE=land HOLDS_WORLDS=40 npx vitest run accept/rules/land/mixtures.test.ts
 * HOLDS_FROM moves the first seed, so that several can run beside each other.
 */
import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect } from 'vitest';
import type { Int } from '@holds/contracts';
import { long, WORLDS } from './helper.ts';
import { halved, MIXTURES, READER, realm, RECIPES, Ruler, type Reign, type Script } from './reign.ts';

const FROM = Number(process.env['HOLDS_FROM'] ?? 0), OUT = process.env['HOLDS_OUT'];
const percent = (n: Int, of: Int): number => Math.round((1000 * n) / of) / 10;
const mean = (ns: readonly number[]): number => ns.reduce((a, b) => a + b, 0) / ns.length;

describe('no recipe holds everywhere', () => {
  const worlds: { size: Int; homes: Int; by: Map<string, Reign> }[] = [];
  const best = (w: (typeof worlds)[number], of: readonly Script[]): { name: string; held: Int } => of.map((x) => ({ name: x.name, held: w.by.get(x.name)!.held15 })).sort((a, b) => b.held - a.held)[0]!;
  beforeAll(() => {
    for (let i = 0; i < WORLDS; i++) {
      const seed = 1 + (FROM + i) * 7919, first = realm(seed), homes = first.places.reduce((n, id) => n + first.s.slices.land.places[id]!.households, 0), by = new Map<string, Reign>();
      for (const script of [...MIXTURES, ...RECIPES, READER]) {
        const r = new Ruler(seed, script).live();
        by.set(script.name, r);
        if (OUT) appendFileSync(OUT, `${JSON.stringify({ ...r, homes, losses: r.losses.length, halved: halved(r, first.places.length, 10) })}\n`);
      }
      worlds.push({ size: first.places.length, homes, by });
    }
    for (const x of [...MIXTURES, ...RECIPES, READER]) console.log(x.name.padEnd(16), ...(['held15', 'held25'] as const).map((k) => percent(mean(worlds.map((w) => w.by.get(x.name)![k] / w.homes)) * 1000, 1000).toFixed(1).padStart(7)), `  road ${mean(worlds.map((w) => w.by.get(x.name)!.roadDays)).toFixed(0)} days`);
  }, 24 * 3600_000);

  long('no mixture is the best one in more than three worlds of ten', () => {
    const count = new Map<string, Int>();
    for (const w of worlds) { const b = best(w, [...MIXTURES, ...RECIPES]); count.set(b.name, (count.get(b.name) ?? 0) + 1); }
    const [name, n] = [...count].sort((a, b) => b[1] - a[1])[0]!;
    expect(percent(n, worlds.length), `${name} is best`).toBeLessThanOrEqual(30);
  });
  long('no mixture is within a tenth of the best in more than half of the worlds', () => {
    for (const x of [...MIXTURES, ...RECIPES]) {
      const near = worlds.filter((w) => w.by.get(x.name)!.held15 >= 0.9 * best(w, [...MIXTURES, ...RECIPES]).held).length;
      expect(percent(near, worlds.length), `${x.name} is as good as the best`).toBeLessThanOrEqual(50);
    }
  });
  long('whoever looks at people and changes ground does better than any fixed mixture', () => {
    const fixed = [...MIXTURES, ...RECIPES].map((x) => ({ x, all: mean(worlds.map((w) => w.by.get(x.name)!.held15 / w.homes)) })).sort((a, b) => b.all - a.all)[0]!;
    const beats = worlds.filter((w) => w.by.get(READER.name)!.held15 > w.by.get(fixed.x.name)!.held15).length;
    expect(percent(beats, worlds.length), `the reader beats ${fixed.x.name}`).toBeGreaterThanOrEqual(55);
  });
  long('between a tenth and a third of the realms lose half of their places within sixty days at some point in ten years', () => {
    const all = worlds.flatMap((w) => MIXTURES.map((x) => halved(w.by.get(x.name)!, w.size, 10)));
    const n = percent(all.filter(Boolean).length, all.length);
    expect(n).toBeGreaterThanOrEqual(10);
    expect(n).toBeLessThanOrEqual(33);
  });
});
