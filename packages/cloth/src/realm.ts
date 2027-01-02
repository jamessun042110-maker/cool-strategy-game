/**
 * The map of lands and rulers. Every ruler has one border, a double seam in the ruler's dye that keeps its width on the page at every size of the map.
 * Along its inside the colour is strongest, towards the middle it grows calm. Mountains, forest and rivers stay visible in the ruler's own dye.
 * `ground` paints everything up to the seams, `over` paints seams, camps and names on top of it, so that a border can be unpicked down to the land.
 */
import steppe from '../steppe.json' with { type: 'json' };
import type { Content } from '@holds/contracts';
import { about, dice, hand, hash } from './chance.ts';
import { dent, draw, felt, punch, type Canvas2D } from './draw.ts';
import { far, type Point } from './path.ts';
import { fade, palette, shade, type Ground } from './palette.ts';
import { letters, width } from './picture.ts';
import { contours, depth, gridOver, label, outline, smooth, type Grid } from './reach.ts';
import { rows, satin, stem, type Stitch } from './sew.ts';
import { lie, weave } from './weave.ts';
import { onCloth } from './where.ts';

// ------------------------------------------------------------------ what it is given

/** The real country as it lies in the content: its sheet, its lands, the stretches of border between them, its rivers, and who ruled where in the first spring. */
export type World = Required<Pick<Content, 'sheets' | 'lands' | 'edges' | 'marks' | 'realms'>>;
/** How a land belongs to its ruler: in full, sworn with a chief of its own, or taken and only held by soldiers. */
export type Hold = 'own' | 'sworn' | 'force';
export interface Held { id: string; whose: string | null; kind?: Hold; claimedBy?: string }
/** `big` stands in sewn letters along the land, `small` in print beneath it. `near` rulers are clear, the others quiet. `seat` is the land with the main camp. `wall` is how much of a long ditch and bank along the border is finished, 0 to 1. `under` is whom this ruler serves: every second strip of the land is in that one's dye. */
export interface Ruler { id: string; big: string; small?: string; near?: boolean; seat?: string; looks?: 'camp' | 'town'; wall?: number; under?: string }
/** 'all', 'first' (you and your neighbours), the id of a land, or a place on the globe in the middle of the page and how many km the page is wide. */
export type Frame = string | { at: readonly [number, number]; km: number };
export interface CountryView {
  size: { w: number; h: number };
  ground: Ground;
  frame: Frame;
  you: string;
  rulers: readonly Ruler[];
  lands: readonly Held[];
  /** A name that belongs to the country and to nobody: a range, a desert, a town far off. */
  signs?: readonly { text: string; at: readonly [number, number] }[];
  /** No names at all. */
  mute?: boolean;
  /** Who held what a year ago. Where the line ran then, the holes of its stitches can still be seen. */
  was?: readonly Held[];
}

// ------------------------------------------------------------------ the dyes

/** One dye for each ruler: the seam, and the field inside it, which may be duller. Neighbours stay apart in grey too, and for somebody who cannot tell red from green. */
const P = palette;
const DYES: Record<string, readonly [string, string?]> = {
  you: [P.saffron],
  kerait: [fade(P.sky, P['deep-woad'], 42)],
  jadaran: [shade(P.mallow, 15)],
  tayichiud: [shade(P.verdigris, -18)],
  tatar: [fade(P.rose, P['ox-red'], 34)],
  suldus: [P.shell, fade(P.shell, P.clay, 38)],
  merkit: [fade(P.clay, P.grey, 22), fade(P.clay, P.grey, 58)],
  naiman: [fade(P.willow, P.bone, 8), fade(P.willow, P.alder, 18)],
  onggirat: [fade(P.bone, P.clay, 42), fade(P.clay, P.bone, 34)],
  oirat: [fade(P.birch, P.grey, 46), fade(P.grey, P.birch, 20)],
  kyrgyz: [fade(P['deep-woad'], P.verdigris, 15)],
  jin: [fade(P.birch, P.grey, 18), fade(P.grey, P.birch, 22)],
  ongut: [fade(P.verdigris, P.bone, 42), fade(P.verdigris, P.bone, 24)],
  xixia: [fade(P.clay, P['ox-red'], 45)],
  uyghur: [fade(P.plum, P.mallow, 50)],
};
const SPARE = [P.leaf, P.sky, P.willow, P.clay, P.mallow, P.rose];
/** `w:kerait` and `n:kerait` have the same dye, and the leader's own power is `w:you`. */
const dyeFor = (id: string): (typeof DYES)[string] | undefined => DYES[id.slice(id.indexOf(':') + 1)];
const seamOf = (id: string): string => dyeFor(id)?.[0] ?? SPARE[hash(id) % SPARE.length]!;
const fieldOf = (id: string): string => dyeFor(id)?.[1] ?? seamOf(id);
const dyeOf = (ground: Ground): string => palette[ground];

// ------------------------------------------------------------------ where everything lies on the page

/** All in px on the page, whatever the size of the map. `outer` and `inner` are the two lines of the seam, `band` is where the field begins, `calm` where the colour has grown quiet. */
export const SEAM = { outer: 3.4, inner: 9.4, band: 12.5, calm: 46 } as const;
export type Box = { x: number; y: number; w: number; h: number };
/** A piece of the page, by its edges. */
export interface Part { left: number; top: number; right: number; bottom: number }
interface Ruled { deep: Float32Array; lands: string; outer: Point[][]; inner: Point[][]; part: Part; seam?: Stitch[][] }
interface Land { id: string; name: string; ground: string; home: string; at: Point; edge: Point[][]; held: Held }
export interface Scene {
  view: CountryView; world: World; k: number; eye: { x: number; y: number; k: number }; dye: string; ratio: number;
  to: (unit: Point) => Point; back: (page: Point) => Point;
  grid: Grid; label: Int16Array; lands: Land[]; of: Map<string, Ruled>;
  /** 1 where a river runs, 2 where a lake lies. */
  wet: Uint8Array; lakes: { name: string; points: Point[] }[]; rivers: { name: string; size: number; w: number; points: Point[] }[];
  /** What already has something on it: names and tents. */
  taken: Box[];
}
export const cellOf = (grid: Grid, x: number, y: number): number =>
  Math.min(grid.h - 1, Math.max(0, Math.round((y - grid.top) / grid.cell - 0.5))) * grid.w + Math.min(grid.w - 1, Math.max(0, Math.round((x - grid.left) / grid.cell - 0.5)));

