/**
 * The khan's camp, seen from the lake: your tent in the middle with its door towards you, and round it everybody who lives and works there.
 * What a place shows is what is true of it: how many tents, how many are at work, how much lies there. It is drawn on a plan of 850 by 640 and laid
 * into whatever page there is, so a label always stands where it stood.
 */
import { about, hand } from './chance.ts';
import { draw, felt, sized, type Canvas2D } from './draw.ts';
import { motif } from './motifs.ts';
import type { Point } from './path.ts';
import { fade, palette, shade, type Ground } from './palette.ts';
import { outline } from './reach.ts';
import { place, rows, satin, sew, stem, type Roles, type Stitch } from './sew.ts';
import { lie, weave } from './weave.ts';

export type CampKind = 'khan' | 'felt' | 'families' | 'smiths' | 'bows' | 'stores' | 'newcomers' | 'horses';
/** `tents` are real ones, and one is drawn for about nine. `busy` and `stock` go from 0, nobody and nothing, to 3. */
export interface CampPlace { id: string; kind: CampKind; tents: number; busy?: 0 | 1 | 2 | 3; stock?: 0 | 1 | 2 | 3 }
export interface CampView { size: { w: number; h: number }; ground: Ground; places: readonly CampPlace[] }
/** Where a place lies on the page, for a finger, and where its name stands: the middle of the line. */
export interface CampSpot { id: string; x: number; y: number; w: number; h: number; label: Point }

const PLAN = { w: 850, h: 640 };
/** Middle, half width and half height of each place on the plan, and the foot of its name. */
const LIES: Record<CampKind, { at: Point; rx: number; ry: number; label: Point }> = {
  khan: { at: [430, 322], rx: 128, ry: 66, label: [430, 222] },
  felt: { at: [184, 226], rx: 112, ry: 58, label: [184, 138] },
  families: { at: [170, 404], rx: 118, ry: 62, label: [170, 318] },
  smiths: { at: [682, 222], rx: 116, ry: 56, label: [682, 134] },
  bows: { at: [694, 374], rx: 92, ry: 40, label: [694, 302] },
  stores: { at: [552, 392], rx: 48, ry: 34, label: [552, 356] },
  newcomers: { at: [712, 512], rx: 96, ry: 48, label: [712, 424] },
  horses: { at: [160, 512], rx: 150, ry: 52, label: [128, 576] },
};
interface Thing { y: number; make: () => Stitch[]; shadow?: [Point, number] }
type Coat = Roles;
const P = palette;
/** Coats for whoever works there, so that no two beside each other wear the same. */
const COATS: Coat[] = ([[P.rose, P.bone], [P['deep-woad'], P.shell], [P.verdigris, P.bone], [P.mallow, P.bone], [P.willow, P['ox-red']], [fade(P.rose, P['ox-red'], 45), P.willow], [fade(P.sky, P['deep-woad'], 55), P.bone], [P.leaf, P.bone]] as const).map(([a, b], i) => ({ 'cloth-a': a, 'cloth-b': b, skin: P.skin[1 + (i % 4)]!, hair: P.hair[i % 3 === 2 ? 1 : 0]! }));

