/**
 * The map of lands and rulers. Every ruler has one border, a double seam in the ruler's colour that keeps its width at every size of the map.
 * Along its inside the colour is strongest, towards the middle it grows calm. Mountains, forest and rivers stay visible in the ruler's own dye.
 */
import { about, hand, hash } from './chance.ts';
import { draw, felt, type Canvas2D } from './draw.ts';
import { far, type Outline, type Point } from './path.ts';
import { fade, palette, shade } from './palette.ts';
import { contours, depth, gridOver, label, outline, smooth, type Grid } from './reach.ts';
import { rows, satin, sew, stem, type Stitch } from './sew.ts';
import { lie, weave } from './weave.ts';
import { motif } from './motifs.ts';
import { letters, width } from './picture.ts';

/** How a land belongs to its ruler: in full, sworn with a chief of its own, or only held by soldiers. */
export type Hold = 'own' | 'sworn' | 'held';
export interface Land { id: string; name: string; people: string; ground: string; at: Point; edge: readonly (readonly Point[])[]; ruler: string | null; hold?: Hold; claimed?: string }
export interface Ruler { id: string; name: string; khan?: string; thread: string; me?: boolean; near?: boolean }
export interface Ground2 { w: number; h: number; rivers: [string, number, Point[]][]; lakes: [string, number, Point[]][]; seams: { between: [string, string | null]; border: boolean; along: string; line: Point[] }[]; relief: { cell: number; margin: number; w: number; h: number; hill: string; rough: string; alt: string } }
export interface Eye { x: number; y: number; zoom: number }

/** A name that belongs to the country and to nobody: a lake, a river, a range. `turn` in degrees. */
export interface Sign { text: string; at: Point; turn?: number; water?: boolean; from?: number }

/** All in px on the page, whatever the zoom. */
export const SEAM = { outer: 3.4, inner: 9.4, calm: 46, band: 12.5 };

export interface Sewn { grid: Grid; lands: Int16Array; of: Map<string, { deep: Float32Array; seams: [Point[][], Point[][]] }> }

const digit = (s: string, i: number): number => { const c = s.charCodeAt(i); return c < 58 ? c - 48 : c - 87; };

