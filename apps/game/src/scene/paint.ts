/** What the pictures beside a talk are sewn from: hills, tents, fires, riders, water. Every picture is made on a sheet of its own size and shown as large as the page has room. */
import { draw, drawCloth, fade, felt, figure, motif, motifs, palette, place, rows, sew, shade, stem, type Looks, type Placement, type Point, type Roles, type Shape, type Stitch } from '@holds/cloth';

/** The sheet. The page always shows its whole height, and of its width as much as there is room for, from the middle outwards. */
export const WIDE = 760, HIGH = 640;
export type Ground = 'ox-red' | 'woad' | 'alder' | 'plum';
const HAIR = palette.hair[0]!;
/** Coats that go together on any cloth, and the coats of horses. */
export const COATS = [palette.clay, palette.shell, palette.willow, palette.grey, palette.mallow, palette.bone, palette.verdigris];
const HORSES = [palette.clay, palette.grey, shade(palette.clay, -45), palette.shell, shade(palette.clay, -75)];
const HEADS = ['hood', 'band', 'beard', 'short', 'wrap', 'knot'];

/** Cloth's people of the steppe for each thing that somebody does in a picture. */
const IN_COATS: Record<string, readonly string[]> = { stands: ['waiting-man', 'waiting-woman', 'herder'], holds: ['guard'], carries: ['carrier', 'water-carrier'], sits: ['tent-mender', 'milker'], kneels: ['waiting-old'], weeps: ['waiting-woman', 'old-woman'], raises: ['smith'], spear: ['guard'], walks: ['carrier', 'herder'] };

export interface Brush {
  g: CanvasRenderingContext2D;
  base: string;
  line(pts: Shape, w: number, hex: string, key: string): void;
  fill(d: Shape, angle: number, hex: string, key: string, size?: number): void;
  under(d: Shape): void;
  /** A rise in the ground: everything below its line, in one dye. */
  ground(line: readonly Point[], hex: string): void;
  /** What stands on the ground darkens it. */
  shadow(at: Point, wide: number): void;
  put(id: string, foot: Point, size: number, roles: Roles, key: string, more?: Partial<Placement>): void;
  man(pose: string, foot: Point, size: number, looks: Looks, key: string, mirrored?: boolean): void;
  /** A ridge against the sky, and what lies below it covers what was there before. */
  hills(y: number, hex: string, key: string, tall?: number): void;
  sky(y: number, bands: readonly string[], key: string): void;
  stars(n: number, below: number): void;
  tent(x: number, y: number, s: number, key: string, hex?: string): void;
  fire(x: number, y: number, s: number, key: string): void;
  smoke(x: number, y: number, key: string, up?: number): void;
  water(y: number, n: number, key: string): void;
  rider(foot: Point, size: number, is: { coat: string; hat?: string; horse: number; j: number; quiet?: number; mirrored?: boolean }, key: string): void;
  riders(rows: readonly { n: number; y: number; size: number; x: number; step: number; quiet: number }[]): void;
  /** People who stand there, in a loose row. `pose` for each, in turn. */
  crowd(n: number, y: number, size: number, x: number, step: number, poses: readonly string[], quiet: number, key: string): void;
  cart(x: number, y: number, size: number, key: string, mirrored?: boolean): void;
  snow(from: number, to: number, n: number): void;
}