/** World's lands on the cloth. They never change, so they are laid out once. */
const laid = new WeakMap<World, { lands: Omit<Land, 'held'>[]; seams: { between: readonly (string | null)[]; line: Point[] }[]; rivers: { name: string; size: number; line: Point[] }[]; frame: { left: number; top: number; right: number; bottom: number } }>();
export function layOut(world: World): NonNullable<ReturnType<typeof laid.get>> {
  const known = laid.get(world);
  if (known) return known;
  const sheet = world.sheets[0]!, per = 50 / sheet.scale, put = (p: readonly number[]): Point => [p[0]! * per, p[1]! * per + TOP], at = new Map(world.lands.map((l) => [l.id, put([l.x, l.y])]));
  const first = new Map(world.realms.flatMap((r) => r.lands.map((l) => [l.at, r.id] as const))), lines = world.edges.map((e) => ({ between: e.sides, line: e.path.map(put) }));
  /** The stretches round a land, end to end, until each ring is closed. */
  const rings = (id: string): Point[][] => {
    const left = lines.filter((e) => e.between[0] === id || e.between[1] === id).map((e) => e.line), done: Point[][] = [];
    while (left.length > 0) {
      const ring = [...left.pop()!];
      for (;;) {
        const [x, y] = ring.at(-1)!, next = left.findIndex((l) => [l[0]!, l.at(-1)!].some((p) => p[0] === x && p[1] === y));
        if (next < 0) break;
        const [l] = left.splice(next, 1) as [Point[]];
        ring.push(...(l[0]![0] === x && l[0]![1] === y ? l : [...l].reverse()).slice(1));
      }
      done.push(ring);
    }
    return done;
  };
  const all = {
    lands: world.lands.map((l) => ({ id: l.id, name: l.name, ground: l.ground, home: first.get(l.id) ?? '', at: at.get(l.id)!, edge: rings(l.id) })),
    seams: lines,
    rivers: world.marks.filter((m) => m.kind === 'river').map((m) => ({ name: m.name ?? '', size: Math.min(3, m.size), line: m.path.map(put) })),
    frame: { left: 0, top: TOP, right: sheet.width * per, bottom: sheet.height * per + TOP },
  };
  laid.set(world, all);
  return all;
}
/** The sheet begins two hundred kilometres further north than the relief, and a unit of the relief is two kilometres. */
const TOP = -100;

/** Which piece of the cloth is seen: its middle and how many px a unit has. */
function eye({ size, frame, you, lands, rulers }: CountryView, world: World): { x: number; y: number; k: number } {
  const all = layOut(world), box = (of: readonly Point[]): number[] => [Math.min(...of.map((p) => p[0])), Math.min(...of.map((p) => p[1])), Math.max(...of.map((p) => p[0])), Math.max(...of.map((p) => p[1]))];
  const { left, top, right, bottom } = all.frame;
  if (frame === 'all') {
    // The whole country, without bare strips beside it: a narrow page loses a little of the far west and the far east.
    const k = Math.max(size.h / (bottom - top), Math.min(size.w / (right - left), (size.h / (bottom - top)) * 1.25)), half = size.w / 2 / k;
    const x = Math.min(right - half, Math.max(left + half, 690));
    return { x: right - left < size.w / k ? (left + right) / 2 : x, y: (top + bottom) / 2, k };
  }
  if (typeof frame !== 'string') { const [x, y] = onCloth(frame.at); return { x, y, k: (size.w * 2) / frame.km }; }
  let b: number[];
  if (frame === 'first') {
    // Your own land in the middle, and around it the camps of everybody whose border touches it.
    const near = new Set(rulers.filter((r) => r.near || r.id === you).map((r) => r.id));
    const seen = all.lands.filter((l) => near.has(lands.find((h) => h.id === l.id)?.whose ?? '')).flatMap((l) => (lands.find((h) => h.id === l.id)?.whose === you ? l.edge.flat() : [l.at]));
    // Whoever has lost everything still looks at home, and without a home at the whole country.
    const home = seen.length > 1 ? seen : all.lands.filter((l) => l.home === you).flatMap((l) => l.edge.flat());
    b = box(home.length > 1 ? home : [[left, top], [right, bottom]]);
  } else b = box(all.lands.find((l) => l.id === frame)?.edge.flat() ?? [[left, top], [right, bottom]]);
  const pad = frame === 'first' ? 1.14 : 1.5, k = Math.min(size.w / ((b[2]! - b[0]!) * pad), size.h / ((b[3]! - b[1]!) * pad), 9);
  return { x: (b[0]! + b[2]!) / 2, y: (b[1]! + b[3]!) / 2, k };
}

const ROOM = 56;
/** Lays everything out for a view. `before` is a scene of the same piece of the country: what has not changed since is taken over from it. */
export function scene(view: CountryView, world: World, ratio: number, before?: Scene): Scene {
  const held = new Map(view.lands.map((l) => [l.id, l])), whose = (l: { id: string }): Held => held.get(l.id) ?? { id: l.id, whose: null };
  const frame = before ?? framed(view, world), { grid, label: at } = frame, lands = frame.lands.map((l): Land => ({ ...l, held: whose(l) })), of = new Map<string, Ruled>();
  for (const { id } of view.rulers) {
    const mine = lands.map((l) => l.held.whose === id), key = mine.map(Number).join(''), had = before?.of.get(id);
    if (had?.lands === key) {
      // The line is the same. Its threads are too, unless the ruler is a neighbour now or the cloth has another dye.
      const { deep, lands, outer, inner, part } = had, dyed = (s: Pick<Scene, 'view'>): string => `${s.view.ground} ${s.view.you} ${s.view.rulers.find((r) => r.id === id)?.near === true}`;
      of.set(id, before && dyed(before) === dyed({ view }) ? had : { deep, lands, outer, inner, part });
      continue;
    }
    const deep = depth(grid, (i) => at[i]! >= 0 && mine[at[i]!]!);
    if (!deep.some((d) => d > 0)) continue;
    const outer = contours(grid, deep, SEAM.outer).map((l) => smooth(l));
    of.set(id, { deep, lands: key, outer, inner: contours(grid, deep, SEAM.inner).map((l) => smooth(l)), part: around(outer.flat()) });
  }
  return { ...frame, view, world, dye: dyeOf(view.ground), ratio, lands, of, taken: [] };
}
const around = (points: readonly Point[]): Part => points.reduce((b, [x, y]) => ({ left: Math.min(b.left, x), top: Math.min(b.top, y), right: Math.max(b.right, x), bottom: Math.max(b.bottom, y) }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });

