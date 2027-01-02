/**
 * The peoples of the first map, about 1190: what may be dealt to somebody who belongs to one of them. What is sure about each piece, and what is our choice,
 * stands in docs/taste/notes/steppe-dress-faces.md. No people has a character here, and the five of the steppe differ only in what they wear.
 */
import { fade, palette, shade } from '@holds/cloth';
import type { Face } from '@holds/contracts';
import type { Cover } from './cover.ts';
import type { Deel } from './deel.ts';
import type { BeardStyle, HairStyle } from './hair.ts';
import { GOLD, SILVER, type HatKind } from './hats.ts';
import type { HeadDesign } from './head.ts';

/** How good the cloth is: a herder with few animals, somebody with enough, a good house, whoever rules. */
export type Rank = 0 | 1 | 2 | 3;
export interface Folk {
  /** How often each skin, each hair and each iris is dealt. */
  skin: readonly number[]; hair: readonly number[]; iris: readonly number[];
  /** From how little to how much the heads are moved towards what is common here. Everybody gets a number of their own. */
  like: readonly [number, number];
  closes: 'right' | 'left';
  round: number;
  /** Of a hundred grown men. */
  bearded: number;
  /** Of a hundred: who has fur at the edges all year, and who wears a cross. */
  fur?: number; cross?: number;
  he: readonly [Cut, number][]; she: readonly [Cut, number][]; girl: readonly [Cut, number][];
  /** Hats as they wear them in a tent and at a table. */
  hats: { he: readonly [HatKind | 'bare' | 'cloth', number][]; she: readonly [HatKind | 'bare' | 'cloth', number][] };
}
type Cut = 'temple locks' | 'two loops' | 'plaits behind' | 'fringe and locks' | 'long' | 'grown out' | 'wife' | 'looped' | 'knot' | 'side loops' | 'shorn';

const low: HairStyle = { id: 'crop', line: [-66, -65, -34], peak: 2, top: 5, side: 4, back: 6, nape: 46, fall: 0, open: 84, part: null, curl: 0.5 };
export const CUTS: Record<Cut, HairStyle> = {
  // The crown, the temples and the neck are shorn. What stays is a tuft over the forehead and a loop behind each ear.
  'two loops': { ...low, id: 'two-loops', line: [-62, -60, -30], peak: 0, top: 0.4, side: 0.4, back: 0.4, curl: 0, shorn: true, tuft: true, sides: 'loops' },
  shorn: { ...low, id: 'shorn', line: [-64, -62, -32], peak: 0, top: 0.4, side: 0.4, back: 0.4, curl: 0, shorn: true },
  // The front is shorn, and two plaits hang from behind.
  'plaits behind': { ...low, id: 'plaits-behind', line: [-64, -62, -32], peak: 0, top: 0.4, side: 0.4, back: 0.4, curl: 0, shorn: true, braid: 'two', tied: true },
  'fringe and locks': { ...low, id: 'fringe-and-locks', line: [-62, -60, -30], peak: 0, top: 0.4, side: 0.4, back: 0.4, curl: 0, shorn: true, tuft: true, sides: 'locks' },
  'temple locks': { ...low, id: 'temple-locks', line: [-60, -58, -30], peak: 0, top: 0.4, side: 0.4, back: 0.4, curl: 0, shorn: true, sides: 'locks' },
  long: { ...low, id: 'long-back', line: [-68, -64, -32], top: 7, side: 7, back: 10, nape: 128, fall: 0, curl: 0.8 },
  'grown out': { ...low, id: 'grown-out', line: [-64, -60, -30], top: 6, side: 5, nape: 54, curl: 1.2 },
  wife: { ...low, id: 'wife', line: [-76, -70, -32], top: 5, side: 5, part: 0, nape: 50, braid: 'two', tied: true },
  looped: { ...low, id: 'looped', line: [-66, -58, -26], top: 6, side: 6, part: 0, nape: 44, sides: 'loops', tied: true },
  knot: { ...low, id: 'high-knot', line: [-68, -64, -32], peak: 2, top: 7, side: 6, back: 7, nape: 38, bun: 'top' },
  'side loops': { ...low, id: 'side-loops', line: [-64, -56, -26], top: 8, side: 8, back: 9, part: 0, nape: 52, sides: 'loops', bun: 'top', tied: true },
};
const thin: BeardStyle = { id: 'lip-only', cheek: 50, thick: 2, long: 0, point: 0, lip: true, only: 0, curl: 0.3 };
/** Most beards here are thin: single hairs on the lip, the chin or along the jaw. None of them is a sign of anything. */
export const THIN: readonly (BeardStyle & { often: number })[] = [
  { ...thin, few: [13, 0, 0], often: 3 }, { ...thin, id: 'chin', long: 15, only: 15, few: [0, 26, 0], often: 2 }, { ...thin, id: 'lip-and-chin', long: 12, only: 20, few: [11, 24, 9], often: 3 }, { ...thin, id: 'long-chin', long: 34, only: 15, few: [8, 34, 5], often: 2 },
];
/** In the west they close. */
const CLOSED: readonly (BeardStyle & { often: number })[] = [
  { ...thin, id: 'short', cheek: 42, thick: 3, long: 5, often: 3 }, { ...thin, id: 'full', cheek: 36, thick: 6, long: 22, point: 0.4, curl: 1.1, often: 2 }, { ...thin, id: 'no-lip', cheek: 44, thick: 5, long: 15, lip: false, curl: 0.9, often: 2 }, THIN[2]!,
];

