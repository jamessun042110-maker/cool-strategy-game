/**
 * The map on a canvas. The land is kept in tiles, everything that lies on it in small pictures of its own, and only what the needle is
 * working on is painted stitch by stitch.
 */
import type { FactId, PlaceId } from '@holds/contracts';
import { about, hand } from './chance.ts';
import { change, ends, over, placeOf, progress, TAIL, type Job } from './change.ts';
import { cord, dent, draw, felt, gap, punch, type Canvas2D } from './draw.ts';
import { faded, groundOf, holes, homeOf, items, patchwork, points, threadOf, type Item, type MapView, type Sewing, type Sewn } from './items.ts';
import { CLOTH, lay, type Box, type Lay } from './lay.ts';
import { far, long, walk, type Point } from './path.ts';
import { aged, fade, palette, shade } from './palette.ts';
import { names, type Spot } from './spots.ts';
import type { Stitch } from './sew.ts';
import { lie, surface, weave, type Weave } from './weave.ts';

/** The map point in the middle of the canvas. At zoom 1 a map unit is a CSS pixel. */
export interface Camera { x: number; y: number; zoom: number }
/** Sewing that has been pulled out, for each place, the oldest first: how it was sewn, its thread, and how many households lived there. Keep it with the reign and hand it in again: the holes stay. */
export type Holes = Partial<Record<PlaceId, string[]>>;
export interface How {
  /** Nothing moves: thread is there or gone. */
  still?: boolean;
  holes?: Holes;
  /** Places that somebody has cut out of the cloth. One sees the table there, and nothing else of them. Their names should not be written either. */
  cut?: readonly PlaceId[];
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
  /**
   * A round button for each place and a line of bare cloth for its name, in map units. `label` is what will really be written there, if that is more than the
   * name, such as a date. A name stays on the side of its place where it stands, as long as that is still about as good as any other.
   */
  spots(label?: (place: PlaceId) => string): Spot[];
  /** Where a matter stands, in map units. Null if it has no place on the map. */
  where(about: FactId): Point | null;
  holes(): Holes;
  /** The roads and rivers as they are sewn, in map units, so that nothing is laid on them. */
  lines(): Point[][];
  /** Boxes, in map units, round everything else that stands on the cloth: bands and standards, yourself, house marks, weirs, fords and bridges, fields, trees and hills. */
  stands(): Box[];
}
const STANDS = /^(field|hill|tree|band|standard|mark|me|weir|bridge|bank|ford)\b/;

/** The table under the cloth: the dark of the grain, the board, the light of the grain. */
const WOOD = [palette.oak, fade(palette.oak, palette.clay, 17), fade(palette.oak, palette.clay, 30)] as const;
/** A place nobody has counted is taken for one of so many households. */
const UNCOUNTED = 178;
const TILE = 512, TILES = 64;
/** So many milliseconds of a frame may go into land that has changed. */
const FRAME = 9;
/** While the hand still turns the wheel the old pictures are stretched. They are sewn anew this many milliseconds after it stops. */
const REST = 140;
type Sheet = ReturnType<typeof surface>;
/** A picture of one thing at one size. */
interface Kept { sheet: Sheet; x: number; y: number; scale: number }
const pen = (sheet: Sheet): Canvas2D => sheet.getContext('2d') as Canvas2D;
const meets = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const above = (a: Item, b: Item): number => (a.layer === b.layer ? a.z - b.z : a.layer === 'land' ? -1 : 1);

