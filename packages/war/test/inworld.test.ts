/** The same question as in proof.test.ts, asked in the whole game with the real Mind. The whole table is `node packages/war/lab/inworld.ts`. */
import { expect, it } from 'vitest';
import { inWorld } from '../lab/inworld.ts';

it('the smaller side wins sometimes in the whole game too, and whoever lost can say why', () => {
  const x = inWorld(160), of = (n: number, all: number): number => (100 * n) / all;
  expect(of(x.lighter, x.decided)).toBeGreaterThan(10);
  expect(of(x.lighter, x.decided)).toBeLessThan(38);
  expect(of(x.caused, x.decided)).toBeGreaterThanOrEqual(95);
  expect(Object.keys(x.reasons).length).toBeGreaterThan(5);
  expect(of(x.nobody, 160)).toBeLessThan(30);
}, 30_000);