/** All of it that depends on the piece of the country that is seen, and not on who rules there. */
function framed(view: CountryView, world: World): Pick<Scene, 'k' | 'eye' | 'to' | 'back' | 'grid' | 'label' | 'wet' | 'lakes' | 'rivers'> & { lands: Omit<Land, 'held'>[] } {
  const all = layOut(world), look = eye(view, world), { x, y, k } = look, { size } = view;
  const to = ([u, v]: Point): Point => [(u - x) * k + size.w / 2, (v - y) * k + size.h / 2], back = ([u, v]: Point): Point => [(u - size.w / 2) / k + x, (v - size.h / 2) / k + y];
  const grid = gridOver({ left: -ROOM, top: -ROOM, right: size.w + ROOM, bottom: size.h + ROOM }, 2);
  const lands = all.lands.map((l) => ({ ...l, at: to(l.at), edge: l.edge.map((ring) => ring.map(to)) }));
  const at = label(grid, lands.map((l) => l.edge.map(outline)));
  // Past the edge of the first map the land goes on, so nobody has a seam there.
  const [l0, t0] = to([all.frame.left, all.frame.top]), [r0, b0] = to([all.frame.right, all.frame.bottom]), first = cellOf(grid, l0 + 5, t0 + 5), last = cellOf(grid, r0 - 5, b0 - 5);
  const [x0, x1, y0, y1] = [first % grid.w, last % grid.w, Math.floor(first / grid.w), Math.floor(last / grid.w)];
  for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) { const u = Math.min(x1, Math.max(x0, i)), v = Math.min(y1, Math.max(y0, j)); if (u !== i || v !== j) at[j * grid.w + i] = at[v * grid.w + u]!; }
  const seen = (p: Point): boolean => p[0] > -40 && p[1] > -40 && p[0] < size.w + 40 && p[1] < size.h + 40, wet = new Uint8Array(grid.w * grid.h);
  const rivers = all.rivers.map((r) => ({ name: r.name, size: r.size, w: (r.size === 3 ? 3.5 : r.size === 2 ? 2.3 : 1.5) * Math.min(1.9, k ** 0.45), points: r.line.map(to) })).filter((r) => r.points.some(seen));
  const lakes = (steppe.lakes as unknown as [string, number[]][]).map(([name, flat]) => ({ name, points: Array.from({ length: flat.length / 2 }, (_, i) => to([flat[2 * i]!, flat[2 * i + 1]!])) })).filter((l) => l.points.some(seen));
  for (const { points } of rivers) for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!], n = Math.ceil(far(a, b) / 2);
    for (let q = 0; q <= n; q++) { const px = a[0] + ((b[0] - a[0]) * q) / (n || 1), py = a[1] + ((b[1] - a[1]) * q) / (n || 1); if (seen([px, py])) wet[cellOf(grid, px, py)] = 1; }
  }
  label(grid, lakes.map((l) => [outline(l.points)])).forEach((v, i) => { if (v >= 0) wet[i] = 2; });
  return { k, eye: look, to, back, grid, label: at, lands, wet, lakes, rivers };
}

/** The piece of the page on which two scenes of the same frame differ, with room for what a border does on both sides of it. Null if they are alike. */
export function differ(a: Pick<Scene, 'lands' | 'grid' | 'label' | 'k' | 'view'>, b: Pick<Scene, 'lands'>): Part | null {
  const same = a.lands.map((l, i) => { const q = b.lands[i]!.held, p = l.held; return p.whose === q.whose && (p.kind ?? 'own') === (q.kind ?? 'own') && p.claimedBy === q.claimedBy; }), { grid } = a, points: Point[] = [];
  if (same.every(Boolean)) return null;
  for (let j = 0; j < grid.h; j += 2) for (let i = 0; i < grid.w; i += 2) { const l = a.label[j * grid.w + i]!; if (l >= 0 && !same[l]) points.push([grid.left + i * grid.cell, grid.top + j * grid.cell]); }
  if (points.length === 0) return null;
  const p = around(points), m = calmBy(a.k) + 18, { size } = a.view;
  return { left: Math.max(0, Math.floor(p.left - m)), top: Math.max(0, Math.floor(p.top - m)), right: Math.min(size.w, Math.ceil(p.right + m)), bottom: Math.min(size.h, Math.ceil(p.bottom + m)) };
}
/** The piece of the page on which the holes of last year's line lie. */
export function holes(s: Scene): Part | null {
  const was = s.view.was && new Map(s.view.was.map((l) => [l.id, l]));
  return was ? differ(s, { lands: s.lands.map((l) => ({ ...l, held: { ...l.held, whose: was.get(l.id)?.whose ?? null } })) }) : null;
}
const calmBy = (k: number): number => SEAM.calm * Math.max(1, k ** 0.7);

// ------------------------------------------------------------------ the land itself

const { relief } = steppe, digit = (s: string, i: number): number => { const c = s.charCodeAt(i); return c < 58 ? c - 48 : c - 87; };
/** `hill`: 8 is level, more lies in the light, less in the shadow. `rough`: 0 to 9. `alt`: 400 m each. */
function rises(what: 'hill' | 'rough' | 'alt', [u, v]: Point): number {
  const x = Math.min(relief.w - 1.001, Math.max(0, (u - relief.x) / relief.cell - 0.5)), y = Math.min(relief.h - 1.001, Math.max(0, (v - relief.y) / relief.cell - 0.5)), i = Math.floor(x), j = Math.floor(y), s = relief[what];
  const row = (q: number): number => digit(s, q * relief.w + i) * (1 - x + i) + digit(s, q * relief.w + i + 1) * (x - i);
  return row(j) * (1 - y + j) + row(j + 1) * (y - j);
}
const meet = (a: Box, b: Box): boolean => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

