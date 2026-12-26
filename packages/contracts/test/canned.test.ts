/** Every canned view must be one that a kernel could have made. The types cannot say these things. */
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Claim, Json, Ref, View } from '@holds/contracts';

const folder = new URL('../canned/', import.meta.url);
const names = readdirSync(folder).filter((n) => n.endsWith('.ts')).map((n) => n.slice(0, -3));

describe.each(names)('%s', async (name) => {
  const { view } = (await import(`../canned/${name}.ts`)) as { view: View };

  it('has a name for everything it speaks of', () => {
    const spoken = new Set<Ref>([
      ...view.can.flatMap((f): Ref[] => [f.at, ...f.to, ...f.seenBy, ...f.about]),
      ...view.matters.flatMap((m): Ref[] => [m.about, ...(m.at ? [m.at] : []), ...(m.nearest ? [m.nearest] : [])]),
      ...view.people.map((p) => p.who.id), ...view.places.map((p) => p.id), ...view.powers.map((p) => p.id), ...view.bands.map((b) => b.whose),
      ...view.roads.flatMap((r) => [r.a, r.b]),
    ]);
    expect([...spoken].filter((ref) => !view.names[ref])).toEqual([]);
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