export function drawCamp(canvas: HTMLCanvasElement, view: CampView, ratio?: number): CampSpot[] {
  const g = sized(canvas, view.size, ratio), base = g.getTransform().a, dye = palette[view.ground], k = Math.min(view.size.w / PLAN.w, view.size.h / PLAN.h);
  const left = (view.size.w - PLAN.w * k) / 2, top = view.size.h - PLAN.h * k, edge = { left: -left / k, right: PLAN.w + left / k, top: -top / k, bottom: PLAN.h };
  lie(g, weave(g, dye, base), dye, { left: 0, top: 0, right: view.size.w, bottom: view.size.h }, base);
  g.translate(left, top);
  g.scale(k, k);
  country(g, dye, edge);

  const things: Thing[] = [], coat = hand('coats');
  /** Something `size` px wide that stands on its foot. */
  const put = (id: string, [x, y]: Point, size: number, more: { roles?: Roles; flip?: boolean; flat?: boolean; yarn?: number } = {}): void => {
    const i = things.length, m = motif(`steppe.${id}`), turn = { size, ...(more.flip && { mirrored: true }) }, [fx, fy] = place({ x: 0, y: 0, ...turn })(m.anchors['foot'] ?? [500, 900]);
    things.push({ y: more.flat ? y - 30 : y, ...(more.flat ? {} : { shadow: [[x, y], size * 0.36] as [Point, number] }), make: () => sew(m, { x: x - fx, y: y - fy, ...turn, yarn: more.yarn ?? Math.max(0.34, Math.min(1, size / 130)) }, { owner: P.saffron, mark: P.bone, ...COATS[i % COATS.length]!, ...more.roles }, `${id} ${x} ${y}`) });
  };
  const who = (id: string, at: Point, size: number, flip = false): void => put(id, at, size, { roles: COATS[Math.floor(coat() * COATS.length)]!, flip });
  /** Tents in a ring with its opening towards the lake, and a second ring once the first is full. */
  const ring = (key: string, [cx, cy]: Point, rx: number, ry: number, n: number, size: number, first: number, from: number, to: number, kind = 'tent'): void => {
    const h = hand(`ring ${key}`);
    for (let i = 0; i < n; i++) {
      const second = i >= first, m = second ? n - first : Math.min(n, first), q = second ? i - first : i, wide = second ? 1.3 : 1, span = second ? (to - from) * 0.66 : to - from, a = Math.PI * 2 * ((from + to) / 2 - span / 2 + (span * q) / Math.max(1, m - 1));
      put(kind, [cx + rx * wide * Math.cos(a) + about(h, 4), cy + ry * (second ? 1.55 : 1) * Math.sin(a) + about(h, 3)], size * (0.92 + h() * 0.18), { flip: h() < 0.5 });
    }
  };
  const spots = view.places.map((p): CampSpot => {
    const { at: [x, y], rx, ry, label } = LIES[p.kind], n = p.tents <= 0 ? 0 : Math.min(18, Math.max(1, Math.round(p.tents / 9))), busy = p.busy ?? 2, stock = p.stock ?? 2;
    PEOPLE[p.kind]({ put, who, ring, n, busy, stock, smoke: (at, high) => things.push({ y: at[1] + 1, make: () => smoke(at, high, dye) }) });
    return { id: p.id, x: left + (x - rx) * k, y: top + (y - ry) * k, w: rx * 2 * k, h: ry * 2 * k, label: [left + label[0] * k, top + label[1] * k] };
  });
  things.sort((a, b) => a.y - b.y);
  for (const { shadow } of things) if (shadow) {
    const [[x, y], r] = shadow;
    draw(g, [-1.5, 0.4, 2.2].map((v, i): Stitch => ({ x1: x - r * (1 - i * 0.13) + 2, y1: y + v, x2: x + r * (1.12 - i * 0.16) + 2, y2: y + v + 0.3, w: 2, thread: shade(dye, -95), shade: 0 })));
  }
  for (const t of things) draw(g, t.make());
  return spots;
}