/** Cloth, fields, water, the quiet lines between the lands of one ruler, mountains and trees. With `part`, only that piece of the page. */
export function ground(g: Canvas2D, s: Scene, part: Part = { left: 0, top: 0, right: s.view.size.w, bottom: s.view.size.h }): void {
  g.save();
  g.beginPath();
  g.rect(part.left, part.top, part.right - part.left, part.bottom - part.top);
  g.clip();
  const { view: { you, rulers }, dye, k, grid, lands, ratio } = s, on = (t: Stitch): boolean => Math.max(t.x1, t.x2) > part.left - 4 && Math.min(t.x1, t.x2) < part.right + 4 && Math.max(t.y1, t.y2) > part.top - 4 && Math.min(t.y1, t.y2) < part.bottom + 4, land = (x: number, y: number): Land | undefined => lands[s.label[cellOf(grid, x, y)]!];
  lie(g, weave(g, dye, ratio), dye, part, ratio);
  // Bare cloth: nobody rules here. Only a shadow of the hills, and here and there a stone of the desert.
  const under: Stitch[] = [], h = hand('bare'), { size } = s.view;
  for (let y = 6; y < size.h; y += 7) for (let x = 6; x < size.w; x += 9) {
    const px = x + about(h, 4), py = y + about(h, 3), luck = h(), turn = about(h, 0.35), l = land(px, py);
    if (px < part.left - 12 || px > part.right + 12 || py < part.top - 12 || py > part.bottom + 12) continue;
    const hill = rises('hill', s.back([px, py])) - 8;
    if (!l || l.held.whose !== null) continue;
    if (Math.abs(hill) > 1 && luck < 0.75) {
      const long = 5 + Math.abs(hill) * 0.9, a = 0.5 + turn, dx = (Math.cos(a) * long) / 2, dy = (Math.sin(a) * long) / 2;
      under.push({ x1: px - dx, y1: py + dy, x2: px + dx, y2: py - dy, w: 1.5, thread: hill > 0 ? shade(dye, 34) : shade(dye, -70), shade: 40 });
    } else if (/desert/.test(l.ground) && luck < 0.1) under.push({ x1: px, y1: py, x2: px + 3, y2: py + 0.6, w: 1.6, thread: fade(palette.clay, dye, 45), shade: 60 });
  }
  draw(g, under);

  const quietAt = calmBy(k);
  for (const ruler of rulers) {
    const o = s.of.get(ruler.id);
    if (!o || o.part.left > part.right || o.part.right < part.left || o.part.top > part.bottom || o.part.bottom < part.top) continue;
    const me = ruler.id === you, field = fieldOf(ruler.id), inner = contours(grid, o.deep, SEAM.band).map((l) => smooth(l)), angle = me ? 24 : 20 + (hash(`lies ${ruler.id}`) % 5) * 11, a = (angle * Math.PI) / 180, lines: Stitch[] = [];
    felt(g, contours(grid, o.deep, 1).map((l) => outline(smooth(l))), shade(dye, -120));
    felt(g, inner.map(outline), fade(shade(field, -95), dye, me ? 25 : 45));
    for (const t of rows(inner.map(outline), angle, field, `fill ${ruler.id}`, 'field', 1, 0.86, true)) {
      if (!on(t)) continue;
      const x = (t.x1 + t.x2) / 2, y = (t.y1 + t.y2) / 2, l = land(x, y), across = y * Math.cos(a) - x * Math.sin(a);
      if (!l) continue;
      // Taken and only held: the same thread in open stitches, with the cloth between them.
      if (l.held.kind === 'force' && (Math.floor(across / 3.6) % 2 !== 0 || hash(`${Math.round(t.x1)}`) % 4 === 0)) continue;
      // Sworn with a chief of its own: every second strip stays in the dye of the people who live there. Your own clans have yours, only paler.
      const strip = (l.held.kind === 'sworn' || ruler.under !== undefined) && Math.floor(across / 13) % 2 === 0, base = !strip ? field : ruler.under !== undefined && l.held.kind !== 'sworn' ? fieldOf(ruler.under) : l.home === ruler.id || !dyeFor(l.home) ? fade(field, palette.bone, 42) : fieldOf(l.home);
      const calm = Math.min(1, Math.max(0, (o.deep[cellOf(grid, x, y)]! - SEAM.band) / quietAt)), hill = rises('hill', s.back([x, y])) - 8;
      const quiet = me ? 4 + calm * 16 : ruler.near ? 20 + calm * 30 : 40 + calm * 26;
      // In steps, so that the picture keeps few colours.
      t.thread = shade(fade(base, dye, Math.round(quiet / 6) * 6), Math.max(-100, Math.min(70, Math.round((hill * (hill < 0 ? 13 : 7) + (dice(t.x1, t.y1) + dice(t.x2, t.y2) - 1) * 11) / 10) * 10)));
      t.shade = 90;
      lines.push(t);
    }
    draw(g, lines);
  }

  const blue = fade(palette.sky, palette['deep-woad'], 34), water = s.rivers.flatMap((r) => stem(r.points, r.w, blue, `river ${r.name}`, r.w / 2).filter(on).map((t) => ({ ...t, shade: 150 })));
  // A dark bank on both sides keeps the thread apart from whatever it crosses.
  draw(g, water.map((t) => ({ ...t, w: t.w * 1.75, thread: shade(palette['deep-woad'], -75), shade: 0 })));
  draw(g, water);
  for (const [n, { points }] of s.lakes.entries()) {
    felt(g, [outline(points)], shade(palette['deep-woad'], -30));
    draw(g, [...satin(points, 2, fade(palette.sky, palette['deep-woad'], 45), `lake ${n}`, 2), ...stem([...points, points[0]!], 1.6, fade(palette.bone, palette['deep-woad'], 30), `shore ${n}`)]);
  }

  const quiet: Stitch[] = [], whose = new Map(lands.map((l) => [l.id, l.held.whose]));
  for (const { between: [a, b], line } of layOut(s.world).seams) {
    const r = whose.get(a ?? '');
    if (r && b && r === whose.get(b)) quiet.push(...stem(line.map(s.to), 1.7, fade(shade(fieldOf(r), -80), dye, 30), `between ${a} ${b}`));
  }
  draw(g, quiet.filter(on));
  rough(g, s, part);
  if (s.view.was) old(g, s, s.view.was);
  g.restore();
}

