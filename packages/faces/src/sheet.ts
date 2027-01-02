/** One portrait on a sheet of its own. Used on the page and in the worker, and the same in both. */
import { draw, felt } from '@holds/cloth';
import type { Face } from '@holds/contracts';
import { portrait, type Portrait } from './portrait.ts';
import { stool } from './things.ts';

/** `face` null is an empty stool. `ratio`: how many dots there are to a pixel. */
export interface Order { face: Face | null; o: Portrait; ratio: number }

export function sew({ face, o, ratio }: Order): OffscreenCanvas {
  const s = new OffscreenCanvas(Math.max(1, Math.round(o.w * ratio)), Math.max(1, Math.round((o.h + (o.over ?? 0)) * ratio))), g = s.getContext('2d')!;
  g.scale(ratio, ratio);
  const work = face ? portrait(face, o) : stool(o.w, o.h);
  for (const f of work.felt) felt(g, f.outline, f.colour);
  draw(g, work.stitches);
  return s;
}
