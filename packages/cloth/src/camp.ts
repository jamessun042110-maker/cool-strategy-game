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

export type CampKind = 'khan' | 'felt' | 'families' | 'smiths' | 'bows' | 'stores' | 'newcomers' | 'horses' | 'traders';
/** `tents` are real ones, and one is drawn for about nine. `busy` and `stock` go from 0, nobody and nothing, to 3. */
export interface CampPlace { id: string; kind: CampKind; tents: number; busy?: 0 | 1 | 2 | 3; stock?: 0 | 1 | 2 | 3 }
/** What one only sees on the second look, and may ask about: a fire that is out, a cart without wheels, somebody who stands where he does not belong. Each in its own place. */
export interface CampOdd { id: string; what: 'cold-fire' | 'no-wheels' | 'stranger'; /** The dye of the stranger's own people. */ thread?: string }
export interface CampView {
  size: { w: number; h: number }; ground: Ground; places: readonly CampPlace[];
  /** 1 to 12. Milk comes in June, felt is made from July to September, and snow lies from November to March. */
  month?: number;
  /** How many wait for you before your door. At most five are seen, and the first stands nearest. Each is a spot of its own: `waiting 1` to `waiting 5`. */
  waiting?: number;
  odd?: readonly CampOdd[];
}
/** Where a place lies on the page, for a finger, and where its name stands: the middle of the line. */
export interface CampSpot { id: string; x: number; y: number; w: number; h: number; label: Point }

const PLAN = { w: 850, h: 640 };
/** Middle, half width and half height of each place on the plan, and the foot of its name. */
const LIES: Record<CampKind, { at: Point; rx: number; ry: number; label: Point }> = {
  khan: { at: [430, 322], rx: 128, ry: 66, label: [430, 222] },
  felt: { at: [184, 226], rx: 112, ry: 58, label: [184, 138] },
  families: { at: [170, 404], rx: 118, ry: 62, label: [170, 318] },
  smiths: { at: [700, 232], rx: 130, ry: 58, label: [694, 132] },
  bows: { at: [706, 388], rx: 92, ry: 38, label: [704, 314] },
  stores: { at: [564, 398], rx: 50, ry: 34, label: [596, 357] },
  newcomers: { at: [744, 518], rx: 100, ry: 46, label: [754, 446] },
  horses: { at: [160, 512], rx: 150, ry: 52, label: [128, 576] },
  traders: { at: [520, 500], rx: 78, ry: 40, label: [504, 454] },
};
export interface Thing { id: string; y: number; make: () => Stitch[]; shadow?: [Point, number] }
type Coat = Roles;
const P = palette;
/** Where whoever waits for you stands. The first is nearest to the door. */
const DOOR: [id: string, x: number, y: number, size: number][] = [['waiting-man', 404, 392, 40], ['waiting-woman', 460, 396, 39], ['waiting-old', 394, 418, 36], ['waiting-man', 470, 420, 41], ['waiting-woman', 410, 440, 40]];
const ODD: Record<CampOdd['what'], { at: Point; size: number; id: string; kind: CampKind }> = {
  'cold-fire': { at: [776, 286], size: 42, id: 'forge-cold', kind: 'smiths' }, 'no-wheels': { at: [66, 444], size: 40, id: 'cart-no-wheels', kind: 'families' }, stranger: { at: [630, 426], size: 38, id: 'waiting-man', kind: 'stores' },
};
/** Coats for whoever works there, so that no two beside each other wear the same. */
const COATS: Coat[] = ([[P.rose, P.bone], [P['deep-woad'], P.shell], [P.verdigris, P.bone], [P.mallow, P.bone], [P.willow, P['ox-red']], [fade(P.rose, P['ox-red'], 45), P.willow], [fade(P.sky, P['deep-woad'], 55), P.bone], [P.leaf, P.bone]] as const).map(([a, b], i) => ({ 'cloth-a': a, 'cloth-b': b, skin: P.skin[1 + (i % 4)]!, hair: P.hair[i % 3 === 2 ? 1 : 0]! }));