const steppe: Folk = {
  skin: [1, 5, 7, 6, 3, 1, 0], hair: [80, 20, 0, 0], iris: [7, 7, 5, 0.5, 0, 0.5, 1], like: [0.55, 1.15], closes: 'right', round: 0, bearded: 34,
  he: [['two loops', 7], ['shorn', 1], ['grown out', 1]], she: [['wife', 1]], girl: [['looped', 3], ['wife', 1]],
  hats: { he: [['brim', 5], ['cap', 2], ['bare', 3]], she: [['cloth', 4], ['cap', 3], ['bare', 3]] },
};
const south: Folk = { ...steppe, skin: [4, 7, 5, 3, 1, 0, 0], like: [0.5, 1.1], closes: 'left', round: 0.9, bearded: 42, hats: { he: [['bare', 1]], she: [['bare', 1]] } };
export const FOLK: Readonly<Record<string, Folk>> = {
  'n:mongol': steppe,
  // Many of the Keraits, the Naimans and the Ongut were Christians of the eastern church.
  'n:kerait': { ...steppe, cross: 28 },
  // From the edge of the forest: more fur, and a cap of six pieces.
  'n:merkit': { ...steppe, fur: 30, hats: { he: [['cap', 6], ['bare', 4]], she: [['cap', 5], ['cloth', 3], ['bare', 2]] } },
  'n:tatar': steppe, 'n:onggirat': steppe,
  // Next to the Turks of the west, so some of them may have closed their coats like these.
  'n:naiman': { ...steppe, closes: 'left', cross: 18 },
  // Hunters round Lake Baikal, in sable and deerskin.
  'n:forest': { ...steppe, fur: 60, hats: { he: [['cap', 7], ['bare', 3]], she: [['cap', 6], ['cloth', 2], ['bare', 2]] } },
  // At the wall, half of them settled, with cloth from the south.
  'n:ongut': { ...steppe, round: 0.35, cross: 45 },
  'n:kyrgyz': { ...steppe, hair: [70, 26, 4, 0], iris: [7, 5, 5, 1, 0.3, 1, 2], like: [0.3, 1], closes: 'left', bearded: 48 },
  // Horsemen who serve the Jin: old tomb paintings show the crown shaved and a lock at each temple.
  'n:khitan': { ...steppe, closes: 'left', round: 0.6, he: [['temple locks', 1]], hats: { he: [['cap', 3], ['bare', 7]], she: [['cloth', 2], ['bare', 5]] } },
  'n:jin': { ...south, he: [['plaits behind', 1]], she: [['knot', 3], ['wife', 1]], girl: [['looped', 1]] },
  'n:tangut': { ...south, closes: 'right', round: 0.5, he: [['fringe and locks', 1]], she: [['knot', 1]], girl: [['looped', 1]], hats: { he: [['bare', 1]], she: [['petals', 3], ['bare', 2]] } },
  'n:uyghur': { ...steppe, skin: [3, 7, 7, 4, 2, 1, 0], hair: [62, 32, 6, 0], iris: [7, 4, 5, 2, 0.5, 1, 2], like: [0, 0.8], closes: 'left', round: 0.7, bearded: 66, he: [['long', 1]], she: [['side loops', 2], ['wife', 1]], girl: [['looped', 1]], hats: { he: [['tall', 5], ['bare', 3]], she: [['cap', 2], ['bare', 3]] } },
};

