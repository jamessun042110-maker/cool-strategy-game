/** What led to a deed, as far back as somebody's reason. The corner of the picture shows some of it later, so the ids are kept with the picture. */
import type { Fact, FactId } from '@holds/contracts';
import { causes, type S } from './look.ts';

const DEEP = 5, MANY = 8;
/** What only moved people about, and what only passed the news on. */
const IDLE = ['set-out', 'came', 'cannot', 'wake', 'told', 'waited', 'stock.drawn', 'order.done', 'band.arrived', 'band.left', 'field.breath', 'enemy-in-sight'];
/** The deed first, then what led to it, the nearest first. A link is something somebody did for a reason, or that nobody could help. */
export function behind(f: Fact, s: S): FactId[] {
  const found: Fact[] = [f], seen = new Set<FactId>([f.id]);
  let level = [f];
  for (let deep = 0; deep < DEEP && level.length > 0 && found.length < MANY; deep++) {
    level = level.flatMap((x) => causes(x, s)).filter((x) => !seen.has(x.id) && seen.add(x.id));
    for (const x of level) if (found.length < MANY && !IDLE.includes(x.kind) && (x.because || x.act || x.kind.startsWith('sky.'))) found.push(x);
  }
  return found.map((x) => x.id);
}
