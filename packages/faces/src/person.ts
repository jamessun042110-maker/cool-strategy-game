/**
 * From a number and an age to one particular person. Everything here is dealt by chance and means nothing: no people, no work and no
 * character has a look of its own. `seed % 14` is the head, so whoever deals seeds to people who will stand side by side gives them different remainders.
 */
import { contrast, fade, palette, rulers, shade } from '@holds/cloth';
import { heads } from '@holds/contracts/drawn';
import type { Face } from '@holds/contracts';
import { FELT, LINEN, type Cover } from './cover.ts';
import type { Looks } from './figure.ts';
import type { BeardStyle, HairStyle } from './hair.ts';
import type { HeadDesign, Level } from './head.ts';
import { plain } from './plain-head.ts';
import { chance } from './sew.ts';
import { FOLK, likeHere, wearing } from './steppe.ts';
import type { Cut, Garment } from './wear.ts';

type Part = Partial<{ [K in keyof HeadDesign]: HeadDesign[K] extends unknown[] | string | number ? HeadDesign[K] : Partial<HeadDesign[K]> }>;
/** A design says only what is special about it. The rest is the plain head. */
export function whole(d: Part): HeadDesign {
  const all = plain as unknown as Record<string, unknown>, mine = d as Record<string, unknown>;
  return Object.fromEntries(Object.entries(all).map(([k, v]) => {
    const m = mine[k];
    return [k, m === undefined ? v : typeof v === 'object' && !Array.isArray(v) ? { ...(v as object), ...(m as object) } : m];
  })) as unknown as HeadDesign;
}
/** Nobody forgets a caricature. Every design is moved this much farther from the plain head than it was drawn, in hundredths. */
const PUSH = 20;
function pushed(d: HeadDesign): HeadDesign {
  const far = (v: number, p: number): number => v + ((v - p) * PUSH) / 100;
  const all = d as unknown as Record<string, unknown>, from = plain as unknown as Record<string, unknown>;
  return Object.fromEntries(Object.entries(all).map(([k, v]) => {
    if (k === 'levels') return [k, d.levels.map((l, i) => l.map((x, n) => (n === 0 || n === 4 || i === 0 ? x : Math.max(1, far(x, plain.levels[i]![n]!)))) as Level)];
    if (typeof v !== 'object' || Array.isArray(v)) return [k, v];
    const w = from[k] as Record<string, unknown>;
    return [k, Object.fromEntries(Object.entries(v as object).map(([n, x]) => [n, typeof x === 'number' ? far(x, w[n] as number) : x]))];
  })) as unknown as HeadDesign;
}
export const designs: readonly HeadDesign[] = (heads as unknown as Part[]).map(whole).map(pushed);

const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clone = (d: HeadDesign): HeadDesign => structuredClone(d);

/** Both hands of the same maker: no face is the same on the left and on the right. */
export interface Uneven { eye: [number, number]; brow: [number, number]; mouth: number; side: number; lean: number }