/** Where the seam ran before, the needle has left its holes. */
function old(g: Canvas2D, s: Scene, was: readonly Held[]): void {
  const then = scene({ ...s.view, lands: was }, s.world, s.ratio, s);
  for (const [id, o] of then.of) {
    if (s.of.get(id)?.lands === o.lands) continue;
    const left = new Map<string, Stitch[]>();
    for (const t of seam(then, id).flat()) if (moved(then, s, id, t)) { const l = s.lands[s.label[cellOf(s.grid, t.x1, t.y1)]!]?.held.whose ?? ''; left.set(l, [...(left.get(l) ?? []), t]); }
    for (const [whose, line] of left) { const cloth = whose ? shade(fade(fieldOf(whose), s.dye, 30), -30) : s.dye; dent(g, line.filter((t) => t.w > 3.6), cloth); punch(g, line.map((t): Point => [t.x1, t.y1]), cloth); }
  }
}
/** Whether a stitch of this ruler's seam in one scene has none beside it in the other. */
export function moved(from: Scene, to: Scene, id: string, t: Stitch): boolean {
  const c = cellOf(from.grid, (t.x1 + t.x2) / 2, (t.y1 + t.y2) / 2), a = from.of.get(id)?.deep[c] ?? 0, b = to.of.get(id)?.deep[c] ?? 0;
  return Math.abs(a - b) > 2.5;
}

/** Mountains and trees, each in the dye of whoever rules there. */
function rough(g: Canvas2D, s: Scene, part: Part): void {
  const { view: { size, rulers, you }, dye, grid } = s, things: [number, Stitch[]][] = [], stands: [Point, number][] = [], pick = hand('peaks');
  const dry = (x: number, y: number, by: number): boolean => [-1, -0.5, 0, 0.5, 1].every((u) => [-1, 0, 0.6].every((v) => s.wet[cellOf(grid, x + u * by, y + v * by)] === 0));
  for (let y = 4; y < size.h + 10; y += 8) for (let x = 4; x < size.w; x += 8) {
    const px = x + about(pick, 6), py = y + about(pick, 6), luck = pick(), grow = pick(), u = s.back([px, py]), cell = cellOf(grid, px, py), l = s.lands[s.label[cell]!];
    if (!l) continue;
    const harsh = rises('rough', u), alt = rises('alt', u), ruler = rulers.find((r) => r.id === l.held.whose), d = ruler ? s.of.get(ruler.id)!.deep[cell]! : 99;
    const peak = harsh >= 6.6 || (harsh >= 5.6 && alt >= 4.6), tree = !peak && /forest|woodland/.test(l.ground) && harsh >= 1.6 && luck < 0.5;
    if (d < 17 || !(peak || tree) || !dry(px, py, peak ? 12 : 7)) continue;
    const room = peak ? 27 - alt * 0.9 : 11;
    if (stands.some(([q, r]) => far(q, [px, py]) < (r + room) / 2 + 2)) continue;
    stands.push([[px, py], room]);
    if (px < part.left - 24 || px > part.right + 24 || py < part.top - 24 || py > part.bottom + 24) continue;
    const me = l.held.whose === you, base = ruler ? fade(fieldOf(ruler.id), dye, me ? 24 : 44) : fade(palette.clay, dye, 58), key = `peak ${Math.round(u[0])} ${Math.round(u[1])}`, q = hand(key), ink = shade(base, -130);
    if (tree) {
      const big = 8 + grow * 5;
      things.push([py, [...satin([[px + about(q, 0.6), py - big], [px + big * 0.34, py], [px - big * 0.34, py]], 82, shade(base, -72), `${key} t`, 1.5), ...stem([[px, py], [px, py + 3]], 1.4, ink, `${key} s`)]]);
      continue;
    }
    const big = (9 + alt * 1.5) * (0.8 + grow * 0.5), top: Point = [px + about(q, 2), py - big * 0.66], left: Point = [px - big * (0.62 + about(q, 0.1)), py + big * 0.2], right: Point = [px + big * (0.66 + about(q, 0.1)), py + big * (0.2 + about(q, 0.05))], foot: Point = [px + about(q, 2) + big * 0.1, py + big * 0.24];
    const snow = alt >= 6.5 ? satin([top, [top[0] + big * 0.2, top[1] + big * 0.3], [top[0] - big * 0.02, top[1] + big * 0.22], [top[0] - big * 0.2, top[1] + big * 0.32]], 70, palette.birch, `${key} s`, 1.3) : [];
    things.push([py, [...satin([top, foot, left], 62, shade(base, 34), `${key} l`, 1.8), ...satin([top, right, foot], -58, shade(base, -70), `${key} r`, 1.8), ...stem([left, top, right], 1.5, ink, `${key} o`), ...snow]]);
  }
  for (const [, t] of things.sort((a, b) => a[0] - b[0])) draw(g, t);
}

// ------------------------------------------------------------------ what lies on top

/** One ruler's seam, line by line, each in the order in which it is sewn: the thick one, what lies between, and the thin one. */
export function seam(s: Scene, id: string): Stitch[][] {
  const o = s.of.get(id);
  if (!o) return [];
  if (o.seam) return o.seam;
  const me = id === s.view.you, near = s.view.rulers.find((r) => r.id === id)?.near === true, hue = me || near ? seamOf(id) : fade(seamOf(id), s.dye, 14), w = me ? 5 : 4.3, shut = (ring: Point[]): Point[] => [...ring, ring[0]!];
  const run = (rings: Point[][], wide: number, thread: string, key: string, step: number): Stitch[][] => rings.map((r, i) => stem(shut(r), wide, thread, `${key} ${id} ${i}`, step).map((t) => ({ ...t, shade: 170 })));
  return (o.seam = [
    ...run(o.outer, w, hue, 'seam', w / 2.6),
    // Only you have a light thread between the two. So you are found at once, also where there are no colours.
    ...(me ? run(contours(s.grid, o.deep, (SEAM.outer + SEAM.inner) / 2 + 0.5).map((r) => smooth(r)), 2.6, palette.cream, 'light', 1.3) : []),
    ...run(o.inner, w * 0.56, shade(hue, 18), 'second', w / 3.4),
  ]);
}