export function drawCamp(canvas: HTMLCanvasElement, view: CampView, ratio?: number): CampSpot[] {
  const g = sized(canvas, view.size, ratio), base = g.getTransform().a, dye = palette[view.ground], { things, spots, left, top, k, month } = planned(view);
  lie(g, weave(g, dye, base), dye, { left: 0, top: 0, right: view.size.w, bottom: view.size.h }, base);
  g.translate(left, top);
  g.scale(k, k);
  country(g, dye, { left: -left / k, right: PLAN.w + left / k }, month);
  for (const { shadow } of things) if (shadow) {
    const [[x, y], r] = shadow;
    draw(g, [-1.5, 0.4, 2.2].map((v, i): Stitch => ({ x1: x - r * (1 - i * 0.13) + 2, y1: y + v, x2: x + r * (1.12 - i * 0.16) + 2, y2: y + v + 0.3, w: 2, thread: shade(dye, -95), shade: 0 })));
  }
  for (const t of things) draw(g, t.make());
  return spots;
}

/** Who and what stands where, from the back to the front, and the spots of it on the page. */
export function planned(view: CampView): { things: Thing[]; spots: CampSpot[]; left: number; top: number; k: number; month: number } {
  const dye = palette[view.ground], k = Math.min(view.size.w / PLAN.w, view.size.h / PLAN.h), month = Math.min(12, Math.max(1, Math.round(view.month ?? 5))), left = (view.size.w - PLAN.w * k) / 2, top = view.size.h - PLAN.h * k;
  const things: Thing[] = [], coat = hand('coats'), snow = snowy(month), strange = new Set(view.odd?.map((o) => o.what));
  let highest = 0;
  /** Something `size` px wide that stands on its foot. */
  const put = (id: string, [x, y]: Point, size: number, more: { roles?: Roles; flip?: boolean; flat?: boolean; yarn?: number } = {}): void => {
    const i = things.length, m = motif(`steppe.${id === 'tent' && snow ? 'snow-tent' : id}`), turn = { size, ...(more.flip && { mirrored: true }) }, [fx, fy] = place({ x: 0, y: 0, ...turn })(m.anchors['foot'] ?? [500, 900]);
    highest = Math.min(highest, y - size * 0.72);
    things.push({ id, y: more.flat ? y - 30 : y, ...(more.flat ? {} : { shadow: [[x, y], size * 0.36] as [Point, number] }), make: () => sew(m, { x: x - fx, y: y - fy, ...turn, yarn: more.yarn ?? Math.max(0.34, Math.min(1, size / 130)) }, { owner: P.saffron, mark: P.bone, ...COATS[i % COATS.length]!, ...more.roles }, `${id} ${x} ${y}`) });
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
    highest = Infinity;
    PEOPLE[p.kind]({ put, who, ring, n, busy, stock, month, odd: strange, smoke: (at, high) => things.push({ id: 'smoke', y: at[1] + 1, make: () => smoke(at, high, dye) }) });
    // A name stands above the highest tent, also when the place has grown.
    return { id: p.id, x: left + (x - rx) * k, y: top + (y - ry) * k, w: rx * 2 * k, h: ry * 2 * k, label: [left + label[0] * k, top + (p.kind === 'horses' ? label[1] : Math.min(label[1], highest - 8)) * k] };
  });
  for (const [i, [id, x, y, size]] of DOOR.slice(0, Math.max(0, view.waiting ?? 0)).entries()) {
    put(id, [x, y], size, { flip: x > 430, roles: COATS[(i * 3 + 1) % COATS.length]! });
    spots.push({ id: `waiting ${i + 1}`, x: left + (x - 15) * k, y: top + (y - size) * k, w: 30 * k, h: (size + 4) * k, label: [left + x * k, top + (y - size) * k] });
  }
  for (const o of view.odd ?? []) {
    const { id, at, size } = ODD[o.what];
    put(id, at, size, o.what === 'stranger' ? { flip: true, roles: { ...COATS[0]!, 'cloth-a': o.thread ?? P.verdigris, 'cloth-b': P.bone } } : {});
    spots.push({ id: o.id, x: left + (at[0] - size / 2 - 4) * k, y: top + (at[1] - size) * k, w: (size + 8) * k, h: (size + 6) * k, label: [left + at[0] * k, top + (at[1] - size) * k] });
  }
  things.sort((a, b) => a.y - b.y);
  return { things, spots, left, top, k, month };
}

