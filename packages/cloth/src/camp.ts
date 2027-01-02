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
/** Where a place lies on the page, for a finger, and where its name stands: the middle of the line, and how wide its words may become before they meet the next ones. */
export interface CampSpot { id: string; x: number; y: number; w: number; h: number; label: Point; wide: number }

const PLAN = { w: 850, h: 640 };
/** Middle, half width and half height of each place on the plan, and the foot of its name. */
const LIES: Record<CampKind, { at: Point; rx: number; ry: number; label: Point; wide: number; /** Left, top, right and bottom of what a finger finds, where that is more than the worn ground. */ spot?: [number, number, number, number] }> = {
  khan: { at: [430, 322], rx: 128, ry: 66, label: [430, 264], wide: 130 },
  felt: { at: [184, 226], rx: 112, ry: 58, label: [184, 138], wide: 240 },
  families: { at: [170, 404], rx: 118, ry: 62, label: [170, 318], wide: 240 },
  smiths: { at: [690, 226], rx: 126, ry: 56, label: [666, 132], wide: 306 },
  bows: { at: [704, 394], rx: 92, ry: 38, label: [684, 322], wide: 290 },
  stores: { at: [564, 404], rx: 50, ry: 34, label: [590, 364], wide: 100 },
  newcomers: { at: [738, 522], rx: 92, ry: 46, label: [734, 452], wide: 180 },
  horses: { at: [170, 568], rx: 156, ry: 50, label: [150, 482], wide: 230, spot: [12, 486, 440, 630] },
  traders: { at: [520, 504], rx: 78, ry: 40, label: [504, 456], wide: 200 },
};
export interface Thing { id: string; y: number; make: () => Stitch[]; shadow?: [Point, number] }
type Coat = Roles;
const P = palette;
/** Where whoever waits for you stands. The first is nearest to the door. */
const DOOR: [id: string, x: number, y: number, size: number][] = [['waiting-man', 404, 392, 40], ['waiting-woman', 460, 396, 39], ['waiting-old', 394, 418, 36], ['waiting-man', 470, 420, 41], ['waiting-woman', 410, 440, 40]];
const ODD: Record<CampOdd['what'], { at: Point; size: number; id: string; kind: CampKind }> = {
  'cold-fire': { at: [764, 278], size: 42, id: 'forge-cold', kind: 'smiths' }, 'no-wheels': { at: [58, 446], size: 40, id: 'cart-no-wheels', kind: 'families' }, stranger: { at: [632, 432], size: 38, id: 'waiting-man', kind: 'stores' },
};
/** A motif in other threads than its own. */
const dyed = (threads: Record<string, string>): Roles => threads as Roles;
/** Coat and mane. */
const HORSES = ([[P.clay, P.oak], [fade(P.clay, P.oak, 42), P.soot], [P.birch, P.grey], [fade(P.grey, P.oak, 30), P.soot], [fade(P.saffron, P.clay, 62), P.oak], [fade(P.birch, P.grey, 45), P.grey], [fade(P.clay, P['ox-red'], 35), P.oak]] as const);
/** What is not seen in winter, and who is seen all the same. */
const INSIDE = new Set(['forge', 'fire', 'arrows', 'bow-rack', 'ewe-lamb', 'mare', 'anvil', 'tent-folded']), OUTSIDE = new Set(['guard', 'water-carrier', 'herder', 'rider-gallop']);
const FURS: Roles[] = [{ 'cloth-a': fade(P.clay, P.oak, 35), 'cloth-b': P.bone }, { 'cloth-a': fade(P.grey, P.oak, 20), 'cloth-b': P.birch }].map((c, i) => ({ ...c, skin: P.skin[2 + i]!, hair: P.hair[0]! }));
/** Coats for whoever works there, so that no two beside each other wear the same. */
const COATS: Coat[] = ([[P.rose, P.bone], [P['deep-woad'], P.shell], [P.verdigris, P.bone], [P.mallow, P.bone], [P.willow, P['ox-red']], [fade(P.rose, P['ox-red'], 45), P.willow], [fade(P.sky, P['deep-woad'], 55), P.bone], [P.leaf, P.bone]] as const).map(([a, b], i) => ({ 'cloth-a': a, 'cloth-b': b, skin: P.skin[1 + (i % 4)]!, hair: P.hair[i % 3 === 2 ? 1 : 0]! }));

