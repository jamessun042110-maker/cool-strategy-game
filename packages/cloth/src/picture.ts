/**
 * One deed on the hem: a scrap of whatever cloth belonged to it, the people sewn on it, and under the opened picture the words.
 *
 * The composition is `hem.<shows>` in content/motifs/hem. Its strokes are the ground and whatever only this picture has. Its anchors say who stands where,
 * in the order in which they are sewn, each point being where the feet are:
 *   `cast-1.gives`, `cast-2.kneels.left`   the first and the second of `Picture.cast`, in a pose of content/motifs/body
 *   `crowd-1.walks`                        somebody nobody named
 *   `cast-1.sits.small`                    a child; `left` and `small` go in any order
 *   `put-1.gate-open`, `put-2.sack.left`   a thing of content/motifs/thing, as large as it is beside a person. If there is a second drawing of it, `<thing>-b`, the deed decides which
 *   `person`                               how tall a grown person is, in thousandths of the picture; 620 if it is not said
 */
import type { Motif, Picture } from '@holds/contracts';
import { behind, drawBehind } from './back.ts';
import { about, hand, hash } from './chance.ts';
import { cord, draw, felt, punch, within, type Canvas2D, sized } from './draw.ts';
import { motif, motifs } from './motifs.ts';
import type { Point } from './path.ts';
import { fade, isGround, palette, rulers, shade } from './palette.ts';
import { dresses, figure, type Looks } from './people.ts';
import { basting, place, sew, stem, type Roles, type Stitch } from './sew.ts';
import { compositions } from './stand-in.ts';
import { lie, weave } from './weave.ts';

export interface PictureHow {
  /** The dye of the cloth it lies on. If it is given the cloth is drawn too, otherwise the picture has nothing under it. */
  ground?: string;
  /** The dye of the cloth the finished picture will be laid on, if that is drawn by somebody else. Only holes show it. */
  on?: string;
  /** What somebody looks like, so that they are the same as at the table. */
  dress?: (who: Picture['cast'][number]) => Partial<Looks> | undefined;
  /** Turned over: the other way round, with the threads that run across and the knots. The scrap lies on the other side, so one sees only what holds it. */
  back?: boolean;
  /** Device pixels to a CSS pixel, if it is not that of the window. */
  ratio?: number;
}
/** Where everything lies, in px. From 300 px on a picture counts as opened and has its words. */
interface Plan { w: number; h: number; unit: number; scrap: [number, number, number, number]; scene: { x: number; y: number; size: number }; yarn: number; margin: { x: number; y: number; size: number }; words: Point | null }
const small: Plan = { w: 104, h: 114, unit: 104, scrap: [4, 4, 100, 92], scene: { x: 52, y: 47, size: 84 }, yarn: 0.45, margin: { x: 84, y: 101, size: 21 }, words: null };
const large: Plan = { w: 420, h: 503, unit: 420, scrap: [14, 12, 406, 350], scene: { x: 210, y: 178, size: 322 }, yarn: 0.95, margin: { x: 372, y: 428, size: 62 }, words: [22, 392] };
const planOf = (px: number): Plan => (px < 300 ? small : large);
export const pictureSize = (px: number): { w: number; h: number } => { const p = planOf(px); return { w: px, h: Math.round((px * p.h) / p.unit) }; };