interface Tools {
  put: (id: string, at: Point, size: number, more?: { roles?: Roles; flip?: boolean; flat?: boolean; yarn?: number }) => void;
  who: (id: string, at: Point, size: number, flip?: boolean) => void;
  ring: (key: string, at: Point, rx: number, ry: number, n: number, size: number, first: number, from: number, to: number, kind?: string) => void;
  smoke: (at: Point, high: number) => void;
  n: number; busy: number; stock: number;
}
/** Who lives in each place, and what is going on there. */
const PEOPLE: Record<CampKind, (t: Tools) => void> = {
  khan({ put, who, ring, n, busy, smoke }) {
    ring('khan', [430, 306], 118, 44, n, 42, 9, 0.5, 1);
    put('tent-khan', [430, 352], 126, { yarn: 0.95 });
    smoke([431, 292], 44);
    put('standard-tails', [512, 372], 70);
    who('guard', [374, 372], 46);
    who('guard', [486, 374], 46, true);
    if (busy > 0) { put('horse-line', [336, 388], 64); who('great-lady', [404, 386], 40); }
    if (busy > 1) who('rider', [452, 448], 50, true);
    if (busy > 2) who('trader', [420, 424], 40);
  },
  felt({ put, who, ring, n, busy, stock }) {
    ring('felt', [184, 216], 84, 24, n, 46, 9, 0.47, 1.03);
    for (let i = 0; i < stock; i++) put('felt-lying', ([[146, 266], [226, 262], [104, 258]] as Point[])[i]!, 40, { flat: true, flip: i % 2 === 1, roles: { owner: [P.rose, P.verdigris, P.mallow][i]! } });
    if (busy > 0) { who('felt-beater', [172, 280], 44); who('felt-sewer', [262, 270], 42, true); }
    if (busy > 1) { put('felt-roll', [206, 292], 56); who('old-woman', [84, 264], 40); }
    if (busy > 2) { who('felt-beater', [128, 286], 42); who('child-running', [290, 282], 30); }
  },
  families({ put, who, ring, n, busy, stock, smoke }) {
    ring('families', [170, 398], 98, 32, n, 46, 11, 0.43, 1.07);
    put('fire', [168, 424], 26);
    smoke([168, 408], 34);
    put('cart', [292, 430], 42);
    if (stock > 1) put('dung-heap', [62, 430], 30);
    if (busy > 0) { put('milk-skin', [214, 426], 36); who('milker', [116, 428], 46); }
    if (busy > 1) { who('child-with-lamb', [190, 438], 30); put('dog', [248, 440], 24); }
    if (busy > 2) who('wrestler-pair', [146, 446], 36);
  },
  smiths({ put, who, n, busy, stock, smoke }) {
    for (const [x, y] of ([[594, 224], [650, 206], [712, 210], [772, 218], [624, 262], [750, 262]] as Point[]).slice(0, n)) put('tent', [x, y], 48, { flip: x > 690 });
    const fires: Point[] = [[616, 234], [676, 226], [738, 232], [786, 246]];
    fires.slice(0, Math.max(1, busy + 1)).forEach(([x, y], i) => { put('furnace', [x, y], 34, { flip: i % 2 === 1 }); if (i < busy) smoke([x, y - 24], 58 - i * 7); });
    if (busy > 0) who('smith', [662, 262], 50);
    if (busy > 1) who('smith', [716, 270], 48, true);
    if (busy > 2) who('carrier', [590, 262], 42);
    if (stock > 0) put('charcoal', [782, 276], 34);
    if (stock > 1) put('wood', [640, 276], 30);
    if (stock > 2) put('anvil', [690, 282], 26);
  },
  bows({ put, who, n, busy, stock }) {
    for (const [x, y] of ([[636, 366], [694, 358], [754, 366], [806, 380]] as Point[]).slice(0, n)) put('tent', [x, y], 44, { flip: x > 690 });
    put('bow-rack', [722, 384], 40);
    for (let i = 0; i < stock; i++) put('arrows', [664 + i * 11, 392 + (i % 2) * 4], 24);
    if (busy > 0) who('bowyer', [640, 396], 42);
    if (busy > 1) who('archer', [768, 398], 44);
    if (busy > 2) who('carpenter', [612, 400], 40, true);
  },
  stores({ put, who, stock, busy }) {
    for (let i = 0; i < stock + 1; i++) put('cart-chest', ([[530, 392], [572, 388], [552, 412], [590, 408]] as Point[])[i]!, 42, { flip: i % 2 === 1 });
    if (stock > 0) put('grain', [520, 418], 28);
    if (busy > 0) who('scribe', [584, 428], 36);
  },
  newcomers({ put, who, n, busy, stock }) {
    for (const [x, y] of ([[650, 506], [694, 494], [740, 500], [786, 510], [718, 520], [824, 524], [608, 510]] as Point[]).slice(0, n)) put('tent-old', [x, y], 38, { flip: x > 700 });
    put('tent-cart', [600, 528], 42, { flip: true });
    if (stock > 0) put('cart', [814, 544], 36);
    if (stock > 1) put('tent-folded', [636, 540], 34);
    if (busy > 0) who('old-woman', [700, 541], 38);
    if (busy > 1) { who('carrier', [742, 544], 40); who('child-running', [672, 541], 28, true); }
    if (busy > 2) who('guard', [790, 556], 38);
  },
  horses({ put, who, n, busy, stock }) {
    for (const [x, y] of ([[60, 512], [104, 528], [34, 536]] as Point[]).slice(0, n)) put('tent', [x, y], 40);
    const herd: [string, number, number, number][] = [['horse-herd', 222, 490, 74], ['horse-grazing', 150, 500, 38], ['mare', 186, 524, 44], ['horse-herd', 256, 546, 78], ['horse', 148, 540, 40], ['horse-grazing', 210, 556, 40], ['horse-herd', 96, 482, 66], ['horse', 314, 506, 40]];
    for (const [i, [id, x, y, size]] of herd.slice(0, 2 + stock * 2).entries()) put(id, [x, y], size, { flip: i % 2 === 1 });
    if (busy > 0) who('herder', [300, 570], 46);
    if (busy > 1) who('rider', [336, 484], 48, true);
    for (const [x, y, size] of ([[388, 484, 60], [384, 524, 66], [340, 552, 58]] as const).slice(0, 1 + Math.min(2, stock))) put('flock', [x, y], size);
    if (busy > 2) who('child-with-lamb', [396, 548], 30);
  },
};

