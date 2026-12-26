/** The cloth itself: wool in a twill, dyed by hand, so no length of it is quite like the next. */
import { about, hand } from './chance.ts';
import type { Canvas2D } from './draw.ts';
import type { Box } from './lay.ts';
import { shade } from './palette.ts';

/** The weave repeats after so many map units. The bands of the dye do not. */
const REPEAT = 128;
export type Weave = CanvasPattern;

export const surface = (w: number, h: number): OffscreenCanvas | HTMLCanvasElement =>
  typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h);

/** One repeat of the weave at so many device pixels to a map unit. Bare threads only, on nothing, so that it can lie on any dye. */
export function weave(g: Canvas2D, dye: string, scale: number): Weave {
  const size = Math.round(REPEAT * scale), k = size / REPEAT, sheet = surface(size, size), s = sheet.getContext('2d') as Canvas2D, h = hand('weave');
  s.scale(k, k);
  s.lineCap = 'butt';
  const threads: [string, number][] = [[shade(dye, -42), 0.62], [shade(dye, 17), 0.6], [shade(dye, -20), 0.5]];
  for (const [colour, w] of threads) {
    s.beginPath();
    for (let y = 0; y < REPEAT; y += 2) for (let x = (y / 2) % 4 === 0 ? 0 : ((y / 2) % 4) * 1; x < REPEAT; x += 4) {
      if (h() < 0.22) continue;
      const at = x + (colour === threads[1]![0] ? 1.4 : 0) + about(h, 0.4), up = y + about(h, 0.35) + (colour === threads[1]![0] ? 0.7 : 0);
      s.moveTo(at, up);
      s.lineTo(at + 1.7 + h() * 0.9, up + 0.9);
    }
    s.lineWidth = w;
    s.strokeStyle = colour;
    s.stroke();
  }
  // Here and there somebody spun a thicker length.
  s.beginPath();
  for (let i = 0; i < 9; i++) {
    const y = Math.floor(h() * 63) * 2 + 1, x = h() * 90;
    s.moveTo(x, y);
    s.lineTo(x + 12 + h() * 24, y + about(h, 0.4));
  }
  s.lineWidth = 0.9;
  s.strokeStyle = shade(dye, 20);
  s.stroke();
  return g.createPattern(sheet, 'repeat')!;
}

/** Lays the cloth in a box given in map units. The canvas is already scaled to them. */
export function lie(g: Canvas2D, pattern: Weave, dye: string, box: Box, scale: number): void {
  const k = Math.round(REPEAT * scale) / REPEAT, w = box.right - box.left, h = box.bottom - box.top;
  g.fillStyle = dye;
  g.fillRect(box.left, box.top, w, h);
  // A new dye bath for every few hands of cloth.
  const bath = hand('bath');
  for (let y = -400; y < box.bottom; ) {
    const high = 6 + bath() * 34, by = about(bath, 13);
    if (y + high > box.top) {
      g.fillStyle = shade(dye, by);
      g.fillRect(box.left, Math.max(y, box.top), w, Math.min(high, box.bottom - y));
    }
    y += high;
  }
  g.save();
  pattern.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0]));
  g.fillStyle = pattern;
  g.fillRect(box.left, box.top, w, h);
  g.restore();
}
