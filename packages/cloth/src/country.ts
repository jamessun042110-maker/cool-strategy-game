/** The country on a canvas: who holds which land, and where the borders run. Everything that is asked of it is answered in px on the page. */
import type { Canvas2D } from './draw.ts';
import { draw } from './draw.ts';
import type { Point } from './path.ts';
import { palette } from './palette.ts';
import { cellOf, ground, over, scene, SEAM, type CountryView, type Scene, type World } from './realm.ts';
import { contours, depth, smooth } from './reach.ts';
import { stem } from './sew.ts';
import { surface } from './weave.ts';
import { onCloth } from './where.ts';

export type { CountryView, Frame, Held, Hold, Ruler, World } from './realm.ts';
export interface Country {
  show(view: CountryView): void;
  /** A point on the globe, in px on the page. */
  at(lon: number, lat: number): Point;
  /** The main place of a land. */
  place(id: string): Point | null;
  landAt(x: number, y: number): string | null;
  /** This land is pointed at: its edge grows brighter, and nothing else changes. */
  mark(id: string | null): void;
  /** The middle of a free box in this land, clear of every seam, tent and sewn name, and of whatever you have laid there yourself: boxes by their middle. Null if there is none. */
  room(id: string, w: number, h: number, more?: readonly { x: number; y: number; w: number; h: number }[]): Point | null;
}

export function openCountry(canvas: HTMLCanvasElement, world: World, ratio = globalThis.devicePixelRatio ?? 1): Country {
  let s: Scene | null = null, whole: OffscreenCanvas | HTMLCanvasElement | null = null, marked: string | null = null;
  const pen = (c: OffscreenCanvas | HTMLCanvasElement): Canvas2D => { const g = c.getContext('2d') as Canvas2D; g.setTransform(ratio, 0, 0, ratio, 0, 0); return g; };
  const paste = (g: Canvas2D, from: OffscreenCanvas | HTMLCanvasElement): void => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(from, 0, 0); g.restore(); };
  return {
    show(view) {
      const w = Math.round(view.size.w * ratio), h = Math.round(view.size.h * ratio);
      if (w < 1 || h < 1) return;
      whole = surface(w, h);
      const g = pen(whole);
      s = scene(view, world, ratio);
      ground(g, s);
      over(g, s);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      canvas.style.width = `${view.size.w}px`;
      canvas.style.height = `${view.size.h}px`;
      paste(pen(canvas), whole);
      marked = null;
    },
    at: (lon, lat) => (s ? s.to(onCloth([lon, lat])) : [0, 0]),
    place: (id) => s?.lands.find((l) => l.id === id)?.at ?? null,
    landAt(x, y) {
      if (!s || x < 0 || y < 0 || x > s.view.size.w || y > s.view.size.h) return null;
      return s.lands[s.label[cellOf(s.grid, x, y)]!]?.id ?? null;
    },
    mark(id) {
      if (!s || !whole || id === marked) return;
      const now = s, g = pen(canvas), n = now.lands.findIndex((l) => l.id === id);
      marked = id;
      paste(g, whole);
      if (n < 0) return;
      const deep = depth(now.grid, (i) => now.label[i] === n);
      draw(g, contours(now.grid, deep, SEAM.outer).flatMap((r, i) => { const ring = smooth(r); return stem([...ring, ring[0]!], 2.4, palette.cream, `mark ${i}`, 1.2).map((t) => ({ ...t, shade: 170 })); }));
    },
    room(id, w, h, more = []) {
      if (!s) return null;
      const now = s, { grid, taken, view: { size } } = now, n = now.lands.findIndex((l) => l.id === id), land = now.lands[n];
      if (!land) return null;
      const deep = now.of.get(land.held.whose ?? '')?.deep, [px, py] = land.at;
      let best: [number, Point] | null = null;
      for (let y = h / 2 + 4; y < size.h - h / 2; y += 4) for (let x = w / 2 + 4; x < size.w - w / 2; x += 6) {
        const away = Math.hypot(x - px, y - py);
        if (best && away >= best[0]) continue;
        if ([...taken, ...more].some((t) => Math.abs(t.x - x) * 2 < t.w + w + 4 && Math.abs(t.y - y) * 2 < t.h + h + 2)) continue;
        if ([-0.5, 0, 0.5].every((v) => [-0.5, -0.25, 0, 0.25, 0.5].every((u) => { const c = cellOf(grid, x + u * w, y + v * h); return now.label[c] === n && (!deep || deep[c]! > SEAM.inner + 2); }))) best = [away, [x, y]];
      }
      return best ? best[1] : null;
    },
  };
}
