/** The country on a canvas: who holds which land, and where the borders run. Everything that is asked of it is answered in px on the page. */
import { crossing, LASTS, turned, type Drawn, type Sheet } from './border.ts';
import { draw, type Canvas2D } from './draw.ts';
import type { Point } from './path.ts';
import { palette } from './palette.ts';
import { cellOf, differ, ground, holes, scene, seams, SEAM, signs, type CountryView, type Held, type Part, type Scene, type World } from './realm.ts';
import { contours, depth, smooth } from './reach.ts';
import { stem } from './sew.ts';
import { surface } from './weave.ts';
import { onCloth } from './where.ts';

export type { CountryView, Frame, Held, Hold, Ruler, World } from './realm.ts';
export interface Country {
  /**
   * The country as it is, at once. As long as the size, the frame and `you` are the same, the piece of the country that is seen stays the same too, whoever wins
   * and whoever disappears, and only what has changed is sewn. The holes of a seam that moved stay for as long as the lands do, unless `was` says otherwise.
   */
  show(view: CountryView): void;
  /**
   * The same, and one sees it happen: the old seam is pulled out, the dye of whoever won the land comes across it, and the new seam is sewn round it. It takes 3.5 seconds.
   * The holes of the old seam stay, unless you say with `was` which line is last year's. Any press ends it at once, and so does `show`. Asked again for what is moving already, it goes on. Resolves when nothing moves any more.
   */
  move(view: CountryView): Promise<void>;
  /** Ends whatever moves. */
  finish(): void;
  /** A point on the globe, in px on the page. */
  at(lon: number, lat: number): Point;
  /** The main place of a land. */
  place(id: string): Point | null;
  landAt(x: number, y: number): string | null;
  /** This land is pointed at: its edge grows brighter, and nothing else changes. It stays so until you name another one or none. While a border moves it waits. */
  mark(id: string | null): void;
  /** The middle of a free box in this land, clear of every seam, tent and sewn name, and of whatever you have laid there yourself: boxes by their middle. Null if there is none. */
  room(id: string, w: number, h: number, more?: readonly { x: number; y: number; w: number; h: number }[]): Point | null;
}

const both = (a: Part, b: Part): Part => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) });