/** What is common here: the brow and the root of the nose stand out less, cheekbones are higher and wider. `k` 0 leaves a head as it is, and its strong fact stays at any `k`. */
export function likeHere(d: HeadDesign, k: number, lid: number): void {
  const less = (v: number, by: number): number => v * (1 - by * k);
  // A low heavy brow reads as a hard character, so it is eased for everybody alike, and no people has more of it than another.
  const same = Math.max(k, 0.9); d.brow.ridge *= 1 - 0.5 * same; d.brow.y -= 1.6 * same; d.brow.thick *= 1 - 0.12 * same;
  d.eye.socket = less(d.eye.socket, 0.42); d.eye.tilt += 0.5 * k; d.eye.x += 0.8 * k;
  d.nose.out = less(d.nose.out, 0.13); d.nose.dip = less(d.nose.dip, 0.25); d.nose.top += 2.5 * k; d.nose.bridge = less(d.nose.bridge, -0.1); d.nose.bump = less(d.nose.bump, 0.25);
  const room = Math.max(0, 1 - Math.max(0, d.cheek.out - 3) / 3); d.cheek.x += 1.8 * k * room; d.cheek.y -= 2.2 * k; d.cheek.out += 2 * k * room; d.cheek.full += 0.5 * k;
  for (const l of d.levels) { const [y] = l, mid = Math.exp(-(((y - 20) / 30) ** 2)); l[1] *= 1 + 0.03 * k * mid * room; l[2] -= 2.2 * k * Math.exp(-(((y + 14) / 26) ** 2)); l[4] += 0.12 * k * mid; }
  d.eye.lid = lid;
}

const dull = (hex: string, by: number, light = 0): string => shade(fade(hex, palette.grey, by), light);
/** Wool, felt and skins as they come. */
const RAW = [shade(palette.birch, -28), shade(palette.clay, 5), shade(palette.hair[1]!, 32), shade(palette.grey, 45), dull(palette.clay, 35, 15), shade(palette.bone, -35)];
/** What can be done to wool in a camp with roots, bark and iron, and what a caravan brings. */
const WOOLS = [dull(palette.rose, 16, -22), dull(palette.woad, 12, 42), dull(palette.leaf, 28, -25), dull(palette.hair[2]!, 16, -5), shade(palette['ox-red'], 78), dull(palette.clay, 10, -25), palette['deep-woad'], dull(palette.verdigris, 42, -30), shade(palette.grey, 30)];
const SILKS = [dull(palette.rose, 6, -30), palette['deep-woad'], dull(palette.verdigris, 24, -28), shade(palette.plum, 62), shade(palette['ox-red'], 92), dull(palette.mallow, 22, -38)];
const TRIMS = [dull(palette.rose, 8), dull(palette.sky, 30), dull(palette.verdigris, 20), shade(palette.bone, -18), dull(palette.willow, 20), shade(palette['deep-woad'], 12), shade(palette['ox-red'], 70), dull(palette.mallow, 18)];
const FURS = { wolf: shade(palette.grey, 55), fox: shade(palette.hair[2]!, 18), marten: shade(palette.hair[1]!, 8), lamb: shade(palette.birch, -12), dog: shade(palette.clay, -25) } as const;
const LEATHER = [shade(palette.clay, -48), shade(palette.hair[1]!, 18), shade(palette.clay, -22)];

