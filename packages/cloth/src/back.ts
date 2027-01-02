/**
 * The same sewing from behind. Everything is the other way round, the colours have never seen the sun, and nobody took trouble: the rows end where they like,
 * the dark outline is only the short ends of its stitches, the thread runs across to where it was needed next, and there are knots.
 */
import { about, hand } from './chance.ts';
import { cord, draw, type Canvas2D } from './draw.ts';
import { far, type Point } from './path.ts';
import { shade } from './palette.ts';
import type { Stitch } from './sew.ts';

interface Loose { line: Point[]; w: number; thread: string }
export interface Behind { stitches: Stitch[]; floats: Loose[]; ends: Loose[] }

const parts = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** How unlike two threads are. Stitches of one thread differ by less than thirty, because the light falls on each differently. */
const unlike = (a: string, b: string): number => { const [p, q] = [parts(a), parts(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

/** `wide`: the width within which it is turned over. `yarn`: how thick its thread is, so that loose thread is as thick. `care`: from 0, in a hurry, to 1, every row
 * there and no thread left across. */
export function behind(front: readonly Stitch[], wide: number, yarn: number, key: string, care = 0.3): Behind {
  const h = hand(`behind ${key}`), stitches: Stitch[] = [], runs: { from: Point; to: Point; thread: string; many: number; w: number }[] = [];
  let last: Stitch | undefined;
  for (const s of front) {
    const t: Stitch = { ...s, x1: wide - s.x1, x2: wide - s.x2, thread: shade(s.thread, 9), ...(s.bend && { bend: -s.bend }), ...(s.loop && { loop: -s.loop }) };
    // One length of thread is used until the needle leaves for somewhere else or takes another colour.
    const run = runs[runs.length - 1];
    if (!last || !run || unlike(last.thread, t.thread) > 46 || Math.min(far([last.x2, last.y2], [t.x1, t.y1]), far([last.x1, last.y1], [t.x1, t.y1])) > 9 * yarn) runs.push({ from: [t.x1, t.y1], to: [t.x2, t.y2], thread: t.thread, many: 1, w: t.w });
    else { run.to = [t.x2, t.y2]; run.many++; }
    last = t;
    const d = far([t.x1, t.y1], [t.x2, t.y2]) || 1, ux = (t.x2 - t.x1) / d, uy = (t.y2 - t.y1) / d;
    if (s.loop) { stitches.push({ x1: t.x1, y1: t.y1, x2: t.x1 + ux * d * 0.6, y2: t.y1 + uy * d * 0.6, w: t.w, thread: t.thread }); continue; }
    if (d > 5.5 * yarn) {
      // A filling goes round both sides. Here and there a row was skipped, and none ends where the next one does.
      if (h() < 0.1 * (1 - care)) continue;
      const a = about(h, 1.5 * yarn), b = about(h, 1.5 * yarn);
      stitches.push({ ...t, x1: t.x1 - ux * a, y1: t.y1 - uy * a, x2: t.x2 + ux * b, y2: t.y2 + uy * b, bend: (t.bend ?? 0) + about(h, 0.7 * yarn) });
    } else {
      const cut = d * (0.19 + h() * 0.15);
      stitches.push({ ...t, x1: t.x1 + ux * cut, y1: t.y1 + uy * cut, x2: t.x2 - ux * cut, y2: t.y2 - uy * cut });
    }
  }
  const floats: Loose[] = [], ends: Loose[] = [], grown = runs.filter((r) => r.many > 3), used = new Set<number>();
  // The needle goes on to the next place that wants the same thread.
  grown.forEach((r, i) => {
    const j = grown.findIndex((o, n) => n > i && n < i + 9 && !used.has(n) && unlike(o.thread, r.thread) < 34 && far(o.from, r.to) > 22 * yarn && far(o.from, r.to) < wide * 0.33);
    if (j < 0 || h() < care) return;
    used.add(j);
    const o = grown[j]!, d = far(r.to, o.from), sag = (0.05 + h() * 0.09) * d * (h() < 0.5 ? -1 : 1), nx = -(o.from[1] - r.to[1]) / d, ny = (o.from[0] - r.to[0]) / d;
    floats.push({ line: Array.from({ length: 15 }, (_, k): Point => { const t = k / 14, off = Math.sin(t * Math.PI) * sag + Math.sin(t * 9 + i) * 0.5 * yarn; return [r.to[0] + (o.from[0] - r.to[0]) * t + nx * off, r.to[1] + (o.from[1] - r.to[1]) * t + ny * off]; }), w: Math.max(0.9 * yarn, r.w * 0.86), thread: r.thread });
  });
  // Where a thread was used up there is a knot and an end that hangs down.
  for (const r of grown) if (r.many > 12 && h() < 0.48 * (1 - care)) {
    const long = (7 + h() * 13) * yarn, lean = about(h, 0.9), w = Math.max(0.9 * yarn, r.w * 0.86), [x, y] = r.to;
    ends.push({ line: Array.from({ length: 7 }, (_, k): Point => [x + Math.cos(k * 1.05) * 1.5 * yarn, y + Math.sin(k * 1.05) * 1.3 * yarn]), w, thread: r.thread });
    ends.push({ line: Array.from({ length: 10 }, (_, k): Point => { const t = k / 9; return [x + Math.sin(lean) * long * t + Math.sin(t * 5 + lean * 3) * 1.6 * yarn, y + Math.cos(lean) * long * t]; }), w, thread: r.thread });
  }
  return { stitches, floats, ends };
}
export function drawBehind(g: Canvas2D, { stitches, floats, ends }: Behind): void {
  draw(g, stitches);
  for (const { line, w, thread } of [...floats, ...ends]) cord(g, line, w, thread);
}