export function paint(canvas: HTMLCanvasElement, size: { w: number; h: number }, eye: Eye, lands: readonly Land[], rulers: readonly Ruler[], land: Ground2, how: { ground: string; ratio?: number; peoples?: Record<string, string>; names?: readonly Sign[]; lands?: boolean; camp?: Point; wall?: string }): { spots: { id: string; x: number; y: number }[]; note: string } {
  const ratio = how.ratio ?? globalThis.devicePixelRatio ?? 1, from = performance.now();
  canvas.width = Math.round(size.w * ratio); canvas.height = Math.round(size.h * ratio);
  const g = canvas.getContext('2d')!, k = eye.zoom, dye = (palette as unknown as Record<string, string>)[how.ground]!;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  const to = ([x, y]: Point): Point => [(x - eye.x) * k + size.w / 2, (y - eye.y) * k + size.h / 2], back = (x: number, y: number): Point => [(x - size.w / 2) / k + eye.x, (y - size.h / 2) / k + eye.y];
  lie(g, weave(g, dye, ratio), dye, { left: 0, top: 0, right: size.w, bottom: size.h }, ratio);

  // ---- who lies where
  const grid = gridOver({ left: -56, top: -56, right: size.w + 56, bottom: size.h + 56 }, 2);
  const areas = lands.map((l) => l.edge.map((ring) => outline(ring.map(to)))), at = label(grid, areas);
  // Past the edge of the cloth the land goes on, so nobody has a seam there.
  const [l0, t0] = to([0, 0]), [r0, b0] = to([land.w, land.h]), cx = (x: number) => Math.min(grid.w - 1, Math.max(0, Math.round((x - grid.left) / 2 - 0.5)));
  const cy = (y: number) => Math.min(grid.h - 1, Math.max(0, Math.round((y - grid.top) / 2 - 0.5)));
  const [x0, x1, y0, y1] = [cx(l0 + 5), cx(r0 - 5), cy(t0 + 5), cy(b0 - 38 * k)];
  for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) { const u = Math.min(x1, Math.max(x0, i)), v = Math.min(y1, Math.max(y0, j)); if (u !== i || v !== j) at[j * grid.w + i] = at[v * grid.w + u]!; }
  const cellAt = (x: number, y: number): number => cy(y) * grid.w + cx(x);
  const reliefAt = (what: 'hill' | 'rough' | 'alt', x: number, y: number): number => { const r = land.relief, [u, v] = back(x, y), i = Math.min(r.w - 1, Math.max(0, Math.floor((u + r.margin) / r.cell))), j = Math.min(r.h - 1, Math.max(0, Math.floor((v + r.margin) / r.cell))); return digit(r[what], j * r.w + i); };
  const marks: string[] = [];
  const time = (what: string) => marks.push(`${what} ${Math.round(performance.now() - from)}`);
  time('cloth');

  // ---- bare ground, before any ruler
  const under: Stitch[] = [], h = hand('bare');
  for (let y = 6; y < size.h; y += 7) for (let x = 6; x < size.w; x += 9) {
    const px = x + about(h, 4), py = y + about(h, 3), n = at[cellAt(px, py)]!, l = lands[n], hill = reliefAt('hill', px, py), r = h();
    if (!l || l.ruler !== null) continue;
    const dry = /desert/.test(l.ground);
    if (Math.abs(hill - 8) > 1 && r < 0.75) { const long = 5 + Math.abs(hill - 8) * 0.9, a = 0.5 + about(h, 0.35); under.push({ x1: px - Math.cos(a) * long / 2, y1: py + Math.sin(a) * long / 2, x2: px + Math.cos(a) * long / 2, y2: py - Math.sin(a) * long / 2, w: 1.5, thread: hill > 8 ? shade(dye, 34) : shade(dye, -70), shade: 40 }); }
    else if (dry && r < 0.1) under.push({ x1: px, y1: py, x2: px + 3, y2: py + 0.6, w: 1.6, thread: fade(palette.clay, dye, 45), shade: 60 });
  }
  draw(g, under);
  time('bare');

  // ---- each ruler: colour, then the seam
  const of: Sewn['of'] = new Map(), nearly = (s: Stitch): Point => [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2];
  for (const ruler of rulers) {
    const mine = lands.map((l) => l.ruler === ruler.id), deep = depth(grid, (i) => at[i]! >= 0 && mine[at[i]!]!);
    if (!deep.some((d) => d > 0)) continue;
    of.set(ruler.id, { deep, seams: [contours(grid, deep, SEAM.outer).map((l) => smooth(l)), contours(grid, deep, SEAM.inner).map((l) => smooth(l))] });
  }
  time('depth');
  const all: Stitch[] = [];
  for (const ruler of rulers) {
    const o = of.get(ruler.id);
    if (!o) continue;
    const inner = contours(grid, o.deep, SEAM.band).map((l) => smooth(l)), body = contours(grid, o.deep, 1).map((l) => smooth(l));
    felt(g, body.map(outline), shade(dye, -120));
    felt(g, inner.map(outline), fade(shade(ruler.thread, -95), dye, ruler.me ? 25 : 45));
    const angle = ruler.me ? 24 : 20 + (hash(`lies ${ruler.id}`) % 5) * 11, t = (angle * Math.PI) / 180;
    for (const s of rows(inner.map(outline), angle, ruler.thread, `fill ${ruler.id}`, 'field', 1, 0.86)) {
      const [x, y] = nearly(s), cell = cellAt(x, y), l = lands[at[cell]!], d = o.deep[cell]!;
      if (!l) continue;
      const across = y * Math.cos(t) - x * Math.sin(t), hold = l.hold ?? 'own';
      if (hold === 'held' && ((Math.floor(across / 3.6) % 3 !== 0) || (hash(`${Math.round(s.x1)}`) % 3 === 0))) continue;
      const striped = hold === 'sworn' && Math.floor(across / 13) % 2 === 0, base = striped ? how.peoples?.[l.people] ?? palette.clay : ruler.thread;
      const calm = Math.min(1, Math.max(0, (d - SEAM.band) / (SEAM.calm * Math.max(1, k ** 0.7)))), hill = reliefAt('hill', x, y) - 8;
      const quiet = ruler.me ? 4 + calm * 16 : ruler.near ? 22 + calm * 28 : 40 + calm * 26;
      // In steps, so that the picture keeps few colours.
      s.thread = shade(fade(base, dye, Math.round(quiet / 6) * 6), Math.max(-100, Math.min(70, Math.round((hill * (hill < 0 ? 13 : 7) + about(h, 1.6) * 7) / 10) * 10)));
      s.shade = 90;
      all.push(s);
    }
  }
  draw(g, all);
  time('filled');

  // ---- water
  const wet = fade(palette.sky, palette['deep-woad'], 34), water: Stitch[] = [];
  const inView = (p: Point): boolean => p[0] > -40 && p[1] > -40 && p[0] < size.w + 40 && p[1] < size.h + 40;
  for (const [name, big, line] of land.rivers) {
    const pts = line.map(to);
    if (!pts.some(inView)) continue;
    const w = (big === 3 ? 3.3 : big === 2 ? 2.3 : 1.5) * Math.min(1.9, k ** 0.45);
    felt(g, '', dye);
    water.push(...stem(pts, w, wet, `river ${name}`, w / 2).map((s) => ({ ...s, shade: 150 })));
  }
  // A dark bank on both sides keeps the thread apart from whatever it crosses.
  draw(g, water.map((s) => ({ ...s, w: s.w * 1.75, thread: shade(palette['deep-woad'], -75), shade: 0 })));
  draw(g, water);
  for (const [name, , ring] of land.lakes) {
    const pts = ring.map(to);
    if (!pts.some(inView)) continue;
    felt(g, [outline(pts)], shade(palette['deep-woad'], -30));
    draw(g, [...satin(pts, 2, fade(palette.sky, palette['deep-woad'], 45), `lake ${name}`, 2), ...stem([...pts, pts[0]!], 1.6, fade(palette.bone, palette['deep-woad'], 30), `shore ${name}`)]);
  }
  time('water');

  // ---- borders inside a realm: a quiet line
  const inner: Stitch[] = [];
  for (const s of land.seams) {
    const a = lands.find((l) => l.id === s.between[0]), b = lands.find((l) => l.id === s.between[1]);
    if (!a || !b || a.ruler !== b.ruler || a.ruler === null) continue;
    const ruler = rulers.find((r) => r.id === a.ruler)!;
    inner.push(...stem(s.line.map(to), 1.7, fade(shade(ruler.thread, -80), dye, 30), `between ${a.id} ${b.id}`));
  }
  draw(g, inner);

  // ---- mountains and trees, in the dye of whoever rules there
  const things: [number, Stitch[]][] = [], stands: [Point, number][] = [], pick = hand('peaks');
  for (let y = 4; y < size.h + 10; y += 8) for (let x = 4; x < size.w; x += 8) {
    const px = x + about(pick, 6), py = y + about(pick, 6), rough = reliefAt('rough', px, py), alt = reliefAt('alt', px, py), cell = cellAt(px, py), l = lands[at[cell]!], luck = pick(), grow = pick();
    if (!l) continue;
    const o = l.ruler === null ? null : of.get(l.ruler)!, ruler = rulers.find((r) => r.id === l.ruler), d = o ? o.deep[cell]! : 99, woods = /forest/.test(l.ground);
    const peak = rough >= 7 || (rough >= 6 && alt >= 5), tree = !peak && woods && rough >= 2 && luck < 0.5;
    if (d < 17 || !(peak || tree) || water.some((w) => Math.abs(w.x1 - px) < 11 && Math.abs(w.y1 - py) < 9)) continue;
    const room = peak ? 27 - alt * 0.9 : 11;
    if (stands.some(([q, r]) => far(q, [px, py]) < (r + room) / 2 + 2)) continue;
    stands.push([[px, py], room]);
    const base = ruler ? fade(ruler.thread, dye, ruler.me ? 24 : 46) : fade(palette.clay, dye, 58), u = back(px, py), key = `peak ${Math.round(u[0])} ${Math.round(u[1])}`, q = hand(key), ink = shade(base, -130);
    if (tree) {
      const big = 8 + grow * 5, top: Point = [px + about(q, 0.6), py - big];
      things.push([py, [...satin([top, [px + big * 0.34, py], [px - big * 0.34, py]], 82, shade(base, -72), `${key} t`, 1.5), ...stem([[px, py], [px, py + 3]], 1.4, ink, `${key} s`)]]);
      continue;
    }
    const big = (9 + alt * 1.5) * (0.8 + grow * 0.5);
    const top: Point = [px + about(q, 2), py - big * 0.66], lft: Point = [px - big * (0.62 + about(q, 0.1)), py + big * 0.2], rgt: Point = [px + big * (0.66 + about(q, 0.1)), py + big * (0.2 + about(q, 0.05))], mid: Point = [px + about(q, 2) + big * 0.1, py + big * 0.24];
    things.push([py, [...satin([top, mid, lft], 62, shade(base, 34), `${key} l`, 1.8), ...satin([top, rgt, mid], -58, shade(base, -70), `${key} r`, 1.8), ...stem([lft, top, rgt], 1.5, ink, `${key} o`), ...(alt >= 7 ? satin([top, [top[0] + big * 0.2, top[1] + big * 0.3], [top[0] - big * 0.02, top[1] + big * 0.22], [top[0] - big * 0.2, top[1] + big * 0.32]], 70, palette.birch, `${key} s`, 1.3) : [])]]);
  }
  for (const [, t] of things.sort((p, q) => p[0] - q[0])) draw(g, t);
  time('peaks');

  // ---- the seams, last, so that nothing lies over them
  for (const ruler of [...rulers].sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0))) {
    const o = of.get(ruler.id);
    if (!o) continue;
    const strong = ruler.me ? ruler.thread : ruler.near ? ruler.thread : fade(ruler.thread, dye, 16), w = ruler.me ? 5 : 4.3;
    const line = (ring: Point[]): Point[] => [...ring, ring[0]!];
    draw(g, o.seams[0].flatMap((r, i) => stem(line(r), w, strong, `seam ${ruler.id} ${i}`, w / 2.6).map((s) => ({ ...s, shade: 170 }))));
    // Only you have a light thread between the two. So you are found at once, also where there are no colours.
    if (ruler.me) draw(g, contours(grid, o.deep, (SEAM.outer + SEAM.inner) / 2 + 0.5).map((r) => smooth(r)).flatMap((r, i) => stem(line(r), 2.6, palette.cream, `light ${i}`).map((s) => ({ ...s, shade: 170 }))));
    draw(g, o.seams[1].flatMap((r, i) => stem(line(r), w * 0.56, shade(strong, 18), `second ${ruler.id} ${i}`, w / 3.4).map((s) => ({ ...s, shade: 170 }))));
  }
  time('seams');

  // ---- the long wall that a ruler has built along the border: a low line of earth with towers on it
  const walled = of.get(how.wall ?? '');
  if (walled) for (const ring of contours(grid, walled.deep, 20).map((l) => smooth(l, 6, 4))) {
    const earth = fade(palette.clay, palette.bone, 35);
    draw(g, stem([...ring, ring[0]!], 3, shade(earth, -40), 'wall').map((s) => ({ ...s, shade: 150 })));
    let gone = 0;
    for (let i = 1; i < ring.length; i++) {
      const [x, y] = ring[i]!, [u, v] = ring[i - 1]!;
      gone += Math.hypot(x - u, y - v);
      if (gone < 30) continue;
      gone = 0;
      const box: Point[] = [[x - 3.6, y - 7], [x + 3.4, y - 7.4], [x + 4, y + 2.6], [x - 4, y + 2.8]];
      draw(g, [...satin(box, 90, shade(earth, 30), `tower ${i}`, 1.5), ...stem([...box, box[0]!], 1.2, shade(earth, -170), `tower ${i} o`)]);
    }
  }

  // ---- who stands there
  const put = (id: string, [x, y]: Point, big: number, owner: string, yarn: number): void => {
    const m = motif(id), [fx, fy] = m.anchors['foot'] ?? [500, 900], all = sew(m, { x: x - (fx / 1000 - 0.5) * big, y: y - (fy / 1000 - 0.5) * big, size: big, yarn }, { owner }, `${id} ${Math.round(x)}`);
    draw(g, all);
  };
  const names: { x: number; y: number; w: number; h: number }[] = (how.names ?? []).filter((n) => k >= (n.from ?? 0)).map((n) => { const [x, y] = to(n.at); return { x, y, w: n.text.length * 7 * Math.cos(((n.turn ?? 0) * Math.PI) / 180), h: 16 + Math.abs(Math.sin(((n.turn ?? 0) * Math.PI) / 180)) * n.text.length * 7 }; });
  const named = how.lands ? lands.map((l) => ({ l, at: to(l.at) })).filter(({ at: [x, y] }) => x > -60 && y > 0 && x < size.w + 60 && y < size.h + 20) : [];
  for (const { l, at: [x, y] } of named) names.push({ x, y: y - 5, w: l.name.length * 8, h: 18 });
  if (how.camp) { const [x, y] = to(how.camp), me = rulers.find((r) => r.me)!; put('steppe.tent-khan', [x, y + 8], 34 * Math.min(1.5, k ** 0.5), me.thread, 0.62); names.push({ x, y: y - 6, w: 40, h: 34 }); }

  // ---- names: the ruler's along the land, as large as the calm middle allows
  const gap = 0.24, cream = palette.cream;
  for (const ruler of rulers) {
    const o = of.get(ruler.id);
    if (!o) continue;
    const text = ruler.name, tops = ruler.me ? 30 : ruler.near ? 27 : 23;
    const found: { at: Point; turn: number; high: number; worth: number }[] = [];
    // Where the calm middle is too small for a name, it may come near the seam.
    for (const close of [ruler.me ? 2 : 6, -7]) for (const turn of found[0] ? [] : [0, -12, 12, -26, 26, -42, 42, -58, 58]) for (let high = tops; high >= 11; high -= 2) {
      const wide = width(text, high, gap), c = Math.cos((turn * Math.PI) / 180), t = Math.sin((turn * Math.PI) / 180), need = high / 2 + SEAM.inner + close;
      for (let y = 20; y < size.h - 12; y += 10) for (let x = 14 + (wide * c) / 2; x < size.w - 14 - (wide * c) / 2; x += 10) {
        let least = Infinity;
        for (let q = -0.5; q <= 0.501 && least >= need; q += 0.1) least = Math.min(least, o.deep[cellAt(x + q * wide * c, y + q * wide * t)]!);
        if (least < need || names.some((n) => Math.abs(n.x - x) < (n.w + wide * c) / 2 + 4 && Math.abs(n.y - y) < (n.h + high) / 2 + Math.abs(t) * wide * 0.5 + 4)) continue;
        const worth = high * 3 - Math.abs(turn) * 0.28 + Math.min(least, 60) * 0.35;
        if (!found[0] || worth > found[0].worth) found[0] = { at: [x, y], turn, high, worth };
      }
      if (found[0]?.turn === turn) break;
    }
    const best = found[0];
    if (!best) continue;
    const { at: [x, y], turn, high } = best, wide = width(text, high, gap);
    names.push({ x, y: y + 6, w: wide * Math.cos((turn * Math.PI) / 180), h: high + 16 + Math.abs(Math.sin((turn * Math.PI) / 180)) * wide });
    const all = letters(text, [-wide / 2, high / 2], high, ruler.me ? cream : ruler.near ? palette.bone : fade(palette.bone, dye, 18), text, gap);
    g.save();
    g.translate(x, y);
    g.rotate((turn * Math.PI) / 180);
    draw(g, all.map((s) => ({ ...s, x1: s.x1 + 0.6, x2: s.x2 + 0.6, y1: s.y1 + 1, y2: s.y2 + 1, w: s.w + 3.4, thread: shade(fade(ruler.thread, dye, 62), -130), shade: 0 })));
    draw(g, all);
    if (ruler.khan) word(g, ruler.khan, 0, high / 2 + 17, ruler.near || ruler.me ? 15 : 14, dye, true);
    g.restore();
  }
  for (const { l, at: [x, y] } of named) word(g, l.name, x, y, l.ruler === rulers.find((r) => r.me)?.id ? 16 : 14, dye, false, l.ruler === null ? palette.birch : undefined);
  for (const n of how.names ?? []) {
    if (k < (n.from ?? 0)) continue;
    const [x, y] = to(n.at);
    g.save();
    g.translate(x, y);
    g.rotate(((n.turn ?? 0) * Math.PI) / 180);
    word(g, n.text, 0, 0, 14, n.water ? palette['deep-woad'] : dye, true, n.water ? shade(palette.sky, 55) : undefined);
    g.restore();
  }
  time('names');
  return { spots: lands.map((l) => { const [x, y] = to(l.at); return { id: l.id, x, y }; }), note: marks.join(', ') };
}
/** A small name in print, with the dye of the cloth round it so that it can be read on any stitch. */
function word(g: Canvas2D, text: string, x: number, y: number, px: number, dye: string, slanted: boolean, ink: string = palette.cream): void {
  g.font = `${slanted ? 'italic ' : ''}600 ${px}px Vollkorn`;
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.lineWidth = 3.6;
  g.strokeStyle = shade(dye, -130);
  g.strokeText(text, x, y);
  g.fillStyle = ink;
  g.fillText(text, x, y);
}
export type { Outline };