/** Sets the canvas to its size and paints the picture `px` wide. */
export function drawPicture(canvas: HTMLCanvasElement, p: Picture, px: number, how: PictureHow = {}): void {
  if (px < 1) return;
  const plan = planOf(px), g = sized(canvas, pictureSize(px), how.ratio), k = g.getTransform().a * (px / plan.unit), key = `${p.at} ${p.shows}`;
  g.scale(px / plan.unit, px / plan.unit);
  if (how.ground !== undefined) lie(g, weave(g, dyeOf(how.ground), k), dyeOf(how.ground), { left: 0, top: 0, right: plan.w, bottom: plan.h }, k);
  const all = scene(p, plan, how.dress);
  const room = plan.words ? plan.scrap[2] - plan.words[0] : 0, say = (wide: number): Stitch[] => (plan.words ? caption(p.caption.text, plan.words, wide, 'bone') : []);
  let words = say(room), place = p.margin ? beside(plan, words) : null;
  // Where four full lines leave no room for what the child has sewn, the words move together a little.
  if (p.margin && !place) { words = say(room - 46); place = { ...plan.margin, x: plan.scrap[2] - 20, size: 38, yarn: plan.yarn * 0.75 }; }
  const child = p.margin && place ? childish(p.margin, place, key) : [];
  if (how.back) {
    const thread = plan.yarn / (plan.words ? 0.95 : 0.9), from = (front: readonly Stitch[], what: string, care: number): void => drawBehind(g, behind(front, plan.w, thread, `${key} ${what}`, care));
    from(held(key, plan, all, p.loose === true).tacks, 'edge', 1); from(all, 'scene', 0.3); from(words, 'words', 0.72); from(child, 'child', 0);
    return;
  }
  scrap(g, p.scrap, key, plan, k, all, p.loose === true);
  draw(g, all);
  if (!p.finished) {
    // She has not yet cut the thread.
    const [, , right, bottom] = plan.scrap, size = plan.unit * 0.16;
    draw(g, sew(motif('map.needle'), { x: right - size * 0.75, y: bottom - size * (plan.words ? 0.2 : 0.55), size, yarn: plan.yarn }, {}, `needle ${key}`));
  }
  draw(g, words);
  if (plan.words && p.caption.key.endsWith('.unpicked')) unpicked(g, plan.words, dyeOf(how.ground ?? how.on ?? 'ox-red'), key);
  draw(g, child);
}

const dyeOf = (ground: string): string => palette[isGround(ground) ? ground : 'ox-red'];

// ------------------------------------------------------------------ the scrap

/** What a piece of cloth was before. The first that fits counts. All are darker than what is sewn on them, and bone can be read on each. */
const STUFF: [RegExp, string][] = [
  [/sail|linen|sheet|shroud|bandage/, shade(palette.clay, -112)], [/sack|barn|grain|bag|tent/, palette.grey], [/kiln|apron|leather|saddle|hide|boot/, fade(palette.rose, palette.oak, 58)],
  [/cloak|mantle|coat|blanket|hood/, fade(palette['deep-woad'], palette.oak, 24)], [/wedding|feast|table|curtain/, fade(palette.mallow, palette.plum, 58)],
];
const stuffOf = (scrap: string): string => STUFF.find(([r]) => r.test(scrap))?.[1] ?? [palette.grey, shade(palette.clay, -112), fade(palette.leaf, palette.alder, 62)][hash(scrap) % 3]!;

/** How wide the scraps of a hem are: 104 px on average, or whatever is asked for, and no two neighbours alike. */
export function pictureWidths(hem: readonly Pick<Picture, 'at' | 'shows'>[], average = 104): number[] {
  const steps = [0.81, 0.9, 0.97, 1.05, 1.12, 1.19];
  let last = -9;
  return hem.map((p) => {
    let i = hash(`wide ${p.at} ${p.shows}`) % steps.length;
    if (Math.abs(i - last) < 2) i = (i + 3) % steps.length;
    last = i;
    return Math.round(average * steps[i]!);
  });
}

/** Nobody cut it straight. One corner may be torn, if nothing is sewn there. What somebody saw is sewn down over the edge, all round and with the same thread for every picture,
 * because readers look for a meaning in a colour. What was only told is tacked on with a few long stitches, as on the map. */