/** The long border of the Jin as it was in 1190: a ditch, a low bank of earth behind it, and a small fort here and there. No wall of stone, and no towers. */
export function wall(s: Scene, id: string, built: number): Stitch[] {
  const o = s.of.get(id), all: Stitch[] = [], earth = fade(palette.clay, palette.grey, 22), ring = (level: number): Point[][] => contours(s.grid, o!.deep, level).map((l) => smooth(l, 6, 4)).map((l) => [...l, l[0]!]);
  if (!o) return all;
  /** It was dug in pieces by different people, and not all of it at once. A piece lies where it lies in the country, whatever the size of the map. */
  const dug = (x: number, y: number): boolean => { const [u, v] = s.back([x, y]), turn = (u * 0.8 + v * 0.6) / 200 + 0.2; return turn - Math.floor(turn) < built; };
  for (const line of ring(16)) all.push(...stem(line, 3.6, palette.soot, 'ditch').map((t) => ({ ...t, shade: 20 })));
  // Beaten earth in three rows, the middle one highest and palest.
  for (const [level, w, tone] of [[19.6, 2.7, -48], [25, 2.7, -62], [22.3, 3.2, 12]] as const) for (const line of ring(level)) all.push(...stem(line, w, shade(earth, tone), `bank ${level}`).map((t) => ({ ...t, shade: 110 })));
  // Here and there a small fort: four low banks round a yard.
  for (const line of ring(27)) for (let i = 1, gone = 90; i < line.length; i++) {
    const [x, y] = line[i]!;
    gone += far(line[i - 1]!, [x, y]);
    if (gone < 190 || !dug(x, y) || x < 12 || y < 12 || x > s.view.size.w - 12 || y > s.view.size.h - 12) continue;
    gone = 0;
    const yard: Point[] = [[x - 6.5, y - 5.5], [x + 6, y - 6], [x + 6.8, y + 5.6], [x - 6.2, y + 6]];
    all.push(...satin(yard, 20, shade(earth, -120), `yard ${i}`, 1.8), ...stem([...yard, yard[0]!], 2.9, shade(earth, 28), `fort ${i}`).map((t) => ({ ...t, shade: 150 })));
  }
  return built >= 1 ? all : all.filter((t) => dug((t.x1 + t.x2) / 2, (t.y1 + t.y2) / 2));
}

/** The second seam along a land that somebody else calls theirs as well: in that ruler's dye, side by side with the first. */
function claims(s: Scene): Sign[] {
  return s.lands.flatMap((l, n) => {
    const by = l.held.claimedBy, free = l.held.whose === null;
    if (!by || by === l.held.whose) return [];
    const deep = depth(s.grid, (i) => s.label[i] === n), sewn = contours(s.grid, deep, free ? 4 : 16).flatMap((r, i) => { const ring = smooth(r); return stem([...ring, ring[0]!], 3.2, seamOf(by), `claim ${l.id} ${i}`, 1.5).filter((_, q) => q % 9 < 6).map((t) => ({ ...t, shade: 170 })); });
    return [{ key: `claim ${l.id} ${by} ${free}`, paint: (g: Canvas2D) => draw(g, sewn) }];
  });
}

/** A small name in print, with the dye of the cloth round it so that it can be read on any stitch. */
function word(g: Canvas2D, text: string, x: number, y: number, px: number, dye: string, ink: string = palette.cream, slanted = true): void {
  g.font = `${slanted ? 'italic ' : ''}600 ${px}px Vollkorn`;
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.lineWidth = 3.6;
  g.strokeStyle = shade(dye, -130);
  g.strokeText(text, x, y);
  g.fillStyle = ink;
  g.fillText(text, x, y);
}
const wordWidth = (g: Canvas2D, text: string, px: number): number => { g.font = `italic 600 ${px}px Vollkorn`; return g.measureText(text).width; };

/** Where a ruler lives, so small that only its outline speaks: a round tent in the ruler's dye, or a town behind a wall. */
function seat([x, y]: Point, big: number, dye: string, looks: 'camp' | 'town', key: string): Stitch[] {
  const at = (u: number, v: number): Point => [x + (u * big) / 100, y + (v * big) / 100], ink = shade(dye, -185), light = shade(dye, 75), line = Math.max(1.3, big * 0.07), yarn = Math.max(1.3, big * 0.085);
  const part = (points: Point[], angle: number, thread: string, name: string): Stitch[] => [...satin(points, angle, thread, `${key} ${name}`, yarn), ...stem([...points, points[0]!], line, ink, `${key} ${name} o`)];
  if (looks === 'town') return [
    ...part([at(-18, -62), at(0, -78), at(20, -61), at(13, -36), at(-12, -36)], 90, shade(dye, 20), 'hall'),
    ...part([at(-56, -38), at(-34, -38), at(-34, -30), at(-12, -30), at(-12, -38), at(12, -38), at(12, -30), at(34, -30), at(34, -39), at(56, -38), at(55, 24), at(-54, 25)], 90, light, 'wall'),
    ...part([at(-11, -6), at(11, -6), at(11, 24), at(-11, 24)], 90, ink, 'gate'),
  ];
  return [
    ...part([at(-48, -14), at(0, -8), at(48, -14), at(45, 24), at(0, 30), at(-46, 24)], 90, shade(palette.bone, -6), 'wall'),
    ...part([at(-56, -12), at(-30, -40), at(-10, -54), at(12, -54), at(32, -39), at(57, -12), at(0, -2)], 62, light, 'roof'),
    ...part([at(-10, -3), at(11, -3), at(11, 28), at(-10, 28)], 90, ink, 'door'),
  ];
}

/** Something that lies on the map above every border: a claim, a ruler's tent, or a name. Two with the same key look the same and stand in the same place. */
export interface Sign { key: string; paint: (g: Canvas2D) => void }

