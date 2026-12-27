/** The door of the first night: planks in the dark, a bar across, and behind them somebody with a lamp. */
import { about, hand } from './chance.ts';
import { draw, sized } from './draw.ts';
import { fade, palette } from './palette.ts';
import type { Point } from './path.ts';
import { rows, satin, stem, type Stitch } from './sew.ts';

export interface NightDoor {
  /** 0 is a dark house, 1 a lamp held close to the cracks. Costs three copies of a picture, so it may be called on every frame. */
  light(value: number): void;
}

const quad = (l: number, t: number, r: number, b: number): Point[] => [[l, t], [r, t], [r, b], [l, b]];

/** Fills the page. The left third holds nothing but the wall, because the words stand there. */
export function drawNightDoor(canvas: HTMLCanvasElement, { w, h }: { w: number; h: number }, how: { light?: number; ratio?: number } = {}): NightDoor {
  const g = sized(canvas, { w, h }, how.ratio), ratio = g.getTransform().a, { dark, near, far } = sewn(w, h);
  const [planks, close, wide] = [dark, near, far].map((stitches, i) => {
    const layer = document.createElement('canvas'), pen = sized(layer, { w, h }, ratio);
    if (i === 0) { pen.fillStyle = palette.soot; pen.fillRect(0, 0, w, h); }
    draw(pen, stitches);
    return layer;
  }) as [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  g.setTransform(1, 0, 0, 1, 0, 0);
  const light = (value: number): void => {
    const v = Math.min(1, Math.max(0, value));
    g.globalAlpha = 1;
    g.drawImage(planks, 0, 0);
    // What lies close to the lamp shows first, and the rest of the door only when the light is strong.
    for (const [layer, alpha] of [[close, Math.min(1, v * 1.6)], [wide, Math.max(0, (v - 0.25) / 0.75)]] as const) if (alpha > 0) { g.globalAlpha = alpha; g.drawImage(layer, 0, 0); }
  };
  light(how.light ?? 0.4);
  return { light };
}

function sewn(w: number, h: number): Record<'dark' | 'near' | 'far', Stitch[]> {
  const k = h / 868, roll = hand('night door'), left = w * 0.5, right = w * 0.86, top = 46 * k, foot = h - 128 * k, lamp: Point = [w * 0.752, h * 0.6];
  const wood = (more: number): string => fade(palette.soot, palette.clay, more), bar = { left: left - 74 * k, right: right + 78 * k, top: h * 0.4, bottom: h * 0.4 + 54 * k };

  // Six planks, no two of one width, and the cracks between them, each a little crooked and here and there wider.
  const parts = Array.from({ length: 6 }, () => 1 + about(roll, 0.34)), whole = parts.reduce((a, b) => a + b, 0), cracks: number[] = [left];
  for (const part of parts) cracks.push(cracks[cracks.length - 1]! + (part / whole) * (right - left));
  const phase = cracks.map(() => roll() * 6.3), at = (i: number, y: number): number => cracks[i]! + Math.sin(y / (170 * k) + phase[i]!) * 2.4 * k;
  const gap = (i: number, y: number): number => (i === 0 || i === 6 ? 2.6 : 2.2 + 1.7 * Math.sin(y / (93 * k) + phase[i]! * 2) + 1.2 * Math.sin(y / (37 * k) + phase[i]!)) * k;
  const side = (i: number, by: number): Point[] => Array.from({ length: 24 }, (_, j): Point => { const y = top + (j / 23) * (foot - top); return [at(i, y) + by * k, y]; });

  const dark: Stitch[] = [
    ...[quad(-9, -9, left - 40 * k, foot + 4 * k), quad(right + 40 * k, -9, w + 9, foot + 4 * k)].flatMap((wall, i) => rows(wall, 1, wood(3), `wall ${i}`, 'rows', 1.35, 3)),
    ...rows(quad(-9, foot + 9 * k, w + 9, h + 9), 0, wood(6), 'floor', 'rows', 1.2, 2.8),
    ...parts.flatMap((_, i) => rows([...side(i, 2.5), ...side(i + 1, -2.5).reverse()], 90, wood([11, 15, 9, 13, 17, 10][i]!), `plank ${i}`, 'rows', 1, 2.4)),
    ...parts.flatMap((_, i) => [0.3, 0.68].flatMap((t, j) => { const x = cracks[i]! + (cracks[i + 1]! - cracks[i]!) * (t + about(roll, 0.1)), from = top + roll() * 0.3 * (foot - top), to = foot - roll() * 0.3 * (foot - top), lean = about(roll, 9 * k); return stem([[x, from], [x + lean, (from + to) / 2], [x, to]], 2 * k, wood(4), `grain ${i} ${j}`); })),
    ...[quad(left - 44 * k, top - 48 * k, left - 3 * k, foot + 14 * k), quad(right + 3 * k, top - 48 * k, right + 44 * k, foot + 14 * k)].flatMap((post, i) => rows(post, 90, wood(20), `post ${i}`, 'rows', 1, 2.2)),
    ...rows(quad(left - 74 * k, top - 58 * k, right + 74 * k, top - 3 * k), 0, wood(23), 'lintel', 'rows', 1, 2.2),
    ...rows(quad(left - 60 * k, foot + 12 * k, right + 60 * k, foot + 34 * k), 0, wood(15), 'sill', 'rows', 1, 1.2),
    ...rows(quad(bar.left, bar.top, bar.right, bar.bottom), 0, wood(30), 'bar', 'rows', 1, 2.3),
    ...stem([[bar.left, bar.top], [bar.right, bar.top - 2 * k]], 3.4 * k, wood(42), 'bar top'), ...stem([[bar.left, bar.bottom], [bar.right, bar.bottom]], 3.4 * k, palette.soot, 'bar foot'),
    // Two hooks of bent wood that hold it.
    ...[left - 24 * k, right + 24 * k].flatMap((x, i) => satin([[x - 13 * k, bar.top - 20 * k], [x + 13 * k, bar.top - 20 * k], [x + 13 * k, bar.bottom + 26 * k], [x - 13 * k, bar.bottom + 26 * k]], 4, wood(37), `hook ${i}`, 4.6 * k)),
  ];

  /** The nearer to the lamp, the paler the thread. In small steps, so that no crack changes its colour all at once. */
  const warm = (d: number): string => d < 0.6 ? fade(palette.cream, palette.saffron, Math.min(100, Math.round(d * 16) * 10)) : fade(palette.saffron, palette.soot, Math.min(82, Math.max(0, Math.round((d - 0.7) * 20) * 5)));
  // A weak lamp is yellow and dies away soon. A strong one lies over it, white where it is near, and reaches every crack.
  const weak = (d: number): string => fade(palette.saffron, palette.soot, Math.min(88, 10 + Math.round(d * 16) * 5));
  const near: Stitch[] = [], far: Stitch[] = [], shine = (d: number, s: Omit<Stitch, 'thread'>): void => { near.push({ ...s, thread: weak(d) }); far.push({ ...s, thread: warm(d) }); };
  const put = (s: Omit<Stitch, 'thread'>, dim = 0): void => {
    const d = Math.hypot((s.x1 + s.x2) / 2 - lamp[0], ((s.y1 + s.y2) / 2 - lamp[1]) * 0.8) / (430 * k);
    if (dim === 0) shine(d, s); else far.push({ ...s, thread: fade(warm(d), palette.soot, dim) });
  };
  const behind = (y: number): boolean => y > bar.top - 5 * k && y < bar.bottom + 4 * k;
  cracks.forEach((_, i) => {
    for (let y = top + 6 * k; y < foot; y += 11 * k) {
      const to = Math.min(foot, y + 15 * k), wide = gap(i, y);
      if (behind(y) || behind(to) || wide < 0.8 * k) continue;
      put({ x1: at(i, y), y1: y, x2: at(i, to), y2: to, w: wide });
      // The edges of the planks catch some of it.
      if (wide > 1.6 * k) for (const s of [-1, 1]) put({ x1: at(i, y) + s * (wide / 2 + 1.8 * k), y1: y + 3 * k, x2: at(i, to) + s * (wide / 2 + 1.8 * k), y2: to + 2 * k, w: 1.5 * k }, 62);
    }
  });
  // A knot has fallen out of one plank.
  const knot: Point = [(cracks[4]! * 2 + cracks[5]!) / 3, h * 0.545], ring = (r: number): Point[] => Array.from({ length: 15 }, (_, i): Point => [knot[0] + Math.cos(i * 0.4488) * r * k, knot[1] + Math.sin(i * 0.4488) * r * 1.25 * k]);
  dark.push(...stem(ring(14), 3 * k, wood(5), 'knot', 0.7 * k), ...stem(ring(18.5), 2.4 * k, wood(24), 'knot b', 0.7 * k));
  for (const s of satin(ring(10.5), 80, palette.saffron, 'knot light', 2.6 * k)) shine(0.45, s);
  far.push(...satin(ring(5.5), 80, palette.cream, 'knot heart', 2.4 * k));
  // Under the door a line of light, and in it two feet.
  const feet: [number, number][] = [[w * 0.655, w * 0.655 + 38 * k], [w * 0.698, w * 0.698 + 40 * k]], stands = (x: number): boolean => feet.some(([a, b]) => x > a && x < b);
  const beam = (x: number, y: number): number => Math.hypot(x - lamp[0], (y - foot) * 1.5) / (330 * k);
  for (const [row, y] of [foot + 3 * k, foot + 7.5 * k].entries()) for (let x = left + row * 6 * k; x < right - 6 * k; x += 13 * k) {
    const to = Math.min(right - 2 * k, x + 15 * k);
    if (stands(x + 2 * k) || stands(to - 2 * k)) continue;
    shine(beam((x + to) / 2, foot) * 0.8, { x1: x, y1: y + about(roll, 0.7 * k), x2: to, y2: y + about(roll, 0.7 * k), w: 4.4 * k });
  }
  // It falls on the floor and spreads, and the feet throw two long shadows into it.
  const from: Point = [lamp[0], foot - 86 * k];
  for (let y = foot + 20 * k, i = 0; y < h - 4 * k; y += 7.5 * k, i++) for (let x = w * 0.42 + (i % 2) * 9 * k; x < w * 0.97; x += 19 * k) {
    const on = (px: number, py: number): number => from[0] + ((px - from[0]) * (foot + 6 * k - from[1])) / (py - from[1]), dx = x - from[0], dy = y - from[1], size = Math.hypot(dx, dy), x2 = x + (dx / size) * 21 * k, y2 = y + (dy / size) * 15 * k;
    const a = on(x, y), b = on(x2, y2);
    if (stands(a) || stands(b) || a < left || a > right || roll() < 0.12) continue;
    const dim = Math.round((34 + ((y - foot) / (h - foot)) * 46 + beam(a, y) * 26) / 6) * 6, ray = { x1: x, y1: y, x2, y2, w: 3.6 * k };
    if (dim < 72) near.push({ ...ray, thread: fade(palette.saffron, palette.soot, dim + 24) });
    if (dim < 92) far.push({ ...ray, thread: fade(palette.saffron, palette.soot, dim) });
  }
  return { dark, near, far };
}