function scrap(g: Canvas2D, what: string, key: string, plan: Plan, scale: number, sewn: readonly Stitch[], loose: boolean): void {
  const [left, top, right, bottom] = plan.scrap, by = plan.unit / 104, dye = stuffOf(what), { edge, tacks, end } = held(key, plan, sewn, loose);
  felt(g, edge.map(([x, y]): Point => [x + 0.7 * by, y + 0.9 * by]), shade(dye, -120));
  felt(g, edge, dye);
  within(g, edge, () => lie(g, weave(g, dye, scale), dye, { left, top, right, bottom }, scale));
  draw(g, tacks);
  if (end) cord(g, end, 1.2 * Math.sqrt(by), palette.bone);
}
/** How much of each side a torn corner takes. */
const TORN = 0.14;
/** The shape of the scrap and the stitches that hold it, with the end of the thread if nobody fastened it. */
function held(key: string, plan: Plan, sewn: readonly Stitch[], loose: boolean): { edge: Point[]; tacks: Stitch[]; end?: Point[] } {
  const h = hand(`scrap ${key}`), [left, top, right, bottom] = plan.scrap, by = plan.unit / 104, edge: Point[] = [];
  const corners: Point[] = [[left, top], [right, top], [right, bottom], [left, bottom]].map(([x, y]) => [x! + h() * 4 * by * (x === left ? 1 : -1), y! + h() * 4 * by * (y === top ? 1 : -1)]);
  const free = (i: number): boolean => { const [x, y] = corners[i]!, u = (right - left) * 0.17, v = (bottom - top) * 0.17; return sewn.every((s) => Math.abs(s.x1 - x) / u + Math.abs(s.y1 - y) / v > 1.1 && Math.abs(s.x2 - x) / u + Math.abs(s.y2 - y) / v > 1.1); };
  const tears = h() < 0.6, corner = Math.floor(h() * 4), torn = tears ? [0, 1, 2, 3].map((i) => (corner + i) % 4).find(free) ?? -1 : -1;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4]!, n = 14, bend = about(h, 1.6 * by);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      if ((i === torn && t < TORN) || ((i + 1) % 4 === torn && t > 1 - TORN)) {
        // Across the corner runs the tear, and it is not straight either.
        if (i === torn) { const z = corners[(i + 3) % 4]!, u = (k + 0.5) / (n * TORN), on = (c: Point, q: number): number => a[q]! + (c[q]! - a[q]!) * TORN; edge.push([on(z, 0) * (1 - u) + on(b, 0) * u + about(h, 1.1 * by), on(z, 1) * (1 - u) + on(b, 1) * u + about(h, 1.1 * by)]); }
        continue;
      }
      const nx = (a[1] - b[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), ny = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), off = Math.sin(t * Math.PI) * bend + about(h, 0.35 * by);
      edge.push([a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + ny * off]);
    }
  });
  if (loose) {
    const tacks: Stitch[] = [], inner = corners.map(([x, y]): Point => [x + (x < (left + right) / 2 ? 3.4 : -3.4) * by, y + (y < (top + bottom) / 2 ? 3.4 : -3.4) * by]);
    inner.forEach((a, i) => {
      const b = inner[(i + 1) % 4]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]), on = (s: number, off: number): Point => [a[0] + ((b[0] - a[0]) * s) / d - ((b[1] - a[1]) * off) / d, a[1] + ((b[1] - a[1]) * s) / d + ((b[0] - a[0]) * off) / d];
      const stop = (i + 1) % 4 === torn ? d * 0.8 : d;
      // Of a few ways to begin the one that comes into nobody's hand, or the stitch looks like a stick.
      const ways = Array.from({ length: 6 }, () => {
        const done: Stitch[] = [];
        for (let s = i === torn ? d * 0.2 : (5 + h() * 14) * by; s < stop - 8 * by; ) { const long = (10 + h() * 9) * by, p = on(s, about(h, 1.6 * by)), q = on(Math.min(stop - 3 * by, s + long), about(h, 1.6 * by)); done.push({ x1: p[0], y1: p[1], x2: q[0], y2: q[1], w: 1.5 * Math.sqrt(by), thread: palette.bone }); s += long + (7 + h() * 6) * by; }
        const near = 4 * by, touched = sewn.filter((s) => done.some((t) => s.x1 > Math.min(t.x1, t.x2) - near && s.x1 < Math.max(t.x1, t.x2) + near && s.y1 > Math.min(t.y1, t.y2) - near && s.y1 < Math.max(t.y1, t.y2) + near)).length;
        return { done, touched };
      });
      tacks.push(...ways.reduce((best, w) => (w.touched < best.touched ? w : best)).done);
    });
    // The end of the thread was never fastened.
    const end = tacks[tacks.length - 1];
    if (end) { const dx = Math.sign(end.x2 - end.x1 || 1), dy = Math.sign(end.y2 - end.y1 || 1); return { edge, tacks, end: Array.from({ length: 8 }, (_, i): Point => [end.x2 + (dx * i * 0.5 - i * 0.5) * by, end.y2 + (dy * i * 0.4 + Math.sin(i / 1.6) * 1.1) * by]) }; }
    return { edge, tacks };
  }
  // Over the edge, one after another, and never quite as far apart as the last.
  const whip: Stitch[] = [], track = [...edge, edge[0]!], thread = palette.bone, n = Math.round(track.length * 1.15);
  for (let i = 0; i < n; i++) {
    const at = ((i + about(h, 0.18) + 0.5) / n) * (track.length - 1), k = Math.min(track.length - 2, Math.max(0, Math.floor(at))), a = track[k]!, b = track[k + 1]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const x = a[0] + (b[0] - a[0]) * (at - k), y = a[1] + (b[1] - a[1]) * (at - k), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, tx = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d, long = (3.1 + about(h, 0.6)) * Math.sqrt(by);
    whip.push({ x1: x + nx * long + tx * 0.8 * by, y1: y + ny * long + ty * 0.8 * by, x2: x - nx * 1.2 * by, y2: y - ny * 1.2 * by, w: 1.05 * Math.sqrt(by), thread });
  }
  return { edge, tacks: whip };
}

