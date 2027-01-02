/** How somebody weighs their ties, as docs/plan/people.md, section 12, says it. Mind's own `hold` takes its place in the game. */
import type { Because, Int, MindApi, Minute, PersonId, Reason, TieKind } from '@holds/contracts';

export interface Weights {
  /** 0 to 3 for each kind. 3 counts double, 0 counts one less. */
  tie: Record<TieKind, Int>;
  /** 2 or 3: feels an end coming, and goes before it comes. */
  first: Int;
  /** Minutes between a margin below 0 and the deed. */
  after: Minute;
}
const line = (kind: Reason['kind']): string => `because.${kind}`;

export function holdWith(weights: (who: PersonId) => Weights): MindApi['hold'] {
  return (who, to, ties, burdens, doors, leans, s) => {
    const w = weights(who), why: Reason[] = [];
    for (const t of ties) {
      const loud = w.tie[t.kind], counts = loud >= 3 ? 2 * t.firm : loud <= 0 ? t.firm - 1 : t.firm;
      if (counts > 0) why.push({ kind: 'tie', weight: counts, fact: t.rests[0] ?? null, fn: null, line: line('tie') });
    }
    const open = new Set((s.slices.mind.stances[who] ?? []).flatMap((o) => o.injuries.filter((i) => !i.repairedBy).map((i) => i.fact)));
    for (const b of burdens) why.push({ kind: open.has(b) ? 'injury' : 'burden', weight: open.has(b) ? -2 : -1, fact: b, fn: null, line: line('burden') });
    const ending = ties.find((t) => t.ending !== null);
    if (w.first >= 2 && doors.length > 0 && ending) why.push({ kind: 'season', weight: -1, fact: ending.ending, fn: null, line: line('season') });
    // Whoever is held by nothing is held by nothing, even with no complaint.
    const none = !why.some((r) => r.kind === 'tie') ? Math.min(0, -1 - why.reduce((n, r) => n + r.weight, 0) - leans.reduce((n, r) => n + (r.kind === 'presence' ? 0 : r.weight), 0)) : 0;
    if (none < 0) why.push({ kind: 'habit', weight: none, fact: null, fn: null, line: line('habit') });
    why.push(...leans);
    if (why.length === 0) why.push({ kind: 'habit', weight: 0, fact: null, fn: null, line: line('habit') });
    why.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
    return { who, to, margin: why.reduce((n, r) => n + r.weight, 0), after: w.after, ties, burdens, door: doors[0] ?? null, because: why as unknown as Because };
  };
}
