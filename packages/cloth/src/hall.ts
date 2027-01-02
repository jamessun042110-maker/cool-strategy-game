/** What stands round the cloth in the hall: the candle, the door and the table of a supper. The ground stays clear, so that the room shows behind them. */
import { about, hand } from './chance.ts';
import { draw, sized } from './draw.ts';
import { fade, palette, shade } from './palette.ts';
import type { Point } from './path.ts';
import { figure, type Looks } from './people.ts';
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
  // Somebody has just put it out.
  else stitches.push(...stem(Array.from({ length: 13 }, (_, i): Point => [x + (2 + Math.sin(i / 1.9) * (0.6 + i * 0.34)) * k, top - (9 + i * 3.1) * k]), 1.2 * k, shade(palette.grey, 24), 'smoke', 0.8 * k));
  stitches.push(...satin([[x - 30 * k, foot], [x + 30 * k, foot], [x + 22 * k, foot + 12 * k], [x - 22 * k, foot + 12 * k]], 0, palette.clay, 'dish', 1.6 * k), ...stem([[x - 31 * k, foot], [x + 31 * k, foot]], 2.2 * k, shade(palette.clay, 60), 'rim'));
  draw(sized(canvas, { w, h }, how.ratio), stitches);
}

/** Where somebody stands in the doorway: the middle of the sill, and how much room there is above it and to either side. */
export interface Doorway { x: number; y: number; w: number; h: number; day?: boolean }
/**
 * The door of the hall. Open, it shows the night, which is a little lighter than the room, so that whoever stands in it can be seen, or with `day` the yard in
 * daylight. Shut, it is planks and a latch. `wall` is how many px at the left, at the right and above are the wall round it. It is wattle and gets lost in the dark.
 */