// ------------------------------------------------------------------ the people on it

const HEADS = ['short', 'long', 'knot', 'beard', 'hood', 'band', 'bald', 'wrap'];
/** Somebody of whom nothing is known but who they are. It is always the same. A child has neither a beard nor grey hair. */
function guessed(id: string, child = false): Looks {
  const pick = <T>(from: readonly T[], what: string): T => from[hash(`${id} ${what}`) % from.length]!;
  return {
    head: pick(child ? HEADS.filter((x) => x !== 'bald' && x !== 'beard') : HEADS, 'head'), dress: pick(dresses, 'dress'), 'cloth-a': palette[pick([...rulers.slice(1), 'rose', 'sky', 'leaf', 'birch'] as const, 'coat')], 'cloth-b': palette[pick(['clay', 'bone', 'birch', 'rose'] as const, 'under')],
    skin: pick(palette.skin, 'skin'), hair: pick(child ? palette.hair.slice(0, 4) : palette.hair, 'hair'), owner: 'saffron', mark: 'bone',
  };
}
/** The leader wears saffron and is seen from behind. Everybody has their back. */
const YOU: Partial<Looks> = { head: 'back', dress: 'long', 'cloth-a': palette.saffron, 'cloth-b': palette.clay };
/** Wool that was dyed at home: the same hue, a step greyer and darker. */
const quiet = (hex: string): string => shade(fade(hex, palette.grey, 26), -10);

/** Poses in which a hand is on something. */
const HOLDS: ReadonlySet<string> = new Set(['gives', 'lays', 'holds', 'carries', 'counts', 'kneels', 'digs', 'raises', 'points', 'begs']);