export function drawCamp(canvas: HTMLCanvasElement, view: CampView, ratio?: number): CampSpot[] {
  const g = sized(canvas, view.size, ratio), base = g.getTransform().a, dye = palette[view.ground], { things, spots, left, top, k, month } = planned(view);
  lie(g, weave(g, dye, base), dye, { left: 0, top: 0, right: view.size.w, bottom: view.size.h }, base);
  g.translate(left, top);
  g.scale(k, k);
  country(g, dye, { left: -left / k, right: PLAN.w + left / k, top: -top / k }, month);
  for (const { shadow } of things) if (shadow) {
    const [[x, y], r] = shadow;
    draw(g, [-1.5, 0.4, 2.2].map((v, i): Stitch => ({ x1: x - r * (1 - i * 0.13) + 2, y1: y + v, x2: x + r * (1.12 - i * 0.16) + 2, y2: y + v + 0.3, w: 2, thread: snowy(month) ? fade(palette['deep-woad'], palette.birch, 38) : shade(dye, -95), shade: 0 })));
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
    if (snow && INSIDE.has(id)) return;
    if (snow && /^tent(-worn|-trader)?$/.test(id)) things.push({ id: 'smoke', y: y + 1, make: () => smoke([x + 1, y - size * 0.6], 30, dye) });
    const i = things.length, m = motif(`steppe.${id === 'tent' && snow ? 'snow-tent' : id}`), turn = { size, ...(more.flip && { mirrored: true }) }, [fx, fy] = place({ x: 0, y: 0, ...turn })(m.anchors['foot'] ?? [500, 900]);
    highest = Math.min(highest, y - size * 0.72);
    things.push({ id, y: more.flat ? y - 30 : y, ...(more.flat ? {} : { shadow: [[x, y], size * 0.36] as [Point, number] }), make: () => sew(m, { x: x - fx, y: y - fy, ...turn, yarn: more.yarn ?? Math.max(0.34, Math.min(1, size / 130)) }, { owner: P.saffron, mark: P.bone, ...COATS[i % COATS.length]!, ...more.roles }, `${id} ${x} ${y}`) });
  };
  /** At thirty degrees below zero people are where they must be, and every tent has its fire inside. */
  const who = (id: string, at: Point, size: number, flip = false): void => { if (!snow || OUTSIDE.has(id)) put(id, at, size, { roles: snow ? FURS[things.length % FURS.length]! : COATS[Math.floor(coat() * COATS.length)]!, flip }); };
  /** Tents in a ring with its opening towards the lake, and a second ring once the first is full. */
  const ring = (key: string, [cx, cy]: Point, rx: number, ry: number, n: number, size: number, first: number, from: number, to: number, kind = 'tent'): void => {
    const h = hand(`ring ${key}`);
    for (let i = 0; i < n; i++) {
      const second = i >= first, m = second ? n - first : Math.min(n, first), q = second ? i - first : i, wide = second ? 1.3 : 1, span = second ? (to - from) * 0.66 : to - from, a = Math.PI * 2 * ((from + to) / 2 - span / 2 + (span * q) / Math.max(1, m - 1));
      put(kind, [cx + rx * wide * Math.cos(a) + about(h, 4), cy + ry * (second ? 1.55 : 1) * Math.sin(a) + about(h, 3)], size * (0.92 + h() * 0.18), { flip: h() < 0.5 });
    }
  };
  /** Whatever number comes, it is one of the four. */
  const step = (v: number | undefined): 0 | 1 | 2 | 3 => Math.min(3, Math.max(0, Math.round(v === undefined || Number.isNaN(v) ? 2 : v))) as 0 | 1 | 2 | 3;
  const spots = view.places.map((p): CampSpot => {
    const { at: [x, y], rx, ry, label, wide, spot: [x0, y0, x1, y1] = [x - rx, y - ry, x + rx, y + ry] } = LIES[p.kind], n = p.tents <= 0 ? 0 : Math.min(18, Math.max(1, Math.round(p.tents / 9))), busy = step(p.busy), stock = step(p.stock);
    highest = Infinity;
    if (p.kind === 'khan' || n + busy + stock > 0) PEOPLE[p.kind]({ put, who, ring, n, busy, stock, month, odd: strange, smoke: (at, high) => things.push({ id: 'smoke', y: at[1] + 1, make: () => smoke(at, high, dye) }) });
    // A name stands above the highest tent, also when the place has grown.
    return { id: p.id, x: left + x0 * k, y: top + y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k, label: [left + label[0] * k, top + (p.kind === 'khan' || p.kind === 'horses' ? label[1] : Math.min(label[1], highest - 8)) * k], wide: wide * k };
  });
  for (const [i, [id, x, y, size]] of DOOR.slice(0, Math.max(0, view.waiting ?? 0)).entries()) {
    put(id, [x, y], size, { flip: x > 430, roles: COATS[(i * 3 + 1) % COATS.length]! });
    spots.push({ id: `waiting ${i + 1}`, x: left + (x - 15) * k, y: top + (y - size) * k, w: 30 * k, h: (size + 4) * k, label: [left + x * k, top + (y - size) * k], wide: 130 * k });
  }
  for (const o of view.odd ?? []) {
    const { id, at, size } = ODD[o.what];
    put(id, at, size, o.what === 'stranger' ? { flip: true, roles: { ...COATS[0]!, 'cloth-a': o.thread ?? P.verdigris, 'cloth-b': P.bone } } : {});
    spots.push({ id: o.id, x: left + (at[0] - size / 2 - 4) * k, y: top + (at[1] - size) * k, w: (size + 8) * k, h: (size + 6) * k, label: [left + at[0] * k, top + (at[1] - size) * k], wide: 130 * k });
  }
  // In winter somebody keeps a hole open in the ice, for water.
  if (snow) { put('ice', [528, 604], 40, { flat: true }); put('water-carrier', [562, 596], 38, { flip: true, roles: FURS[1]! }); }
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
    // Behind your tent they leave room, so that its name stands right above it.
    const one = n < 12 ? n : 8, two = n - one;
    ring('khan west', [430, 312], 126, 50, Math.ceil(one / 2), 42, 9, 0.49, 0.655);
    ring('khan east', [430, 312], 126, 50, Math.floor(one / 2), 42, 9, 0.845, 1.01);
    // A great camp grows behind you and not into the places of the others.
    if (two > 0) { ring('khan outside', [430, 306], 150, 88, Math.ceil(two / 2), 42, 99, 0.65, 0.85); ring('khan far', [430, 300], 170, 120, Math.floor(two / 2), 42, 99, 0.66, 0.84); }
    put('tent-khan', [430, 352], 126, { yarn: 0.95 });
    smoke([444, 282], 40);
    put('standard-lance', [508, 374], 74);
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
    if (!snowy(month)) smoke([168, 408], 34);
    put('cart', [292, 430], 42);
    if (stock > 1) put('dung-heap', [106, 420], 28);
    if (busy > 0 && milk(month)) { put('milk-skin', [214, 426], 36); who('milker', [116, 440], 46); } else if (busy > 0) { who('water-carrier', [214, 434], 40); put('ewe-lamb', [124, 444], 32); }
    if (busy > 1) { who('child-with-lamb', [190, 438], 30); put('dog', [248, 440], 24); }
    if (busy > 2) who('wrestler-pair', [156, 456], 36);
  },
  smiths({ put, who, n, busy, stock, smoke, odd, month }) {
    for (const [x, y] of ([[588, 214], [642, 196], [704, 198], [764, 204], [814, 222], [566, 248]] as Point[]).slice(0, n)) put('tent', [x, y], 48, { flip: x > 680 });
    // A smith's fire lies low in its pit, and its smoke is thin.
    const fires: Point[] = [[638, 238], [732, 242], [612, 276], [764, 278]];
    fires.slice(0, busy && Math.min(odd.has('cold-fire') ? 3 : 4, busy + 1)).forEach(([x, y], i) => { put('forge', [x, y], 42); if (!snowy(month)) smoke([x - 2, y - 12], 38 - i * 4); });
    if (busy > 0) who('smith', [685, 244], 48, true);
    if (busy > 1) { who('smith', [780, 248], 46, true); who('bellows', [704, 278], 40); }
    if (busy > 2) who('smith', [658, 282], 45, true);
    if (stock > 0) put(snowy(month) ? 'timber' : 'charcoal', [812, 276], 32);
    if (stock > 1) put('timber', [566, 274], 30);
    if (snowy(month)) { put('timber', [650, 238], 34); put('timber', [742, 244], 38, { flip: true }); who('guard', [700, 262], 40); }
  },
  bows({ put, who, n, busy, stock }) {
    for (const [x, y] of ([[644, 388], [698, 379], [754, 386], [804, 400]] as Point[]).slice(0, n)) put('tent', [x, y], 44, { flip: x > 690 });
    put('bow-rack', [724, 404], 40);
    for (let i = 0; i < stock; i++) put('arrows', [670 + i * 11, 412 + (i % 2) * 4], 24);
    if (busy > 0) who('bowyer', [646, 416], 42);
    if (busy > 1) who('archer', [770, 418], 44);
    if (busy > 2) who('carpenter', [812, 428], 40, true);
  },
  stores({ put, who, stock, busy }) {
    for (let i = 0; i < (stock && stock + 1); i++) put('cart-chest', ([[552, 406], [596, 402], [566, 426], [608, 422]] as Point[])[i]!, 42, { flip: i % 2 === 1 });
    if (stock > 0) put('grain', [528, 428], 28);
    if (busy > 0) who('scribe', [594, 444], 36);
  },
  newcomers({ put, who, n, busy, stock, month }) {
    for (const [x, y] of ([[664, 512], [706, 500], [750, 506], [794, 516], [730, 528], [814, 534], [776, 496]] as Point[]).slice(0, n)) put('tent-worn', [x, y], 40, { flip: x > 700, ...(snowy(month) && { roles: dyed({ birch: P.cream, grey: P.birch, clay: fade(P.birch, P.oak, 30) }) }) });
    put('tent-cart', [648, 534], 42, { flip: true });
    if (stock > 0) put('cart', [812, 554], 36);
    if (stock > 1) put('tent-folded', [782, 540], 30);
    if (busy > 0) who('old-woman', [706, 544], 38);
    if (busy > 1) { who('water-carrier', [748, 548], 38); who('child-running', [684, 544], 28, true); }
    if (busy > 2) who('guard', [800, 560], 38);
  },
  horses({ put, who, n, busy, stock, month }) {
    const cold = snowy(month), h = hand('herds');
    for (const [x, y] of ([[46, 556], [96, 590], [36, 604]] as Point[]).slice(0, n)) put('tent', [x, y], 40);
    /** Animals stand loosely, with grass between them. In the cold they crowd together. */
    const graze = (many: number, [cx, cy]: Point, rx: number, ry: number, room: number, each: (at: Point, i: number) => void): void => {
      const stand: Point[] = [], tight = cold ? 0.66 : 1;
      for (let i = 0; i < 900 && stand.length < many; i++) {
        const a = h() * 6.3, d = Math.sqrt(h()), at: Point = [cx + Math.cos(a) * d * rx * tight, cy + Math.sin(a) * d * ry * tight];
        if (at[1] < 606 - Math.max(0, at[0] - 280) * 0.2 && stand.every(([x, y]) => Math.hypot(x - at[0], (y - at[1]) * 1.9) > room * tight)) stand.push(at);
      }
      stand.forEach(each);
    };
    graze(stock && 5 + stock * 4, [202, 560], 92, 44, 37, (at, i) => {
      const id = (cold ? (['horse', 'horse-winter'] as const)[i % 2] : (['horse', 'horse-grazing', 'mare', 'horse-grazing'] as const)[i % 4])!, [body, mane] = HORSES[Math.floor(h() * HORSES.length)]!;
      put(id, at, 36 + h() * 6, { flip: h() < 0.5, roles: dyed(id === 'horse-grazing' || id === 'horse-winter' ? { birch: body, grey: mane } : { clay: body, oak: mane }) });
    });
    graze(stock && 7 + stock * 5, [376, 528], 36 + stock * 8, 20 + stock * 7, 21, (at, i) => put(i % 6 === 3 ? 'goat' : i % 7 === 5 && !cold ? 'ewe-lamb' : 'sheep', at, 19 + h() * 4, { flip: h() < 0.4, yarn: 0.36 }));
    if (busy > 0) who('herder', [262, 622], 46);
    if (busy > 1) who('rider', [326, 496], 46, true);
    if (busy > 2) who('child-with-lamb', [420, 560], 28);
    if (cold) put('dung-heap', [122, 560], 32);
  },
  /** Caravans from the west, with long dark tents of woven cloth. */
  traders({ put, who, n, busy, stock }) {
    for (const [x, y, size] of ([[486, 506, 62], [556, 498, 60], [526, 532, 58]] as const).slice(0, Math.max(1, n))) put('tent-trader', [x, y], size, { flip: x > 520 });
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
function country(g: Canvas2D, dye: string, edge: { left: number; right: number; top: number }, month: number): void {
  const { left, right } = edge, snow = snowy(month), autumn = month === 9 || month === 10,  h = hand('meadow'), wide = right - left, line = (pts: Point[], w: number, hex: string, key: string): void => draw(g, stem(pts, w, hex, key));
  const range = (y: number, tall: number, key: string, turn: number): Point[] => Array.from({ length: Math.ceil(wide / 14) + 3 }, (_, i): Point => { const x = left - 14 + i * 14; return [x, y - tall * (20 * Math.sin(x / 118 + turn) + 11 * Math.sin(x / 47 + turn * 2) + 3.5 * Math.sin(x / 17))]; });
  const hills = (pts: Point[], foot: number, hex: string, key: string, angle: number): void => {
    const area = [outline([...pts, [right + 20, foot], [left - 20, foot]])];
    felt(g, area, shade(hex, -90));
    draw(g, rows(area, angle, hex, key, 'field', 1, 0.95).map((s) => ({ ...s, thread: shade(s.thread, Math.round(about(h, 26) / 9) * 9), shade: 60 })));
    line(pts, 2.6, shade(hex, 46), `${key} top`);
  };
  // The meadow is green in summer, yellow in autumn, brown when the snow has gone, and under snow it is a pale blue.
  const green = snow ? fade(palette.birch, palette.sky, 30) : autumn ? fade(palette.willow, palette.saffron, 25) : month === 4 ? fade(palette.willow, palette.clay, 45) : palette.leaf, thick = snow ? 4 : 62;
  sky(g, left - 10, right + 10, edge.top - 6, snow);
  hills(range(50, 0.95, 'far', 0.4), 112, fade(palette['deep-woad'], palette.sky, 16), 'far hills', -12);
  hills(range(82, 0.62, 'near', 2.1), 112, fade(green, dye, snow ? 12 : 54), 'near hills', 9);
  mountain(g, dye, snow, autumn);
  // Grass in long level rows, yellower where the camp has worn it down.
  const meadow = [outline([[left - 10, 102], [right + 10, 100], [right + 10, 650], [left - 10, 650]])], grass = fade(green, dye, thick), bare = snow ? 22 : 70;
  if (snow) felt(g, meadow, shade(grass, -34));
  draw(g, rows(meadow, 2, grass, 'meadow', 'field', 1, 1.15).map((s) => {
    const x = (s.x1 + s.x2) / 2, y = (s.y1 + s.y2) / 2, worn = Math.max(...Object.values(LIES).map(({ at, rx, ry }) => 1.15 - Math.hypot((x - at[0]) / (rx * 1.15), (y - at[1]) / (ry * 1.25))));
    const tone = worn > 0.25 ? fade(snow ? green : palette.clay, dye, bare) : worn > 0.05 && h() < 0.5 ? fade(snow ? green : palette.clay, dye, bare + 2) : grass;
    return { ...s, thread: shade(tone, Math.round((about(h, 16) - (y - 360) * 0.03) / 8) * 8), shade: 26 };
  }));
  for (let i = 0; i < 46; i++) { const x = left + h() * wide, off = Math.abs(x - 455) < 150; if (off) continue; tree(g, [x, 100 + h() * 12], 15 + h() * 9, `larch ${i}`, fade(autumn ? palette.saffron : snow ? palette.grey : palette.leaf, dye, autumn ? 30 : 40)); }
  /** Ground that many feet have worn bare. */
  const path = (pts: Point[], key: string): void => {
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i - 1]!, [u, v] = pts[i]!, size = Math.hypot(u - x, v - y), nx = (-(v - y) / size) * 5.5, ny = ((u - x) / size) * 5.5, on = [(u - x) / size * 2, (v - y) / size * 2] as const;
      const strip = [outline([[x + nx - on[0], y + ny - on[1]], [u + nx * 0.9 + on[0], v + ny * 0.9 + on[1]], [u - nx * 0.9 + on[0], v - ny * 0.9 + on[1]], [x - nx - on[0], y - ny - on[1]]])];
      draw(g, rows(strip, (Math.atan2(v - y, u - x) * 180) / Math.PI, fade(palette.clay, dye, 62), `${key} ${i}`, 'field', 1, 0.95).map((t) => ({ ...t, thread: shade(snow ? fade(t.thread, palette.birch, 48) : t.thread, Math.round(about(h, 22) / 8) * 8), shade: 40 })));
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
    if (snow && id !== 'reeds' && id !== 'rock') continue;
    const q = motif(`steppe.${id}`), [u, v] = q.anchors['foot'] ?? [500, 900];
    draw(g, sew(q, { x: x - (u / 1000 - 0.5) * big, y: y - (v / 1000 - 0.5) * big, size: big, yarn: 0.45 }, {}, `${id} ${x}`));
  }
}
/** A high sky in level rows, paler towards the hills, with a few long clouds. */
function sky(g: Canvas2D, left: number, right: number, top: number, snow: boolean): void {
  const h = hand('sky'), blue = snow ? fade(palette.sky, palette.birch, 30) : palette.sky, area = [outline([[left, top], [right, top], [right, 104], [left, 104]])];
  felt(g, area, shade(blue, -70));
  draw(g, rows(area, 1, blue, 'sky', 'field', 1, 1.1).map((t) => ({ ...t, thread: shade(fade(blue, palette['deep-woad'], Math.round(Math.max(0, 46 - (t.y1 - top) * 0.32) / 6) * 6), Math.round(about(h, 12) / 6) * 6), shade: 40 })));
  for (const [x, y, wide] of [[150, 20, 74], [300, 38, 40], [618, 16, 88], [772, 34, 52]] as const) for (let i = 0; i < 4; i++) {
    const half = wide * [0.46, 0.8, 1, 0.62][i]! * 0.5, off = about(h, 9);
    draw(g, stem([[x + off - half, y + i * 3.4], [x + off, y + i * 3.4 - 1.2], [x + off + half, y + i * 3.4]], 3.2, fade(palette.birch, blue, 18 + i * 9), `cloud ${x} ${i}`).map((t) => ({ ...t, shade: 30 })));
  }
}