interface Tools {
  put: (id: string, at: Point, size: number, more?: { roles?: Roles; flip?: boolean; flat?: boolean; yarn?: number }) => void;
  who: (id: string, at: Point, size: number, flip?: boolean) => void;
  ring: (key: string, at: Point, rx: number, ry: number, n: number, size: number, first: number, from: number, to: number, kind?: string) => void;
  smoke: (at: Point, high: number) => void;
  n: number; busy: number; stock: number; month: number; odd: ReadonlySet<CampOdd['what']>;
}
/** When cows and mares give milk, when felt is made, and when snow lies. */
const milk = (m: number): boolean => m >= 6 && m <= 9, felting = (m: number): boolean => m >= 7 && m <= 9, snowy = (m: number): boolean => m >= 11 || m <= 3;
/** Who lives in each place, and what is going on there. */
const PEOPLE: Record<CampKind, (t: Tools) => void> = {
  khan({ put, who, ring, n, busy, smoke }) {
    ring('khan', [430, 306], 118, 44, n, 42, 9, 0.5, 1);
    put('tent-khan', [430, 352], 126, { yarn: 0.95 });
    smoke([431, 292], 44);
    put('standard-tails', [512, 372], 70);
    who('guard', [374, 372], 46);
    who('guard', [486, 374], 46, true);
    if (busy > 0) put('horse-line', [336, 388], 64);
    if (busy > 1) who('rider-gallop', [352, 450], 50);
    if (busy > 2) who('great-lady', [352, 352], 38);
  },
  felt({ put, who, ring, n, busy, stock, month }) {
    ring('felt', [184, 216], 84, 24, n, 46, 9, 0.47, 1.03);
    if (felting(month)) {
      for (let i = 0; i < stock; i++) put('felt-lying', ([[146, 266], [226, 262], [104, 258]] as Point[])[i]!, 40, { flat: true, flip: i % 2 === 1, roles: { owner: [P.rose, P.verdigris, P.mallow][i]! } });
      if (busy > 0) who('felt-beater', [172, 280], 44);
      if (busy > 1) put('felt-roll', [206, 292], 56);
      if (busy > 2) who('felt-beater', [128, 286], 42);
    } else {
      if (stock > 0) put('tent-folded', [134, 264], 32);
      if (busy > 0) who('tent-mender', [176, 276], 44);
      if (busy > 1) who('hide-beater', [122, 290], 44);
      if (busy > 2) who('tent-mender', [222, 286], 42, true);
    }
    if (busy > 0) who('felt-sewer', [262, 270], 42, true);
    if (busy > 1) who('old-woman', [84, 264], 40);
    if (busy > 2) who('child-running', [290, 282], 30);
  },
  families({ put, who, ring, n, busy, stock, month, smoke }) {
    ring('families', [170, 398], 98, 32, n, 46, 11, 0.43, 1.07);
    put('fire', [168, 424], 26);
    smoke([168, 408], 34);
    put('cart', [292, 430], 42);
    if (stock > 1) put('dung-heap', [106, 420], 28);
    if (busy > 0 && milk(month)) { put('milk-skin', [214, 426], 36); who('milker', [116, 440], 46); } else if (busy > 0) { who('water-carrier', [214, 434], 40); put('ewe-lamb', [124, 444], 32); }
    if (busy > 1) { who('child-with-lamb', [190, 438], 30); put('dog', [248, 440], 24); }
    if (busy > 2) who('wrestler-pair', [156, 456], 36);
  },
  smiths({ put, who, n, busy, stock, smoke, odd }) {
    for (const [x, y] of ([[600, 216], [654, 198], [716, 200], [776, 206], [828, 224], [570, 244]] as Point[]).slice(0, n)) put('tent', [x, y], 48, { flip: x > 690 });
    // A smith's fire lies low in its pit, and its smoke is thin.
    const fires: [number, number, boolean][] = [[650, 242, false], [744, 246, false], [622, 284, false], [776, 286, false]];
    fires.slice(0, Math.min(odd.has('cold-fire') ? 3 : 4, busy + 1)).forEach(([x, y, flip], i) => { put('forge', [x, y], 42, { flip }); if (i < busy) smoke([x - 2, y - 12], 38 - i * 4); });
    if (busy > 0) who('smith', [697, 248], 48, true);
    if (busy > 1) { who('smith', [792, 252], 46, true); who('bellows', [712, 286], 40); }
    if (busy > 2) who('smith', [668, 290], 45, true);
    if (stock > 0) put('charcoal', [822, 288], 32);
    if (stock > 1) put('wood', [574, 276], 30);
    if (stock > 2) put('anvil', [744, 290], 22);
  },
  bows({ put, who, n, busy, stock }) {
    for (const [x, y] of ([[650, 380], [706, 371], [764, 378], [816, 392]] as Point[]).slice(0, n)) put('tent', [x, y], 44, { flip: x > 690 });
    put('bow-rack', [734, 396], 40);
    for (let i = 0; i < stock; i++) put('arrows', [680 + i * 11, 404 + (i % 2) * 4], 24);
    if (busy > 0) who('bowyer', [654, 408], 42);
    if (busy > 1) who('archer', [780, 410], 44);
    if (busy > 2) who('carpenter', [824, 420], 40, true);
  },
  stores({ put, who, stock, busy }) {
    for (let i = 0; i < stock + 1; i++) put('cart-chest', ([[546, 398], [590, 394], [562, 418], [604, 414]] as Point[])[i]!, 42, { flip: i % 2 === 1 });
    if (stock > 0) put('grain', [524, 422], 28);
    if (busy > 0) who('scribe', [592, 436], 36);
  },
  newcomers({ put, who, n, busy, stock }) {
    for (const [x, y] of ([[668, 508], [712, 496], [758, 502], [804, 512], [736, 524], [826, 530], [784, 490]] as Point[]).slice(0, n)) put('tent-worn', [x, y], 40, { flip: x > 700 });
    put('tent-cart', [648, 534], 42, { flip: true });
    if (stock > 0) put('cart', [822, 550], 36);
    if (stock > 1) put('tent-folded', [782, 540], 30);
    if (busy > 0) who('old-woman', [706, 544], 38);
    if (busy > 1) { who('water-carrier', [748, 548], 38); who('child-running', [684, 544], 28, true); }
    if (busy > 2) who('guard', [800, 560], 38);
  },
  horses({ put, who, n, busy, stock, month }) {
    for (const [x, y] of ([[60, 512], [104, 528], [34, 536]] as Point[]).slice(0, n)) put('tent', [x, y], 40);
    const herd: [string, number, number, number][] = [['horse-herd', 222, 490, 74], ['horse-grazing', 150, 500, 38], ['mare', 186, 524, 44], ['horse-herd', 256, 546, 78], ['horse', 148, 540, 40], ['horse-grazing', 210, 556, 40], ['horse-herd', 96, 482, 66], ['horse', 286, 500, 40]];
    for (const [i, [id, x, y, size]] of herd.slice(0, 2 + stock * 2).entries()) put(id, [x, y], size, { flip: i % 2 === 1 });
    if (busy > 0) who('herder', [296, 578], 46);
    if (busy > 1) who('rider', [318, 486], 48, true);
    if (snowy(month)) { put('hay', [48, 566], 34); put('hay', [112, 560], 30); }
    // Sheep walk loosely, with grass between them, and every sixth animal is a goat.
    const h = hand('sheep'), flock: Point[] = [];
    for (let i = 0; i < 400 && flock.length < 7 + stock * 5; i++) {
      const a = h() * 6.3, r = Math.sqrt(h()), at: Point = [370 + Math.cos(a) * r * (30 + stock * 9), 524 + Math.sin(a) * r * (18 + stock * 8)];
      if (at[1] < 594 - (at[0] - 320) * 0.28 && flock.every(([x, y]) => Math.hypot(x - at[0], (y - at[1]) * 1.5) > 21)) flock.push(at);
    }
    flock.forEach((at, i) => put(i % 6 === 3 ? 'goat' : i % 7 === 5 ? 'ewe-lamb' : 'sheep', at, 19 + h() * 4, { flip: h() < 0.4, yarn: 0.36 }));
    if (busy > 2) who('child-with-lamb', [418, 556], 30);
  },
  /** Caravans from the west, with long dark tents of woven cloth. */
  traders({ put, who, n, busy, stock }) {
    for (const [x, y, size] of ([[486, 502, 62], [556, 494, 60], [526, 530, 58]] as const).slice(0, Math.max(1, n))) put('tent-trader', [x, y], size, { flip: x > 520 });
    put('camel', [596, 530], 46, { flip: true });
    if (busy > 0) who('trader', [556, 522], 38);
    if (busy > 1) put('camel-loaded', [470, 536], 42);
    if (busy > 2) put('camel', [604, 496], 42);
    if (stock > 1) put('camel-loads', [510, 548], 30);
  },
};

