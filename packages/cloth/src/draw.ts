/** Paints stitches. Every stitch lies in its own small shade and has a little light on it, so nobody hands in more than the stitch. */
import { cut, type Shape, type Stitch } from './sew.ts';
import type { Point } from './path.ts';
import { shade } from './palette.ts';

export type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Gives a canvas its size in CSS pixels and in dots, and hands back its pen. */
export function sized(canvas: HTMLCanvasElement, { w, h }: { w: number; h: number }, ratio = globalThis.devicePixelRatio ?? 1): CanvasRenderingContext2D {
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const g = canvas.getContext('2d')!;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  return g;
}

/** The tones of one thread: its own shade, the furrow between its strands, and the light on top. */
interface Tones { dark: string; furrow: string; light: string }
const known = new Map<string, Tones>();
const tones = (thread: string, dark = -130): Tones => {
  const key = dark === -130 ? thread : `${thread} ${dark}`;
  let t = known.get(key);
  if (!t) known.set(key, (t = { dark: shade(thread, dark), furrow: shade(thread, Math.max(-62, dark * 0.8)), light: shade(thread, 55) }));
  return t;
};

/**
 * Paints the stitches from `from` up to, not including, `to`. So sewing is this with a growing `to`, and unpicking with a shrinking one.
 * The dark stroke lies where the thread is, the thread itself 13 per cent of its width towards the upper left.
 * Where a thread is wide enough on the screen, one sees that it is spun from two strands.
 */
export function draw(g: Canvas2D, stitches: readonly Stitch[], from = 0, to = stitches.length): void {
  const m = g.getTransform(), scale = Math.hypot(m.a, m.b);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = Math.max(0, from); i < Math.min(to, stitches.length); i++) {
    const s = stitches[i]!, t = tones(s.thread, s.shade), up = s.w * 0.13;
    line(g, s, 0);
    g.lineWidth = s.w * 1.08;
    g.strokeStyle = t.dark;
    g.stroke();
    line(g, s, up);
    g.lineWidth = s.w * 0.86;
    g.strokeStyle = s.thread;
    g.stroke();
    if (s.w * scale < 3.5) continue;
    if (!s.loop) twist(g, s, up, t);
    else {
      line(g, s, up * 1.8);
      g.lineWidth = s.w * 0.25;
      g.strokeStyle = t.light;
      g.stroke();
    }
  }
}
/** The two strands of a thread, wound round each other: a furrow across it, and a little light beside each furrow. */
function twist(g: Canvas2D, s: Stitch, up: number, t: Tones): void {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, size = Math.hypot(dx, dy);
  if (size < s.w) return;
  const ux = dx / size, uy = dy / size, n = Math.max(1, Math.round(size / (s.w * 0.95))), half = s.w * 0.4, run = s.w * 0.52, bend = s.bend ?? 0;
  for (const side of [0, 1] as const) {
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n, along = q * size + (side ? -s.w * 0.26 : 0), off = bend * 4 * q * (1 - q);
      const x = s.x1 - up + ux * along - uy * off, y = s.y1 - up + uy * along + ux * off;
      g.moveTo(x - ux * run - uy * half, y - uy * run + ux * half);
      g.lineTo(x + ux * run + uy * half, y + uy * run - ux * half);
    }
    g.lineWidth = s.w * (side ? 0.13 : 0.15);
    g.strokeStyle = side ? t.light : t.furrow;
    g.stroke();
  }
}
function line(g: Canvas2D, s: Stitch, up: number): void {
  const x1 = s.x1 - up, y1 = s.y1 - up, x2 = s.x2 - up, y2 = s.y2 - up;
  g.beginPath();
  g.moveTo(x1, y1);
  if (s.loop) {
    // A drop: narrow where it comes out of the cloth, round where the next loop holds it.
    const px = ((y1 - y2) / Math.hypot(x2 - x1, y2 - y1)) * s.loop * 0.72, py = ((x2 - x1) / Math.hypot(x2 - x1, y2 - y1)) * s.loop * 0.72;
    const mx = x1 + (x2 - x1) * 0.62, my = y1 + (y2 - y1) * 0.62, ex = x2 + (x2 - x1) * 0.1, ey = y2 + (y2 - y1) * 0.1;
    g.bezierCurveTo(mx + px, my + py, ex + px * 0.7, ey + py * 0.7, x2, y2);
    g.bezierCurveTo(ex - px * 0.7, ey - py * 0.7, mx - px, my - py, x1, y1);
  } else if (s.bend) {
    const size = Math.hypot(x2 - x1, y2 - y1) || 1, k = (2 * s.bend) / size;
    g.quadraticCurveTo((x1 + x2) / 2 - (y2 - y1) * k, (y1 + y2) / 2 + (x2 - x1) * k, x2, y2);
  } else g.lineTo(x2, y2);
}

/** A length of yarn that is not sewn down. */
export function cord(g: Canvas2D, points: readonly Point[], w: number, thread: string): void {
  const t = tones(thread);
  for (const [off, wide, colour] of [[0, 1.15, t.dark], [w * 0.13, 0.86, thread]] as const) {
    g.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x - off, y - off) : g.lineTo(x - off, y - off)));
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = w * wide;
    g.strokeStyle = colour;
    g.stroke();
  }
}
/** The holes a needle has left, 1.1 px wide: dark, with a paler lip where the wool was pushed aside. */
export function punch(g: Canvas2D, holes: readonly Point[], ground: string): void {
  g.lineCap = 'round';
  for (const [off, wide, colour] of [[0.5, 1.5, shade(ground, 62)], [0, 1.1, shade(ground, -230)]] as const) {
    g.beginPath();
    for (const [x, y] of holes) { g.moveTo(x + off, y + off); g.lineTo(x + off + 0.01, y + off); }
    g.lineWidth = wide;
    g.strokeStyle = colour;
    g.stroke();
  }
}

/** The furrows where stitches lay for a long time. */
export function dent(g: Canvas2D, stitches: readonly Stitch[], ground: string): void {
  g.lineCap = 'round';
  for (const [off, wide, colour] of [[0.8, 1, shade(ground, 34)], [0, 1.5, shade(ground, -58)]] as const) {
    g.beginPath();
    for (const s of stitches) { g.moveTo(s.x1 + off, s.y1 + off); g.lineTo(s.x2 + off, s.y2 + off); }
    g.lineWidth = wide;
    g.strokeStyle = colour;
    g.stroke();
  }
}

/** Dyed felt: a flat shape under the stitches. */
export function felt(g: Canvas2D, area: Shape, hex: string): void {
  trace(g, area);
  g.fillStyle = hex;
  g.fill('evenodd');
}
/** Paints only inside a shape. */
export function within(g: Canvas2D, area: Shape, paint: () => void): void {
  g.save();
  trace(g, area);
  g.clip('evenodd');
  paint();
  g.restore();
}
function trace(g: Canvas2D, area: Shape): void {
  g.beginPath();
  for (const { points } of cut(area, true)) {
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.closePath();
  }
}
