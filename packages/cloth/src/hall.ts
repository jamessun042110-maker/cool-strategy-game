/** What stands round the cloth in the hall: the candle, the door and the table of a supper. The ground stays clear, so that the room shows behind them. */
import { about, hand } from './chance.ts';
import { draw, sized } from './draw.ts';
import { fade, palette, shade } from './palette.ts';
import type { Point } from './path.ts';
import { basting, rows, satin, stem, type Stitch } from './sew.ts';

interface Room { w: number; h: number }
const quad = (l: number, t: number, r: number, b: number): Point[] => [[l, t], [r, t], [r, b], [l, b]];
const oval = (x: number, y: number, rx: number, ry: number): Point[] => Array.from({ length: 25 }, (_, i): Point => [x + Math.cos((i / 24) * 6.2832) * rx, y + Math.sin((i / 24) * 6.2832) * ry]);

/** A tallow candle with three rings, for the four parts of a day. What has burnt away stays as basting. `left` goes from 1, whole, to 0. */
export function drawCandle(canvas: HTMLCanvasElement, { w, h }: Room, how: { left: number; burning: boolean; ratio?: number }): void {
  const k = Math.min(h / 204, w / 76), x = w / 2, foot = h - 17 * k, full = 143 * k, left = full * Math.min(1, Math.max(0.02, how.left)), r = 13 * k, top = foot - left, stitches: Stitch[] = [];
  if (left < full - 5 * k) stitches.push(...basting([[x - r, top - 3 * k], [x - r, foot - full], [x + r, foot - full], [x + r, top - 3 * k]], shade(palette.grey, 10), 'gone', 0.6 * k));
  // It has run down a little on one side.
  stitches.push(...rows([[x - r, top + 1.5 * k], [x + r, top], [x + r + k, foot], [x - r - k, foot]], 90, palette.bone, 'tallow', 'rows', 1, 0.9 * k));
  if (left > 26 * k) stitches.push(...stem([[x + r - 1.5 * k, top + 2 * k], [x + r + 1.8 * k, top + 9 * k], [x + r + 1.6 * k, top + 19 * k]], 2.6 * k, palette.cream, 'run'));
  for (const i of [1, 2, 3]) if ((full / 4) * i < left - 2 * k) stitches.push(...stem([[x - r, foot - (full / 4) * i], [x + r, foot - (full / 4) * i]], 1.8 * k, palette.clay, `ring ${i}`));
  stitches.push(...stem([[x, top + k], [x + (how.burning ? 0 : 2 * k), top - 6 * k]], 1.6 * k, how.burning ? palette.grey : palette.ink, 'wick'));
  if (how.burning) stitches.push(
    ...satin([[x, top - 38 * k], [x + 7 * k, top - 18 * k], [x + 5 * k, top - 7 * k], [x, top - 4 * k], [x - 5 * k, top - 7 * k], [x - 7 * k, top - 18 * k]], 90, palette.saffron, 'flame', 1.5 * k),
    ...satin([[x, top - 24 * k], [x + 3 * k, top - 13 * k], [x, top - 6 * k], [x - 3 * k, top - 13 * k]], 90, palette.cream, 'heart', 1.2 * k),
  );
  stitches.push(...satin([[x - 30 * k, foot], [x + 30 * k, foot], [x + 22 * k, foot + 12 * k], [x - 22 * k, foot + 12 * k]], 0, palette.clay, 'dish', 1.6 * k), ...stem([[x - 31 * k, foot], [x + 31 * k, foot]], 2.2 * k, shade(palette.clay, 60), 'rim'));
  draw(sized(canvas, { w, h }, how.ratio), stitches);
}

/** Where somebody stands in the doorway: the middle of the sill, and how much room there is above it and to either side. */
export interface Doorway { x: number; y: number; w: number; h: number }
/** The door of the hall. Open, it shows the night, which is a little lighter than the room, so that whoever stands in it can be seen. Shut, it is planks and a latch. */
export function drawDoor(canvas: HTMLCanvasElement, { w, h }: Room, how: { open: boolean; ratio?: number }): Doorway {
  const k = w / 120, high = Math.min(h - 10 * k, 300 * k), foot = h - 8 * k, top = foot - high, wood = (n: number): string => fade(palette.soot, palette.clay, n), l = 25 * k, r = 95 * k, stitches: Stitch[] = [];
  if (how.open) {
    stitches.push(...rows(quad(l, top + 12 * k, r, foot - 14 * k), 0, fade(palette['deep-woad'], palette.oak, 38), 'night', 'rows', 1, 1.1 * k), ...rows(quad(l, foot - 15 * k, r, foot), 0, fade(palette.clay, palette.oak, 62), 'yard', 'rows', 1, 1.1 * k));
    const roll = hand('stars');
    for (let i = 0; i < 5; i++) { const x = l + (0.12 + roll() * 0.76) * (r - l), y = top + (26 + roll() * 62) * k; stitches.push({ x1: x, y1: y, x2: x + 1.6 * k, y2: y + 0.6 * k, w: 1.5 * k, thread: palette.bone }); }
  } else {
    const parts = [0, 0.27, 0.49, 0.77, 1].map((t) => l + t * (r - l));
    for (let i = 0; i < 4; i++) stitches.push(...rows(quad(parts[i]! + 0.8 * k, top + 12 * k, parts[i + 1]! - 0.8 * k, foot), 90, wood([24, 31, 22, 28][i]!), `plank ${i}`, 'rows', 1, 1.1 * k));
    for (const y of [top + 58 * k, foot - 62 * k]) stitches.push(...rows(quad(l + 2 * k, y - 7 * k, r - 2 * k, y + 7 * k), 0, wood(42), `batten ${y}`, 'rows', 1, 1.1 * k));
    stitches.push(...stem([[r - 24 * k, (top + foot) / 2], [r + 2 * k, (top + foot) / 2 + 2 * k]], 4.4 * k, wood(62), 'latch'));
  }
  stitches.push(
    ...rows(quad(l - 10 * k, top + 10 * k, l, foot + 2 * k), 90, wood(52), 'post', 'rows', 1, 1.1 * k), ...rows(quad(r, top + 10 * k, r + 10 * k, foot + 2 * k), 90, wood(52), 'post b', 'rows', 1, 1.1 * k),
    ...rows(quad(l - 19 * k, top, r + 19 * k, top + 12 * k), 0, wood(64), 'lintel', 'rows', 1, 1.1 * k), ...stem([[l - 16 * k, foot + 3 * k], [r + 16 * k, foot + 3 * k]], 3.4 * k, wood(58), 'sill'),
  );
  draw(sized(canvas, { w, h }, how.ratio), stitches);
  return { x: (l + r) / 2, y: foot, w: r - l, h: high - 12 * k };
}