export function drawDoor(canvas: HTMLCanvasElement, { w, h }: Room, how: { open: boolean; day?: boolean; wall?: number; ratio?: number }): Doorway {
  const wall = how.wall ?? 0, k = (w - 2 * wall) / 120, high = Math.min(h - wall - 10 * k, 232 * k), foot = h - 8 * k, top = foot - high, wood = (n: number): string => fade(palette.soot, palette.clay, n), l = wall + 25 * k, r = w - wall - 25 * k, stitches: Stitch[] = [];
  if (wall > 0) stitches.push(...wattle({ left: l - 10 * k, right: r + 10 * k, top, foot: foot + 2 * k }, wall + 14 * k, k, { w, h }, wood));
  if (how.open && how.day) {
    const sky = fade(palette.sky, palette.birch, 30), far = foot - 62 * k;
    stitches.push(...rows(quad(l, top + 12 * k, r, far), 0, fade(sky, palette.oak, 26), 'day', 'rows', 1, 1.1 * k), ...rows([[l, far - 5 * k], [l + 24 * k, far - 13 * k], [l + 47 * k, far - 8 * k], [r, far - 16 * k], [r, far + 3 * k], [l, far + 3 * k]], 0, fade(palette.leaf, palette.oak, 48), 'wood', 'rows', 1, 1.1 * k), ...rows(quad(l, far + 1 * k, r, foot), 0, fade(palette.clay, palette.birch, 34), 'yard', 'rows', 1, 1.1 * k));
  } else if (how.open) {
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
    // The leaf has swung into the room, on the side away from the table, and one sees it nearly from its edge.
    ...(how.open ? (() => {
      const low = (x: number): number => foot + (x - r) * 0.16, high = (x: number): number => top + 12 * k + (x - r) * 0.1, from = r + 10.5 * k, to = r + 24 * k, across = (y: number): Stitch[] => rows([[from, y - 6 * k], [to, y - 5 * k], [to, y + 8 * k], [from, y + 7 * k]], 4, wood(66), `leaf ${y}`, 'rows', 1, 1.1 * k);
      return [...[0, 1].flatMap((i) => { const a = from + i * 6.9 * k, b = a + 6.2 * k; return rows([[a, high(a)], [b, high(b)], [b, low(b)], [a, low(a)]], 90, wood([46, 38][i]!), `leaf ${i}`, 'rows', 1, 1.1 * k); }), ...across(top + 58 * k), ...across(foot - 62 * k)];
    })() : []),
    ...rows(quad(l - 10 * k, top + 10 * k, l, foot + 2 * k), 90, wood(52), 'post', 'rows', 1, 1.1 * k), ...rows(quad(r, top + 10 * k, r + 10 * k, foot + 2 * k), 90, wood(52), 'post b', 'rows', 1, 1.1 * k),
    ...rows(quad(l - 19 * k, top, r + 19 * k, top + 12 * k), 0, wood(64), 'lintel', 'rows', 1, 1.1 * k), ...stem([[l - 16 * k, foot + 3 * k], [r + 16 * k, foot + 3 * k]], 3.4 * k, wood(58), 'sill'),
  );
  draw(sized(canvas, { w, h }, how.ratio), stitches);
  return { x: (l + r) / 2, y: foot, w: r - l, h: high - 12 * k, ...(how.day && { day: true }) };
}
/** Rods woven round stakes, with clay thrown on. The candle does not reach far, so there are fewer stitches the further out one looks, and no row ends where the next one does. */
function wattle(door: { left: number; right: number; top: number; foot: number }, reach: number, k: number, { w, h }: Room, wood: (n: number) => string): Stitch[] {
  const roll = hand('wattle'), done: Stitch[] = [], each = 8.5 * k, stake = 17 * k;
  const off = (x: number, y: number): number => Math.hypot(Math.max(door.left - x, 0, x - door.right), Math.max(door.top - y, 0)) / reach;
  let row = 0;
  for (let y = door.foot; y > 3 * k; y -= 4.7 * k, row++) for (let x = (row % 2 ? 0 : -each / 2) + about(roll, k); x < w; x += each) {
    const d = off(x + each / 2, y), n = Math.round(x / stake), over = (n + row) % 2 === 0 && Math.abs(x + each / 2 - n * stake) < each * 0.55;
    if (d <= 0.02 || d > 1 || roll() < 0.1 + d ** 1.3 * 0.95) continue;
    const thread = wood(Math.max(7, 43 * (1 - d) ** 0.9 + 5 + about(roll, 5)));
    if (over) done.push({ x1: n * stake + about(roll, 0.5 * k), y1: Math.min(h - 2, y + 3.4 * k), x2: n * stake + about(roll, 0.5 * k), y2: y - 3.4 * k, w: 3.4 * k, thread });
    else done.push({ x1: Math.max(2, x + 0.5 * k), y1: y + about(roll, 0.8 * k), x2: Math.min(w - 2, x + each * 0.94), y2: y + about(roll, 0.8 * k), w: 3.3 * k, thread });
  }
  return done;
}

/**
 * Whoever stands in the open door. Against the night one sees a shape, and on the side that looks at the table the candle catches the edge: brow, nose, hand
 * and the hem of the cloak. They look at whoever opened. `looks` are the clothes of somebody you have met before. `light` is the side the table is on.
 */
const FACING: Readonly<Record<string, string>> = { short: 'front', long: 'front-long', knot: 'front-knot', beard: 'front-beard', hood: 'front-hood', band: 'front-band', bald: 'front-bald', wrap: 'front-wrap' };
export function drawGuest(canvas: HTMLCanvasElement, way: Doorway, how: { key: string; looks?: Looks; light?: 'left' | 'right' }): void {
  const night = shade(palette.soot, 4), rim = how.looks ? palette.ink : palette.grey, side = how.light === 'right' ? 1 : -1, k = way.w / 70;
  const dark = { head: 'hood', dress: 'cloak', 'cloth-a': night, 'cloth-b': night, skin: fade(palette.clay, palette.soot, 70), hair: night, ink: rim, bone: night, clay: night } as Looks;
  const looks = how.looks ?? dark, all = figure('faces', [way.x, way.y], Math.min(way.h * 0.84, way.w * 2.2), { dress: 'cloak', ...looks, head: FACING[looks.head] ?? looks.head }, how.key, { yarn: 0.8 * k, mirrored: side < 0 });
  const g = canvas.getContext('2d')!, step = 2 * k, first = new Map<number, number>();
  // How far the shape reaches towards the light, from the crown to the feet. Along that edge runs a thread of candle light, and it breaks where the edge springs back.
  for (const s of all) for (const t of [0, 0.5, 1]) { const x = side * (s.x1 + (s.x2 - s.x1) * t), n = Math.round((s.y1 + (s.y2 - s.y1) * t) / step); if (x > (first.get(n) ?? -Infinity)) first.set(n, x); }
  const lit: Point[][] = [[]], down = [...first.keys()].sort((x, y) => x - y);
  for (const n of down) {
    const x = side * (first.get(n)! - 0.6 * k), last = lit[lit.length - 1]!, from = last[last.length - 1];
    if (from && Math.abs(from[0] - x) > 3.2 * k) lit.push([]);
    lit[lit.length - 1]!.push([x, n * step]);
  }
  const high = way.y - down[0]! * step, warmth = (y: number): string => ((way.y - y) / high > 0.62 ? shade(palette.saffron, 40) : (way.y - y) / high > 0.3 ? fade(palette.saffron, palette.clay, 40) : fade(palette.clay, palette.saffron, 25));
  draw(g, all);
  // By day no candle is seen on anybody.
  if (way.day) return;
  draw(g, lit.filter((l) => l.length > 2).flatMap((l, i) => stem(l, 1.9 * k, palette.saffron, `${how.key} light ${i}`, 0.9)).map((s) => ({ ...s, thread: warmth(s.y1) })));
}