/** The stitches of a picture without its scrap, for whoever wants to paint it elsewhere. */
export function scene(p: Picture, plan: Plan = large, dress: PictureHow['dress'] = undefined): Stitch[] {
  const key = `${p.at} ${p.shows}`, m: Motif = motifs.get(`hem.${p.shows}`) ?? compositions[p.shows] ?? row(p.cast.length);
  const at = { ...plan.scene, yarn: plan.yarn, loose: p.loose }, put = place(at), grown = ((m.anchors['person']?.[0] ?? 620) / 1000) * plan.scene.size;
  // One bright garment says who matters: the leader, or else the first of them.
  const first = p.cast.includes('p:you') ? 'p:you' : p.cast[0];
  const looks = (id: string, child: boolean): Looks => {
    const l: Looks = { ...guessed(id, child), ...(id === 'p:you' ? YOU : dress?.(id as Picture['cast'][number])) };
    return id === first ? l : { ...l, 'cloth-a': quiet(l['cloth-a']!), 'cloth-b': quiet(l['cloth-b']!) };
  };
  // What is only basted has no dark edge to stand out by, so its outline is pale.
  const drawn = (l: Looks): Looks => (p.loose ? ({ ...l, ink: shade(palette.birch, -45) } as Looks) : l);
  const all = sew(m, at, drawn(guessed('ground')), key);
  for (const [name, point] of Object.entries(m.anchors)) {
    const [who, what, ...how] = name.split('.') as [string, ...string[]], [kind, n] = who.split('-') as [string, string?], more = { yarn: plan.yarn, loose: p.loose, ...(how.includes('left') && { mirrored: true }) };
    if (!what || !n) continue;
    const i = Number(n) - 1;
    let foot = put(point);
    if (kind === 'put') {
      const twin = motifs.get(`thing.${what}-b`), thing = twin && hash(`${key} ${name} which`) % 2 ? twin : motif(`thing.${what}`), size = (grown * (thing.anchors['size']?.[0] ?? 500)) / 1000 / tall(thing), [fx, fy] = place({ x: 0, y: 0, size, ...more })(thing.anchors['foot']!);
      all.push(...sew(thing, { x: foot[0] - fx, y: foot[1] - fy, size, ...more }, drawn(guessed(p.cast[0] ?? 'ground')), `${key} ${name}`));
      continue;
    }
    const id = kind === 'cast' ? p.cast[i] : `${key} ${name}`;
    if (!id) continue;
    // The old woman makes those she likes a tenth larger, and those she does not a fifth smaller.
    const size = grown * (kind === 'cast' ? (p.sizes[i] ?? 10) / 10 : 0.96) * (what === 'rides' ? 1.3 : 1) * (how.includes('small') ? 0.66 : 1), l = drawn(looks(id, how.includes('small')));
    // Whoever holds something keeps their hand on it, however tall they are. Then they stand a little further off or a little nearer.
    if (kind === 'cast' && size !== grown && HOLDS.has(what) && !how.includes('small')) { const b = motif(`body.${what}`), up = ((b.anchors['foot']![1] - (b.anchors['hand'] ?? b.anchors['foot']!)[1]) / 900) * (grown - size), side = (((b.anchors['hand'] ?? b.anchors['foot']!)[0] - b.anchors['foot']![0]) / 900) * (grown - size) * (how.includes('left') ? -1 : 1); foot = [foot[0] + side, foot[1] - up]; }
    all.push(...figure(what, foot, size, what === 'lies' ? { ...l, head: 'asleep' } : kind === 'cast' ? l : { ...l, 'cloth-a': shade(palette[(['clay', 'birch', 'bone'] as const)[hash(id) % 3]!], -30) }, `${key} ${name}`, more));
  }
  return all;
}
/** How much of its box a thing fills from its highest point to its foot. */
function tall(m: Motif): number {
  const ys = m.strokes.flatMap((s) => heights(s.path));
  return Math.max(0.1, (Math.max(...ys) - Math.min(...ys)) / 1000);
}
const known = new Map<string, number[]>();
function heights(path: string): number[] {
  let ys = known.get(path);
  if (!ys) known.set(path, (ys = sew({ id: 'x', strokes: [{ path, stitch: 'stem', thread: 'ink', angle: -1 }], anchors: {} }, { x: 500, y: 500, size: 1000, yarn: 20 }, {}, 'x').flatMap((s) => [s.y1, s.y2])));
  return ys;
}
/** Nobody has thought of a picture for it: those who were there stand side by side and look at one another. */
function row(n: number): Motif {
  const many = Math.max(1, Math.min(5, n)), wide = many === 1 ? 0 : Math.min(300, 740 / (many - 1));
  return { id: 'hem.row', strokes: [], anchors: Object.fromEntries(Array.from({ length: many }, (_, i) => [`cast-${i + 1}.stands${i >= many / 2 && many > 1 ? '.left' : ''}`, [Math.round(500 + (i - (many - 1) / 2) * wide), 900]])) };
}

/** Where the child found room: at the right, and clear of the words. */
function beside({ margin, yarn, scrap }: Plan, words: readonly Stitch[]): (Plan['margin'] & { yarn: number }) | null {
  const right = scrap[2], free = (x: number, y: number, r: number) => words.every((s) => Math.max(s.x1, s.x2) < x - r - 4 || s.y1 < y - r || s.y1 > y + r);
  for (const size of [margin.size, 50, 40, 32]) for (const y of words.length > 0 ? [margin.y, 440, 430, 420, 410, 392, 450, 460, 470] : [margin.y]) if (free(right - size / 2, y, size / 2)) return { x: right - size / 2, y, size, yarn: (yarn * 1.15 * size) / margin.size };
  return null;
}
/** What the child has sewn beside it, with thread that is too thick and a hand that is not yet steady. */
function childish(what: string, at: Plan['margin'] & { yarn: number }, key: string): Stitch[] {
  const m = motifs.get(`margin.${what.trim().toLowerCase().replace(/\s+/g, '-')}`);
  if (!m) return [];
  const h = hand(`child ${key}`), off = () => about(h, 0.6 * at.yarn);
  // It lies on the dark cloth of the hem, so she has taken paler wool than the thing itself has.
  const pale = { oak: 'clay', grey: 'birch', ink: shade(palette.clay, -60) } as Roles;
  return sew(m, { ...at, turn: about(h, 9) }, pale, `child ${key}`).map((s) => ({ ...s, x1: s.x1 + off(), y1: s.y1 + off(), x2: s.x2 + off(), y2: s.y2 + off() }));
}