/** What somebody has on, apart from their head. */
export interface Dressed { deel: Deel; dye: string; cuffs?: string; furred?: string; cover: Cover | null; style: HairStyle; beard: (BeardStyle & { often: number }) | null; tie: string; rings?: string; cross: boolean }

export function wearing(folk: Folk, f: Pick<Face, 'seed' | 'age' | 'they' | 'people' | 'wears'>, road: boolean, of: (what: string) => number): Dressed {
  const says = (r: RegExp): boolean => f.wears.some((w) => r.test(w.what)), she = f.they === 'she', grown = f.age >= 16;
  const pick = <T>(from: readonly T[], what: string): T => from[Math.floor(of(what) * from.length)]!;
  const dealt = <T>(from: readonly (readonly [T, number])[], what: string): T => { let left = of(what) * from.reduce((a, [, n]) => a + n, 0); return (from.find(([, n]) => (left -= n) < 0) ?? from[0]!)[0]; };
  const told = /rank (\d)/.exec(f.wears.map((w) => w.what).find((w) => w.startsWith('rank ')) ?? '')?.[1], rank = (told !== undefined ? Number(told) : of('rank') < 0.25 ? 0 : of('rank') < 0.8 ? 1 : 2) as Rank;
  const winter = says(/^winter$/), smith = says(/^smith$/), guard = says(/^plates$/), shaman = says(/^shaman$/), office = says(/^office$/), court = says(/^court$/), child = f.age < 13;

  const silk = rank === 3 || (rank === 2 && of('silk') < 0.55), dye = shaman ? shade(palette.bone, -6) : office ? (rank < 2 ? fade(shade(palette['deep-woad'], 48), palette.grey, 34) : SILKS[[3, 4, 2][Math.floor(of('grade') * 3)]!]!) : smith ? pick([RAW[3]!, RAW[2]!, WOOLS[5]!], 'dye') : pick(rank === 0 ? RAW : silk ? SILKS : WOOLS, 'dye');
  const near = (a: string, b: string): boolean => a === b, other = (from: readonly string[], not: string, what: string): string => { const left = from.filter((d) => !near(d, not)); return left[Math.floor(of(what) * left.length)]!; };
  const trim = shaman ? dull(palette.sky, 35) : other(TRIMS, dye, 'trim'), pelt = rank === 0 ? (of('pelt') < 0.5 ? FURS.lamb : FURS.dog) : rank === 1 ? pick([FURS.lamb, FURS.wolf, FURS.marten], 'pelt') : pick([FURS.fox, FURS.marten, FURS.wolf], 'pelt');
  // Fur is for winter, and for the edges of whoever can afford it all year.
  const furred = (winter || (rank >= 2 && of('furred') < 0.35) || of('furred') * 100 < (folk.fur ?? 0)) && !office && !smith ? pelt : undefined, round = office || (!shaman && !smith && of('cut') < folk.round);
  const years = Math.max(0, f.age - 14), patches = rank === 0 || smith ? Array.from({ length: Math.min(4, 1 + Math.floor(years / 16)) }, (_, i) => pick([...RAW, WOOLS[1]!, WOOLS[2]!, WOOLS[0]!], `scrap-${i}`)) : [];
  const figured = silk && !office ? (rank === 3 ? GOLD : shade(dye, 38)) : f.people === 'n:uyghur' && rank > 0 && of('figured') < 0.6 ? shade(trim, -8) : undefined;
  const deel: Deel = {
    closes: office ? 'right' : folk.closes, round, border: rank === 0 ? shade(dye, -40) : trim, wide: round ? 7 : rank === 0 ? 6 : rank === 1 ? 8 : 11, line: rank === 0 ? shade(dye, 45) : rank === 3 ? GOLD : other(TRIMS, trim, 'line'), under: pick([shade(palette.bone, -10), shade(palette.birch, -22), shade(palette.clay, 20), dull(palette.sky, 45)], 'under'),
    ...(furred && { fur: furred }), ...(figured && { figured }), ...(patches.length > 0 && { patches }),
    ...(!child && { belt: rank === 0 ? { dye: shade(palette.clay, -10) } : { dye: smith ? LEATHER[0]! : pick(LEATHER, 'belt'), ...(rank >= 2 && { plates: rank === 3 || office ? GOLD : SILVER }) } }),
    ...(smith && { apron: dye === RAW[2] ? LEATHER[2]! : LEATHER[1]! }), ...(guard && { plates: [pick([shade(palette.hair[1]!, 10), shade(palette.clay, -58), shade(palette['ox-red'], 40)], 'leather'), pick([dull(palette.rose, 10, -10), shade(palette.bone, -25), dull(palette.sky, 35)], 'lace')] }),
  };

  // Hair, and what is over it. Taking off the hat says: I am in your hand.
  const style = office ? CUTS.knot : CUTS[dealt<Cut>(she ? (f.age < 19 ? folk.girl : folk.she) : child ? [['grown out', 1]] : folk.he, 'cut of hair')], bare = says(/^hat off$/) || smith || child;
  const felt = rank === 0 ? pick(RAW, 'felt') : rank === 1 ? pick([...RAW.slice(1, 5), WOOLS[6]!, WOOLS[2]!], 'felt') : other(SILKS, dye, 'felt'), line = rank >= 2 ? GOLD : other(TRIMS, felt, 'hat line');
  const wants = says(/^helmet$/) && road ? 'iron' : office ? 'black' : says(/^bare$/) ? 'bare' : winter && road ? 'flaps' : dealt((she ? folk.hats.she : folk.hats.he).map(([h, n]) => [h, h === 'petals' && !court ? 0 : n] as const), 'hat');
  const cover: Cover | null = bare || wants === 'bare' || (!grown && wants !== 'flaps') ? null
    : wants === 'cloth' ? { kind: 'knotted', dyes: [rank === 0 ? pick([RAW[0]!, RAW[5]!, dull(palette.sky, 50, -15)], 'cloth') : dull(pick(WOOLS, 'cloth'), 15, 15), trim] }
      : { kind: wants, dyes: wants === 'black' ? [shade(palette.ink, 12), shade(palette.ink, 20), GOLD] : wants === 'iron' ? [shade(palette.grey, 48), LEATHER[1]!, dull(palette.rose, 8)] : wants === 'petals' ? [GOLD, SILKS[0]!, dull(palette.verdigris, 10)] : wants === 'tall' ? [other(WOOLS, dye, 'felt'), dull(palette.rose, 8, -8), line] : wants === 'brim' ? [felt, rank >= 2 ? pelt : other([...RAW, ...WOOLS.slice(1, 4)], felt, 'hat edge'), line] : [felt, pelt, line] };
  const grows = f.people === 'n:uyghur' ? CLOSED : THIN, has = !she && f.age >= 24 && of('beard') * 100 < folk.bearded ? { ...dealt(grows.map((b) => [b, b.often] as const), 'beard-style') } : null;
  // One kind for life, and a long one takes years.
  if (has) has.long = Math.min(has.long, 8 + Math.max(0, f.age - 24));
  return {
    deel, dye, style: { ...style }, beard: has, cover, cross: says(/^cross$/) || (grown && of('cross') * 100 < (folk.cross ?? 0)), tie: pick([dull(palette.rose, 6), dull(palette.sky, 20), dull(palette.verdigris, 15), SILVER], 'tie'),
    ...(furred ? { furred } : rank > 0 && { cuffs: deel.border }),
    ...((she ? rank > 0 && of('rings') < 0.75 : f.people === 'n:jin' && !office && of('rings') < 0.6) && { rings: rank >= 2 ? GOLD : SILVER }),
  };
}
