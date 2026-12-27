import type { AffairKind, Goal, Season } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { known, rowOf } from '../src/goals.ts';

const kinds: AffairKind[] = content.affairs;
const goals = (k: AffairKind): Goal[] => [...k.who, k.wish as Goal | null, ...k.ways.flatMap((w) => w.needs)].filter((g): g is Goal => g !== null);

describe('the forty kinds', () => {
  it('are forty, and each can be tried in two ways or more', () => {
    expect(kinds).toHaveLength(40);
    expect(kinds.filter((k) => k.ways.length < 2).map((k) => k.id)).toEqual([]);
  });
  it('only name goals that something in the world can make true', () => {
    expect(kinds.flatMap((k) => goals(k).filter((g) => !known(g)).map((g) => `${k.id}: ${rowOf(g)}`))).toEqual([]);
  });
  it('begin more often with a deed than with a request', () => {
    const deeds = kinds.filter((k) => !['ask', 'offer', 'see', 'swear', 'promise', 'tell', 'show'].includes((k.ways[0] as AffairKind['ways'][number]).verb));
    expect(deeds.length).toBeGreaterThanOrEqual(22);
  });
  it('wait for somebody to be busy in about half of them', () => {
    const waits = kinds.filter((k) => k.ways.some((w) => w.needs.some((g) => g.that === 'is-away' && g.what === null)));
    expect(waits.length).toBeGreaterThanOrEqual(20);
  });
  it('leave no season of the year empty and none to a single kind', () => {
    for (const s of ['spring', 'summer', 'harvest', 'winter'] satisfies Season[]) expect(kinds.filter((k) => k.season?.includes(s)).length).toBeGreaterThan(3);
  });
  it('never name another kind', () => {
    const ids = kinds.map((k) => k.id);
    for (const k of kinds) for (const other of ids) if (other !== k.id) expect(JSON.stringify({ ...k, id: '', ways: k.ways.map((w) => ({ ...w, sign: '' })) })).not.toContain(`"${other}"`);
  });
  it('have a sign for every way and a line for the door, each written down once', () => {
    const page = readFileSync(new URL('../../../content/affairs/signs.md', import.meta.url), 'utf8');
    const signs = kinds.flatMap((k) => k.ways.map((w) => w.sign));
    expect(new Set(signs).size).toBe(signs.length);
    for (const key of [...signs, ...kinds.map((k) => `door.${k.id}`)]) expect(page.split(`\`${key}\``).length - 1, key).toBe(1);
  });
});
