/** Somebody at the table: head, hair, clothes, and the thread that all of it is sewn in. */
import { deel, guard, type Deel } from './deel.ts';
import { earsIn, shag } from './hats.ts';
import { contrast, fade, palette, shade, type Stitch } from '@holds/cloth';
import { cover, type Cover } from './cover.ts';
import { riding, type Ride } from './rider.ts';
import { beard, hair, strands, stubble, wisps, type BeardStyle, type HairStyle } from './hair.ts';
import { calm, ear, head, skull, STUFF, type Head, type HeadDesign, type Mood } from './head.ts';
import { chance, edges, even, pieces, satin, smooth, stem, type XY } from './sew.ts';
import type { Hands, Reach } from './gestures.ts';
import { hand, mixed } from './hands.ts';
import { thing } from './things.ts';
import type { Uneven } from './person.ts';
import { form, look, turned, turner, type Form, type P3, type Place } from './solid.ts';
import { arm, chest, cloak, cowl, dress, kept, mourning, shoulders, woven, type Build, type Cloth, type Cut, type Garment, type Part, type Seam, type Worn } from './wear.ts';

/** `name` tells a test what it is looking at. */
export interface Felt { outline: XY[]; colour: string; name?: 'pupil' }
export interface Work { felt: Felt[]; stitches: Stitch[] }

export interface Looks {
  design: HeadDesign;
  skin: number;
  hair: number;
  /** How much of the hair is grey, and how much of the grey is white. 0 to 1. */
  grey?: number;
  white?: number;
  iris: string;
  style: HairStyle | null;
  beard: BeardStyle | null;
  build: Build;
  /** The thread of the one they serve, round both wrists. Nobody has it who serves nobody. */
  cuff?: string;
  garment: Garment;
  cut?: Cut;
  dyes: string[];
  cloak?: [string, string];
  /** A felt hood, pushed back. */
  hood?: [string, string];
  /** What is on their head, over whatever hair there is. */
  cover?: Cover;
  /** What `Face.wears` says, by its words. */
  keeps?: string[];
  scars?: [number, number][][];
  uneven?: Uneven;
  /** A coat of the steppe or of the south, in place of `garment`. Its dye is the first of `dyes`. */
  deel?: Deel;
  /** What turns back at the wrists: a strip of cloth, or fur. */
  cuffs?: string; furred?: string;
  /** What ties their plaits, and what hangs in their ears. */
  tie?: string; rings?: string;
  /** Wind and sun, 0 to 1: red on the cheeks, and the brow paler where the hat sits. */
  wind?: number;
  /** Where a tooth is missing, and how far somebody screws up their eyes even when nothing is bright. */
  tooth?: number; squints?: number;
  /** Freckles, 0 to 1, and the brow that a fire has burnt off at its end. */
  freckles?: number; singed?: -1 | 1;
  /** Ears grow with age, and a child is smaller. */
  grown?: number;
  small?: number;
}
export interface Shot { w: number; h: number; place: Place; yaw: number; pitch: number; roll: number; body: number; tilt: number; key: string; thread?: number; hands?: Hands & { side: -1 | 1 }; /** For 60 to 90 pixels: an eye is a line and a dot, and nobody has a wrinkle. */ small?: boolean; /** Somebody nobody has met: a dark shape with a few lines. */ dark?: boolean | 'eyes'; /** How far the picture goes on below `h`, over the table: only arms, hands and what they hold are seen there. */ over?: number; /** On a horse, and nothing is at their hands but what the ride needs. */ ride?: Ride; /** At work, with everything that belongs to it, and how far they bend over it, in degrees. */ scene?: (who: Looks, on: Dressed, roll: () => number) => Worn; tip?: number; /** Nothing stands before them: below the hands the sewing ends in loose threads. */ loose?: boolean }
/** What a scene without a table needs of the person in it. */
export interface Dressed { hand: Cloth; flesh: Cloth; sleeve: Cloth; trunk: (p: P3) => P3; turn: (p: P3) => P3; grown: number }
/** Where somebody bends who bends over their work, below their own eyes. */
export const HIP = 430;

/** Areas of the face that thread does not cross. */
const PATCH = { skin: 1, lid: 2, white: 3, iris: 4, pupil: 5, upper: 6, lower: 7, gap: 8, teeth: 9 } as const;
/** Where light comes from: the left, above. */
export const LIGHT = (() => { const l = [-0.5, -0.56, 0.66], n = Math.hypot(...l); return l.map((v) => v / n) as P3; })();
/** Beyond d = 7.7 it is less than 1e-26, which no tone can notice. */
const bell = (d: number): number => (d > 7.7 || d < -7.7 ? 0 : Math.exp(-d * d));

/** Skin from dark to light, all in dyes that exist. */
export function skinDyes(i: number): string[] {
  const s = palette.skin, at = (k: number): string => s[Math.min(s.length - 1, k)]!;
  const one = i + 1 < s.length ? at(i + 1) : shade(at(i), -40), two = i + 2 < s.length ? at(i + 2) : shade(at(i), -75);
  const up = i > 0 ? at(i - 1) : shade(at(i), 45);
  return [shade(two, -100), shade(two, -45), two, one, at(i), up, shade(up, 70)];
}
export function hairDyes(i: number): string[] {
  const c = palette.hair[i]!;
  return i === 0 ? [palette.soot, shade(c, -60), c, shade(c, 25), shade(c, 60), shade(palette['hair-rim'], -55), palette['hair-rim']] : [-150, -90, -45, -10, 25, 60, 100].map((k) => shade(c, Math.max(-100, k)));
}

/** How far before the middle of the body the table begins. */
const EDGE = 30;
/** How much larger the body is than it would be beside a head of this size in a drawing. */
const GROWN = 1.24;