/** The Holy Mountain: very broad, with a bald round top of bare rock, snow in its gullies, and larches up to half its height. Nothing stands on it. */
function mountain(g: Canvas2D, dye: string, snow: boolean, autumn: boolean): void {
  const h = hand('holy mountain'), foot = 106, high = (x: number): number => { const t = (x - 455) / 172; return Math.abs(t) >= 1 ? 0 : 76 * (1 - Math.abs(t) ** 1.75) ** 1.3 + 9 * Math.exp(-(((x - 372) / 26) ** 2)) + 7 * Math.exp(-(((x - 540) / 24) ** 2)) + 1.6 * Math.sin(x / 7.3) + 1.1 * Math.sin(x / 3.1); };
  const ridge = Array.from({ length: 87 }, (_, i): Point => { const x = 283 + i * 4; return [x, foot - high(x)]; }), rock = fade(fade(palette.grey, palette.birch, snow ? 62 : 40), palette['deep-woad'], 20), area = [outline([...ridge, [627, foot], [283, foot]])];
  felt(g, area, shade(rock, -90));
  // Ribs run down from the top. Each has a light side and a dark one.
  const ribs = [-150, -112, -78, -46, -16, 14, 44, 76, 110, 150], lean = (x: number): number => (x - 455) / 172;
  draw(g, rows(area, 90, rock, 'rock', 'field', 1, 0.62).map((t) => {
    const x = (t.x1 + t.x2) / 2, y = (t.y1 + t.y2) / 2, out = (x - 455) / (0.72 + ((y - 30) / 76) * 0.5), n = ribs.findIndex((q) => q > out), width = (ribs[n] ?? 160) - (ribs[n - 1] ?? -160), side = (out - (ribs[n - 1] ?? -160)) / width, turn = lean(x) * (t.y2 - t.y1) * 0.55;
    const white = side < 0.16 && y < 74 + about(h, 10) && n % 3 !== 1;
    return { ...t, x1: t.x1 - turn / 2, x2: t.x2 + turn / 2, thread: white || (snow && side < 0.55) ? fade(palette.birch, rock, white ? 6 : 34) : shade(rock, Math.round(((side < 0.52 ? 26 : -40) + about(h, 20)) / 10) * 10), shade: 70 };
  }));
  draw(g, stem(ridge, 2, shade(rock, -120), 'ridge'));
  const wood = autumn ? fade(palette.saffron, palette.clay, 30) : fade(palette.leaf, palette['deep-woad'], 38), stand: [number, number, number][] = [];
  for (let i = 0; i < 190; i++) { const x = 290 + h() * 330, up = high(x) * 0.5 * h() ** 1.3; stand.push([x, foot - up, 8 + h() * 5]); }
  for (const [x, y, big] of stand.sort((a, b) => a[1] - b[1])) tree(g, [x, y], big, `wood ${Math.round(x * 9)}`, shade(fade(snow ? fade(wood, palette.birch, 30) : wood, dye, 18), Math.round(about(h, 30) / 10) * 10));
}

function tree(g: Canvas2D, [x, y]: Point, big: number, key: string, hex: string): void {
  const tip: Point = [x, y - big];
  draw(g, [...stem([[x, y - 2], [x, y + 3]], 1.6, shade(palette.clay, -60), `${key} s`), ...satin([tip, [x + big * 0.26, y], [x - big * 0.26, y]], 84, shade(hex, -30), key, 1.5), ...stem([[x - big * 0.26, y], tip, [x + big * 0.26, y]], 1.2, shade(hex, -160), `${key} o`)]);
}