/** The far edge of a long table, seen from the front: a bowl and a cup before each place, two loaves between them. `places` are parts of the width, from 0 to 1. */
export function drawBoard(canvas: HTMLCanvasElement, { w, h }: Room, how: { places: readonly number[]; ratio?: number }): void {
  const k = h / 90, roll = hand('board'), wood = (n: number): string => fade(palette.soot, palette.clay, n), stitches: Stitch[] = [], y = 44 * k;
  // The top in three boards, its edge towards us, and the dark under it.
  for (const [i, [a, b, n]] of ([[34, 44, 58], [44, 56, 66], [56, 69, 61]] as const).entries()) stitches.push(...rows([[(18 - i * 5) * k, a * k], [w - (18 - i * 5) * k, a * k], [w - (13 - i * 5) * k, b * k], [(13 - i * 5) * k, b * k]], 0, wood(n), `top ${i}`, 'rows', 1, 1.3 * k));
  stitches.push(...rows(quad(2 * k, 69 * k, w - 2 * k, 83 * k), 0, wood(44), 'edge', 'rows', 1, 1.3 * k), ...stem([[2 * k, 69 * k], [w - 2 * k, 69 * k]], 2.6 * k, wood(84), 'rim'));
  for (let i = 0, n = Math.round(w / (90 * k)); i < n; i++) { const x = ((i + 0.5 + about(roll, 0.4)) / n) * w, at = (38 + roll() * 26) * k; stitches.push(...stem([[x - 16 * k, at], [x + 16 * k, at + about(roll, 1.4) * k]], 1.3 * k, wood(40), `grain ${i}`)); }
  const thing = (outline: Point[], thread: string, key: string, angle = 0): void => { stitches.push(...satin(outline, angle, thread, key, 1.8 * k), ...stem([...outline, outline[0]!], 1.8 * k, palette.ink, `${key} edge`, 0.8 * k)); };
  const places = [...how.places].sort((a, b) => a - b), bowl = (x: number, key: string): void => {
    thing([[x - 19 * k, y - 11 * k], [x + 19 * k, y - 11 * k], [x + 15 * k, y + k], [x + 8 * k, y + 7 * k], [x - 8 * k, y + 7 * k], [x - 15 * k, y + k]], fade(palette.clay, palette.ink, 12), key);
    thing(oval(x, y - 11 * k, 19 * k, 4.6 * k), shade(palette.clay, -90), `${key} in`); stitches.push(...satin(oval(x, y - 10.4 * k, 13 * k, 2.4 * k), 0, palette.birch, `${key} food`, 1.6 * k));
  }, cup = (x: number, key: string): void => thing([[x - 7 * k, y - 17 * k], [x + 7 * k, y - 17 * k], [x + 6 * k, y + 5 * k], [x - 6 * k, y + 5 * k]], fade(palette.birch, palette.ink, 14), key, 90);
  places.forEach((p, i) => { bowl(p * w - 8 * k, `bowl ${i}`); cup(p * w + 25 * k, `cup ${i}`); });
  // The loaves lie where there is most room between two places.
  places.slice(1).map((p, i) => [(p + places[i]!) / 2, p - places[i]!, i] as const).sort((a, b) => b[1] - a[1] || Math.abs(a[0] - 0.5) - Math.abs(b[0] - 0.5)).slice(0, 2).forEach(([p, gap], i) => {
    if (gap * w < 118 * k) return;
    const x = p * w + 9 * k; thing([[x - 24 * k, y + 8 * k], [x - 26 * k, y - 2 * k], [x - 17 * k, y - 11 * k], [x, y - 14 * k], [x + 17 * k, y - 11 * k], [x + 26 * k, y - 2 * k], [x + 24 * k, y + 8 * k]], shade(palette.clay, -14), `loaf ${i}`, 86);
    for (const dx of [-10, 0, 10]) stitches.push(...stem([[x + (dx - 3) * k, y - 9 * k], [x + (dx + 3) * k, y - 2 * k]], 1.7 * k, palette.bone, `cut ${i} ${dx}`));
  });
  draw(sized(canvas, { w, h }, how.ratio), stitches);
}