const bob: HairStyle = { id: 'crop', line: [-66, -65, -34], peak: 2, top: 7, side: 5, back: 7, nape: 50, fall: 0, open: 84, part: null, curl: 0.7 };
const STYLES: (HairStyle & { he: number; she: number })[] = [
  { ...bob, he: 5, she: 1 },
  { ...bob, id: 'swept', line: [-70, -74, -36], peak: 5, top: 9, side: 8, back: 12, nape: 88, curl: 1, he: 4, she: 1 },
  { ...bob, id: 'receding', line: [-88, -92, -46], peak: 0, top: 5, side: 5, nape: 54, he: 4, she: 0 },
  { ...bob, id: 'crownless', line: [-66, -65, -30], top: 3, side: 8, back: 9, nape: 60, curl: 1.4, bare: -34, he: 3, she: 0 },
  { ...bob, id: 'side-parted', line: [-64, -58, -30], top: 10, side: 7, nape: 60, part: -17, curl: 0.8, he: 4, she: 1 },
  { ...bob, id: 'bowl', line: [-42, -40, -22], top: 11, side: 10, back: 11, nape: 46, part: 'down', he: 3, she: 1 },
  { ...bob, id: 'curls', line: [-62, -60, -28], top: 15, side: 13, back: 15, nape: 64, curl: 4.2, he: 4, she: 3 },
  { ...bob, id: 'shoulder', line: [-68, -62, -30], top: 9, side: 9, back: 12, nape: 118, fall: 112, open: 80, part: 4, curl: 1.4, he: 3, she: 4 },
  { ...bob, id: 'topknot', line: [-68, -66, -36], peak: 3, top: 6, side: 4, back: 5, nape: 40, bun: 'top', he: 2, she: 2 },
  { ...bob, id: 'nape-knot', line: [-67, -60, -28], top: 8, side: 8, back: 9, nape: 56, part: 0, curl: 0.8, bun: 'nape', he: 0, she: 5 },
  { ...bob, id: 'two-plaits', line: [-66, -58, -26], top: 7, side: 7, back: 8, nape: 58, part: 0, braid: 'two', he: 0, she: 4 },
  { ...bob, id: 'one-plait', line: [-69, -68, -34], top: 8, side: 6, back: 9, nape: 58, braid: 'one', he: 2, she: 4 },
  { ...bob, id: 'plait-round', line: [-66, -60, -28], top: 7, side: 6, back: 8, nape: 52, part: 0, braid: 'crown', he: 0, she: 4 },
  { ...bob, id: 'side-knots', line: [-66, -58, -28], top: 7, side: 5, back: 6, nape: 48, part: 0, bun: 'side', he: 0, she: 3 },
  { ...bob, id: 'loose', line: [-65, -58, -28], top: 11, side: 13, back: 15, nape: 150, fall: 146, open: 76, part: -9, curl: 2.6, he: 0, she: 4 },
];
const plainBeard: BeardStyle = { id: 'short', cheek: 40, thick: 3, long: 5, point: 0, lip: true, only: 0, curl: 0.4 };
const BEARDS: (BeardStyle & { often: number })[] = [
  { ...plainBeard, often: 3 },
  { ...plainBeard, id: 'full', cheek: 30, thick: 8, long: 32, point: 0.3, curl: 1.4, often: 3 },
  { ...plainBeard, id: 'forked-long', cheek: 34, thick: 7, long: 62, point: 1, curl: 1.2, often: 2 },
  { ...plainBeard, id: 'chin', cheek: 60, thick: 5, long: 13, point: 0.45, only: 26, lip: false, often: 2 },
  { ...plainBeard, id: 'no-lip', cheek: 42, thick: 6, long: 18, lip: false, curl: 1, often: 2 },
  { ...plainBeard, id: 'lip-only', cheek: 200, thick: 5, long: 0, often: 2 },
];

/** Wool as the sheep wears it, and what the dyers of this country can do. Dark dyes are lifted, or they would be lost on the table. */
/** The pale side of a coat with two faces. */
const PALE = [shade(palette.bone, -12), shade(palette.birch, 5), shade(palette.grey, 95)];
const WOOL = [palette.bone, palette.clay, shade(palette.grey, 40), shade(palette.hair[1]!, 25), palette.hair[4]!, shade(palette.birch, -30)];
const dull = (hex: string, by: number, light = 0): string => shade(fade(hex, palette.grey, by), light);
/** The dyes of the map: roof red, river blue, field green, rust, walnut. Nothing here may be brighter than a face, and nobody wears a whole garment in a ruler's thread. */
const DYED = [dull(palette.leaf, 28), dull(palette.leaf, 30, -45), dull(palette.leaf, 40, -20), palette['deep-woad'], shade(palette.woad, 45), dull(palette.rose, 10, -12), shade(palette.rose, -50), shade(palette['ox-red'], 80), shade(palette.clay, -35), dull(palette.hair[2]!, 18, -10), shade(palette.hair[1]!, 30)];
const EYES = [palette.hair[1]!, palette.hair[0]!, shade(palette.clay, -70), shade(palette.leaf, -90), palette['deep-woad'], palette.grey, shade(palette.hair[2]!, -30)];