/** Walls and seams. */
export function seams(g: Canvas2D, s: Scene): void {
  const { you, rulers } = s.view;
  for (const r of rulers) if (r.wall) draw(g, wall(s, r.id, r.wall));
  for (const r of inOrder(rulers, you)) for (const line of seam(s, r.id)) draw(g, line);
}
/** Yours is sewn last, so nobody's lies over it. */
export const inOrder = (rulers: readonly Ruler[], you: string): Ruler[] => [...rulers].sort((a, b) => (a.id === you ? 1 : 0) - (b.id === you ? 1 : 0));

/** Claims, camps and names, each in its place. `g` is only asked how wide a word is. */
export function signs(g: Canvas2D, s: Scene): Sign[] {
  const { view: { you, rulers, mute, size } } = s, all: Sign[] = claims(s);
  s.taken.length = 0;
  for (const r of rulers) {
    const l = s.lands.find((q) => q.id === r.seat), me = r.id === you, big = (me ? 27 : r.near ? 20 : 18) * Math.min(1.5, Math.max(1, s.k ** 0.5));
    if (!l || l.held.whose !== r.id || l.at[0] < -20 || l.at[1] < 0 || l.at[0] > size.w + 20 || l.at[1] > size.h + 20) continue;
    all.push({ key: `seat ${r.id} ${l.id} ${r.looks ?? ''}`, paint: (to) => draw(to, seat(l.at, big, seamOf(r.id), r.looks ?? 'camp', r.id)) });
    s.taken.push({ x: l.at[0], y: l.at[1] - big * 0.1, w: big * 1.15 + 6, h: big * 0.9 + 5 });
  }
  if (!mute) names(g, s, all);
  return all;
}

const GAP = 0.2;
/** The big names as large as the calm middle allows, level or nearly so, and in two lines where that makes them larger. Then the country's own names, wherever there is still room. */
function names(g: Canvas2D, s: Scene, all: Sign[]): void {
  const print = (text: string, x: number, y: number, px: number, dye: string, ink?: string, slanted = true): void => void all.push({ key: `${text} ${Math.round(x)} ${Math.round(y)} ${px}`, paint: (to) => word(to, text, x, y, px, dye, ink, slanted) });
  const { view: { size, you, rulers, signs = [] }, grid } = s, wanted = s.lands.map((l) => l.held.claimedBy !== undefined), room = (o: Ruled, x: number, y: number, w: number, h: number, near: number, anywhere: boolean): boolean => {
    for (const v of [-0.5, 0, 0.5]) for (let u = -0.5; u <= 0.501; u += 0.125) { const c = cellOf(grid, x + u * w, y + v * h); if (o.deep[c]! < near || (!anywhere && wanted[s.label[c]!])) return false; }
    return true;
  };
  for (const r of [...rulers].sort((a, b) => (a.id === you ? 0 : a.near ? 1 : 2) - (b.id === you ? 0 : b.near ? 1 : 2))) {
    const o = s.of.get(r.id);
    if (!o) continue;
    const me = r.id === you, words = r.big.split(' '), ways = words.length > 1 ? [[r.big], words] : [[r.big]], px = me ? 19 : r.near ? 15 : 14, ones = ways.map((lines) => Math.max(...lines.map((l) => width(l, 1, GAP))));
    const spots: [x: number, y: number, deep: number][] = [];
    for (let y = 14; y < size.h - 12; y += 6) for (let x = 20; x < size.w - 20; x += 8) { const deep = o.deep[cellOf(grid, x, y)]!; if (deep > SEAM.outer + 5) spots.push([x, y, deep]); }
    spots.sort((p, q) => Math.min(q[2], 80) - Math.min(p[2], 80));
    let best: { x: number; y: number; high: number; lines: string[]; small: string; wide: number; worth: number } | undefined;
    // Where the calm middle is too small, a name first comes nearer to the seam, then it does without the line beneath it. A land that two rulers want is left free as long as there is another place.
    for (const [near, small, anywhere] of [[SEAM.inner + (me ? 3 : 6), r.small, false], [SEAM.inner - 1, r.small, false], [SEAM.inner - 1, r.small, true], [SEAM.inner - 1, '', true], [SEAM.outer, '', true]] as const) {
      if (best) break;
      const low = small ? px + 4 : 0, wide = small ? wordWidth(g, small, px) : 0;
      for (const [n, lines] of ways.entries()) for (let high = me ? 30 : r.near ? 28 : 23; high >= 11; high -= 1.5) {
        if (best && high * 3 + 24 < best.worth) break;
        const w = Math.max(wide, ones[n]! * high), h = high * (lines.length * 1.35 - 0.35) + low;
        // The calmest places come first, so the first one that is large enough is the best one.
        for (const [x, y, deep] of spots) {
          if (deep < near + Math.min(w, h) / 2) break;
          const worth = high * 3 + Math.min(deep, 80) * 0.3;
          if (best && worth <= best.worth) break;
          if (x < w / 2 + 12 || x > size.w - w / 2 - 12 || y < h / 2 + 8 || y > size.h - h / 2 - 6 || !room(o, x, y, w, h, near, anywhere) || s.taken.some((t) => meet(t, { x, y, w: w + 6, h: h + 4 }))) continue;
          best = { x, y: y - h / 2, high, lines, small: small ?? '', wide, worth };
          break;
        }
      }
    }
    if (!best) {
      // Too small for any sewn name. Whoever matters stands there in print, and may lie on the seam.
      if (!me && !r.near) continue;
      const text = r.big.charAt(0) + r.big.slice(1).toLowerCase(), w = wordWidth(g, text, 15);
      let spot: [number, number, number] | undefined;
      for (let y = 14; y < size.h - 10; y += 4) for (let x = w / 2 + 6; x < size.w - w / 2 - 6; x += 4) { const d = o.deep[cellOf(grid, x, y)]!; if (d > 4 && (!spot || d > spot[0]) && !s.taken.some((t) => meet(t, { x, y, w: w - 6, h: 13 }))) spot = [d, x, y]; }
      if (spot) { print(text, spot[1], spot[2] + 5, 15, s.dye, palette.cream, false); s.taken.push({ x: spot[1], y: spot[2], w, h: 15 }); }
      continue;
    }
    const { x, y, high, lines, small, wide } = best, low = small ? px + 4 : 0, field = fieldOf(r.id), sewn = lines.flatMap((l, i) => letters(l, [x - width(l, high, GAP) / 2, y + high + i * high * 1.35], high, me ? palette.cream : r.near ? fade(palette.cream, palette.bone, 45) : fade(palette.bone, s.dye, 8), `${l} ${r.id}`, GAP)), foot = y + high * (lines.length * 1.35 - 0.35);
    const rim = sewn.map((t) => ({ ...t, x1: t.x1 + 0.6, x2: t.x2 + 0.6, y1: t.y1 + 1, y2: t.y2 + 1, w: t.w + (me ? 3.4 : 4.2), thread: shade(fade(field, s.dye, me ? 62 : 80), me ? -130 : -165), shade: 0 }));
    all.push({ key: `${r.id} ${lines.join(' ')} ${Math.round(x)} ${Math.round(y)} ${high}`, paint: (to) => { draw(to, rim); draw(to, sewn); } });
    if (small) print(small, x, foot + px + 1, px, s.dye);
    s.taken.push({ x, y: (y + foot + low) / 2, w: Math.max(wide, ...lines.map((l) => width(l, high, GAP))), h: foot + low - y });
  }
  const free = (x: number, y: number, w: number, h: number): boolean => x - w / 2 > 6 && x + w / 2 < size.w - 6 && y - h / 2 > 4 && y + h / 2 < size.h - 4 && !s.taken.some((t) => meet(t, { x, y, w: w + 8, h: h + 3 }));
  // Your own camp has its name beside it.
  const home = s.lands.find((l) => l.id === rulers.find((r) => r.id === you)?.seat);
  if (home && home.held.whose === you) {
    const w = wordWidth(g, home.name, 14), [x, y] = home.at, spot = ([[x, y + 21], [x + w / 2 + 20, y + 3], [x - w / 2 - 20, y + 3], [x, y - 24]] as Point[]).find(([u, v]) => free(u, v, w - 8, 12));
    if (spot) { print(home.name, spot[0], spot[1] + 5, 14, s.dye, palette.cream, false); s.taken.push({ x: spot[0], y: spot[1], w, h: 15 }); }
  }
  /** Nothing small lies on a seam. */
  const clear = (x: number, y: number, w: number, lake = false): boolean => [-0.5, -0.38, -0.25, -0.12, 0, 0.12, 0.25, 0.38, 0.5].every((u) => [-5, 0, 5].every((v) => { const c = cellOf(grid, x + u * w, y + v), r = s.lands[s.label[c]!]?.held.whose, wet = s.wet[c]!; return (wet === 0 || (lake && wet === 2)) && (!r || (s.of.get(r)?.deep[c] ?? 99) > SEAM.inner + 3); }));
  for (const { text, at } of signs) {
    const [x, y] = s.to(onCloth(at)), w = wordWidth(g, text, 14);
    const spot = [0, 16, -16, 32, -32, 48].flatMap((v) => [0, 24, -24, 48, -48].map((u): Point => [x + u, y + v])).find(([u, v]) => free(u, v, w, 16) && clear(u, v, w));
    if (x < -30 || y < -10 || x > size.w + 30 || y > size.h + 30 || !spot) continue;
    print(text, spot[0], spot[1] + 5, 14, s.dye);
    s.taken.push({ x: spot[0], y: spot[1], w, h: 16 });
  }
  waters(g, s, free, clear, print);
}