/**
 * The far edge of a long table, seen from the front: a bowl and a cup before each place, two loaves between them. `places` are parts of the width, from 0 to 1.
 * `gone` are the places of those who died or left: their bowl is still there, turned upside down.
 * `part` draws only the wood, or only what stands on it on clear ground, so that people can lay their arms on the wood and behind the bowls. Everything stands
 * near our edge and to the side of where hands lie.
 */
export function drawBoard(canvas: HTMLCanvasElement, { w, h }: Room, how: { places: readonly number[]; gone?: readonly number[]; key?: string; part?: 'wood' | 'things'; ratio?: number }): void {
  const k = h / 90, roll = hand(`board ${how.key ?? how.places.length}`), wood = (n: number): string => fade(palette.soot, palette.clay, n), stitches: Stitch[] = [], y = 55.5 * k, things: Stitch[] = [];
  // The top in three boards, its edge towards us, and the dark under it.
  for (const [i, [a, b, n]] of ([[34, 44, 58], [44, 56, 66], [56, 69, 61]] as const).entries()) stitches.push(...rows([[(18 - i * 5) * k, a * k], [w - (18 - i * 5) * k, a * k], [w - (13 - i * 5) * k, b * k], [(13 - i * 5) * k, b * k]], 0, wood(n), `top ${i}`, 'rows', 1, 1.3 * k));
  stitches.push(...rows(quad(2 * k, 69 * k, w - 2 * k, 83 * k), 0, wood(44), 'edge', 'rows', 1, 1.3 * k), ...stem([[2 * k, 69 * k], [w - 2 * k, 69 * k]], 2.6 * k, wood(84), 'rim'));
  for (let i = 0, n = Math.round(w / (90 * k)); i < n; i++) { const x = ((i + 0.5 + about(roll, 0.4)) / n) * w, at = (38 + roll() * 26) * k; stitches.push(...stem([[x - 16 * k, at], [x + 16 * k, at + about(roll, 1.4) * k]], 1.3 * k, wood(40), `grain ${i}`)); }
  /** Points in px round a place, given for a table 90 high. */
  const round = (x: number, down: number, points: readonly Point[]): Point[] => points.map(([u, v]) => [x + u * k, y + (v + down) * k]);
  const thing = (outline: Point[], thread: string, key: string, angle = 0): void => { things.push(...satin(outline, angle, thread, key, 1.8 * k), ...stem([...outline, outline[0]!], 1.15 * k, palette.ink, `${key} edge`, 0.8 * k)); };
  /** What stands on the board darkens it a little. */
  const under = (x: number, down: number, half: number, key: string): void => { stitches.push(...rows(oval(x + 2.5 * k, y + down * k, half * k, 3.4 * k), 0, wood(34), `${key} under`, 'rows', 1, 0.8 * k)); };
  const clay = [fade(palette.clay, palette.ink, 12), fade(palette.birch, palette.ink, 34), fade(palette.rose, palette.ink, 38)], horn = [fade(palette.birch, palette.ink, 14), fade(palette.clay, palette.ink, 30), fade(palette['deep-woad'], palette.birch, 30)];
  const upright: Point[] = [[-19, -11], [19, -11], [15, 1], [8, 7], [-8, 7], [-15, 1]], over: Point[] = [[-19, 7], [19, 7], [15, -5], [8, -11], [-8, -11], [-15, -5]];
  const places = [...how.places.map((p) => ({ p, gone: false })), ...(how.gone ?? []).map((p) => ({ p, gone: true }))].sort((a, b) => a.p - b.p), here = places.flatMap(({ gone }, i) => (gone ? [] : [i]));
  // One has finished, and one cup lies where it was pushed over.
  const finished = here[Math.floor(roll() * here.length)], fallen = here.length > 1 ? here.filter((i) => i !== finished)[Math.floor(roll() * (here.length - 1))] : undefined;
  places.forEach(({ p, gone }, i) => {
    const x = p * w - (31 + about(roll, 5)) * k, down = about(roll, 2.4), dye = clay[Math.floor(roll() * clay.length)]!, key = `place ${i}`;
    under(x, down + 7, gone ? 21 : 15, key);
    if (gone) { thing(round(x, down, over), dye, key, 0); things.push(...stem(round(x, down, [[-9, -12.5], [9, -12.5]]), 2.4 * k, palette.ink, `${key} foot`)); return; }
    const mouth = oval(x, y + (down - 11) * k, 19 * k, 4.6 * k);
    thing(round(x, down, upright), dye, key); thing(mouth, shade(dye, -90), `${key} in`);
    if (i !== finished) things.push(...satin(oval(x, y + (down - 10.4) * k, 13 * k, 2.4 * k), 0, palette.birch, `${key} food`, 1.6 * k));
    const cup = x + (62 + about(roll, 7) + (i === fallen ? 6 : 0)) * k, mug = horn[Math.floor(roll() * horn.length)]!, low = about(roll, 3);
    under(cup, low + 4, i === fallen ? 13 : 9, `${key} cup`);
    if (i === fallen) { thing(round(cup, low, [[-10, -6], [10, -7], [11, 5], [-10, 4]]), mug, `${key} cup`, 0); thing(oval(cup + 11 * k, y + (low - 1) * k, 2.6 * k, 6 * k), shade(mug, -110), `${key} cup in`); }
    else thing(round(cup, low, [[-7, -17], [7, -17], [6, 4], [-6, 4]]), mug, `${key} cup`, 90);
  });
  // The loaves lie where there is most room between two places. From the second somebody has torn a piece.
  places.slice(1).map(({ p }, i) => [(p + places[i]!.p) / 2, p - places[i]!.p] as const).sort((a, b) => b[1] - a[1] || Math.abs(a[0] - 0.5) - Math.abs(b[0] - 0.5)).slice(0, 2).forEach(([p, gap], i) => {
    if (gap * w < 150 * k) return;
    const x = p * w + (12 + about(roll, 8)) * k, bread = shade(palette.clay, -14);
    under(x, 8, i === 0 ? 27 : 24, `loaf ${i}`);
    if (i === 0) thing(round(x, 0, [[-24, 8], [-26, -2], [-17, -11], [0, -14], [17, -11], [26, -2], [24, 8]]), bread, 'loaf', 86);
    else { thing(round(x, 0, [[-24, 8], [-26, -2], [-17, -11], [-2, -14], [5, -13], [1, -7], [7, -2], [2, 3], [6, 8]]), bread, 'loaf b', 86); things.push(...stem(round(x, 0, [[5, -12], [1, -7], [7, -2], [2, 3], [6, 7]]), 2.6 * k, palette.cream, 'crumb')); thing(round(x + 21 * k, 3, [[-5, 4], [-6, -3], [0, -6], [6, -2], [5, 4]]), bread, 'piece', 60); }
    for (const dx of i === 0 ? [-10, 0, 10] : [-13, -5]) things.push(...stem(round(x, 0, [[dx - 3, -9], [dx + 3, -2]]), 1.7 * k, palette.bone, `cut ${i} ${dx}`));
  });
  draw(sized(canvas, { w, h }, how.ratio), how.part === 'wood' ? stitches : how.part === 'things' ? things : [...stitches, ...things]);
}
