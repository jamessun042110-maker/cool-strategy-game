/** The translation is right when every golden call of the study gives the same result. */
import { describe, expect, it } from 'vitest';
import * as rules from '../src/shs/rules.ts';
import { T } from '../src/shs/table.ts';
import golden from './golden.json' with { type: 'json' };

/** The roll function of the study, which stood as text at the head of the golden calls. It is taken out there and stands here. */
const rollFrom = (seed: string): rules.Roll => (n, key) => {
  let h = 2166136261;
  for (const x of `${seed}|${key}`) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) % n;
};
interface Vector { call: string; args: unknown[]; result: unknown }
const vectors = golden.vectors as unknown as Vector[];
const CODE = /^[A-Z]{3}-[DCNH]{4}(-[A-Z])?$/;
function read(x: unknown): unknown {
  if (typeof x === 'string') return CODE.test(x) ? rules.parse(x) : x;
  if (typeof x !== 'object' || x === null) return x;
  if (Array.isArray(x)) return x.map(read);
  return Object.fromEntries(Object.entries(x).map(([key, value]) => [key, read(value)]));
}
const calls = rules as unknown as Record<string, (...args: unknown[]) => unknown>;
function answer(v: Vector): unknown {
  const args = v.args.map(read);
  const seed = { drawCode: 0, drawCircle: 0, drift: 3 }[v.call];
  if (seed !== undefined) args[seed] = rollFrom(args[seed] as string);
  return JSON.parse(JSON.stringify(calls[v.call]!(...args) ?? null));
}

describe('the rules of the study', () => {
  it('come with the table and the calls of the same version', () => {
    expect(T.version).toBe(golden.version);
    expect(vectors.length).toBe(6752);
  });
  for (const call of [...new Set(vectors.map((v) => v.call))]) it(`${call} gives every result`, () => {
    const wrong = vectors.filter((v) => v.call === call).filter((v) => {
      try { expect(answer(v)).toStrictEqual(v.result); return false; } catch { return true; }
    });
    expect(wrong.slice(0, 3).map((v) => ({ ...v, got: answer(v) }))).toEqual([]);
  });
});