/** What a people wears, by the words World uses for it. The first that is known counts. */
const GARMENT: [RegExp, Garment][] = [[/apron/, 'apron'], [/mantle/, 'mantle'], [/layer|stamped/, 'layers'], [/cape|oiled/, 'cape'], [/coat/, 'coat']];
export const garmentOf = (words: readonly string[], at: number): Garment => {
  const known = words.flatMap((w) => GARMENT.filter(([r]) => r.test(w)).map(([, g]) => g));
  return known.length > 0 ? known[at % known.length]! : 'tunic';
};
/** What the words of `content/world/peoples` look like when they are sewn: the cuts of a people, dealt by chance. */
const HABITS: Record<string, Garment[]> = {
  'n:river': ['coat', 'apron', 'tunic'], 'n:salt': ['coat', 'coat', 'coat', 'coat', 'coat', 'tunic'], 'n:immery': ['mantle', 'mantle', 'tunic'], 'n:walkers': ['layers'], 'n:low-boats': ['cape', 'cape', 'tunic'], 'n:twice-housed': ['coat', 'coat', 'coat', 'coat', 'tunic'],
};
/** Old sails, tanned red or left as they are, and whatever colour was at hand to mend them with. */
const SAIL = [dull(palette.rose, 12, -35), shade(palette.bone, -55), dull(palette.hair[2]!, 22, -25), shade(palette.birch, -60), dull(palette.rose, 30, -60)];
const SCRAPS = [dull(palette.rose, 15), dull(palette.leaf, 20), shade(palette.woad, 60), shade(palette.bone, -30), dull(palette.leaf, 35, -50), shade(palette['ox-red'], 75), palette['deep-woad']];
/** A white cloth with a blue edge belongs to somebody of our own time. */
const BLUE = [palette['deep-woad'], shade(palette.woad, 45)];

/** `tall`: how far down the head sits, in units. `bent`: the back has given way, and the head hangs forward. */
export interface Someone extends Looks { uneven: Uneven; grown: number; small: number; tall: number; bent: boolean }

/** Where a blade, a hoof or a winter leaves its line. */
const SCARS: [number, number][][] = [
  [[46, 6], [44, 18], [39, 30], [36, 42]], [[36, -40], [33, -30], [32, -20], [33, -9]], [[-34, -44], [-22, -38], [-8, -36]], [[-50, 24], [-40, 30], [-28, 32]], [[10, 74], [7, 84], [8, 93]], [[-12, 14], [2, 19], [13, 18]], [[-22, 48], [-20, 58], [-23, 70]],
];