export function figure(who: Looks, mood: Mood = calm, shot: Shot): Work {
  const { design: d, uneven } = who, h = head(d, uneven ? { ...mood, brow: [mood.brow[0] + uneven.brow[0], mood.brow[1] + uneven.brow[1]], corners: [mood.corners[0] + uneven.mouth, mood.corners[1] - uneven.mouth] } : mood), px = shot.place.scale, W = shot.thread ?? 1.4, /** Everything but skin, eyes and lips is sewn in the thread of the map. */ B = W * 1.6, roll = chance(shot.key, 'form');
  const side = Math.sin((shot.body * Math.PI) / 180), ahead = Math.cos((shot.body * Math.PI) / 180), tc = Math.cos(((shot.tip ?? 0) * Math.PI) / 180), ts = Math.sin(((shot.tip ?? 0) * Math.PI) / 180);
  /** Forward from the hip, the way the body faces. */
  const tip = (p: P3): P3 => { const a = p[0] * side + (p[2] + 18) * ahead, u = HIP - p[1], f = a * tc + u * ts - a; return [p[0] + f * side, HIP - (u * tc - a * ts), p[2] + f * ahead]; };
  const neckTo = tip([0, 100, -20]), bent = turner({ yaw: shot.yaw, pitch: shot.pitch, roll: shot.roll, pivot: [0, 66, -22], move: [neckTo[0], neckTo[1] - 100, neckTo[2] + 20] });
  // One half of every face is a little wider than the other, and hangs a little lower.
  const turn = (p: P3): P3 => (uneven ? bent([p[0] * (1 + uneven.side * Math.sign(p[0])) + uneven.lean * p[1], p[1] + uneven.lean * p[0] * 1.4, p[2]]) : bent(p));
  // Everything below the neck is larger than the head was drawn for. Eighteen judges out of eighteen saw grown heads on children's bodies.
  const build = { ...who.build, neck: d.neck.wide * 1.1 }, at = shoulders(build), over = shoulders(build, true);
  const leant = turner({ yaw: shot.body, pitch: 0, roll: shot.tilt, pivot: [0, 120, -18], move: [0, who.build.drop, 0] });
  // The broadest are a little less so where the picture ends.
  const grown = Math.min(GROWN, Math.max(1, (shot.w / 2 - 2) / px / (over(200)[1] + (who.cloak ? 22 : who.garment === 'cape' ? 17 : 11)))), trunk = (p: P3): P3 => tip(leant([p[0] * grown, 112 + (p[1] - 112) * grown, -18 + (p[2] + 18) * grown]));

  const skin = skinDyes(who.skin), /** On a pale face a rim as light as the light itself looks cut out. */ flesh: Cloth = { dyes: [skin], rim: who.skin < 3 ? fade(skin[4]!, skin[3]!, 35) : skin[5]!, dark: skin[0]!, long: 9 + 3 * px, w: 1, gap: 1.02, lift: 0, depth: 1 };
  // The palm of a hand is paler than its back, and the darker the skin, the more so.
  const handy: Cloth = { ...flesh, dyes: [skin, skin.map((c, i) => shade(c, i < 2 ? 0 : 8 + 7 * who.skin))], pick: (u) => (u > 0.5 ? 1 : 0) };
  const locks = hairDyes(who.hair), seenHair = (who.grey ?? 0) > 0.5 ? hairDyes((who.white ?? 0) > 0.5 ? 5 : 4) : locks;
  // Where hair and skin are nearly one colour a line has to part them. Otherwise hair simply begins, or it looks like a cap.
  const plainly = contrast(seenHair[3]!, skin[4]!) >= 1.6;
  const hairy: Cloth = { dyes: [locks], rim: who.hair === 0 && seenHair === locks ? palette['hair-rim'] : seenHair[5]!, dark: plainly ? seenHair[1]! : skin[0]!, long: 20, w: 1, gap: 1.04, lift: -0.06, depth: 1.15 };
  const parts: Part[] = [], seams: (Seam & { turn: (p: P3) => P3 })[] = [];
  const add = (f: Form, cloth: Cloth, by: (p: P3) => P3, front?: number): void => { parts.push({ form: { ...turned(f, by), ...(front !== undefined && { front }) }, cloth }); };

  add({ ...skull(h, Math.min(1, 0.4 + 0.5 * px)), closed: true }, flesh, turn);
  // Whoever wears a hood has their ears in it.
  const ears = (who.cover && earsIn(who.cover.kind) ? [] : [-1, 1] as const).map((side) => ear(h, side, who.grown));
  for (const e of ears) add(e.shell, flesh, turn);
  add(neck(h), flesh, (p) => { const t = Math.min(1, Math.max(0, (p[1] - 62) / 60)), a = turn(p), b = trunk(p); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; });
  add(chest(at), flesh, trunk);
  // Shorn hair is a shadow on the skin.
  const shadow: Cloth = { ...hairy, dyes: [skin.map((c, i) => fade(seenHair[Math.min(i, 4)]!, c, 47))], rim: fade(seenHair[4]!, skin[4]!, 50), dark: skin[0]!, long: 4.5 };
  if (who.style) hair(h, who.style, roll).forEach((f, i) => { add(f, f.stuff === STUFF.cloth ? woven([who.tie ?? palette.rose], { long: 6 }) : i === 0 && who.style!.shorn ? shadow : hairy, turn); });
  if (who.cover) {
    const on = cover(h, who.cover, roll);
    for (const p of on.parts) add(p.form, p.cloth, turn);
    for (const q of on.seams) seams.push({ ...q, turn });
    // A hood goes on down over the shoulders.
    if (who.cover.kind === 'hood') { const low = cowl(at, who.cover.dyes[0], who.cover.dyes[1], roll); for (const p of low.parts) add(p.form, p.cloth, trunk); }
  }
  const r0 = chance(shot.key, 'wisps'), old = hairDyes((who.white ?? 0) > 0.5 ? 5 : 4), single = (all: P3[][], w = 0.95): void => { for (const points of all) seams.push({ points, w: (t) => w - 0.45 * t, thread: (r0() < (who.grey ?? 0) ? old : locks)[1 + Math.floor(r0() * 3)]!, turn }); };
  if (who.beard?.few) single(wisps(h, who.beard, r0));
  else if (who.beard && who.beard.id !== 'lip-only') single(stubble(h, who.beard, r0), 0.8);
  if (who.style?.tuft && !who.cover) single(strands(h, r0), 1.15);
  if (who.beard && !who.beard.few) for (const f of beard(h, who.beard, roll)) add(f, { ...hairy, long: 14 }, turn);
  const worn = [who.deel ? deel(at, who.dyes[0]!, { ...who.deel, ...(who.cuff && { trim: who.cuff }) }, chance(shot.key, 'dress')) : dress(who.garment, at, over, who.dyes, chance(shot.key, 'dress'), { ...who.cut, under: !!who.hood || who.cover?.kind === 'hood', ...(who.cuff && { trim: who.cuff }) }), ...(who.cloak ? [cloak(shoulders({ ...build, wide: Math.max(1, build.wide * 1.06) }, true), who.cloak[0], who.cloak[1], chance(shot.key, 'cloak'), who.cover?.kind === 'hood' ? 112 : 101)] : []), ...(who.hood && who.cover?.kind !== 'hood' ? [cowl(at, who.hood[0], who.hood[1], roll)] : []), ...(who.keeps ?? []).map((what) => kept(what, at, chance(shot.key, what)))];
  for (const w of worn) { for (const p of w.parts) add(p.form, p.cloth, trunk); for (const q of w.seams) seams.push({ ...q, turn: trunk }); }

  const scene = shot.scene ?? (shot.ride && ((w: Looks, on: Dressed, r: () => number): Worn => riding(w, shot.ride!, on, r)));
  if (scene) {
    const sleeve = woven([who.dyes[0]!, who.deel?.figured ?? who.dyes[0]!], { w: 1.25, gap: 1.14, pick: (u, t) => { if (!who.deel?.figured) return 0; const r = Math.floor(t * 9), a = ((u * 6 + (r % 2) * 0.5) % 1) - 0.5, b = ((t * 9) % 1) - 0.5, d = Math.abs(a) * 0.95 + Math.abs(b); return d < 0.3 && d > 0.07 ? 1 : 0; } });
    const on = scene(who, { hand: handy, flesh, sleeve, trunk, turn, grown }, chance(shot.key, 'ride')), still = (p: P3): P3 => p;
    for (const p of on.parts) add(p.form, p.cloth, still);
    for (const q of on.seams) seams.push({ ...q, turn: still });
  }
  if (shot.hands) {
    // Hands lie where the table is, whichever way the body has turned.
    const doing = shot.hands, table = (shot.h - shot.place.y) / px, /** One looks down on the table a little: what lies nearer lies lower. */ low = (z: number): number => ((0.48 * (shot.over ?? 0)) / px) * Math.min(1, Math.max(0, (z - EDGE) / 70));
    const big = (p: P3): P3 => [p[0] * grown, table - (table - p[1]) * grown + low(p[2]), p[2] * grown], small = (p: P3): P3 => [p[0] / grown, table - (table - p[1] + low(p[2] / grown)) / grown, p[2] / grown], k = 1.06 * (0.4 + 0.6 * who.build.wide), sleeve = who.deel?.figured ? woven([who.dyes[0]!, who.deel.figured], { depth: 1.15, w: 1.18, gap: 1.1, pick: (u, t) => { const r = Math.floor(t * 9), a = ((u * 6 + (r % 2) * 0.5) % 1) - 0.5, b = ((t * 9) % 1) - 0.5, d = Math.abs(a) * 0.95 + Math.abs(b); return d < 0.3 && d > 0.07 ? 1 : 0; } }) : woven([who.dyes[who.garment === 'mantle' || who.garment === 'cape' ? 1 : 0] ?? who.dyes[0]!]);
    const spot = (r: Reach, side: number, [x, up, z]: P3): P3 => (r.face ? small(turn([side * x, up + (up > 60 ? d.chin.y - 87 : 0), z])) : [side * x, table - up, z]);
    ([-1, 1] as const).forEach((side, i) => {
      const r = side === doing.side ? doing.lead : doing.other, top = small(trunk([side * 93 * who.build.wide, 150, -18])), layer = 20 + 10 * i;
      let line: [P3, P3, P3] = [top, [side * 107 * who.build.wide, table + 12, 0], [side * 70, table + 60, 50]];
      if (r) {
        const h = hand(side, { at: spot(r, side, [r.x, r.up, r.z]), to: [side * r.to[0], r.to[1], r.to[2]], back: [side * r.back[0], r.back[1], r.back[2]], curl: r.curl, spread: r.spread }, k, layer);
        const elbow: P3 = r.elbow ? [side * r.elbow[0], table - r.elbow[1], r.elbow[2]] : [side * (r.up > 34 ? 112 : 108) * who.build.wide, table - (r.up > 34 ? 16 : 22), r.up > 34 ? 40 : 14];
        line = [top, elbow, h.wrist];
        const glove = doing.glove && r === doing.lead;
        for (const f of h.forms) add(f, glove ? woven([shade(palette.clay, -48)], { long: 7, w: 1.15, gap: 1.06 }) : handy, big, EDGE * grown);
        if (!glove) for (const points of h.nails) seams.push({ points, w: 2.1, thread: shade(fade(palette.rose, skin[5]!, 82), 20), turn: big });
      }
      const w = arm(line, { size: who.build.wide, bare: doing.bare ?? false, skin: flesh, cloth: sleeve, ...(who.cuff && { trim: who.cuff }), ...(who.deel ? (who.cuffs ?? who.furred) && { turned: (who.furred ?? who.cuffs)! } : who.cut?.turned && who.garment === 'coat' && { turned: who.dyes[1]! }), layer: layer + 6, roll: chance(shot.key, 'arm', side), ...(who.cloak && { over: { dye: who.cloak[0], hem: who.cloak[1] } }) });
      // An arm that hangs goes on under the table, and so does one whose elbow is behind its edge.
      for (const p of w.parts) add(p.form, p.cloth, big, r && !(r.elbow && r.elbow[1] < 0) ? EDGE * grown : undefined);
      for (const q of w.seams) seams.push({ ...q, turn: big });
      if (who.furred && !doing.bare) { const r0 = chance(shot.key, 'cuff', side), [, e, wr] = line; for (const q of shag(Array.from({ length: 46 }, () => { const t = 0.6 + 0.34 * r0(), a = (r0() * 2 - 1) * 1.9, p = mixed(e, wr, t), out: P3 = [Math.sin(a) * 0.5, -0.7 + Math.abs(a) * 0.5, Math.cos(a)]; return { p: [p[0] + 17 * k * Math.sin(a) * 0.4, p[1] + 19 * k * out[1], p[2] + 17 * k * Math.cos(a)] as P3, out }; }), who.furred, 7, r0)) seams.push({ ...q, turn: big }); }
      if (who.deel?.plates) { const g = guard(line, who.build.wide, who.deel.plates, layer + 11); for (const p of g.parts) add(p.form, p.cloth, big); for (const q of g.seams) seams.push({ ...q, turn: big }); }
      // On the arm that a mantle leaves free, and below the hem of a cape.
      if (side === (who.garment === 'mantle' ? -1 : 1) && who.keeps?.some((k) => /mourning/.test(k))) for (const q of mourning(line, who.build.wide, who.cloak ? 34 : 29, who.garment === 'cape' ? 0.22 : 0)) seams.push({ ...q, turn: big });
    });
    doing.things.forEach((t, i) => { const w = thing(t, doing.side, table, 40 + 2 * i); for (const p of w.parts) add(p.form, p.cloth, big, EDGE * grown); for (const q of w.seams) seams.push({ ...q, turn: big }); });
  }

  // From here on `stuff` in the view is the number of the part, plus one.
  const grain = shot.dark ? 1.2 : Math.min(1.9, Math.sqrt((scene ? 700_000 : 240_000) / (shot.w * shot.h))), tall = shot.h + (shot.over ?? 0);
  const s = look(parts.map((p, i) => ({ ...p.form, stuff: i + 1 })), shot.w, tall, grain, shot.place, shot.h);
  // Where nobody has sewn on: every few threads end at a height of their own.
  let ends: Int32Array | null = null;
  if (shot.loose) {
    const r = chance(shot.key, 'loose'), ph = r() * 6;
    ends = new Int32Array(s.w);
    for (let i = 0, till = 0, y = 0; i < s.w; i++) {
      if (i >= till) { till = i + (1.3 + 2 * r()) * W * grain; y = shot.h - 5 - 5 * Math.sin((i / grain) * 0.05 + ph) - (r() < 0.2 ? 26 : 15) * r(); }
      ends[i] = Math.round(y * grain);
      for (let m = ends[i]! * s.w + i; m < s.stuff.length; m += s.w) { s.stuff[m] = 0; s.layer[m] = 0; s.z[m] = 1e9; }
    }
  }
  /** Beyond this point something ends at the edge of the table, and not of itself. */
  const cut = (here: number, b: number): boolean => (b >= s.edge * s.w && here < s.edge * s.w) || (ends !== null && b % s.w >= 0 && Math.floor(b / s.w) >= ends[b % s.w]!);
  const work: Work = { felt: [], stitches: [] };

  // Lines on a surface: a point of it, its place in the picture, and whether something stands before it.
  const place = (p: P3, by: (p: P3) => P3): { at: XY; open: boolean } => {
    const q = by(p), x = q[0] * px + shot.place.x, y = q[1] * px + shot.place.y, i = Math.floor(x * grain), j = Math.floor(y * grain);
    return { at: [x, y], open: i < 0 || j < 0 || i >= s.w || (j < s.h && s.z[j * s.w + i]! < q[2] + 3 && (j < s.edge || s.stuff[j * s.w + i] !== 0)) };
  };
  const line = (points: P3[], w: number | ((t: number) => number), dye: string, by = turn, least = 2): void => {
    const p = points.map((q) => place(q, by));
    for (const piece of pieces(p.map((a) => a.at), (i) => p[i]!.open, false, least)) work.stitches.push(...stem(even(piece, 1), w, dye));
  };
  const on = (x: number, y: number, up = 1.5): P3 => [x, y, h.z(x, y) + up];
  const along = (a: number, b: number, f: (u: number) => P3, k = 24): P3[] => Array.from({ length: k + 1 }, (_, i) => f(a + ((b - a) * i) / k));

  // Somebody nobody has met stands in the dark: a shape, a paler thread round it, and the lines of chin, hair and shoulder.
  if (shot.dark) {
    const night = [palette.soot, fade(palette.grey, palette.soot, 80)], thread = (inside: boolean): string => shade(palette.grey, inside ? -10 : 45), body = s.stuff.map((v) => (v ? 1 : 0)), skinned = s.stuff.map((v) => (v && [STUFF.skin, STUFF.ear, STUFF.neck, STUFF.hand].includes(parts[v - 1]!.form.stuff as 1) ? 1 : 0));
    [body, skinned].forEach((label, i) => { for (const e of edges(s, label)) work.felt.push({ outline: smooth(e.points, 1.6 * grain, true), colour: night[i]! }); });
    for (const e of edges(s, s.layer)) {
      const p = smooth(e.points, 2 * grain, true), way = e.points.map((_, i) => { const b = e.beyond[i]!; return b < 0 || (s.layer[b] === 0 && cut(e.within[i]!, b)) ? 0 : s.layer[b] === 0 ? 1 : s.z[b]! < s.z[e.within[i]!]! - 5 ? 2 : 0; });
      for (const kind of [1, 2]) for (const piece of pieces(p, (i) => way[i] === kind, true, kind === 1 ? 4 : 9)) work.stitches.push(...stem(even(piece, 1.5), W * (kind === 1 ? 0.95 : 0.7), thread(kind === 2)));
    }
    // What is seen of a face in the dark first is the white of its eyes.
    if (shot.dark === 'eyes') for (const side of [-1, 1] as const) {
      if (side * shot.yaw > 28) continue;
      // The iris is a gap, as dark as the face.
      const e = h.eye(side), mid = (u: number): P3 => on(e.at(u), (e.top(u) + e.bottom(u)) / 2, 3);
      for (const [a, b] of [[-0.85, -0.3], [0.3, 0.85]] as const) line(along(a, b, mid, 6), W * 1.9, shade(palette.bone, -60), turn, 1);
    }
    return work;
  }
  const is = (m: number): number => (s.stuff[m] ? parts[s.stuff[m]! - 1]!.form.stuff : STUFF.none);

  // What lies where on the face: only near the eyes and the mouth does anything but skin.
  const n = s.z.length, patch = new Uint8Array(n);
  /** The rows of the picture that hold eyes. */
  let eyeRows: [number, number] = [s.h, 0];
  const [left, right] = [h.eye(-1), h.eye(1)], lipEnd = h.lips(1).x, eyeTop = d.eye.y - d.eye.up - d.eye.fold - 12, eyeLow = d.eye.y + d.eye.down + 8, lipTop = d.mouth.y - 18, lipLow = d.mouth.y + 32;
  const skinPart = 1;
  for (let m = 0; m < n; m++) {
    if (s.stuff[m] !== skinPart) continue;
    const x = s.u[m]!, y = s.v[m]!;
    patch[m] = PATCH.skin;
    if (y > eyeTop && y < eyeLow) {
      const e = x < 0 ? left : right, side = x < 0 ? -1 : 1, u = (side * (x - e.x)) / e.wide;
      if (u <= -1 || u >= 1) continue;
      const top = e.top(u);
      if (shot.small) continue;
      if (y <= top) { if (y > e.crease(u)) patch[m] = PATCH.lid; } else if (y < e.bottom(u)) {
        const r = Math.hypot(x - e.iris.x, y - e.iris.y) / e.iris.r;
        patch[m] = r < 0.46 ? PATCH.pupil : r < 1 ? PATCH.iris : PATCH.white;
        const row = (m / s.w) | 0;
        if (row < eyeRows[0]) eyeRows[0] = row;
        if (row >= eyeRows[1]) eyeRows[1] = row + 1;
      }
    } else if (y > lipTop && y < lipLow && Math.abs(x) < lipEnd) {
      const l = h.lips(x / lipEnd);
      if (y > l.top && y < l.mid[0]) patch[m] = PATCH.upper; else if (y >= l.mid[1] && y < l.bottom) patch[m] = PATCH.lower;
      else if (y >= l.mid[0] && y < l.mid[1]) patch[m] = y < l.mid[0] + 6.5 && Math.abs(x) > d.mouth.gap && !(who.tooth && Math.abs(x - who.tooth) < 2.6) ? PATCH.teeth : PATCH.gap;
    }
  }

  if (eyeRows[1] === 0) eyeRows = [0, 0];
  const above = (m: number, dx: number, dy: number): number => { const k = m + Math.round(dy * grain) * s.w + Math.round(dx * grain); return k >= 0 && k < n ? s.z[k]! : -1e9; };
  /** Light on a point, 0 to 1, and how much blood shows there. Asked only where a thread is laid. */
  let warm = 0;
  const toned = (m: number): number => {
    const cloth = parts[s.stuff[m]! - 1]!.cloth, stuff = is(m), light = Math.max(0, s.nx[m]! * LIGHT[0] + s.ny[m]! * LIGHT[1] + s.nz[m]! * LIGHT[2]);
    let t = 0.1 + cloth.lift + 0.76 * light * cloth.depth + 0.14 * s.nz[m]!;
    warm = 0;
    // Whatever stands well in front, up and to the left, throws a shadow.
    if (Math.max(above(m, -5 * px, -8 * px), above(m, -9 * px, -15 * px) - 8) > s.z[m]! + 12) t -= 0.2;
    if (stuff === STUFF.ear) { warm = 0.35; t -= 0.16 * bell((s.u[m]! - 0.45) / 0.25); }
    if (stuff !== STUFF.skin) return t;
    const x = s.u[m]!, y = s.v[m]!, e = x < 0 ? left : right, side = x < 0 ? -1 : 1, p = patch[m]!;
    if (p === PATCH.white || p === PATCH.iris) return 0.8 - 0.45 * bell((y - e.top((side * (x - e.x)) / e.wide)) / 2.6);
    // Most skin is far from most of these, and the height alone says so.
    const eyes = bell((y - d.eye.y + 4) / 11), base = bell((y - d.nose.base - 2) / 3.5), under = bell((y - d.mouth.y - d.mouth.lower - 7) / 4), cheek = bell((y - d.cheek.y - 12) / 12), tip = bell((y - d.nose.tip) / 8);
    if (eyes) t -= 0.24 * eyes * bell((x - e.x + side * 6) / 15);
    if (base) t -= 0.16 * base * bell(x / (d.nose.wings + 2));
    if (under) t -= 0.12 * under * bell(x / 17);
    // Whoever lives under a hat is paler above it.
    if (who.wind && y < d.brow.y - 14) t += 0.1 * who.wind * Math.min(1, (d.brow.y - 14 - y) / 5);
    warm = (cheek && (0.42 + 0.24 * (who.wind ?? 0)) * bell((Math.abs(x) - d.cheek.x + 6) / 13) * cheek) + (tip && 0.3 * bell((x - h.noseX(y)) / 9) * tip);
    return p === PATCH.lid ? t + 0.1 : p === PATCH.upper ? t - 0.12 : t;
  };

  const rose = palette.rose, deep = who.skin > 3;
  // Lips are the skin with more blood in it, on everybody.
  const lip = [skin[1]!, skin[2]!, skin[3]!, skin[4]!].map((c, i) => shade(fade(rose, c, 38 + 6 * who.skin), [-45, -30, -8, 18][i]!));
  const greys = hairDyes(4), whites = hairDyes(5), { grey = 0, white = 0 } = who;
  const colour = (m: number, r: number): string | null => {
    const t = toned(m) + (r - 0.5) * 0.13;
    switch (patch[m]) {
      case PATCH.white: return shade(palette.bone, t < 0.55 ? -60 : 0);
      case PATCH.iris: return shade(who.iris, r < 0.4 ? -40 : r > 0.8 ? 35 : 0);
      case PATCH.pupil: case PATCH.gap: return palette.soot;
      case PATCH.teeth: return shade(palette.bone, r < 0.5 ? -22 : -34);
      case PATCH.upper: return lip[Math.max(0, Math.min(2, Math.floor(t * 3)))]!;
      case PATCH.lower: return lip[Math.max(0, Math.min(3, Math.floor(t * 4)))]!;
    }
    return skin[t < 0.5 ? 3 : 4]!;
  };

  /** Where the light changes from one flat tone to the next: shadow, day, light, and the blood in a cheek. */
  const TONES = [2, 4, 5] as const, BLOOD = 4;
  /** The skin of a face is laid softer than anything else, in thinner thread and with a step more, or it breaks into pieces. */
  const tender = (m: number): boolean => { const a = is(m); return a === STUFF.skin || a === STUFF.neck || a === STUFF.ear; };
  /** A patch, a stripe or a scale is an area of its own, sewn across. */
  const pieced = (m: number): number => { const { form: f, cloth } = parts[s.stuff[m]! - 1]!, i = f.stuff === STUFF.cloth || f.stuff === STUFF.cloak || f.stuff === STUFF.metal ? cloth.pick?.(s.u[m]!, s.v[m]!) ?? 0 : 0; return i === 0 ? 0 : 3 + (i % 2); };
  const flat = (m: number): number => { const t = toned(m); const piece = pieced(m); if (piece) return piece; return tender(m) ? (warm > 0.25 && is(m) === STUFF.skin ? BLOOD : t < 0.4 ? 0 : t < 0.56 ? 1 : t < 0.8 ? 2 : 3) : t < 0.42 ? 0 : t < 0.8 ? 1 : 2; };
  const plain = (m: number, r: number, tone: number): string => {
    const cloth = parts[s.stuff[m]! - 1]!.cloth, dyes = cloth.dyes[cloth.pick?.(s.u[m]!, s.v[m]!) ?? 0]!, k = tender(m) ? (tone === BLOOD ? (toned(m) < 0.42 ? 2 : 4) : tone + 2) : TONES[tone] ?? (toned(m) < 0.42 ? 2 : 4);
    // One grey, and a second only where it is as good as white: two of them in one head are flour.
    if (dyes === locks && grey > 0) { const g = (r * 7.919) % 1; if (g < grey) return ((r * 31.7) % 1 < (white < 0.35 ? 0 : white > 0.65 ? 1 : white) ? whites : greys)[k]!; }
    return tone === BLOOD && tender(m) ? fade(rose, dyes[k]!, deep ? 84 : 80) : dyes[k]!;
  };
  const lay = (label: Uint8Array, dye: (label: number) => string, name?: Felt['name']): void => { for (const e of edges(s, label, name === undefined && label === s.stuff ? undefined : eyeRows)) work.felt.push({ outline: smooth(e.points, 1.1 * grain, true), colour: dye(e.label), ...(name && { name }) }); };
  lay(s.stuff, (i) => { const dyes = parts[i - 1]!.cloth.dyes[0]!; return dyes === locks && grey > 0.45 ? (white > 0.5 ? whites : greys)[2]! : dyes[[STUFF.skin, STUFF.neck, STUFF.ear].includes(parts[i - 1]!.form.stuff as 1) ? 3 : 2]!; });
  const some = (from: number, to: number): Uint8Array => { const l = new Uint8Array(n); for (let m = eyeRows[0] * s.w; m < eyeRows[1] * s.w; m++) l[m] = patch[m]! >= from && patch[m]! <= to ? 1 : 0; return l; };
  const parted = h.lips(0).mid[1] - h.lips(0).mid[0];
  if (parted > 5) for (const e of edges(s, patch.map((p) => (p === PATCH.gap || p === PATCH.teeth ? 1 : 0)))) work.felt.push({ outline: smooth(e.points, 1.1 * grain, true), colour: palette.soot });
  // Between two threads of a tooth there is tooth, and not the dark behind it.
  if (parted > 5) for (const e of edges(s, patch.map((p) => (p === PATCH.teeth ? 1 : 0)))) work.felt.push({ outline: smooth(e.points, 1.1 * grain, true), colour: shade(palette.bone, -40) });
  lay(some(PATCH.white, PATCH.pupil), () => palette.bone);
  lay(some(PATCH.iris, PATCH.pupil), () => shade(who.iris, -40));
  lay(some(PATCH.pupil, PATCH.pupil), () => palette.soot, 'pupil');

  // Areas: the patches of the face by their number, and every other layer from 20 on, five numbers for each: its tones, and what is pieced into it.
  const area = new Uint8Array(n), met = new Uint8Array(256), how = new Map<number, Cloth>(), skins = new Set<number>();
  for (let m = 0; m < n; m++) {
    const i = s.stuff[m]!, p = patch[m]!;
    if (i === 0 || p === PATCH.pupil) continue;
    const a = p > 1 ? p : 20 + 5 * Math.min(46, s.layer[m]!) + flat(m);
    area[m] = a;
    if (met[a] === 0) { met[a] = 1; how.set(a, parts[i - 1]!.cloth); if (a >= 20 && tender(m)) skins.add(a); }
  }
  work.stitches.push(...satin(s, {
    area, thread: (m, r) => (area[m]! < 20 ? colour(m, r) : plain(m, r, area[m]! % 5)), key: `${shot.key}/satin`, form: (a) => (a < 20 ? 4 : Math.floor(a / 5)), least: W * 0.85,
    how: (a) => { if (skins.has(a)) return { long: 12 + 4 * px, w: W * 1.4, gap: W * 1.36, shade: 70 }; if (a === PATCH.teeth) return { long: 9, w: W, gap: W * 0.95 }; if (a === PATCH.white || a === PATCH.iris) return { long: 5, w: W * 0.8, gap: W * 0.85 }; const c = how.get(a)!, eased = 1 + (c.w - 1) * 0.5; return a < 20 ? { long: c.long, w: W * c.w, gap: W * c.gap } : { long: c.long * 1.35, w: B * eased, gap: B * (eased + c.gap - c.w), ...(c === handy && { shade: 85 }) }; },
    way: (m) => (patch[m] === PATCH.iris || patch[m] === PATCH.teeth ? [0.1, 1] : patch[m] === PATCH.white ? [1, 0.05] : area[m]! >= 20 && area[m]! % 5 > 2 && !tender(m) ? [1, 0.12] : null),
  }));

  // Edges: every form is edged where something farther off begins. Against the dark table in a light thread, against itself in a dark one.
  const armpit = Math.round((shot.place.y + (152 + who.build.drop) * px) * grain) * s.w;
  for (const e of edges(s, s.layer)) {
    const p = smooth(e.points, 1.8 * grain, true);
    const edge = e.points.map((_, i) => { const b = e.beyond[i]!; if (b < 0) return 0;
      if (s.layer[b] === 0) return cut(e.within[i]!, b) ? 0 : 1;
      const here = e.within[i]!, a = is(here), c = is(b);
      // A beard grows out of a face, and a sleeve out of a coat: above the armpit there is no line, unless one really stands before the other.
      return s.z[b]! < s.z[here]! - (c === STUFF.skin && (a === STUFF.beard || (a === STUFF.hair && plainly)) ? 9 : a === STUFF.cloth && c === STUFF.cloth && here < armpit ? 9 : 1) ? 2 : 0; });
    const cloth = parts[s.stuff[e.within[0]!]! - 1]!.cloth;
    for (const kind of [1, 2]) for (const piece of pieces(p, (i) => edge[i] === kind, true, 4)) work.stitches.push(...stem(even(piece, 1), B * 0.92, kind === 1 ? cloth.rim : cloth.dark));
  }
  for (const e of ears) for (const l of e.lines) line(l, W * 0.9, skin[0]!);
  // A ring of wire in the lobe.
  if (who.rings && ears.length > 0) for (const side of [-1, 1] as const) { const e = d.ear, x = side * (h.level(e.y)[1] - 1 + 0.42 * e.wide * Math.sin((e.off * Math.PI) / 180)), y = e.y + e.high * 0.5 * (who.grown ?? 1) + e.lobe * 0.3; line(along(-0.6, 5.4, (a) => [x + side * 3.4 * (1 - Math.cos(a)) * 0.5 - side * 3 * Math.sin(a) * 0.4, y + 4.5 - 4.5 * Math.cos(a), e.z + 12], 14), W * 1.2, who.rings); }
  for (const q of seams) { const k = W + 0.4 * (B - W), { w } = q; line(q.points, typeof w === 'number' ? k * w : (t) => k * w(t), q.thread, q.turn); }

  const dark = palette.soot, brown = skin[0]!, soft = skin[1]!, pale = who.skin < 3;
  // On the darkest skins a dark line is lost, and a light one draws the nose.
  const drawn = who.skin > 4 ? shade(skin[6]!, 15) : brown, thin = who.skin > 4 ? skin[5]! : who.skin < 2 ? brown : soft;
  for (const side of [-1, 1] as const) {
    const e = h.eye(side), { nose } = d, nx = h.noseX(nose.base);
    if (shot.small) {
      const open = mood.lids[side < 0 ? 0 : 1]! < 0.6 && mood.squint < 0.8, dot = on(e.iris.x, e.iris.y + 1.5, 4), b = place(dot, turn);
      line(along(-0.95, 1.05, (u) => on(e.at(Math.min(1, u)), open ? e.top(Math.min(1, u)) - 1.5 : e.bottom(Math.min(1, u)) - 2, 3)), (t) => W * (0.7 + 0.75 * Math.sin(Math.PI * t)), dark);
      if (open && b.open) work.stitches.push({ x1: b.at[0], y1: b.at[1] - 0.1, x2: b.at[0], y2: b.at[1] + 0.9, w: Math.max(W * 1.5, e.iris.r * 1.25 * px), thread: dark });
      line(along(0.04, 0.96, (u) => { const [x, y] = h.brow(side, u); return on(x, y, 2.5); }, 12), (t) => W * d.brow.thick * 0.17 * (1.15 - 0.6 * t), grey > 0.5 ? greys[3]! : shade(palette.hair[who.hair]!, who.hair === 3 ? -70 : 0));
      line(along(0.1, 0.9, (t) => on(nx + side * nose.wings * (1 - t), nose.base + 1.5 * Math.sin(Math.PI * t), 3), 8), W * 0.9, drawn);
      continue;
    }
    // Lashes are a dark line over an open eye. Over a shut one they are thinner, or the eye would look like a hole.
    const lid = mood.lids[side < 0 ? 0 : 1]!, lash = Math.max(lid, mood.squint * 0.9) > 0.35 ? 0.55 : 1;
    line(along(-0.99, who.deel ? 1.02 : 1.08, (u) => on(e.at(u), e.top(Math.min(1, u)) - (u > 1 && !who.deel ? 1.2 : 0.3), 3)), (t) => W * (1.1 + 0.9 * lash * Math.sin(Math.PI * Math.min(1, t * 1.05))), lid > 0.8 ? brown : dark);
    // Where the fold hangs over the corner it goes on past it, down beside the nose.
    if (d.eye.lid > 0.5) line(along(0, 1, (t) => on(e.at(-1.13 + 0.38 * t), e.top(-0.99) + 2.9 * (1 - t) ** 1.6 + (e.top(-0.75) - e.top(-0.99)) * t, 3), 8), (t) => W * (0.7 + 0.7 * t), dark);
    if (lid < 0.8) line(along(-0.9, 0.98, (u) => on(e.at(u), e.bottom(u) + 0.4, 3)), W * (pale ? 1.1 : 0.85), brown);
    // A lid with a fold has a soft line high up in place of a crease at the lashes.
    if (d.eye.lid > 0.5) line(along(-0.5, 0.9, (u) => on(e.at(u), e.crease(u) - 2.5, 2)), W * 0.65, soft); else line(along(-0.8, 1.02, (u) => on(e.at(u), e.crease(Math.min(1, u)), 2)), W * 0.9, brown);
    line(along(0, 1, (t) => { const a = -2.1 + t * 2.9; return on(nx + side * (nose.wings - 1.5 + 3.2 * Math.cos(a * 0.9)), nose.base - 5 + 6 * Math.sin(a), 2.5); }, 12), W * 0.95, drawn);
    line(along(0, 1, (t) => on(nx + side * (nose.wings * 0.32 + t * nose.wings * 0.5), nose.base + 0.5 - 1.5 * Math.sin(Math.PI * t), 3), 8), W * 1.3, dark);
    if (d.fold > 2.6) line(along(0.06, Math.min(1, 0.3 + d.fold * 0.1), (t) => on(side * (nose.wings + 4 + t * (d.mouth.wide - nose.wings + 5)), nose.base - 7 + t * (d.mouth.y - nose.base + 8 + d.fold * 1.6)), 14), (t) => W * (0.35 + 0.08 * d.fold) * (1.2 - 0.6 * t), d.fold > 5 ? brown : soft);
    // The brow is a strip of satin, each stitch laid outwards and up.
    const r = chance(shot.key, 'brow', side), dye = (): string => (r() < grey * 0.8 ? shade(palette.hair[4]!, -30) : shade(palette.hair[who.hair]!, who.hair === 3 ? -70 : 0));
    for (let k = 0; k < 110 * Math.min(1, d.brow.thick); k++) {
      const u = r(); if (who.singed === side && u > 0.42 + 0.3 * r()) continue;
      const [bx, by] = h.brow(side, u), thick = d.brow.thick * (u < 0.25 ? 0.7 + 1.2 * u : 1.05 - 0.75 * ((u - 0.25) / 0.75));
      const v = (r() - 0.5) * thick, [cx, cy] = h.brow(side, Math.min(1, u + 0.16));
      const a = place(on(bx, by + v + 1.2, 2.5), turn), b = place(on(cx, cy + v * 0.8 - 0.6, 2.5), turn);
      if (a.open && b.open) work.stitches.push({ x1: a.at[0], y1: a.at[1], x2: b.at[0], y2: b.at[1], w: W * 0.95, thread: dye() });
    }
    const g = place(on(e.iris.x - e.iris.r * 0.38, e.iris.y - e.iris.r * 0.42, 3), turn);
    if (g.open && mood.lids[side < 0 ? 0 : 1]! < 0.5) work.stitches.push({ x1: g.at[0] - 0.6, y1: g.at[1] + 0.3, x2: g.at[0] + 0.7, y2: g.at[1] - 0.3, w: W * 1.05, thread: palette.cream });
  }
  {
    const { nose } = d, far = shot.yaw > 4 ? 1 : shot.yaw < -4 ? -1 : 1, /** Seen from the front the ridge of a nose is no line: only its lower half is drawn, or it parts the face in two. */ from = 0.45 * Math.max(0, 1 - Math.abs(shot.yaw) / 22);
    line(along(from, 1, (t) => { const y = nose.top - 6 + t * (nose.tip - nose.top + 4); return on(h.noseX(y) + far * (nose.bridge * 0.95 + t * t * (nose.wide - nose.bridge) * 0.9), y, 2.5); }, 18), (t) => W * (from > 0.1 ? 0.3 + 0.8 * t : 0.6 + 0.6 * t), thin);
  }
  // A shut mouth is one line. An open one is dark inside, and a line along each lip covers the ends of the stitches.
  const lipLine = (k: 0 | 1, w: number, dye: string): void => line(along(-1, 1, (u) => { const l = h.lips(u); return on(l.x, k === 0 && parted <= 5 ? (l.mid[0] + l.mid[1]) / 2 : l.mid[k], 8); }, 30), (t) => W * w * (0.8 + 0.7 * Math.sin(Math.PI * t)), dye);
  if (parted > 5) { lipLine(1, 0.8, lip[0]!); lipLine(0, 0.7, brown); } else lipLine(0, 1, d.mouth.apart > 1 ? brown : palette.ink);
  if (who.freckles && !shot.small) {
    const r = chance(shot.key, 'freckles'), mark = fade(palette.hair[2]!, skin[3]!, 62);
    for (let k = 0; k < 46 * who.freckles; k++) { const f = (r() + r() - 1) * 1.15, x = f * (d.cheek.x + 8), y = d.cheek.y - 8 + (r() + r() - 1) * 15 - 5 * (1 - Math.min(1, Math.abs(f) * 2)), p = place(on(x, y, 2.5), turn); if (p.open && Math.hypot(Math.abs(x) - d.eye.x, (y - d.eye.y) * 1.5) > d.eye.wide + 2) work.stitches.push({ x1: p.at[0] - 0.5, y1: p.at[1] + 0.2, x2: p.at[0] + 0.6, y2: p.at[1] - 0.2, w: W * (0.8 + 0.5 * r()), thread: mark }); }
  }
  // A scar is a seam with a shadow under it, pale on dark skin and dark on pale.
  const healed = pale ? shade(fade(rose, skin[2]!, 60), -25) : fade(rose, skin[6]!, 78);
  for (const l of who.scars ?? []) { line(l.map(([x, y]) => on(x + 1, y + 1.2, 1.8)), W, skin[1]!); line(l.map(([x, y]) => on(x, y, 2.4)), W * 1.15, healed); }
  // A line of the forehead goes under the lock, and not over it.
  const lock = who.style?.tuft && !who.cover;
  if (!shot.small) for (const l of d.lines) for (const side of lock && l.at.every(([, y]) => y < d.brow.y - 6) ? [-1, 1] : [0]) line(l.at.filter(([x]) => side === 0 || side * x > 19).map(([x, y]) => on(x, y)), W * l.w, brown);
  return work;
}

