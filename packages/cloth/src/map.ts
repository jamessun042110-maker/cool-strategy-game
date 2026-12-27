/**
 * The map on a canvas. The land is kept in tiles, everything that lies on it in small pictures of its own, and only what the needle is
 * working on is painted stitch by stitch.
 */
import type { FactId, PlaceId } from '@holds/contracts';
import { change, ends, over, progress, TAIL, type Job } from './change.ts';
import { cord, draw, felt, punch, type Canvas2D } from './draw.ts';
import { groundOf, holes, items, patchwork, points, threadOf, type Item, type MapView, type Sewing, type Sewn } from './items.ts';
import { CLOTH, lay, type Box, type Lay } from './lay.ts';
import { far, long, walk, type Point } from './path.ts';
import { palette, shade } from './palette.ts';
import { names, type Spot } from './spots.ts';
import type { Stitch } from './sew.ts';
import { lie, surface, weave, type Weave } from './weave.ts';

/** The map point in the middle of the canvas. At zoom 1 a map unit is a CSS pixel. */
export interface Camera { x: number; y: number; zoom: number }
/** Sewing that has been pulled out, for each place, the oldest first. Keep it with the reign and hand it in again: the holes stay. */
export type Holes = Partial<Record<PlaceId, string[]>>;
export interface How {
  /** Nothing moves: thread is there or gone. */
  still?: boolean;
  holes?: Holes;
  /** Called when nothing is being sewn. */
  settled?: () => void;
  /** Device pixels to a CSS pixel, if it is not that of the window. */
  ratio?: number;
}
export interface ClothMap {
  /** Paints at once, and then sews whatever differs from the last View. */
  show(view: MapView, camera: Camera, size: { w: number; h: number }, how?: How): void;
  /** Ends the sewing: everything is where it will be. */
  finish(): void;
  busy(): boolean;
  close(): void;
  /** A round button for each place and a line of bare cloth for its name, in map units. */
  spots(): Spot[];
  /** Where a matter stands, in map units. Null if it has no place on the map. */
  where(about: FactId): Point | null;
  holes(): Holes;
}

const TILE = 512, TILES = 64;
/** While the hand still turns the wheel the old pictures are stretched. They are sewn anew this many milliseconds after it stops. */
const REST = 140;
type Sheet = ReturnType<typeof surface>;
const pen = (sheet: Sheet): Canvas2D => sheet.getContext('2d') as Canvas2D;
const meets = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const above = (a: Item, b: Item): number => (a.layer === b.layer ? a.z - b.z : a.layer === 'land' ? -1 : 1);