export function someone(f: Pick<Face, 'seed' | 'age' | 'they' | 'people' | 'wears'>, near = false, road = false): Someone {
  const of = (what: string): number => chance(f.seed, what)();
  const pick = <T>(from: readonly T[], what: string): T => from[Math.floor(of(what) * from.length)]!;
  const weighed = <T extends object>(from: readonly T[], by: (t: T) => number, what: string): T => {
    let left = of(what) * from.reduce((a, t) => a + by(t), 0);
    return from.find((t) => (left -= by(t)) < 0) ?? from[0]!;
  };
  const she = f.they === 'she', { age } = f, child = 1 - step(9, 18, age), between = (a: number, b: number, what: string): number => a + (b - a) * of(what);
  const d = clone(designs[((f.seed % designs.length) + designs.length) % designs.length]!), scale = (l: Level, y: number, by: number): void => { if (l[0] > y) l[1] *= by; };

  // Weight and spacing.
  const heavy = between(-1, 1, 'weight') * (1 - 0.5 * child) + 0.3 * step(35, 55, age);
  for (const l of d.levels) { l[1] *= 1 + 0.045 * heavy * step(-10, 50, l[0]); }
  // A heavy face is not an empty one: what is full also folds.
  d.cheek.full += heavy > 0 ? 1.8 * heavy : 0;
  d.fold += heavy > 0 ? 1.4 * heavy : 0;
  d.cheek.hollow += heavy < 0 ? -2.6 * heavy : -1.5 * heavy;
  d.neck.wide *= 1 + 0.07 * heavy;
  const room = between(-1, 1, 'spacing');
  d.eye.x += 1.6 * room;
  d.brow.y += between(-2.5, 1.5, 'brow-height');
  d.brow.thick *= between(0.75, 1.35, 'brow-thick');
  d.brow.arch += between(-2, 2, 'brow-arch');
  d.nose.wide *= between(0.92, 1.12, 'nose-wide');
  d.nose.out *= between(0.93, 1.08, 'nose-out');
  d.mouth.wide *= between(0.95, 1.05, 'mouth-wide');
  d.eye.tilt += between(-0.8, 1, 'eye-tilt');
  // One in four looks a little amused even when nothing is funny.
  d.mouth.corner += between(-0.8, 1.6, 'corner') + (of('mild') < 0.26 ? 2.4 : 0);

  const folk = FOLK[f.people], like = folk ? between(folk.like[0], folk.like[1], 'like') : 0;
  if (folk) likeHere(d, like, of('lid') < 0.12 + 0.45 * like ? 1 : 0);

  if (she) {
    d.brow.ridge *= 0.45; d.brow.thick *= 0.74; d.brow.arch += 1.2; d.neck.wide *= 0.86; d.neck.apple = 0; d.nose.wide *= 0.94; d.nose.out *= 0.93; d.mouth.upper *= 1.22; d.mouth.lower *= 1.12; d.chin.out *= 0.8; d.eye.up *= 1.05;
    for (const l of d.levels) scale(l, 40, 0.965);
  } else { d.brow.arch *= 0.7; d.brow.thick *= 1.12; d.mouth.upper *= 0.88; d.neck.apple = Math.max(d.neck.apple, between(0, 4, 'apple')); }

  // Years.
  const old = step(46, 78, age), mid = step(28, 52, age), droop = between(0.7, 1.3, 'droop');
  d.eye.low = [d.eye.low[0] + 2.6 * old * droop, d.eye.low[1] + 2.3 * old * droop];
  // However they hang, an open eye is seen to be open.
  d.eye.low = d.eye.low.map((l) => Math.min(l, 0.52 * d.eye.up)) as [number, number];
  d.eye.bag += 4.5 * step(38, 66, age) * droop;
  d.eye.socket += 3.5 * old;
  d.eye.bulge -= 1.5 * old;
  d.fold += 3.2 * mid + 1.6 * old - 1.5 * child;
  d.mouth.upper *= 1 - 0.38 * old;
  d.mouth.lower *= 1 - 0.25 * old;
  // A mouth that only turned down with the years made every old face a sour one.
  d.mouth.corner -= 0.5 * old;
  d.cheek.hollow += 3.5 * old * (heavy > 0.3 ? 0.3 : 1);
  for (const l of d.levels) if (l[0] > 62 && l[0] < 95) l[1] *= 1 + 0.07 * old;
  d.nose.out *= 1 + 0.07 * old;
  d.nose.tip += 2.2 * old;
  if (age >= 38) {
    const n = 1 + Math.round(2 * step(40, 66, age)), w = 0.45 + 0.5 * step(40, 70, age);
    for (let i = 0; i < n; i++) { const y = d.brow.y - 16 - i * 9, bend = between(-3, 3, `line-${i}`); d.lines.push({ at: Array.from({ length: 9 }, (_, k) => [-28 + 7 * k + bend, y + 2.4 * Math.cos(((k - 4) / 4) * Math.PI) - bend * 0.3]), w }); }
    for (const s of [-1, 1]) for (const k of age > 52 ? [-1, 0, 1] : [-1, 1]) d.lines.push({ at: [0, 1, 2, 3].map((i) => [s * (d.eye.x + d.eye.wide + 4 + i * 2.6), d.eye.y + k * (2 + i * 1.7) + 1]), w: w * 0.8 });
  }
  if (old > 0.25) for (const s of [-1, 1]) d.lines.push({ at: Array.from({ length: 6 }, (_, i) => [s * (d.eye.x - 10 + i * 4), d.eye.y + d.eye.down + 8 + 2.4 * Math.sin((i / 5) * Math.PI)]), w: 0.6 });

  // Children have the head they will have, with less of a jaw.
  if (child > 0) {
    for (const l of d.levels) if (l[0] > 0) { l[0] *= 1 - 0.17 * child; l[1] *= 1 + 0.05 * child * (1 - Math.min(1, l[0] / 90)); l[2] *= 1 - 0.05 * child; }
    for (const k of ['tip', 'base'] as const) d.nose[k] *= 1 - 0.2 * child;
    d.nose.out *= 1 - 0.38 * child; d.nose.bump *= 1 - child; d.nose.wide *= 1 - 0.1 * child; d.nose.wings *= 1 - 0.14 * child;
    d.mouth.y *= 1 - 0.17 * child; d.mouth.wide *= 1 - 0.14 * child; d.chin.y *= 1 - 0.17 * child; d.chin.out *= 1 - 0.6 * child;
    d.cheek.y *= 1 - 0.1 * child; d.cheek.full += 3.5 * child; d.cheek.hollow *= 1 - child; d.cheek.out *= 1 - 0.7 * child;
    d.eye.up *= 1 + 0.14 * child; d.eye.down *= 1 + 0.12 * child; d.eye.wide *= 1 + 0.05 * child;
    d.brow.ridge *= 1 - child; d.brow.thick *= 1 - 0.35 * child; d.neck.wide *= 1 - 0.27 * child; d.neck.apple *= 1 - child; d.ear.y *= 1 - 0.2 * child;
    d.lines = d.lines.map((l) => ({ at: l.at.map(([x, y]) => [x, y > 0 ? y * (1 - 0.17 * child) : y] as [number, number]), w: l.w * (1 - 0.7 * child) }));
  }

  // Hair. It greys thread by thread, from an age of its own.
  const row = (often: readonly number[], what: string): number => { let left = of(what) * often.reduce((a, n) => a + n, 0); return Math.max(0, often.findIndex((n) => (left -= n) < 0)); };
  const skin = folk ? row(folk.skin, 'skin') : Math.floor(of('skin') * palette.skin.length), clear = (i: number): boolean => contrast(palette.hair[i]!, palette.skin[skin]!) >= (i === 2 ? 1.7 : 1.5);
  // Hair in the colour of the skin makes a head one lump, so nobody has it. Red is nearest to skin, and needs more room.
  const from = between(32, 50, 'grey-from'), dealt = weighed([0, 1, 2, 3].map((i) => ({ i })), ({ i }) => (folk?.hair ?? [36, 30, 14, 20])[i]!, 'hair').i, hairRow = [dealt, 1, 0].find(clear) ?? 0;
  // The cut stays for life. Only a bald crown waits until somebody is old enough for it. A plait beside a beard looks like half a beard.
  const own = weighed(STYLES, (t) => (she ? t.she : t.braid && of('beard') < 0.62 ? 0 : t.he), 'style'), style = age < 32 && /receding|crownless/.test(own.id) ? STYLES[1]! : own;
  const { he: _he, she: _she, ...hair } = style;
  if (!she) { const back = 7 * step(30, 65, age) * of('recede'); hair.line = [hair.line[0] - back, hair.line[1] - 1.7 * back, hair.line[2] - back]; }
  const bearded = !she && of('beard') < 0.62 && age >= 19, { often: _often, ...beard } = weighed(BEARDS, (b) => b.often, 'beard-style'), ripe = step(17, 30, age);
  // One style for life, and it has to grow first.
  if (beard.long > 10) { beard.long = 8 + (beard.long - 8) * ripe; beard.thick = 3 + (beard.thick - 3) * ripe; }

  // Felt hoods are for the road, and lie on the shoulders in a hall. A cloth knotted round the hair belongs to the River Towns, or somebody gave it to them.
  const hooded = f.people !== 'n:river' && of('hood') < 0.3, wrapped = (f.people === 'n:river' && age >= 16 && of('wrap') < 0.4) || f.wears.some((w) => /headcloth|knotted-cloth/.test(w.what)), up = hooded && road, linen = pick(LINEN, 'linen');
  const covered: Cover | null = up ? { kind: 'hood', dyes: [pick(FELT, 'felt'), dull(pick(DYED, 'dye'), 20)] } : wrapped ? { kind: 'knotted', before: !near, dyes: [f.people === 'n:river' && of('undyed') < 0.6 ? dull(pick(DYED, 'knot'), 30, 10) : linen, dull(pick(f.people === 'n:river' ? [palette.bone, palette.birch, palette.clay] : DYED.filter((d) => !BLUE.includes(d)), 'edge'), 30)] } : null;
  if (covered) { hair.top = Math.min(hair.top, 4); hair.side = Math.min(hair.side, 5); hair.back = Math.min(hair.back, 6); hair.curl = Math.min(hair.curl, 1); delete hair.bun; if (hair.braid === 'crown' || up) delete hair.braid; if (up) { hair.fall = 0; hair.nape = 34; } }
  const scarred = age > 15 && of('scar') < 0.1 + 0.1 * step(20, 60, age), scar = Math.floor(of('scar-where') * SCARS.length), hit = of('scar-side') < 0.5 ? -1 : 1, scars = [...(scarred ? [SCARS[scar]!.map(([x, y]) => [x * hit, y] as [number, number])] : []), ...(f.wears.some((w) => /scar/.test(w.what)) ? [SCARS[(scar + 3) % SCARS.length]!] : [])];

  // Clothes: the cut from the people, the dyes from chance.
  const cuts = HABITS[f.people] ?? ['tunic', 'coat', 'layers'], garment = pick(cuts, 'cut'), salt = f.people === 'n:salt' && garment === 'coat', two = f.people === 'n:twice-housed' && garment === 'coat', out = pick(DYED, 'dye');
  // A coat with two faces, one for the sun and one for the shade: whichever is out, the other shows at the collar and the cuffs.
  const faces = [shade(out, -25), pick(PALE, 'face')], shaded = of('side') < 0.5, dyed = salt ? pick(SAIL, 'dye') : two ? faces[shaded ? 1 : 0]! : out, wool = salt ? pick(DYED, 'wool') : two ? faces[shaded ? 0 : 1]! : pick(WOOL, 'wool');
  // What years leave on a coat, and what a people carries on it. The same all day, wherever somebody sits.
  const years = Math.max(0, age - 16), cut: Cut = salt ? { patches: Array.from({ length: Math.min(7, Math.floor((years > 2 ? 1 : 0) + years / 9 + 1.2 * of('mended'))) }, (_, i) => SCRAPS[Math.floor(of(`scrap-${i}`) * SCRAPS.length)]!) } : garment === 'mantle' ? { stripes: 1 + Math.min(3, Math.floor((years / 18) * (0.4 + 1.2 * of('walls')))) } : two ? { turned: true } : {};
  const carries = f.people === 'n:salt' && age > 15 && of('cord') < 0.55 ? [`voyages ${Math.min(8, Math.floor((years / 6) * of('voyages')))}`] : f.people === 'n:low-boats' && of('reed') < 0.6 ? ['reed'] : f.people === 'n:walkers' && !near && of('load') < 0.75 ? ['back-cloth'] : f.people === 'n:twice-housed' && age > 12 && of('door') < 0.3 ? ['peg'] : [];
  const given = f.wears.find((w) => w.what === 'cloak'), serves = f.wears.map((w) => /^cuff (\d+)$/.exec(w.what)?.[1]).find(Boolean);
  // Three widths of shoulder, two necks, and one back that has carried too much. The outline is what one knows from across a hall.
  const broad = weighed([{ w: 0.95, he: 1, she: 4 }, { w: 1.08, he: 3, she: 3 }, { w: 1.24, he: 3, she: 1 }], (b) => (she ? b.she : b.he), 'shoulders').w, wide = broad * between(0.97, 1.03, 'shoulders-too') * (1 - 0.24 * child);
  const long = of('neck') < 0.45, bent = age > 30 && of('stoop') < 0.1 + 0.22 * step(45, 75, age);
  d.neck.wide *= long ? 0.88 : 1.08;
  const body = {
    build: { wide, slope: between(-3, 12, 'slope'), full: 1 + 0.1 * heavy, drop: (long ? 5 : -7) + 3 * old - (bent ? 9 : 0) }, tall: between(-9, 8, 'tall') * (1 - child) + (bent ? 9 : 0), bent, scars,
    uneven: { eye: [between(-1.4, 1.4, 'ue1'), between(-1.4, 1.4, 'ue2')], brow: [between(-2, 2, 'ub1'), between(-2, 2, 'ub2')], mouth: (of('um') < 0.5 ? -1 : 1) * between(0.6, 1.8, 'um2'), side: (of('us') < 0.5 ? -1 : 1) * between(0.03, 0.045, 'us2'), lean: between(-0.02, 0.02, 'ul') } as Uneven,
    grown: 1 + 0.16 * step(50, 85, age), small: 1 - 0.2 * child,
    ...(serves && { cuff: palette[rulers[Number(serves) % rulers.length]!] }),
  };
  if (folk) {
    const { style: cutOf, beard: thin, dye, deel, cover: hat, cross, ...on } = wearing(folk, f, road, of), line = hair.line.map((y, i) => y - STYLES.find((t) => t.id === style.id)!.line[i]!) as HairStyle['line'];
    // The hairline goes back with the years, whatever the cut is.
    if (!she) cutOf.line = cutOf.line.map((y, i) => y + line[i]!) as HairStyle['line'];
    if (hat) { cutOf.top = Math.min(cutOf.top, 4); cutOf.side = Math.min(cutOf.side, 5); cutOf.back = Math.min(cutOf.back, 6); if (hat.kind !== 'petals') delete cutOf.bun; }
    // What wind, snow and years do to a face that is out of doors.
    const out = of('weather'), lost = of('tooth') < 0.5 * step(30, 66, age) ? (of('which tooth') < 0.5 ? -1 : 1) * between(5, 11, 'where') : 0;
    if (out < 0.2 && age > 12) for (const x of [3]) d.lines.push({ at: [0, 1, 2].map((i) => [x + between(-2, 2, `lip-${x}`) + i * 0.4, d.mouth.y + 2 + i * 0.3 * d.mouth.lower]), w: 0.75 });
    const { often: _seldom, ...grows } = thin ?? { ...plainBeard, often: 0 };
    return {
      ...body, design: d, skin, hair: hairRow, grey: step(from, from + 15, age), white: step(from + 14, from + 34, age), iris: EYES[row(folk.iris, 'iris')]!, style: cutOf, beard: thin ? grows : null, garment: 'coat', dyes: [dye, deel.border, deel.under], deel, wind: between(0.35, 1, 'wind'), ...(lost && { tooth: lost }), ...(out > 0.82 && age > 20 && { squints: between(0.25, 0.5, 'squint') }),
      ...(of('freckles') < 0.16 && skin < 4 && { freckles: between(0.5, 1, 'how freckled') }), ...(age > 15 && of('singed') < (f.wears.some((w) => w.what === 'smith') ? 0.4 : 0.03) && { singed: of('singed side') < 0.5 ? -1 as const : 1 as const }),
      ...on, ...(hat && { cover: hat.kind === 'cap' && she ? { ...hat, back: between(7, 15, 'hat back') } : hat.kind === 'tall' && thin ? { ...hat, untied: true } : hat }), tall: body.tall + (hat && /tall|iron/.test(hat.kind) ? 20 : hat?.kind === 'black' ? 5 : 0),
      ...(given && !near && { cloak: cloakOf(given.from ?? 'nobody') }), keeps: [...f.wears.map((w) => w.what).filter((w) => !/^cross$/.test(w) && (!near || !/scale|bridle/.test(w))), ...(cross ? ['cross'] : [])],
    };
  }
  return {
    ...body, design: d, skin, hair: hairRow, grey: step(from, from + 15, age), white: step(from + 14, from + 34, age), iris: pick(EYES, 'iris'), style: hair, beard: bearded ? beard : null,
    garment, cut, dyes: [dyed, wool, pick([palette.bone, palette.clay, palette.rose, dull(palette.sky, 35), palette.bone], 'trim')],
    // On the road everybody has a cloak of undyed wool. The one you gave has your thread in its hem.
    ...(given && !near ? { cloak: cloakOf(given.from ?? 'nobody') } : road ? { cloak: [shade(wool, -45), shade(dyed, -20)] as [string, string] } : {}),
    ...(!near && !given && hooded && { hood: [pick(FELT, 'felt'), dyed] as [string, string] }),
    ...(covered && { cover: covered }),
    keeps: [...f.wears.map((w) => w.what).filter((w) => !near || !/scale|bridle/.test(w)), ...(f.wears.some((w) => /key|cord|knot|peg|bridle|scale|cloak|voyages/.test(w.what) && !/knotted/.test(w.what)) ? [] : carries)],
  };
}