/** A thread of smoke that leans with the wind. */
function smoke([x, y]: Point, high: number, dye: string): Stitch[] {
  return [0, 1, 2].flatMap((n) => stem(Array.from({ length: 11 - n * 3 }, (_, i): Point => [x + n * 2.6 + Math.sin(i / 1.9) * (1 + i * 0.55) + i * 1.9, y - (i * high) / 10]), 1.9, fade(palette.birch, dye, 42 + n * 12), `smoke ${x} ${n}`).map((s) => ({ ...s, shade: 40 })));
}

/** The place itself: far hills, the Holy Mountain, the meadow with its worn paths, and the lake. */
function country(g: Canvas2D, dye: string, edge: { left: number; right: number; top: number; bottom: number }): void {
  const { left, right, top } = edge, h = hand('meadow'), wide = right - left, line = (pts: Point[], w: number, hex: string, key: string): void => draw(g, stem(pts, w, hex, key));
  const range = (y: number, tall: number, key: string, turn: number): Point[] => Array.from({ length: Math.ceil(wide / 14) + 3 }, (_, i): Point => { const x = left - 14 + i * 14; return [x, y - tall * (20 * Math.sin(x / 118 + turn) + 11 * Math.sin(x / 47 + turn * 2) + 3.5 * Math.sin(x / 17))]; });
  const hills = (pts: Point[], foot: number, hex: string, key: string, angle: number): void => {
    const area = [outline([...pts, [right + 20, foot], [left - 20, foot]])];
    felt(g, area, shade(hex, -90));
    draw(g, rows(area, angle, hex, key, 'field', 1, 0.95).map((s) => ({ ...s, thread: shade(s.thread, Math.round(about(h, 26) / 9) * 9), shade: 60 })));
    line(pts, 2.6, shade(hex, 46), `${key} top`);
  };
  void top;
  hills(range(50, 0.95, 'far', 0.4), 96, fade(palette['deep-woad'], dye, 38), 'far hills', -12);
  hills(range(82, 0.62, 'near', 2.1), 112, fade(palette.leaf, dye, 62), 'near hills', 9);
  const m = motif('steppe.sacred-mountain'), size = 186, [fx, fy] = m.anchors['foot'] ?? [500, 900];
  draw(g, sew(m, { x: 455 - (fx / 1000 - 0.5) * size, y: 107 - (fy / 1000 - 0.5) * size, size, yarn: 0.9 }, {}, 'holy mountain').map((t) => ({ ...t, thread: fade(t.thread, dye, 40), shade: 70 })));
  // Grass in long level rows, yellower where the camp has worn it down.
  const meadow = [outline([[left - 10, 102], [right + 10, 100], [right + 10, 650], [left - 10, 650]])], grass = fade(palette.leaf, dye, 74);
  draw(g, rows(meadow, 2, grass, 'meadow', 'field', 1, 1.15).map((s) => {
    const x = (s.x1 + s.x2) / 2, y = (s.y1 + s.y2) / 2, worn = Math.max(...Object.values(LIES).map(({ at, rx, ry }) => 1.15 - Math.hypot((x - at[0]) / (rx * 1.15), (y - at[1]) / (ry * 1.25))));
    const tone = worn > 0.25 ? fade(palette.clay, dye, 74) : worn > 0.05 && h() < 0.5 ? fade(palette.clay, dye, 76) : grass;
    return { ...s, thread: shade(tone, Math.round((about(h, 16) - (y - 360) * 0.03) / 8) * 8), shade: 26 };
  }));
  for (let i = 0; i < 46; i++) { const x = left + h() * wide, off = Math.abs(x - 455) < 100; if (off) continue; tree(g, [x, 100 + h() * 12], 15 + h() * 9, `larch ${i}`, dye); }
  /** Ground that many feet have worn bare. */
  const path = (pts: Point[], key: string): void => {
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i - 1]!, [u, v] = pts[i]!, size = Math.hypot(u - x, v - y), nx = (-(v - y) / size) * 5.5, ny = ((u - x) / size) * 5.5, on = [(u - x) / size * 2, (v - y) / size * 2] as const;
      const strip = [outline([[x + nx - on[0], y + ny - on[1]], [u + nx * 0.9 + on[0], v + ny * 0.9 + on[1]], [u - nx * 0.9 + on[0], v - ny * 0.9 + on[1]], [x - nx - on[0], y - ny - on[1]]])];
      draw(g, rows(strip, (Math.atan2(v - y, u - x) * 180) / Math.PI, fade(palette.clay, dye, 62), `${key} ${i}`, 'field', 1, 0.95).map((t) => ({ ...t, thread: shade(t.thread, Math.round(about(h, 22) / 8) * 8), shade: 40 })));
    }
  };
  path([[430, 384], [428, 440], [432, 500], [446, 560]], 'to the lake');
  path([[500, 330], [560, 302], [630, 276]], 'to the smiths');
  path([[352, 330], [300, 304], [244, 276]], 'to the widows');
  path([[404, 416], [330, 424], [262, 414]], 'to the families');
  path([[450, 430], [560, 448], [640, 496]], 'to the newcomers');
  path([[520, 348], [580, 358], [618, 372]], 'to the bow makers');
  // The lake, in rows that follow its shore.
  const shore = (by: number): Point[] => Array.from({ length: 58 }, (_, i): Point => { const t = i / 57; return [240 + t * 640, 660 - 120 * Math.sin(Math.min(1, t) * Math.PI * 0.88) + by + 2.6 * Math.sin(i / 2.3 + by / 5)]; });
  const bank = shore(0), lake = [outline([...bank, [right + 30, bank.at(-1)![1]], [right + 30, 680], [240, 680]])], deep = palette['deep-woad'];
  felt(g, lake, shade(deep, -40));
  for (let i = 0; i < 20; i++) line(shore(4 + i * 6).filter(([, y]) => y < 660), 6, fade(shade(deep, 30 - i * 3), palette.sky, i % 4 === 1 ? 42 : i % 4 === 3 ? 16 : 0), `water ${i}`);
  line(bank, 2.4, fade(palette.birch, dye, 36), 'bank');
  for (const [id, x, y, big] of [['reeds', 330, 618, 40], ['reeds', 792, 584, 36], ['geese', 560, 590, 44], ['willow-bush', 300, 634, 40], ['rock', 836, 606, 34]] as const) {
    const q = motif(`steppe.${id}`), [u, v] = q.anchors['foot'] ?? [500, 900];
    draw(g, sew(q, { x: x - (u / 1000 - 0.5) * big, y: y - (v / 1000 - 0.5) * big, size: big, yarn: 0.45 }, {}, `${id} ${x}`));
  }
}
function tree(g: Canvas2D, [x, y]: Point, big: number, key: string, dye: string): void {
  const hex = fade(palette.leaf, dye, 40), tip: Point = [x, y - big];
  draw(g, [...stem([[x, y - 2], [x, y + 3]], 1.6, shade(palette.clay, -60), `${key} s`), ...satin([tip, [x + big * 0.26, y], [x - big * 0.26, y]], 84, shade(hex, -30), key, 1.5), ...stem([[x - big * 0.26, y], tip, [x + big * 0.26, y]], 1.2, shade(hex, -160), `${key} o`)]);
}