export function openMap(canvas: HTMLCanvasElement): ClothMap {
  const g = canvas.getContext('2d')!;
  let view: MapView | null = null, layout: Lay | null = null, camera: Camera = { x: 550, y: 450, zoom: 1 }, size = { w: 0, h: 0 }, ratio = 1, how: How = {};
  let now = new Map<string, Item>(), order: Item[] = [], jobs: Job[] = [], began = 0, asked = 0, told = true;
  const sewn = new Map<string, Sewn>(), tiles = new Map<string, Sheet>(), sprites = new Map<string, { sheet: Sheet; x: number; y: number; scale: number }>();
  const pulled = new Map<string, { stitches: Stitch[]; thread: string; way: Point[] }>(), past = new Map<PlaceId, string[]>();
  /** What a place looked like, until its turn comes. */
  let ghosts: { id: string; old: Item | null; until: number }[] = [];
  let pattern: { weave: Weave; key: string } | null = null;
  /** The size at which the pictures are kept: that of the last camera that stood still. */
  let kept = 0, sharpen: ReturnType<typeof setTimeout> | undefined;

  const wanted = () => Math.min(4, camera.zoom * ratio);
  const made = (item: Item): Sewn => {
    let s = sewn.get(item.id);
    if (!s) sewn.set(item.id, (s = item.make()));
    return s;
  };
  const ground = () => groundOf(view!);
  const live = (id: string) => jobs.some((j) => j.id === id);

  // ---------------------------------------------------------------- pictures that are kept

  function tile(tx: number, ty: number, at: number): Sheet {
    const key = `${tx} ${ty} ${at}`, had = tiles.get(key);
    if (had) { tiles.delete(key); tiles.set(key, had); return had; }
    const sheet = surface(TILE, TILE), t = pen(sheet), wide = TILE / at;
    const box: Box = { left: tx * wide, top: ty * wide, right: (tx + 1) * wide, bottom: (ty + 1) * wide };
    t.setTransform(at, 0, 0, at, -tx * TILE, -ty * TILE);
    const cloth: Box = { left: Math.max(box.left, CLOTH.left), top: Math.max(box.top, CLOTH.top), right: Math.min(box.right, CLOTH.right), bottom: Math.min(box.bottom, CLOTH.bottom) };
    if (cloth.left < cloth.right && cloth.top < cloth.bottom) {
      const dye = ground(), weaveKey = `${dye} ${at}`;
      if (pattern?.key !== weaveKey) pattern = { weave: weave(t, dye, at), key: weaveKey };
      lie(t, pattern.weave, dye, cloth, at);
      for (const item of order) if (item.layer === 'land' && !live(item.id) && meets(item.box, box)) {
        // Only the stitches that touch the tile, with a little more, so that no seam shows.
        const near = (s: Stitch) => Math.max(s.x1, s.x2) > box.left - 8 && Math.min(s.x1, s.x2) < box.right + 8 && Math.max(s.y1, s.y2) > box.top - 8 && Math.min(s.y1, s.y2) < box.bottom + 8;
        draw(t, made(item).stitches.filter(near));
      }
    }
    tiles.set(key, sheet);
    if (tiles.size > TILES) tiles.delete(tiles.keys().next().value!);
    return sheet;
  }
  function sprite(item: Item, at: number) {
    const had = sprites.get(item.id);
    if (had?.scale === at) return had;
    const x = Math.floor(item.box.left * at), y = Math.floor(item.box.top * at);
    const sheet = surface(Math.ceil(item.box.right * at) - x, Math.ceil(item.box.bottom * at) - y), s = pen(sheet);
    s.setTransform(at, 0, 0, at, -x, -y);
    whole(s, item);
    const fresh = { sheet, x, y, scale: at };
    sprites.set(item.id, fresh);
    return fresh;
  }
  function whole(s: Canvas2D, item: Item): void {
    const { felts, stitches, holes: gone } = made(item);
    if (item.held) scar(s, item.held.place);
    if (gone) punch(s, gone, ground());
    for (const f of felts ?? []) felt(s, f.shape, f.colour);
    draw(s, stitches);
  }
  /** Where thread has lain the cloth has not faded, and the holes are still there. */
  function scar(s: Canvas2D, id: PlaceId): void {
    const patch = layout?.patches.get(id), was = past.get(id);
    if (!patch || !was) return;
    if (was.some((key) => key !== 'said')) felt(s, patch.edge, shade(ground(), 11));
    for (const key of was) punch(s, holes(before(id, key)), ground());
  }
  /** The stitches that were once there, worked out again from how they were sewn. */
  const before = (id: PlaceId, key: string): Stitch[] => {
    const patch = layout?.patches.get(id);
    return patch ? patchwork(id, patch, key as Sewing, palette.bone, 0, palette.oak) : [];
  };
  function forget(id: string): void {
    const box = now.get(id)?.box;
    sewn.delete(id);
    sprites.delete(id);
    if (box && now.get(id)!.layer === 'land') loosen(box);
  }
  const loosen = (box: Box): void => {
    for (const key of tiles.keys()) {
      const [tx, ty, at] = key.split(' ').map(Number) as [number, number, number], wide = TILE / at;
      if (meets(box, { left: tx * wide - 8, top: ty * wide - 8, right: (tx + 1) * wide + 8, bottom: (ty + 1) * wide + 8 })) tiles.delete(key);
    }
  };

  // ---------------------------------------------------------------- painting

  function paint(seconds: number): void {
    if (!view || size.w === 0) return;
    const at = kept, stretch = (camera.zoom * ratio) / at, wide = canvas.width / stretch, high = canvas.height / stretch;
    // Whole device pixels, so that tiles and pictures stay sharp and never part from one another.
    const ox = Math.round(camera.x * at - wide / 2), oy = Math.round(camera.y * at - high / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = palette.oak;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(stretch, 0, 0, stretch, 0, 0);
    for (let ty = Math.floor(oy / TILE); ty * TILE < oy + high; ty++) for (let tx = Math.floor(ox / TILE); tx * TILE < ox + wide; tx++)
      g.drawImage(tile(tx, ty, at), tx * TILE - ox, ty * TILE - oy);

    const seen: Box = { left: ox / at, top: oy / at, right: (ox + wide) / at, bottom: (oy + high) / at };
    const waiting = ghosts.filter((w) => w.until > seconds), hidden = new Set(waiting.map((w) => w.id));
    const list = waiting.length === 0 ? order : [...order.filter((i) => !hidden.has(i.id)), ...waiting.flatMap((w) => w.old ?? [])].sort(above);
    const byHand = () => g.setTransform(stretch * at, 0, 0, stretch * at, -ox * stretch, -oy * stretch);
    for (const item of list) {
      if (!meets(item.box, seen)) continue;
      const mine = jobs.filter((j) => j.id === item.id);
      if (mine.length === 0) {
        if (item.layer === 'land') continue;
        const s = sprite(item, at);
        g.setTransform(stretch, 0, 0, stretch, 0, 0);
        g.drawImage(s.sheet, s.x - ox, s.y - oy);
        continue;
      }
      byHand();
      if (item.held) scar(g, item.held.place);
      for (const job of mine) {
        const done = progress(job, seconds);
        if (job.does === 'unpick') {
          const old = pulled.get(item.id);
          if (old && done < 1) draw(g, old.stitches, 0, Math.ceil(old.stitches.length * (1 - done)));
        } else if (done > 0) {
          const { felts, stitches } = made(item);
          for (const f of felts ?? []) felt(g, f.shape, f.colour);
          draw(g, stitches, 0, Math.ceil(stitches.length * done));
        }
      }
    }
    byHand();
    for (const job of jobs) if (job.does === 'unpick') trail(job, seconds);
  }
  /** The thread that comes out runs away along the road by which the news came. */
  function trail(job: Job, seconds: number): void {
    const old = pulled.get(job.id), t = (seconds - job.from) / job.lasts;
    if (!old || t <= 0 || t >= TAIL) return;
    const reach = Math.min(long(old.way), 260), head = reach * Math.min(1, t * 1.25), tail = reach * Math.max(0, (t - 0.85) / 0.5);
    if (head - tail < 2) return;
    const step = walk(old.way), line: Point[] = [];
    for (let s = tail; s <= head; s += 3) {
      const [x, y] = step(s), loose = Math.min(1, s / 26) * (4.5 + 3 * Math.sin(s / 31));
      line.push([x + Math.sin(s / 7.5 - t * 9) * loose * 0.6, y + Math.cos(s / 9.5 - t * 11) * loose]);
    }
    cord(g, line, 3, old.thread);
  }

  function frame(): void {
    asked = 0;
    const seconds = (performance.now() - began) / 1000;
    for (const job of jobs.filter((j) => over(j) <= seconds)) {
      jobs.splice(jobs.indexOf(job), 1);
      const item = now.get(job.id);
      if (item?.layer === 'land') loosen(item.box);
      if (job.does === 'unpick') pulled.delete(job.id);
    }
    paint(seconds);
    if (jobs.length > 0) asked = requestAnimationFrame(frame);
    else rest();
  }
  function rest(): void {
    if (told) return;
    told = true;
    how.settled?.();
  }

  function again(): void {
    cancelAnimationFrame(asked);
    frame();
  }
  function finish(): void {
    began -= (ends(jobs) + 1) * 1000;
    again();
  }

  return {
    show(next, where, room, more = {}) {
      const first = view === null || view.look.ground !== next.look.ground;
      if (first) {
        tiles.clear(); sprites.clear(); sewn.clear(); now = new Map(); past.clear();
        for (const [id, list] of Object.entries(more.holes ?? {})) past.set(id as PlaceId, [...list!]);
      }
      [camera, how] = [where, more];
      ratio = more.ratio ?? globalThis.devicePixelRatio ?? 1;
      if (room.w !== size.w || room.h !== size.h || canvas.width !== Math.round(room.w * ratio)) {
        size = { ...room };
        canvas.width = Math.round(room.w * ratio);
        canvas.height = Math.round(room.h * ratio);
      }
      if (view !== next) {
        const old = view, plan = lay(next), list = items(next, plan), after = new Map(list.map((i) => [i.id, i])), diff = change(now, after);
        layout = plan;
        // Keep the old thread of whatever leaves, and the holes it will make.
        for (const place of diff.leaving) {
          const id = `patch ${place}`, was = now.get(id)!, thread = threadOf(old!.powers.find((p) => p.id === was.held!.whose));
          pulled.set(id, { stitches: toPull(made(was).stitches, plan, place, diff.leaving), thread, way: wayOut(plan, place, diff.leaving) });
          const list = past.get(place) ?? [];
          if (!list.includes(was.held!.as)) past.set(place, [...list, was.held!.as]);
        }
        for (const w of ghosts) if (w.old) forget(w.old.id);
        ghosts = first || more.still ? [] : [...diff.waits].map(([id, until]) => ({ id, until, old: now.has(id) ? { ...now.get(id)!, id: `was ${id}` } : null }));
        for (const w of ghosts) if (w.old) sewn.set(w.old.id, made(now.get(w.id)!));
        for (const id of diff.touched) forget(id);
        for (const id of now.keys()) if (!after.has(id)) now.delete(id);
        const seconds = (performance.now() - began) / 1000, still = first || more.still;
        jobs = jobs.filter((j) => after.has(j.id) && !diff.touched.includes(j.id));
        if (!still) {
          if (jobs.length === 0) began = performance.now();
          const from = jobs.length === 0 ? 0 : seconds;
          for (const w of ghosts) w.until += from;
          jobs.push(...diff.jobs.map((j) => ({ ...j, from: j.from + from })));
        }
        [view, now, order] = [next, after, list.sort(above)];
        for (const id of diff.touched) if (after.get(id)?.layer === 'land') loosen(after.get(id)!.box);
        told = false;
      }
      clearTimeout(sharpen);
      if (kept === 0 || first) kept = wanted();
      else if (kept !== wanted()) sharpen = setTimeout(() => { kept = wanted(); again(); }, REST);
      if (more.still) finish(); else again();
    },
    finish,
    busy: () => jobs.length > 0,
    close() {
      cancelAnimationFrame(asked);
      clearTimeout(sharpen);
      tiles.clear(); sprites.clear(); sewn.clear();
      [view, jobs] = [null, []];
    },
    spots: () => (view && layout ? names(view, layout, camera.zoom, order) : []),
    where: (about) => (view && layout ? points(view, layout).get(about) ?? null : null),
    holes: () => Object.fromEntries(past) as Holes,
  };
}

/** The road by which a place goes: towards the one that left before it, or else the first there is. */
function wayOut(l: Lay, id: PlaceId, leaving: readonly PlaceId[]): Point[] {
  const mine = l.ways.filter((w) => w.road.a === id || w.road.b === id), i = leaving.indexOf(id);
  const other = (w: (typeof mine)[number]) => (w.road.a === id ? w.road.b : w.road.a);
  const way = mine.find((w) => leaving.slice(0, i).includes(other(w))) ?? mine.find((w) => leaving.includes(other(w))) ?? mine[0], patch = l.patches.get(id)!;
  if (!way) return [[patch.at[0], patch.at[1] + patch.radius], [patch.at[0] + 30, patch.at[1] + patch.radius + 120]];
  const line = way.road.a === id ? way.line : [...way.line].reverse();
  return line.slice(line.findIndex((p) => far(p, patch.at) > patch.radius * 0.95));
}
/** The order in which a patch comes undone, last first: the edge from the side where the thread is pulled, then the filling row by row. */
function toPull(all: readonly Stitch[], l: Lay, id: PlaceId, leaving: readonly PlaceId[]): Stitch[] {
  const [x, y] = wayOut(l, id, leaving)[0]!, near = (s: Stitch) => far([x, y], [s.x1, s.y1]);
  const edge = all.filter((s) => s.loop || s.w < 2.5), rows = all.filter((s) => !(s.loop || s.w < 2.5));
  if (rows.length > 1 && near(rows[0]!) < near(rows[rows.length - 1]!)) rows.reverse();
  return [...rows, ...edge.sort((a, b) => near(b) - near(a))];
}