/** A cloak from one giver is the same cloak every day, so one sees when it is missing. Only yours has your thread in its hem. */
function cloakOf(from: string): [string, string] {
  const r = chance('cloak', from), a = [shade(palette['ox-red'], 50), shade(palette.woad, 40), shade(palette.plum, 50), shade(palette.alder, 45)];
  return [a[Math.floor(r() * a.length)]!, from === 'p:you' ? palette.saffron : [palette.bone, palette.clay, palette.sky][Math.floor(r() * 3)]!];
}

/** The same person in the hem, a finger high: what is left of them is a few dyes and the outline of a head. */
export interface Threads { skin: string; hair: string; 'cloth-a': string; 'cloth-b': string; head: 'short' | 'long' | 'knot' | 'beard' | 'hood' | 'band' | 'bald' | 'wrap' }
export function threads(face: Parameters<typeof someone>[0]): Threads {
  const w = someone(face), grey = w.grey ?? 0;
  const head = w.cover?.kind === 'knotted' ? 'wrap' : w.cover || w.hood ? 'hood' : w.beard && w.beard.long > 15 ? 'beard' : w.style?.bare !== undefined ? 'bald' : w.style?.bun ? 'knot' : w.style?.braid === 'crown' ? 'band' : (w.style?.fall ?? 0) > 60 || w.style?.braid ? 'long' : w.beard ? 'beard' : 'short';
  return { skin: palette.skin[w.skin]!, hair: grey > 0.5 ? palette.hair[(w.white ?? 0) > 0.5 ? 5 : 4]! : palette.hair[w.hair]!, 'cloth-a': w.cloak?.[0] ?? w.dyes[0]!, 'cloth-b': w.cover?.dyes[0] ?? w.hood?.[0] ?? w.dyes[1]!, head };
}

/**
 * Would a stranger mix these two up? Whoever deals people asks this before a seed is given to somebody who will often be seen beside others.
 * Strangers went by hair and beard first and by the face second, so that is how it is counted.
 */
export function alike(a: Parameters<typeof someone>[0], b: Parameters<typeof someone>[0]): boolean {
  const [x, y] = [someone(a), someone(b)], grey = (s: Someone): number => Math.round((s.grey ?? 0) * 2), same = (...of: boolean[]): number => of.filter(Boolean).length;
  if (x.design.id === y.design.id) return true;
  if (x.cover?.kind !== y.cover?.kind) return false;
  return same(x.hair === y.hair && grey(x) === grey(y), x.style?.id === y.style?.id, x.beard?.id === y.beard?.id, Math.abs(x.skin - y.skin) < 2, Math.abs(a.age - b.age) < 15) >= 5;
}
