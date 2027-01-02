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

type Three = [number, number, number];
const bent = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), straight = (t: number): number => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
const toLch = (hex: string): Three => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as Three;
  const x = bent((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = bent(0.2126 * r + 0.7152 * g + 0.0722 * b), z = bent((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, Math.hypot(500 * (x - y), 200 * (y - z)), Math.atan2(200 * (y - z), 500 * (x - y))];
};
const fromLch = ([l, c, h]: Three): string => {
  const at = (l + 16) / 116, x = straight(at + (c * Math.cos(h)) / 500) * 0.95047, y = straight(at), z = straight(at - (c * Math.sin(h)) / 200) * 1.08883;
  return `#${[3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z].map((v) => Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
};
const inks = new Map<string, string>();
/** Somebody's dye as a colour for words on birch: the same hue, strong enough not to be taken for ink, and dark enough to be read. */
export function inkOf(dye: string): string {
  const known = inks.get(dye);
  if (known) return known;
  const [l, c, h] = toLch(dye);
  let at = Math.min(l, 42), ink = fromLch([at, Math.max(c, 34), h]);
  while (at > 1 && cloth.contrast(ink, cloth.palette.birch) < 4.6) ink = fromLch([--at, Math.max(c, 34), h]);
  inks.set(dye, ink);
  return ink;
}