/** A thread of smoke that leans with the wind. */
function smoke([x, y]: Point, high: number, dye: string): Stitch[] {
  return [0, 1, 2].flatMap((n) => stem(Array.from({ length: 11 - n * 3 }, (_, i): Point => [x + n * 2.6 + Math.sin(i / 1.9) * (1 + i * 0.55) + i * 1.9, y - (i * high) / 10]), 1.9, fade(palette.birch, dye, 42 + n * 12), `smoke ${x} ${n}`).map((s) => ({ ...s, shade: 40 })));
}

/** The place itself: far hills, the Holy Mountain, the meadow with its worn paths, and the lake. */
function country(g: Canvas2D, dye: string, edge: { left: number; right: number }, month: number): void {
  const { left, right } = edge, snow = snowy(month), autumn = month === 9 || month === 10,  h = hand('meadow'), wide = right - left, line = (pts: Point[], w: number, hex: string, key: string): void => draw(g, stem(pts, w, hex, key));
  const range = (y: number, tall: number, key: string, turn: number): Point[] => Array.from({ length: Math.ceil(wide / 14) + 3 }, (_, i): Point => { const x = left - 14 + i * 14; return [x, y - tall * (20 * Math.sin(x / 118 + turn) + 11 * Math.sin(x / 47 + turn * 2) + 3.5 * Math.sin(x / 17))]; });
  const hills = (pts: Point[], foot: number, hex: string, key: string, angle: number): void => {
    const area = [outline([...pts, [right + 20, foot], [left - 20, foot]])];
    felt(g, area, shade(hex, -90));
    draw(g, rows(area, angle, hex, key, 'field', 1, 0.95).map((s) => ({ ...s, thread: shade(s.thread, Math.round(about(h, 26) / 9) * 9), shade: 60 })));
    line(pts, 2.6, shade(hex, 46), `${key} top`);
  };
  // The meadow is green in summer, yellow in autumn, brown when the snow has gone, and white under it.
  const green = snow ? palette.birch : autumn ? fade(palette.willow, palette.saffron, 25) : month === 4 ? fade(palette.willow, palette.clay, 45) : palette.leaf, thick = snow ? 34 : 74;
  hills(range(50, 0.95, 'far', 0.4), 96, fade(palette['deep-woad'], dye, 38), 'far hills', -12);
  hills(range(82, 0.62, 'near', 2.1), 112, fade(green, dye, snow ? 44 : 62), 'near hills', 9);
  const m = motif('steppe.holy-mountain'), size = 176, [fx, fy] = m.anchors['foot'] ?? [500, 900];
  draw(g, sew(m, { x: 455 - (fx / 1000 - 0.5) * size, y: 107 - (fy / 1000 - 0.5) * size, size, yarn: 0.9 }, {}, 'holy mountain').map((t) => ({ ...t, thread: fade(snow ? fade(t.thread, palette.birch, 30) : t.thread, dye, 26), shade: 80 })));
  // Grass in long level rows, yellower where the camp has worn it down.
  const meadow = [outline([[left - 10, 102], [right + 10, 100], [right + 10, 650], [left - 10, 650]])], grass = fade(green, dye, thick), bare = snow ? 62 : 74;
  draw(g, rows(meadow, 2, grass, 'meadow', 'field', 1, 1.15).map((s) => {
    const x = (s.x1 + s.x2) / 2, y = (s.y1 + s.y2) / 2, worn = Math.max(...Object.values(LIES).map(({ at, rx, ry }) => 1.15 - Math.hypot((x - at[0]) / (rx * 1.15), (y - at[1]) / (ry * 1.25))));
    const tone = worn > 0.25 ? fade(snow ? green : palette.clay, dye, bare) : worn > 0.05 && h() < 0.5 ? fade(snow ? green : palette.clay, dye, bare + 2) : grass;
    return { ...s, thread: shade(tone, Math.round((about(h, 16) - (y - 360) * 0.03) / 8) * 8), shade: 26 };
  }));
  for (let i = 0; i < 46; i++) { const x = left + h() * wide, off = Math.abs(x - 455) < 100; if (off) continue; tree(g, [x, 100 + h() * 12], 15 + h() * 9, `larch ${i}`, fade(autumn ? palette.saffron : snow ? palette.grey : palette.leaf, dye, autumn ? 30 : 40)); }
  /** Ground that many feet have worn bare. */
  const path = (pts: Point[], key: string): void => {
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i - 1]!, [u, v] = pts[i]!, size = Math.hypot(u - x, v - y), nx = (-(v - y) / size) * 5.5, ny = ((u - x) / size) * 5.5, on = [(u - x) / size * 2, (v - y) / size * 2] as const;
      const strip = [outline([[x + nx - on[0], y + ny - on[1]], [u + nx * 0.9 + on[0], v + ny * 0.9 + on[1]], [u - nx * 0.9 + on[0], v - ny * 0.9 + on[1]], [x - nx - on[0], y - ny - on[1]]])];
      draw(g, rows(strip, (Math.atan2(v - y, u - x) * 180) / Math.PI, fade(palette.clay, dye, 62), `${key} ${i}`, 'field', 1, 0.95).map((t) => ({ ...t, thread: shade(snow ? fade(t.thread, palette.birch, 22) : t.thread, Math.round(about(h, 22) / 8) * 8), shade: 40 })));
    }
  };
  path([[430, 384], [428, 440], [432, 500], [446, 560]], 'to the lake');
  path([[500, 330], [560, 302], [630, 276]], 'to the smiths');
  path([[352, 330], [300, 304], [244, 276]], 'to the widows');
  path([[404, 416], [330, 424], [262, 414]], 'to the families');
  path([[450, 430], [570, 452], [662, 480]], 'to the newcomers');
  path([[520, 360], [580, 370], [632, 388]], 'to the bow makers');
  // The lake, in rows that follow its shore.
  const shore = (by: number): Point[] => Array.from({ length: 58 }, (_, i): Point => { const t = i / 57; return [240 + t * 640, 660 - 120 * Math.sin(Math.min(1, t) * Math.PI * 0.88) + by + 2.6 * Math.sin(i / 2.3 + by / 5)]; });
  const bank = shore(0), lake = [outline([...bank, [right + 30, bank.at(-1)![1]], [right + 30, 680], [240, 680]])], deep = snow ? fade(palette['deep-woad'], palette.birch, 52) : palette['deep-woad'];
  felt(g, lake, shade(deep, -40));
  for (let i = 0; i < 20; i++) line(shore(4 + i * 6).filter(([, y]) => y < 660), 6, fade(shade(deep, 30 - i * 3), snow ? palette.birch : palette.sky, i % 4 === 1 ? 42 : i % 4 === 3 ? 16 : 0), `water ${i}`);
  line(bank, 2.4, fade(palette.birch, dye, 36), 'bank');
  for (const [id, x, y, big] of [['reeds', 330, 618, 40], ['reeds', 792, 584, 36], ['geese', 560, 590, 44], ['willow-bush', 300, 634, 40], ['rock', 836, 606, 34]] as const) {
    if (snow && id === 'geese') continue;
    const q = motif(`steppe.${id}`), [u, v] = q.anchors['foot'] ?? [500, 900];
    draw(g, sew(q, { x: x - (u / 1000 - 0.5) * big, y: y - (v / 1000 - 0.5) * big, size: big, yarn: 0.45 }, {}, `${id} ${x}`));
  }
}
function tree(g: Canvas2D, [x, y]: Point, big: number, key: string, hex: string): void {
  const tip: Point = [x, y - big];
  draw(g, [...stem([[x, y - 2], [x, y + 3]], 1.6, shade(palette.clay, -60), `${key} s`), ...satin([tip, [x + big * 0.26, y], [x - big * 0.26, y]], 84, shade(hex, -30), key, 1.5), ...stem([[x - big * 0.26, y], tip, [x + big * 0.26, y]], 1.2, shade(hex, -160), `${key} o`)]);
}