export function openCountry(canvas: HTMLCanvasElement, world: World, ratio = globalThis.devicePixelRatio ?? 1): Country {
  let s: Scene | null = null, drawn: Drawn | null = null, marked: string | null = null, wanted: string | null = null, stop: (() => void) | null = null, going: { view: string; done: Promise<void> } | null = null;
  const pen = (c: OffscreenCanvas | HTMLCanvasElement): Canvas2D => { const g = c.getContext('2d') as Canvas2D; g.setTransform(ratio, 0, 0, ratio, 0, 0); return g; };
  const paste = (g: Canvas2D, from: OffscreenCanvas | HTMLCanvasElement): void => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(from, 0, 0); g.restore(); };
  /** Everything that decides which piece of the country is seen, then how the ground looks apart from who holds what, and whose each land is. */
  const where = (v: CountryView): string => JSON.stringify([v.size, v.frame, v.you]), like = (v: CountryView): string => JSON.stringify([v.ground, v.rulers.map((r) => [r.id, r.near, r.under])]), held = (v: readonly Held[] | undefined): string => JSON.stringify(v?.map((l) => [l.id, l.whose]) ?? null);
  /** Sews the next state beside the last one, and no more of it than has changed. */
  const sewn = (view: CountryView): Drawn => {
    const last = drawn && where(drawn.scene.view) === where(view) ? drawn : null, next = scene(view, world, ratio, last?.scene), old = last && like(last.scene.view) === like(view) ? last : null, [base, whole] = [0, 0].map(() => surface(Math.round(view.size.w * ratio), Math.round(view.size.h * ratio))) as [Sheet, Sheet], b = pen(base), g = pen(whole);
    if (old) {
      // What lies in other hands, and where the holes of an older seam lay or now lie.
      const holed = held(view.was) === held(old.scene.view.was) ? [] : [holes(old.scene), holes(next)], parts = [differ(old.scene, next), ...holed].filter((p) => p !== null);
      paste(b, old.base);
      if (parts.length > 0) ground(b, next, parts.reduce(both));
    } else ground(b, next);
    paste(g, base);
    seams(g, next);
    const all = signs(g, next);
    for (const t of all) t.paint(g);
    return { scene: next, signs: all, base, whole };
  };
  const put = (next: Drawn): void => {
    const { view } = next.scene, { width, height } = next.whole;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    canvas.style.width = `${view.size.w}px`;
    canvas.style.height = `${view.size.h}px`;
    paste(pen(canvas), next.whole);
    drawn = next;
    s = next.scene;
    marked = null;
  };
  /** Last year's line, where the caller names none: as long as no land changes hands, the one that is there. */
  const since = (view: CountryView, before?: readonly Held[]): CountryView => {
    const last = drawn?.scene.view, was = view.was ?? (last && where(last) === where(view) && held(last.lands) === held(view.lands) ? last.was : before);
    return was ? { ...view, was } : view;
  };
  /** Brightens the edge of the land that is pointed at. */
  const lit = (): void => {
    if (!s || !drawn || stop || wanted === marked) return;
    const now = s, g = pen(canvas), n = now.lands.findIndex((l) => l.id === wanted);
    marked = wanted;
    paste(g, drawn.whole);
    if (n < 0) return;
    const deep = depth(now.grid, (i) => now.label[i] === n);
    draw(g, contours(now.grid, deep, SEAM.outer).flatMap((r, i) => { const ring = smooth(r); return stem([...ring, ring[0]!], 2.4, palette.cream, `mark ${i}`, 1.2).map((t) => ({ ...t, shade: 170 })); }));
  };
  const seen = (view: CountryView): boolean => Math.round(view.size.w * ratio) > 0 && Math.round(view.size.h * ratio) > 0;
  return {
    show(view) {
      stop?.();
      if (!seen(view)) return;
      put(sewn(since(view)));
      lit();
    },
    move(view) {
      const asked = JSON.stringify(view);
      if (going?.view === asked) return going.done;
      stop?.();
      if (!seen(view)) return Promise.resolve();
      const from = drawn, next = sewn(since(view, from?.scene.view.lands)), part = from && from.scene.grid === next.scene.grid ? differ(from.scene, next.scene) : null, won = from && part ? turned(from.scene, next.scene) : [];
      if (!from || !part || won.length === 0 || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { put(next); lit(); return Promise.resolve(); }
      const g = pen(canvas), paint = crossing(from, next, part, won, ratio);
      // Whoever asks for a place or a land gets the new one from the first moment on.
      put(next);
      const done = new Promise<void>((over) => {
        let turn = 0, began = 0;
        const end = (): void => {
          cancelAnimationFrame(turn);
          for (const press of ['pointerdown', 'keydown']) globalThis.removeEventListener(press, end, true);
          stop = going = null;
          put(next);
          lit();
          over();
        };
        const frame = (now: number): void => {
          began ||= now;
          if (now - began >= LASTS * 1000) { end(); return; }
          paint(g, (now - began) / 1000);
          turn = requestAnimationFrame(frame);
        };
        stop = end;
        for (const press of ['pointerdown', 'keydown']) globalThis.addEventListener(press, end, true);
        paint(g, 0);
        turn = requestAnimationFrame(frame);
      });
      going = { view: asked, done };
      return done;
    },
    finish: () => stop?.(),
    at: (lon, lat) => (s ? s.to(onCloth([lon, lat])) : [0, 0]),
    place: (id) => s?.lands.find((l) => l.id === id)?.at ?? null,
    landAt(x, y) {
      if (!s || x < 0 || y < 0 || x > s.view.size.w || y > s.view.size.h) return null;
      return s.lands[s.label[cellOf(s.grid, x, y)]!]?.id ?? null;
    },
    mark(id) {
      wanted = id;
      lit();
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
