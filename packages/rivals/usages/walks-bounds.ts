/** Among this people a new ruler walks the bounds: a place they have not come to within a year of being named owes them nothing and may choose again. */
import type { Fact, Minute, PersonId, Place, PlaceId } from '@holds/contracts';

export const DAYS = 360;
/** The places the new ruler has not been to since they were named. `came` are the facts of the ruler since then, `at` is where they were named. */
export function walksBounds(places: readonly Place[], ruler: PersonId, since: Minute, at: PlaceId, facts: Iterable<Fact>): PlaceId[] {
  const seen = new Set<string>([at]);
  for (const f of facts) if (f.at >= since && f.where && (f.kind === 'came' || f.kind === 'waited') && (f.by === ruler || f.who.includes(ruler))) seen.add(f.where.split('/')[0]!);
  return places.map((p) => p.id).filter((id) => !seen.has(id));
}
