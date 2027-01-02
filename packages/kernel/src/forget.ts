/** At midwinter old facts go, unless somebody still holds on to them. */
import type { FactId, Ref, State } from '@holds/contracts';
import { YEAR } from './calendar.ts';

export function forget(s: State): void {
  const kept = new Set<string>();
  const walk = (x: unknown): void => {
    if (typeof x === 'string') { if (x.startsWith('f:')) kept.add(x); return; }
    if (typeof x !== 'object' || x === null) return;
    if (Array.isArray(x)) { x.forEach(walk); return; }
    for (const key in x) {
      if (key.startsWith('f:')) kept.add(key);
      walk((x as Record<string, unknown>)[key]);
    }
  };
  walk(s.slices);
  walk(s.ext);
  // The back of the cloth goes one step further than the picture itself.
  const { pictures, theirs } = s.slices.chronicle;
  for (const p of [...pictures, ...(theirs?.pictures ?? [])]) for (const id of p.behind) s.facts[id]?.cause.forEach((x) => kept.add(x));

  const old = s.slices.time.now - 3 * YEAR;
  let gone = 0;
  for (const id in s.facts) {
    const f = s.facts[id as FactId]!;
    if (f.at >= old || kept.has(id)) continue;
    delete s.facts[id as FactId];
    gone++;
  }
  if (gone === 0) return;
  for (const ref in s.about) {
    const left = s.about[ref as Ref]!.filter((id) => s.facts[id]);
    if (left.length > 0) s.about[ref as Ref] = left; else delete s.about[ref as Ref];
  }
}
