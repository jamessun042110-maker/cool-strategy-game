/** What led to a deed, as far back as somebody's reason. The corner of the picture shows some of it later, so the ids are kept with the picture. */
import type { Fact, FactId } from '@holds/contracts';
import { causes, polite, type S } from './look.ts';

const DEEP = 5, MANY = 12;
/** What only moved people about, and what only passed the news on. */
const IDLE = ['set-out', 'came', 'cannot', 'wake', 'told', 'waited', 'stock.drawn', 'order.done', 'band.arrived', 'band.left', 'field.breath', 'enemy-in-sight'];
/** But whoever set out to take a place meant to. */
const WAR: readonly (string | undefined)[] = ['take', 'burn', 'raid'];
const idle = (x: Fact): boolean => polite(x) || IDLE.includes(x.kind) && !(x.kind === 'set-out' && WAR.includes(x.act?.say?.aim));
/** The deed first, then what led to it, the nearest first. */
export function behind(f: Fact, s: S): FactId[] {
  const found: Fact[] = [f], seen = new Set<FactId>([f.id]);
  let level = [f];
  for (let deep = 0; deep < DEEP && level.length > 0 && found.length < MANY; deep++) {
    level = level.flatMap((x) => causes(x, s)).filter((x) => !seen.has(x.id) && seen.add(x.id));
    for (const x of level) if (found.length < MANY && !idle(x)) found.push(x);
  }
  return found.map((x) => x.id);
}