export function openMap(canvas: HTMLCanvasElement): ClothMap {
  const g = canvas.getContext('2d')!;
  let view: MapView | null = null, layout: Lay | null = null, camera: Camera = { x: 550, y: 450, zoom: 1 }, size = { w: 0, h: 0 }, ratio = 1, how: How = {};
  let now = new Map<string, Item>(), order: Item[] = [], jobs: Job[] = [], began = 0, asked = 0, told = true;
  const sewn = new Map<string, Sewn>(), tiles = new Map<string, Sheet>(), sprites = new Map<string, Kept>();
  const pulled = new Map<string, { stitches: Stitch[]; thread: string; way: Point[]; as?: Kept }>(), past = new Map<PlaceId, string[]>();
  /** Where the needles hang round their places. */
  let hung = new Map<FactId, number>();
  /** What a place looked like, until its turn comes. */
  let ghosts: { id: string; old: Item | null; until: number }[] = [];
  let pattern: { weave: Weave; key: string } | null = null, named: { view: MapView; zoom: number; said: string; spots: Spot[] } | null = null;
  /** What was handed in last, and what was cut out then. */
  let given: { view: MapView; cut: string } | null = null;
  /** How many households a place had when anybody last lived there. What burned leaves holes as large as it was. */
  const lived = new Map<PlaceId, number>();
  /** On which side of its place each name stands. */
  const stood = new Map<PlaceId, number>();
  /**
   * Tiles that still show the land as it was before the last change. They are sewn anew a few to a frame, so that a river that takes another course does not
   * hold up the page. Whoever wants everything at once sets `hurry`.
   */
  const dated = new Set<string>();
  let behind = false, hurry = false, until = 0;
  const may = (): boolean => hurry || performance.now() < until;
  /** How many tiles are kept: more than are seen at once, or every frame would sew them all again. */
  let room = TILES;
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
    if (had && (!dated.has(key) || !may())) { behind ||= dated.has(key); tiles.delete(key); tiles.set(key, had); return had; }
    dated.delete(key);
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
        const { stitches, gone } = made(item);
        if (gone) gap(t, gone, dye, WOOD); else draw(t, stitches.filter(near));
      }
    }
    tiles.set(key, sheet);
    if (tiles.size > room) tiles.delete(tiles.keys().next().value!);
    return sheet;
  }
  const sprite = (item: Item, at: number): Kept => keep(item.id, item.box, at, (s) => whole(s, item));
  /** What lies under the needle while it works: the marks of what was there before. */
  const bare = (item: Item, at: number): Kept => keep(`bare ${item.id}`, item.box, at, (s) => scar(s, item.held!));
  function keep(id: string, box: Box, at: number, paint: (s: Canvas2D) => void): Kept {
    const had = sprites.get(id);
    if (had?.scale === at) return had;
    const x = Math.floor(box.left * at), y = Math.floor(box.top * at);
    const sheet = surface(Math.ceil(box.right * at) - x, Math.ceil(box.bottom * at) - y), s = pen(sheet);
    s.setTransform(at, 0, 0, at, -x, -y);
    paint(s);
    const fresh = { sheet, x, y, scale: at };
    sprites.set(id, fresh);
    return fresh;
  }
  function whole(s: Canvas2D, item: Item): void {
    const { felts, stitches, holes: gone } = made(item);
    if (item.held) scar(s, item.held);
    if (gone) punch(s, gone, ground());
    for (const f of felts ?? []) felt(s, f.shape, f.colour);
    draw(s, stitches);
  }
  /**
   * Where thread has lain the cloth has not faded, the rows have left dents, and the holes are still there. For the first months one also sees who
   * held the place last: stubs in his colour, a little of the edge that nobody bothered to cut, and an end that hangs loose and keeps the zigzag of its stitches.
   */
  function scar(s: Canvas2D, { place, asOf }: NonNullable<Item['held']>): void {
    const patch = layout?.patches.get(place), was = past.get(place);
    if (!patch || !was) return;
    const kinds = [...new Set(was.map((key) => key.split(' ')[0]!))], [last, colour] = was[was.length - 1]!.split(' '), gone = before(place, last!), old = faded(asOf, view!.now);
    if (kinds.some((kind) => /proven|guarded/.test(kind))) felt(s, patch.edge, shade(ground(), 11));
    dent(s, gone.filter((t) => !t.loop && t.w > 2.5), ground());
    for (const kind of kinds) punch(s, holes(before(place, kind)), ground());
    if (!colour || colour === '-' || old === 60) return;
    // It lay in the light for years, so it is never as bright as thread that still holds.
    const thread = fade(aged(colour, ground(), 60), ground(), old), h = hand(`left ${place}`), edge = gone.filter((t) => t.loop || t.w < 2.5), from = edge.length > 12 ? edge : gone;
    // Whoever unpicked it began in the middle and was thorough there. Towards the edge more has stayed. A regular sprinkling would look like half a hold.
    const stubs = gone.filter((t) => h() < 0.04 + 0.34 * Math.min(1, far([t.x1, t.y1], patch.at) / patch.radius) ** 2).map((t): Stitch => { const d = far([t.x1, t.y1], [t.x2, t.y2]) || 1, reach = 2.4 + h() * 1.6; return { x1: t.x1, y1: t.y1, x2: t.x1 + ((t.x2 - t.x1) / d) * reach + about(h, 0.8), y2: t.y1 + ((t.y2 - t.y1) / d) * reach + about(h, 0.8), w: 1.9, thread }; });
    // Three stitches that run on, and two somewhere else.
    const at = Math.floor(h() * from.length), kept = [0, 1, 2, Math.floor(from.length * 0.44), Math.floor(from.length * 0.44) + 1].map((i) => ({ ...from[(at + i) % from.length]!, thread }));
    draw(s, [...stubs, ...kept]);
    const { x2, y2 } = kept[2]!, away = Math.atan2(y2 - patch.at[1], x2 - patch.at[0]) + about(h, 0.7), zig: Point[] = [];
    for (let i = 0; i < 11; i++) { const u = i * 2.6, v = i === 0 ? 0 : (i % 2 ? 1 : -1) * (2.3 - i * 0.07); zig.push([x2 + Math.cos(away) * u - Math.sin(away) * v, y2 + Math.sin(away) * u + Math.cos(away) * v + (i * i) * 0.05]); }
    cord(s, zig, 1.7, thread);
  }
  /** The stitches that were once there, worked out again from how they were sewn, and kept as long as the place has this shape. */
  const before = (id: PlaceId, kind: string): Stitch[] => {
    const patch = layout?.patches.get(id);
    if (!patch) return [];
    const key = `${id} ${kind}`, shape = `${patch.at} ${patch.edge[0]} ${patch.edge[36]} ${patch.loose.edge.length}`, had = once.get(key);
    if (had?.shape === shape) return had.stitches;
    const stitches = patchwork(id, patch, kind as Sewing, palette.bone, 0, palette.oak);
    once.set(key, { shape, stitches });
    return stitches;
  };
  const once = new Map<string, { shape: string; stitches: Stitch[] }>();
  function forget(id: string): void {
    const box = now.get(id)?.box;
    sewn.delete(id);
    sprites.delete(id);
    sprites.delete(`bare ${id}`);
    if (box && now.get(id)!.layer === 'land') loosen(box, true);
  }
  const loosen = (box: Box, gently = false): void => {
    for (const key of tiles.keys()) {
      const [tx, ty, at] = key.split(' ').map(Number) as [number, number, number], wide = TILE / at;
      if (meets(box, { left: tx * wide - 8, top: ty * wide - 8, right: (tx + 1) * wide + 8, bottom: (ty + 1) * wide + 8 })) { if (gently) dated.add(key); else { tiles.delete(key); dated.delete(key); } }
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
    [until, behind] = [performance.now() + FRAME, false];
    room = Math.max(TILES, Math.ceil(1.5 * (wide / TILE + 2) * (high / TILE + 2)));
    for (let ty = Math.floor(oy / TILE); ty * TILE < oy + high; ty++) for (let tx = Math.floor(ox / TILE); tx * TILE < ox + wide; tx++)
      g.drawImage(tile(tx, ty, at), tx * TILE - ox, ty * TILE - oy);

    const seen: Box = { left: ox / at, top: oy / at, right: (ox + wide) / at, bottom: (oy + high) / at };
    const waiting = ghosts.filter((w) => w.until > seconds), hidden = new Set(waiting.map((w) => w.id));
    const list = waiting.length === 0 ? order : [...order.filter((i) => !hidden.has(i.id)), ...waiting.flatMap((w) => w.old ?? [])].sort(above);
    const byHand = () => g.setTransform(stretch * at, 0, 0, stretch * at, -ox * stretch, -oy * stretch);
    const putDown = (s: Kept): void => { g.setTransform(stretch, 0, 0, stretch, 0, 0); g.drawImage(s.sheet, s.x - ox, s.y - oy); };
    for (const item of list) {
      if (!meets(item.box, seen)) continue;
      const mine = jobs.filter((j) => j.id === item.id);
      if (mine.length === 0) {
        if (item.layer === 'land') continue;
        putDown(sprite(item, at));
        continue;
      }
      // As long as nobody has touched it, a place that will be pulled out lies there as it was.
      const was = pulled.get(item.id);
      if (was && mine.every((j) => seconds <= j.from)) {
        if (was.as?.scale === at) putDown(was.as); else { byHand(); draw(g, was.stitches); }
        continue;
      }
      if (item.held && past.has(item.held.place)) putDown(bare(item, at));
      byHand();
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
      if (!live(job.id)) sprites.delete(`bare ${job.id}`);
    }
    paint(seconds);
    if (jobs.length > 0 || behind) asked = requestAnimationFrame(frame);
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
    hurry = true;
    again();
    hurry = false;
  }

  return {
    show(handed, where, room, more = {}) {
      const out = new Set(more.cut), next: MapView = out.size === 0 ? handed : { ...handed, matters: handed.matters.filter((m) => !m.at || !out.has(homeOf(m.at))) };
      const first = view === null || view.look.ground !== next.look.ground;
      if (first) {
        tiles.clear(); dated.clear(); sprites.clear(); sewn.clear(); now = new Map(); past.clear(); stood.clear(); lived.clear();
        for (const [id, list] of Object.entries(more.holes ?? {})) {
          past.set(id as PlaceId, [...list!]);
          const many = Number(list![list!.length - 1]?.split(' ')[2]);
          if (many > 0) lived.set(id as PlaceId, many);
        }
      }
      [camera, how] = [where, more];
      ratio = more.ratio ?? globalThis.devicePixelRatio ?? 1;
      if (room.w !== size.w || room.h !== size.h || canvas.width !== Math.round(room.w * ratio)) {
        size = { ...room };
        canvas.width = Math.round(room.w * ratio);
        canvas.height = Math.round(room.h * ratio);
      }
      const cut = [...(more.cut ?? [])].sort().join(' ');
      if (given?.view !== handed || given.cut !== cut) {
        given = { view: handed, cut };
        const old = view;
        for (const p of old?.places ?? []) if (p.households?.value !== 0) lived.set(p.id, p.households?.value ?? UNCOUNTED);
        const plan = lay(next, lived), list = items(next, plan, hung = first ? new Map() : hung, out), after = new Map(list.map((i) => [i.id, i])), diff = change(now, after);
        layout = plan;
        hung = new Map([...points(next, plan, hung)].map(([about, p]) => [about, p.place]));
        // Keep the old thread of whatever leaves, and the holes it will make.
        for (const place of diff.leaving) {
          const id = `patch ${place}`, was = now.get(id)!, thread = threadOf(old!.powers.find((p) => p.id === was.held!.whose));
          pulled.set(id, { stitches: toPull(made(was).stitches, plan, place, diff.leaving), thread, way: wayOut(plan, place, diff.leaving), ...(sprites.has(id) && { as: sprites.get(id)! }) });
          const key = `${was.held!.as} ${thread}`;
          past.set(place, [...(past.get(place) ?? []).filter((k) => !k.startsWith(key)), `${key} ${lived.get(place) ?? UNCOUNTED}`]);
        }
        // What nobody held leaves no coloured thread when it burns, but its outline was sewn too.
        for (const [id, item] of after) {
          const was = now.get(id)?.held, place = item.held?.place;
          if (place && was && item.held!.as === 'burned' && was.as !== 'burned' && !diff.leaving.includes(place)) past.set(place, [...(past.get(place) ?? []), `${was.as} - ${lived.get(place) ?? UNCOUNTED}`]);
        }
        // What the needle is still working on goes on, unless the same place changes once more. A town that waits for it looks as it did.
        const seconds = (performance.now() - began) / 1000, still = first || more.still, anew = new Set(diff.jobs.map((j) => j.id));
        const wait = ghosts.filter((w) => !still && w.until > seconds && !anew.has(`patch ${placeOf(w.id)}`)), come = still ? [] : [...diff.waits].map(([id, until]) => ({ id, until, old: now.has(id) ? { ...now.get(id)!, id: `was ${id}` } : null }));
        for (const w of ghosts) if (w.old && !wait.includes(w)) forget(w.old.id);
        for (const w of come) if (w.old) sewn.set(w.old.id, made(now.get(w.id)!));
        for (const id of diff.touched) forget(id);
        for (const id of now.keys()) if (!after.has(id)) now.delete(id);
        jobs = jobs.filter((j) => after.has(j.id) && !anew.has(j.id));
        if (!still) {
          if (jobs.length === 0) began = performance.now();
          const from = jobs.length === 0 ? 0 : seconds;
          for (const w of come) w.until += from;
          jobs.push(...diff.jobs.map((j) => ({ ...j, from: j.from + from })));
        }
        ghosts = [...wait, ...come];
        [view, now, order] = [next, after, list.sort(above)];
        for (const id of diff.touched) if (after.get(id)?.layer === 'land') loosen(after.get(id)!.box, true);
        told = false;
      }
      clearTimeout(sharpen);
      if (kept === 0 || first) kept = wanted();
      else if (kept !== wanted()) sharpen = setTimeout(() => { kept = wanted(); again(); }, REST);
      if (more.still) finish(); else again();
    },
    finish,
    busy: () => jobs.length > 0 || behind,
    close() {
      cancelAnimationFrame(asked);
      clearTimeout(sharpen);
      tiles.clear(); dated.clear(); sprites.clear(); sewn.clear();
      [view, jobs] = [null, []];
    },
    spots(label) {
      if (!view || !layout) return [];
      const said = view.places.map((p) => label?.(p.id) ?? p.name);
      if (named?.view !== view || named.zoom !== camera.zoom || named.said !== said.join()) named = { view, zoom: camera.zoom, said: said.join(), spots: names(view, layout, camera.zoom, order, said, stood) };
      return named.spots;
    },
    where: (about) => (view && layout ? points(view, layout, hung).get(about)?.at ?? null : null),
    stands: () => order.filter((i) => STANDS.test(i.id)).map((i) => i.box),
    holes: () => Object.fromEntries(past) as Holes,
    lines: () => (layout ? [...layout.ways.map((w) => w.line), ...layout.rivers.map((r) => r.line)] : []),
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