function neck(h: Head): Form {
  const { neck: k } = h.d;
  return form(56, 26, true, STUFF.neck, 5, (i, j) => {
    const a = ((i / 56) * 2 - 1) * Math.PI, t = j / 25, y = 52 + t * k.long * 1.2, in0 = Math.min(1, t / 0.42), jaw = h.level(Math.min(52, 90))[1] * 0.8;
    // It comes out from under the jaw and runs into the shoulders: nowhere does it end in a corner.
    const wide = (Math.min(k.wide, jaw) + (k.wide - Math.min(k.wide, jaw)) * in0 * in0 * (3 - 2 * in0)) * (1 + (k.wide > 52 ? 0.25 : 1.1) * Math.max(0, t - 0.4) ** 1.35);
    // Below the collar the chest goes on, or the neck would come through the cloth.
    const sunk = Math.min(1, Math.max(0, (t - 0.66) / 0.2)), front = 40 * (1 + 0.12 * t) * (1 - 0.4 * sunk);
    const cords = 2.2 * (1 - sunk) * bell((Math.abs(a) - 0.75 + 0.5 * t) / 0.16) + k.apple * bell(a / 0.17) * bell((t - 0.42) / 0.1);
    return { p: [wide * (1 - 0.3 * Math.min(1, Math.max(0, (k.wide - 40) / 10)) * Math.min(1, Math.max(0, (t - 0.5) / 0.2))) * Math.sin(a), y, -20 + 3 * t + (front + cords) * Math.cos(a)], along: [0.12, 1], u: 0, v: y };
  });
}
