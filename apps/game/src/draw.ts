/** What Cloth and Faces draw for the page. What a package does not have yet is a grey shape in its place, and so is whatever fails to draw. */
import type { KnownPlace } from '@holds/contracts';
import * as cloth from '@holds/cloth';
import * as faces from '@holds/faces';

export type { Camera, ClothMap, Holes, Spot } from '@holds/cloth';
export interface Size { w: number; h: number }
export const sewn = cloth;
export const drawn = faces;

/** Where a place lies while there is no cloth: on its patch, with the name below. */
export const plainSpot = (p: KnownPlace): cloth.Spot => ({ id: p.id, x: p.x, y: p.y, r: 40, name: { x: p.x, y: p.y + 52, align: 'center' } });

const threads = new Map<string, string>();
/** A thread to lay under words, as a picture that can be repeated: closed like stem stitch, each stitch leaning over the one before, or broken into single stitches. */
export function threadUnder(dye: string, how: 'closed' | 'broken'): string {
  const known = threads.get(dye + how);
  if (known) return known;
  const c = document.createElement('canvas'), g = c.getContext('2d'), closed = how === 'closed', every = closed ? 6.2 : 20, n = closed ? 10 : 1;
  c.width = Math.round(every * n * 3); c.height = 27;
  if (!g) return 'none';
  g.setTransform(3, 0, 0, 3, 0, 0);
  // One stitch more on either side, so that the end of one picture runs on in the next.
  const at = (i: number): cloth.Stitch => { const x = i * every + (closed ? 0 : 4), y = 4.6 + Math.sin(((i + n) % n) * 1.9) * 0.45; return { x1: x, y1: y + (closed ? 1.2 : 0.4), x2: x + (closed ? 9.6 : 11.5), y2: y - (closed ? 1.1 : 0.4), w: closed ? 3 : 2.8, thread: dye, shade: 45 }; };
  cloth.draw(g, closed ? Array.from({ length: n + 3 }, (_, i) => at(i - 2)) : [at(0)]);
  const url = `url(${c.toDataURL()})`;
  threads.set(dye + how, url);
  return url;
}
