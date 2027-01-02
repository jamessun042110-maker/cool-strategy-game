/** Everything in content/motifs, by its id. The map's own are `map.*`, the house marks `mark.*`. */
import type { Motif } from '@holds/contracts';
import { motifs as all } from '@holds/contracts/drawn';
import { hash } from './chance.ts';

export const motifs: ReadonlyMap<string, Motif> = new Map(all.map((m) => [m.id, m]));
export function motif(id: string): Motif {
  const m = motifs.get(id);
  if (!m) throw new Error(`There is no motif "${id}" in content/motifs`);
  return m;
}
/** The ten house marks. `KnownPower.mark` is one of these. */
export const marks = ['bar', 'ring', 'fork', 'two-dots', 'ladder', 'hook', 'stair', 'comb', 'arrowhead', 'split-ring'] as const;
/** A name nobody has drawn a mark for gets one of the ten, always the same. A map without a mark is better than no map. */
export const markOf = (name: string): Motif => motifs.get(`mark.${name.replace(/ /g, '-')}`) ?? motif(`mark.${marks[hash(name) % marks.length]!}`);