export function brush(canvas: HTMLCanvasElement, size: { w: number; h: number }, ground: Ground, wide = WIDE): Brush {
  const k = size.h / HIGH;
  drawCloth(canvas, size, ground);
  const g = canvas.getContext('2d')!, q = (canvas.width / size.w) * k, base = palette[ground], out = (size.w / k - wide) / 2;
  g.setTransform(q, 0, 0, q, out * q, 0);
  const sewn = (s: readonly Stitch[]): void => draw(g, s);
  const line: Brush['line'] = (pts, w, hex, key) => sewn(stem(pts, w, hex, key));
  const fill: Brush['fill'] = (d, angle, hex, key, s = 1) => sewn(rows(d, angle, hex, key, 'rows', 1, s));
  const under = (d: Shape): void => { g.save(); g.globalAlpha = 0.6; felt(g, d, palette.soot); g.restore(); };
  const at = (id: string, foot: Point, s: number, more: Partial<Placement>): Placement => {
    const [fx, fy] = place({ x: 0, y: 0, size: s, ...more })(motif(id).anchors['foot'] ?? [500, 900]);
    return { x: foot[0] - fx, y: foot[1] - fy, size: s, ...more };
  };
  const put: Brush['put'] = (id, foot, s, roles, key, more = {}) => sewn(sew(motif(id), at(id, foot, s, { yarn: s / 190, ...more }), roles, key));
  // Everybody wears a long coat and boots. Only a pose that nobody has drawn in a coat yet is still one of the older figures.
  const man: Brush['man'] = (pose, foot, s, looks, key, mirrored = false) => { const coats = IN_COATS[pose], id = coats?.[(key.length + Number(key.match(/\d+/)?.[0] ?? 0)) % coats.length]; if (id) put(`steppe.${id}`, foot, s, looks as unknown as Roles, key, { mirrored }); else sewn(figure(pose, foot, s, looks, key, { yarn: s / 190, mirrored })); };
  const looks = (i: number, quiet: number): Looks => ({ head: HEADS[i % 6]!, dress: (['long', 'riders', 'cloak', 'short'] as const)[i % 4]!, skin: fade(palette.skin[2 + (i % 3)]!, base, quiet), hair: HAIR, 'cloth-a': fade(COATS[(i * 3 + 1) % 7]!, base, quiet), 'cloth-b': fade(COATS[(i * 5 + 3) % 7]!, base, quiet), owner: fade(palette.clay, base, quiet) });
  const rider: Brush['rider'] = (foot, s, { coat, hat = coat, horse, j, quiet = 0, mirrored = false }, key) => {
    put(j % 3 === 0 ? 'steppe.rider' : 'steppe.rider-armed', foot, s, { 'cloth-a': fade(coat, base, quiet), 'cloth-b': fade(hat, base, quiet), owner: fade(HORSES[horse % 5]!, base, quiet), skin: fade(palette.skin[2 + (j % 3)]!, base, quiet), hair: HAIR }, `rider ${key}`, { mirrored });
  };
  return {
    g, base, line, fill, under, put, man,
    ground: (pts, hex) => felt(g, [...pts], hex),
    shadow([x, y], w) { g.save(); g.globalAlpha = 0.32; felt(g, Array.from({ length: 14 }, (_, i): Point => [x + w * Math.cos(i * 0.45), y + 3.2 * Math.sin(i * 0.45)]), palette.soot); g.restore(); },
    hills(y, hex, key, tall = 1) {
      const pts = Array.from({ length: 52 }, (_, i): Point => { const x = i * 15.4 - 12; return [x, y - tall * (26 * Math.sin(x / 92 + key.length) + 14 * Math.sin(x / 37 + 2) + 5 * Math.sin(x / 13))]; });
      felt(g, [...pts, [WIDE + 20, y + 130], [-20, y + 130]], base);
      line(pts, 2.7, hex, key);
    },
    sky(y, bands, key) { bands.forEach((hex, i) => line([[-10, y - i * 7], [WIDE + 10, y - 4 - i * 7]], 3, fade(hex, base, Math.min(90, 26 + i * 7)), key + i)); },
    stars(n, below) { for (let i = 0; i < n; i++) { const x = ((i * 197.3) % WIDE), y = 14 + ((i * 89.7) % (below - 20)), s = 1.6 + (i % 3) * 0.8; line([[x - s, y], [x + s, y + 0.6]], 1.5, fade(palette.bone, base, 20 + (i % 4) * 14), `star${i}`); } },
    tent(x, y, s, key, hex = palette.bone) {
      const X = (v: number) => (x + v * s).toFixed(1), Y = (v: number) => (y + v * s).toFixed(1), rope = shade(palette.clay, -35);
      const wall = `M${X(-50)} ${Y(-32)}L${X(50)} ${Y(-32)}L${X(52)} ${Y(0)}Q${X(0)} ${Y(7)} ${X(-52)} ${Y(0)}Z`, roof = `M${X(-54)} ${Y(-31)}Q${X(-30)} ${Y(-58)} ${X(-9)} ${Y(-64)}L${X(9)} ${Y(-64)}Q${X(30)} ${Y(-58)} ${X(54)} ${Y(-31)}Q${X(0)} ${Y(-24)} ${X(-54)} ${Y(-31)}Z`, yarn = 0.62 * s + 0.2;
      under(wall); under(roof);
      fill(wall, 88, shade(hex, -38), `${key}w`, yarn); fill(roof, 4, shade(hex, -6), `${key}r`, yarn);
      fill(`M${X(-10)} ${Y(-30)}L${X(10)} ${Y(-30)}L${X(10)} ${Y(3)}L${X(-10)} ${Y(3)}Z`, 90, palette.rose, `${key}d`, 0.6 * s + 0.2);
      for (const v of [-22, -10]) { line([[x - 51 * s, y + v * s], [x - 12 * s, y + (v + 4) * s]], 1.5, rope, `${key}b${v}`); line([[x + 12 * s, y + (v + 4) * s], [x + 51 * s, y + v * s]], 1.5, rope, `${key}c${v}`); }
      for (const v of [-30, -14, 14, 30]) line([[x + v * 0.3 * s, y - 63 * s], [x + v * 1.55 * s, y - 30 * s]], 1.3, rope, `${key}p${v}`);
      fill(`M${X(-9)} ${Y(-70)}L${X(9)} ${Y(-70)}L${X(9)} ${Y(-63)}L${X(-9)} ${Y(-63)}Z`, 0, shade(palette.clay, -50), `${key}t`, 0.6);
    },
    fire(x, y, s, key) {
      for (const [dx, h, hex] of [[-9, 16, palette.rose], [1, 30, palette.saffron], [9, 18, palette.rose], [-2, 14, palette.cream]] as const)
        fill(`M${x + (dx - 6) * s} ${y}Q${x + (dx - 7) * s} ${y - h * 0.5 * s} ${x + (dx + 1) * s} ${y - h * s}Q${x + (dx + 7) * s} ${y - h * 0.4 * s} ${x + (dx + 5) * s} ${y}Z`, 84, hex, `${key}${dx}`, 0.55 * Math.max(1, s));
      line([[x - 16 * s, y + 2 * s], [x + 15 * s, y - 1 * s]], 3 * s, shade(palette.clay, -60), `${key}log`);
    },
    smoke(x, y, key, up = 90) { for (let i = 0; i < 4; i++) line(Array.from({ length: 14 - i * 2 }, (_, n): Point => [x + i * 3.2 + Math.sin(n / 2.3) * (2 + n * 0.7) + n * 2.6, y - (n * up) / 11]), 2, fade(palette.birch, base, 58 + i * 8), key + i); },
    water(y, n, key) { for (let i = 0; i < n; i++) line(Array.from({ length: 50 }, (_, m): Point => [m * 16 - 14, y + i * 7 + 5 * Math.sin(m / 4 + i * 0.3)]), 6, shade(i % 2 ? palette.sky : palette['deep-woad'], i % 2 ? -62 : 20), key + i); },
    rider,
    riders(all) {
      all.forEach(({ n, y, size: s, x, step, quiet }, r) => {
        for (let i = 0; i < n; i++) {
          const j = i * 5 + (r + 1) * 3 + ((i * i) % 4);
          rider([x + i * step + ((j * 37) % 23) - 11, y + ((j * 53) % 15) - 7], s, { coat: COATS[j % 7]!, hat: COATS[(j + 2) % 7]!, horse: (i * 3 + r + 1) % 5, j, quiet, mirrored: r === 1 && i === 5 }, `${r} ${i}`);
        }
      });
    },
    crowd(n, y, s, x, step, poses, quiet, key) { for (let i = 0; i < n; i++) man(poses[i % poses.length]!, [x + i * step + ((i * 37) % 17) - 8, y + ((i * 53) % 13) - 6], s * (0.9 + ((i * 7) % 4) * 0.045), looks(i * 2 + key.length, quiet), `${key}${i}`, i % 3 === 1); },
    cart(x, y, s, key, mirrored = false) { put(motifs.has('steppe.cart') ? 'steppe.cart' : 'map.wagon', [x, y], s, { 'cloth-a': palette.bone, 'cloth-b': palette.clay, owner: palette.clay }, key, { mirrored }); },
    snow(from, to, n) { for (let i = 0; i < n; i++) { const t = (i * 0.618) % 1, y = from + (to - from) * t, x = ((i * 173.3) % (WIDE + 60)) - 30, w = 8 + ((i * 31) % 22) * (0.5 + t); line([[x, y], [x + w, y + 1.4]], 2 + t * 1.6, fade(palette.bone, base, 16 + ((i * 13) % 34)), `snow${i}`); } },
  };
}