/** Names of lakes and of the great rivers, beside the thread where it runs nearly level. */
function waters(g: Canvas2D, s: Scene, free: (x: number, y: number, w: number, h: number) => boolean, clear: (x: number, y: number, w: number, lake?: boolean) => boolean, print: (text: string, x: number, y: number, px: number, dye: string, ink?: string) => void): void {
  const pale = fade(palette.sky, palette.cream, 42), deep = palette['deep-woad'], put = (text: string, x: number, y: number, px: number): void => { print(text, x, y + 5, px, deep, pale); s.taken.push({ x, y, w: wordWidth(g, text, px), h: 15 }); };
  for (const { name, points: pts } of s.lakes) {
    if (!name) continue;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys), w = wordWidth(g, name, 14);
    if (right < 0 || left > s.view.size.w || bottom < 0 || top > s.view.size.h || (right - left) * (bottom - top) < 420) continue;
    const mx = (left + right) / 2, my = (top + bottom) / 2, spot = ([[mx, my], [mx, bottom + 11], [mx, top - 11], [right + w / 2 + 6, my], [left - w / 2 - 6, my], [right + w / 2 + 6, top + 10], [left - w / 2 - 6, bottom - 10]] as Point[]).concat(pts.filter((_, i) => i % 12 === 0)).find(([x, y]) => free(x, y, w, 15) && clear(x, y, w, true));
    if (spot) put(name, spot[0], spot[1], 14);
  }
  const done = new Set<string>(), least = s.k < 1.4 ? 3 : s.k < 2.6 ? 2 : 1;
  for (const river of [...s.rivers].sort((a, b) => b.size - a.size || b.points.length - a.points.length)) {
    if (river.size < least || done.has(river.name)) continue;
    const pts = river.points, w = wordWidth(g, river.name, 13);
    let best: [number, Point] | undefined;
    for (let i = 0; i < pts.length; i++) for (const side of [-12, 12, -15, 15]) {
      const [x, y] = pts[i]!, v = y + side;
      if (!free(x, v, w, 13) || !clear(x, v, w)) continue;
      // The line should run on beside the whole word, and close to it.
      const beside = pts.filter((p) => Math.abs(p[0] - x) < w / 2 + 3 && Math.abs(p[1] - y) < 40), slope = beside.reduce((m, p) => Math.max(m, Math.abs(p[1] - y)), 0), crossed = beside.some((p) => Math.abs(p[1] - v) < 7);
      if (crossed || slope > 20) continue;
      // Your own land is small at first and has your name in it.
      const bad = slope + (s.lands[s.label[cellOf(s.grid, x, v)]!]?.held.whose === s.view.you && s.k < 1.4 ? 30 : 0);
      if (!best || bad < best[0]) best = [bad, [x, v]];
    }
    if (best) { done.add(river.name); put(river.name, best[1][0], best[1][1], 13); }
  }
}
