/** "Who are you looking at?" One running stitch from the brow of whoever looks, over the heads between, to the one looked at. */
import { basting, draw, palette, type Stitch } from '@holds/cloth';
import type { XY } from './sew.ts';

/** Where a glance leaves a picture of a face and where it arrives, as shares of its width and height. */
export const BROW: XY = [0.5, 0.13], CROWN: XY = [0.5, 0.075];

/** `from` and `to` in CSS pixels. The arc is low: its top lies about 20 pixels above the heads. */
export function glance(from: XY, to: XY, key: string): Stitch[] {
  const far = Math.abs(to[0] - from[0]), side = Math.sign(to[0] - from[0]), high = Math.max(-8, Math.min(from[1], to[1]) - Math.min(30, 14 + far * 0.03)), a: XY = [from[0] + side * 40, from[1]];
  const line = Array.from({ length: 41 }, (_, i): XY => { const t = i / 40, u = 1 - t; return [u ** 3 * a[0] + 3 * u * u * t * (a[0] + side * far * 0.18) + 3 * u * t * t * (to[0] - side * far * 0.14) + t ** 3 * to[0], u ** 3 * a[1] + 3 * u * u * t * high + 3 * u * t * t * high + t ** 3 * to[1]]; });
  return basting(line, palette.bone, key, 0.8);
}
/** Clears the canvas and lays the thread, or none. The canvas covers the row. */
export function sewGlance(canvas: HTMLCanvasElement, w: number, h: number, sight: { from: XY; to: XY } | null): void {
  const ratio = globalThis.devicePixelRatio || 1, g = canvas.getContext('2d')!;
  canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
  if (!sight) return;
  g.scale(ratio, ratio);
  draw(g, glance(sight.from, sight.to, 'glance'));
}
