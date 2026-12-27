/** "Who are you looking at?" One running stitch from the eyes of whoever looks, over the heads between, and a needle that points at the one looked at. */
import { basting, draw, palette, shade, type Stitch } from '@holds/cloth';
import type { XY } from './sew.ts';

/** `from` and `to`: where the middle of the two pictures is, `h`: how high the pictures are, in CSS pixels. The thread needs no more room than they have.
 * Eight judges read a plain thread as "these two are a pair", so it has a knot where it begins and a needle where it arrives. */
export function glance(from: number, to: number, h: number, key: string): Stitch[] {
  const side = Math.sign(to - from) || 1, k = h / 248, high = -8 * k, tip: XY = [to - side * 6 * k, 22 * k];
  // It begins beside the face, in front of the eyes, and comes down on the other head from above.
  const a: XY = [from + side * 74 * k, 86 * k], b: XY = [a[0] + side * 22 * k, high], c: XY = [tip[0] - side * 44 * k, high];
  const at = (t: number): XY => { const u = 1 - t; return [0, 1].map((i) => u ** 3 * a[i]! + 3 * u * u * t * b[i]! + 3 * u * t * t * c[i]! + t ** 3 * tip[i]!) as XY; };
  const long = Math.hypot(tip[0] - c[0], tip[1] - c[1]) || 1, way: XY = [(tip[0] - c[0]) / long, (tip[1] - c[1]) / long], on = (d: number): XY => [tip[0] - way[0] * d, tip[1] - way[1] * d];
  // The thread ends in the eye of the needle, 23 pixels before its point.
  let end = 1;
  while (end > 0.5 && Math.hypot(at(end)[0] - tip[0], at(end)[1] - tip[1]) < 23) end -= 0.01;
  const steel = shade(palette.birch, 10), piece = (p: XY, q: XY, w: number, thread = steel): Stitch => ({ x1: p[0], y1: p[1], x2: q[0], y2: q[1], w, thread });
  return [
    ...basting(Array.from({ length: 41 }, (_, i) => at((i / 40) * end)), palette.bone, key, 0.8),
    piece([a[0] - 1.6, a[1] - 2], [a[0] + 1.6, a[1] + 2], 3.6, palette.bone), piece([a[0] - 1.8, a[1] + 1.6], [a[0] + 1.8, a[1] - 1.6], 3.2, palette.bone),
    piece(on(24), on(12), 3.6), piece(on(15), on(6), 2.8), piece(on(8), on(1), 1.8), piece(on(22.5), on(20.5), 1.5, palette.soot),
  ];
}
/** Clears the canvas and lays the thread, or none. The canvas covers the row of pictures and is as high as they are. */
export function sewGlance(canvas: HTMLCanvasElement, w: number, h: number, sight: { from: number; to: number } | null): void {
  const ratio = globalThis.devicePixelRatio || 1, g = canvas.getContext('2d')!;
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
  if (!sight) return;
  g.scale(ratio, ratio);
  draw(g, glance(sight.from, sight.to, h, 'glance'));
}