// ------------------------------------------------------------------ words

/** At most four lines. They begin 18 letters wide and grow only as far as they must, so that the letters stay large: 90 letters fit into lines of 24 or so. A word is never cut, but a line may end on the hyphen that a word has. */
export function lines(text: string, most = 18, many = 4): string[] {
  const parts = text.trim().toUpperCase().split(/\s+/).flatMap((w) => w.split(/(?<=[A-Z0-9]-)(?=[A-Z0-9])/).map((p, i) => ({ text: p, joined: i > 0 })));
  for (let wide = most; ; wide++) {
    const done: string[] = [''];
    for (const p of parts) {
      const last = done[done.length - 1]!, next = last === '' ? p.text : `${last}${p.joined ? '' : ' '}${p.text}`;
      if (next.length <= wide || last === '') done[done.length - 1] = next; else done.push(p.text);
    }
    if (done.length <= many) return done;
  }
}
const SIGNS: Record<string, string> = { '.': 'stop', ',': 'comma', "'": 'apostrophe', '’': 'apostrophe', '-': 'hyphen', '?': 'question', '&': 'and' };
const letter = (c: string): Motif | undefined => motifs.get(`letter.${SIGNS[c] ?? c.toLowerCase()}`);
/** One line of stitched capitals `high` px high. `at` is the left end of the line they stand on. Whatever has no letter of its own is left out. */
export function letters(text: string, at: Point, high: number, thread: string, key = text, gap = 0.1): Stitch[] {
  const size = high / 0.7, all: Stitch[] = [];
  let x = at[0];
  [...text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()].forEach((c, i) => {
    const m = letter(c), h = hand(`${key} ${i}`);
    if (!m) { if (c === ' ') x += high * (0.32 + gap); return; }
    all.push(...sew(m, { x: x + size / 2, y: at[1] - 0.35 * size + about(h, high * 0.02), size, yarn: high / 26, turn: about(h, 1.4) }, { mark: thread }, `${key} ${i}`));
    x += (m.anchors['next']![0] / 1000) * size + high * gap;
  });
  return all;
}
export const width = (text: string, high: number, gap = 0.1): number => [...text].reduce((w, c) => w + (c === ' ' ? high * (0.32 + gap) : ((letter(c)?.anchors['next']?.[0] ?? 0) / 700) * high + high * gap), 0);
function caption(text: string, [x, y]: Point, room: number, thread: string): Stitch[] {
  const all = lines(text), high = Math.min(22, ...all.map((l) => (22 * room) / Math.max(1, width(l, 22))));
  return all.flatMap((l, i) => letters(l, [x, y + i * 33], high, thread, `caption ${l}`));
}
/** Somebody has taken the words out again. The holes stay, and nobody can read them. */
function unpicked(g: Canvas2D, [x, y]: Point, ground: string, key: string): void {
  const h = hand(`gone ${key}`), any = (n: number): string => Array.from({ length: n }, () => 'NEAHROTSIMDL'[Math.floor(h() * 12)]!).join('');
  const all = Array.from({ length: h() < 0.5 ? 2 : 3 }, (_, i) => letters([any(3 + Math.floor(h() * 3)), any(4 + Math.floor(h() * 4)), any(2 + Math.floor(h() * 3))].join(' '), [x, y + i * 33], 20, 'bone', `gone ${i}`)).flat();
  punch(g, all.filter(() => h() < 0.62).map((s): Point => [s.x1 + about(h, 1.5), s.y1 + about(h, 1.5)]), ground);
}

