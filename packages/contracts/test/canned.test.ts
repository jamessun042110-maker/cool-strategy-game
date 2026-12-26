/** Every canned view must be one that a kernel could have made. The types cannot say these things. */
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Claim, Form, Json, Ref, View } from '@holds/contracts';

const folder = new URL('../canned/', import.meta.url);
const names = readdirSync(folder).filter((n) => n.endsWith('.ts')).map((n) => n.slice(0, -3));

describe.each(names)('%s', async (name) => {
  const { view } = (await import(`../canned/${name}.ts`)) as { view: View };

  it('has a name for everything it speaks of', () => {
    const spoken = new Set<string>();
    const { scene, can, matters, begun, people, places, powers, bands, roads, door, table, vows, hem } = view;
    const behind = roads.flatMap((r) => [r.a, r.b]);
    // `fact` is what a line rests on, and `key` where it stands. Neither is spoken. Bands are spoken of only in forms.
    const parts = { scene, can, matters, begun, people, places, powers, whose: bands.map((b) => [b.whose, b.at, b.men]), behind, door, table, vows, hem };
    walk(parts as unknown as Json, (o) => {
      for (const [field, value] of Object.entries(o)) for (const x of Array.isArray(value) ? value : [value])
        if (!['fact', 'key', 'behind'].includes(field) && typeof x === 'string' && /^[a-z]:[a-z]/.test(x)) spoken.add(x);
    });
    expect([...spoken].filter((ref) => !view.names[ref as Ref])).toEqual([]);
  });

  it('offers every part of a sentence with something to put into it', () => {
    for (const f of view.can) {
      const has = (part: Form['parts'][number]) => f.parts.includes(part);
      expect(f.full !== null, `${f.verb} has a second price`).toBe(has('doNot') || has('ifThen') || has('why'));
      if (has('aim')) expect(f.aims.length, `${f.verb} aims`).toBeGreaterThan(0);
      if (has('about')) expect(f.about.length, `${f.verb} about`).toBeGreaterThan(0);
      if (has('doNot')) expect(f.nots?.length ?? 0, `${f.verb} nots`).toBeGreaterThan(0);
      if (has('ifThen')) expect(f.goals?.sign?.length ?? 0, `${f.verb} sign`).toBeGreaterThan(0);
      if (has('why')) expect(f.goals?.why?.length ?? 0, `${f.verb} why`).toBeGreaterThan(0);
      if (has('means')) expect(f.means, `${f.verb} means`).toBeDefined();
      if (f.upTo !== undefined) expect(f.upTo).toBeLessThanOrEqual(f.to.length);
    }
  });

  it('shows people where it says that they are', () => {
    const known = new Map(view.people.map((p) => [p.who.id, p]));
    const seated = new Set(view.table.flatMap((f) => (f ? [f.id] : [])));
    if (view.scene.kind === 'meeting') for (const who of view.scene.who) expect(known.has(who) || seated.has(who) || view.door.some((d) => d.who.id === who)).toBe(true);
    for (const f of view.table) if (f) expect(known.has(f.id), `${f.name} sits at the table and stands in the list of people`).toBe(true);
  });

  it('knows nothing from tomorrow, and names whoever says a thing', () => {
    const late: Claim<Json>[] = [], nameless: string[] = [];
    walk(view as unknown as Json, (o) => {
      if (typeof o.asOf === 'number' && o.asOf > view.now) late.push(o as unknown as Claim<Json>);
      if (typeof o.saidBy === 'string' && !view.names[o.saidBy as Ref]) nameless.push(o.saidBy);
    });
    expect(late).toEqual([]);
    expect(nameless).toEqual([]);
  });

  it('leaves something to do, and says why the rest cannot be done', () => {
    expect(view.scene.kind === 'end' || view.can.some((f) => !f.blocked)).toBe(true);
    for (const f of view.can) if (f.blocked) expect(f.blocked.text).not.toBe('');
  });

  it('has seven seats', () => expect(view.table).toHaveLength(7));
});

function walk(value: Json, see: (o: { [key: string]: Json }) => void): void {
  if (value === null || typeof value !== 'object') return;
  if (!Array.isArray(value)) see(value);
  for (const inner of Object.values(value)) walk(inner, see);
}
