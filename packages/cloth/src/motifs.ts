/** Everything in content/motifs, by its id. The map's own are `map.*`, the house marks `mark.*`. */
import type { Motif } from '@holds/contracts';
import { motifs as all } from '@holds/contracts/drawn';

export const motifs: ReadonlyMap<string, Motif> = new Map(all.map((m) => [m.id, m]));
export function motif(id: string): Motif {
  const m = motifs.get(id);
  if (!m) throw new Error(`There is no motif "${id}" in content/motifs`);
  return m;
}
/** The ten house marks. `KnownPower.mark` is one of these. */
export const marks = ['bar', 'ring', 'fork', 'two-dots', 'ladder', 'hook', 'cross-stitch', 'comb', 'arrowhead', 'split-ring'] as const;
export const markOf = (name: string): Motif => motif(`mark.${name.replace(/ /g, '-')}`);