// ------------------------------------------------------------------ the cloth of the hem

/** Bare cloth, for the hem or behind an opened picture. */
export function drawCloth(canvas: HTMLCanvasElement, size: { w: number; h: number }, ground: string, ratio?: number): void {
  // What the page has hidden has no size.
  if (size.w < 1 || size.h < 1) return;
  const g = sized(canvas, size, ratio), k = g.getTransform().a, dye = dyeOf(ground);
  lie(g, weave(g, dye, k), dye, { left: 0, top: 0, right: size.w, bottom: size.h }, k);
}
/** The long strip for the pictures: turned under and hemmed along the foot, a running thread along the top. `next` is the middle and the width of the picture that comes next: its place is basted already, and the needle waits there. */
export function drawHem(canvas: HTMLCanvasElement, size: { w: number; h: number }, ground: string, how: { next?: { x: number; px: number }; ratio?: number; key?: string } = {}): void {
  // What the page has hidden has no size.
  if (size.w < 1 || size.h < 1) return;
  drawCloth(canvas, size, ground, how.ratio);
  const g = canvas.getContext('2d')!, dye = dyeOf(ground), roll = hand(`hem ${how.key ?? ''}`), low = size.h - 11, run = (y: number, long: number, gap: number, w: number, thread: string): Stitch[] => {
    const done: Stitch[] = [];
    for (let x = -roll() * long; x < size.w; x += long + gap + about(roll, 1.2)) done.push({ x1: x, y1: y + about(roll, 0.7), x2: x + long + about(roll, 1), y2: y + about(roll, 0.7), w, thread });
    return done;
  };
  felt(g, [[0, low], [size.w, low], [size.w, size.h], [0, size.h]], shade(dye, 10));
  felt(g, [[0, low], [size.w, low], [size.w, low + 1.4], [0, low + 1.4]], shade(dye, -46));
  draw(g, [...run(low + 5, 7, 7, 1.7, fade(palette.clay, dye, 25)), ...run(5, 11, 9, 1.7, fade(palette.clay, dye, 45))]);
  if (!how.next) return;
  const { x, px } = how.next, plan = planOf(px), k = px / plan.unit, [l, t, r, b] = plan.scrap, at = (px0: number, py: number): Point => [x - px / 2 + px0 * k, (size.h - 8 - pictureSize(px).h) / 2 + py * k];
  draw(g, [...basting([at(l, t), at(r, t), at(r, b), at(l, b), at(l, t)], fade(palette.bone, dye, 35), 'next'), ...sew(motif('map.needle'), { x: at((l + r) / 2, 0)[0], y: at(0, (t + b) / 2)[1], size: px * 0.3, yarn: 0.8 }, {}, 'next needle')]);
}
/** Where an older copy of the reign was opened: a seam, 26 px wide, that somebody has unpicked. The cloth under it has not faded, and one end of the thread still hangs there. */
export function drawSeam(canvas: HTMLCanvasElement, h: number, how: { ground?: string; ratio?: number; key?: string } = {}): void {
  // What the page has hidden has no size.
  if (h < 1) return;
  const g = sized(canvas, { w: 26, h }, how.ratio), dye = dyeOf(how.ground ?? 'ox-red'), roll = hand(`seam ${how.key ?? h}`), holes: Point[] = [], line: Point[] = [];
  for (let y = 0; y <= h; y += 6) line.push([13 + Math.sin(y / 31) * 1.2 + about(roll, 0.4), y]);
  felt(g, [...line.map(([x, y]): Point => [x - 4, y]), ...[...line].reverse().map(([x, y]): Point => [x + 4, y])], shade(dye, 13));
  for (const [x, y] of line) holes.push([x - 3.4 + about(roll, 0.4), y + about(roll, 0.8)], [x + 3.4 + about(roll, 0.4), y + 2 + about(roll, 0.8)]);
  punch(g, holes, dye);
  const from = Math.round(line.length * (0.3 + roll() * 0.3)), [x, y] = line[from]!, end: Point[] = [];
  for (let i = 0; i < 15; i++) end.push([x + 3 + Math.sin(i / 2.2) * (1 + i * 0.35), y + i * 2.2]);
  cord(g, end, 1.6, palette.bone);
}
