import type { Content, Int } from '@holds/contracts';
import type { Animal, Beast, CityContent, CraftKind, Good, QuarterKind } from './types.ts';

/** What a family makes for itself where there are no workshops. */
const BY_HAND: readonly Good[] = ['arrows', 'armour', 'bows', 'carts', 'gear', 'lances'];
const byId = <T extends { id: string }>(xs: readonly T[]): Record<string, T> => Object.fromEntries(xs.map((x) => [x.id, x]));
const kept = new WeakMap<object, CityContent>();
/** The camp's content by its ids. Null where the country was dealt without herds. */
export function cityContent(content: Pick<Content, 'herds' | 'quarters' | 'crafts'>, tune: (id: string) => Int): CityContent | null {
  const { herds, quarters, crafts } = content;
  if (!herds?.length || !quarters?.length || !crafts?.length) return null;
  let got = kept.get(herds);
  if (!got) kept.set(herds, (got = { herds: byId<Beast>(herds) as Record<Animal, Beast>, quarters: byId<QuarterKind>(quarters), crafts: byId<CraftKind>(crafts), byHand: Object.fromEntries(BY_HAND.map((g) => [g, tune(`city.by-hand.${g}`)])) }));
  return got;
}
