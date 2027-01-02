/** The places a talk can happen in. Which one it is follows from where you are, what hour it is and who is there. Nothing stands in a picture that is not so. */
import type { View } from '@holds/contracts';
import { fade, palette, shade, type Point } from '@holds/cloth';
import { partOfDay } from '../game/time.ts';
import type { Brush, Ground } from './paint.ts';

type Hour = 'night' | 'dawn' | 'day' | 'dusk';
export interface Scenery {
  /** Nobody is in it yet. */
  empty?: true;
  ground: Ground;
  paint(b: Brush): void;
  /** Where the words beside a thing stand, and how wide they may be. */
  marks?: Record<string, readonly [x: number, y: number, wide: number]>;
  /** Firelight: where it falls, in parts of a hundred. Only the lamp's own style sheet draws light. */
  glow?: readonly (readonly [x: number, y: number, size: number])[];
}
export const hourOf = (v: View): Hour => { const m = ((v.now % 1440) + 1440) % 1440; return m >= 300 && m < 480 ? 'dawn' : ({ morning: 'day', midday: 'day', afternoon: 'day', evening: 'dusk', night: 'night', late: 'night' } as const)[partOfDay(v.now)]; };

const DAWN = [palette.saffron, palette.saffron, palette.rose, palette.rose, palette.mallow, palette.mallow, palette.mallow, palette.mallow];
const DUSK = [palette.rose, palette.rose, palette.mallow, palette.mallow, palette.mallow];
/** The line of the land, which is the same hills at every hour. */
function land(b: Brush, hour: Hour, y = 150): void {
  if (hour === 'night') b.stars(34, y - 10);
  if (hour === 'dawn') b.sky(y + 4, DAWN, 'dawn');
  if (hour === 'dusk') b.sky(y + 2, DUSK, 'dusk');
  const far = hour === 'day' ? shade(palette.willow, -70) : hour === 'night' ? fade(palette.sky, b.base, 62) : shade(palette.sky, -60);
  b.hills(y, far, 'far', 1.1);
  b.hills(y + 34, fade(far, b.base, 22), 'nearer', 0.5);
}
/** A few tents in a half ring, as a camp is pitched. All doors look south, towards us. */
const RING: readonly (readonly [x: number, y: number, s: number])[] = [[96, 246, 0.95], [214, 212, 0.66], [318, 200, 0.58], [446, 206, 0.62], [566, 222, 0.78], [676, 250, 0.95]];
function camp(b: Brush, hour: Hour, tents = RING): void {
  land(b, hour, 128);
  tents.forEach(([x, y, s], i) => b.tent(x, y, s, `tent${i}`, hour === 'night' ? fade(palette.bone, b.base, 30) : i % 3 === 1 ? palette.birch : palette.bone));
  tents.slice(1, 4).forEach(([x, y, s], i) => b.smoke(x + 2, y - 74 * s, `smoke${i}`, 50));
}
const GROUND: Record<Hour, Ground> = { night: 'plum', dawn: 'woad', day: 'alder', dusk: 'ox-red' };

/** The inside of your tent: the lattice, the poles that run up to the ring, a chest and a rack on either side, and the fire in the middle. */
function inside(b: Brush): void {
  const wood = shade(palette.clay, -30), dim = fade(palette.clay, b.base, 45), wall = 246, top = 96;
  for (let i = 0; i < 17; i++) { const x = -20 + i * 50, up = 380 + (x - 380) * 0.2; b.line([[x, top + 66 + Math.abs(x - 380) * 0.05], [up, -6]], 3, i % 2 ? wood : dim, `pole${i}`); }
  for (let i = 0; i < 30; i++) { const x = -60 + i * 31; b.line([[x, wall], [x + 62, 168]], 2.2, dim, `a${i}`); b.line([[x + 62, wall], [x, 168]], 2.2, dim, `b${i}`); }
  b.line([[-10, 166], [770, 166]], 5, palette['ox-red'], 'band'); b.line([[-10, 176], [770, 176]], 3, palette.saffron, 'band2');
  b.line([[-10, wall + 2], [770, wall + 2]], 3, wood, 'foot');
  // Felt on the ground, with a border of its own.
  b.fill([[-10, 268], [770, 268], [790, 400], [-30, 400]], 0, fade(palette['ox-red'], b.base, 34), 'felt', 1.6);
  for (let i = 0; i < 13; i++) { const x = i * 64 - 10; b.line([[x, 300], [x + 16, 284], [x + 32, 300], [x + 16, 316], [x, 300]], 2.4, fade(palette.bone, b.base, 24), `horn${i}`); }
  const chest = (x: number, hex: string, key: string): void => { b.under([[x, 236], [x + 92, 236], [x + 92, 288], [x, 288]]); b.fill([[x, 236], [x + 92, 236], [x + 92, 288], [x, 288]], 0, hex, key, 0.9); b.line([[x, 236], [x + 92, 236], [x + 92, 288], [x, 288], [x, 236]], 2, palette.saffron, `${key}rim`); b.line([[x + 46, 238], [x + 46, 286]], 2, palette.saffron, `${key}mid`); };
  chest(86, palette['ox-red'], 'chest'); chest(576, palette['deep-woad'], 'chest2');
  b.put('thing.bow', [214, 268], 84, { owner: palette.clay }, 'bow'); b.put('thing.jug', [540, 284], 52, { owner: palette.clay, 'cloth-a': palette.birch }, 'jug');
  b.fire(380, 330, 1.5, 'hearth'); b.smoke(384, 282, 'hearth smoke', 250);
}

const hearth = (b: Brush, x: number, y: number, s: number, burns: boolean, key: string): void => {
  const wall = `M${x - 40 * s} ${y}L${x - 36 * s} ${y - 24 * s}Q${x} ${y - 32 * s} ${x + 36 * s} ${y - 24 * s}L${x + 40 * s} ${y}Q${x} ${y + 8 * s} ${x - 40 * s} ${y}Z`;
  b.under(wall); b.fill(wall, 2, shade(palette.grey, 20), `${key}wall`, s);
  for (const k of [-24, -8, 9, 25]) b.line([[x + k * s, y - 25 * s], [x + (k + 3) * s, y + 1]], 1.7, palette.soot, `${key}j${k}`);
  b.fill(`M${x - 26 * s} ${y - 26 * s}Q${x} ${y - 37 * s} ${x + 26 * s} ${y - 26 * s}Q${x} ${y - 20 * s} ${x - 26 * s} ${y - 26 * s}Z`, 0, burns ? palette['ox-red'] : palette.soot, `${key}bed`, 0.8);
  if (burns) { b.fire(x, y - 27 * s, 1.35 * s, key); b.smoke(x + 4, y - 76 * s, `${key}s`, 78); }
  else for (let k = 0; k < 6; k++) b.line([[x + (-18 + k * 7) * s, y - 28 * s], [x + (-13 + k * 7) * s, y - 31 * s]], 2, fade(palette.birch, palette.soot, 45), `${key}ash${k}`);
};

const smiths: Scenery = {
  ground: 'alder', glow: [[38, 40, 30], [58, 38, 30]],
  marks: { coal: [112, 318, 120], master: [336, 322, 120], out: [586, 300, 116], newcomer: [370, 404, 96], arrows: [468, 556, 160] },
  paint(b) {
    land(b, 'day', 100);
    b.tent(176, 196, 1.05, 'ta'); b.tent(410, 156, 0.72, 'tb', palette.birch); b.tent(316, 148, 0.5, 'tc'); b.tent(566, 160, 0.66, 'td');
    hearth(b, 316, 274, 1, true, 'h1'); hearth(b, 474, 262, 1, true, 'h2'); hearth(b, 614, 282, 1, false, 'h3');
    const coal = 'M138 306Q146 284 164 282Q184 284 192 306Q164 314 138 306Z';
    b.line([[100, 300], [140, 312], [200, 312], [230, 298]], 1.6, fade(palette.soot, palette.grey, 35), 'mark'); b.under(coal); b.fill(coal, 30, shade(palette.soot, 6), 'coal', 1.1);
    for (let k = 0; k < 9; k++) b.line([[146 + k * 5, 302 - (k % 3) * 6], [152 + k * 5, 299 - (k % 3) * 6]], 1.6, palette.grey, `bit${k}`);
    b.man('holds', [384, 318], 150, { head: 'short', dress: 'short', skin: palette.skin[3]!, hair: palette.hair[0]!, 'cloth-a': palette.verdigris, 'cloth-b': palette.clay, owner: palette.clay }, 'son', true);
    const block = 'M550 470L594 470L598 510L546 510Z', anvil = 'M532 452Q550 460 554 452L554 444L604 444L604 455Q590 458 588 472L558 472Q556 462 532 452Z', iron = shade(palette.sky, -70);
    b.under(block); b.fill(block, 88, shade(palette.clay, -60), 'block', 1); b.under(anvil); b.fill(anvil, 0, iron, 'anvil', 0.85);
    b.line([[558, 440], [592, 440]], 4, palette.saffron, 'hot'); b.line([[558, 438], [586, 438]], 1.6, palette.cream, 'hot2');
    b.man('raises', [508, 520], 205, { head: 'band', dress: 'riders', skin: palette.skin[2]!, hair: palette.hair[0]!, 'cloth-a': palette.shell, 'cloth-b': palette['deep-woad'], owner: palette.clay }, 'newcomer');
    b.line([[554, 332], [560, 286]], 4.5, shade(palette.clay, -20), 'shaft');
    const head = 'M542 272L580 277L578 295L540 290Z', box = 'M466 600L646 600L640 632L472 632Z', hollow = 'M474 578L638 578L646 600L466 600Z';
    b.under(head); b.fill(head, 8, iron, 'hammer', 0.8);
    b.under(hollow); b.fill(hollow, 0, shade(palette.soot, 8), 'in', 1); b.fill(box, 1, shade(palette.clay, -25), 'box', 1.1); b.line([[466, 600], [646, 600]], 2.4, palette.clay, 'rim');
    ([[520, 591, 20], [542, 588, -25], [561, 592, 60], [586, 589, 5]] as const).forEach(([x, y, a], i) => {
      const r = (a * Math.PI) / 180, R = (u: number, w: number) => `${(x + u * Math.cos(r) - w * Math.sin(r)).toFixed(1)} ${(y + u * Math.sin(r) + w * Math.cos(r)).toFixed(1)}`;
      b.fill(`M${R(-9, -1.5)}L${R(-2, -1.5)}L${R(0, -5)}L${R(12, 0)}L${R(0, 5)}L${R(-2, 1.5)}L${R(-9, 1.5)}Z`, a, palette.birch, `arrow${i}`, 0.6);
    });
  },
};

/** Riders who came armed and wait across the water. `n` of them, and the nearest are the largest. */
const facing = (hour: Hour, n: number): Scenery => ({
  ground: GROUND[hour] === 'alder' ? 'woad' : GROUND[hour],
  paint(b) {
    land(b, hour, 150);
    b.water(196, 5, 'river');
    const back = Math.min(11, Math.ceil(n * 0.42)), mid = Math.min(9, Math.ceil(n * 0.34)), near = Math.min(7, Math.max(1, n - back - mid));
    b.riders([{ n: back, y: 262, size: 84, x: 30, step: 70, quiet: 42 }, { n: mid, y: 322, size: 112, x: 40, step: 90, quiet: 24 }, { n: near, y: 400, size: 142, x: 70, step: 120, quiet: 8 }]);
    for (const [x, y] of [[600, 178], [552, 172]] as Point[]) b.fire(x, y, 0.5, `fire${x}`);
  },
});
const plainCamp = (hour: Hour): Scenery => ({ ground: GROUND[hour], ...(hour === 'night' || hour === 'dusk' ? { glow: [[50, 52, 44]] as const } : {}), paint(b) { camp(b, hour); b.fire(380, 336, 1.2, 'fire'); b.crowd(3, 330, 104, 236, 62, ['sits', 'stands', 'holds'], 18, 'by'); b.crowd(2, 334, 104, 480, 76, ['stands', 'carries'], 18, 'to'); } });
/** The chief's own camp, and the man who is tied to the wheel of a cart there. */
const tied = (hour: Hour): Scenery => ({
  ground: GROUND[hour], glow: [[60, 54, 46]],
  paint(b) { camp(b, hour, [[130, 236, 0.95], [286, 206, 0.64], [520, 210, 0.66], [668, 240, 0.95]]); b.cart(196, 372, 170, 'cart'); b.man('kneels', [252, 372], 128, { head: 'short', skin: palette.skin[3]!, hair: palette.hair[0]!, 'cloth-a': fade(palette.clay, b.base, 10), 'cloth-b': palette.grey, owner: palette.clay }, 'tied'); b.line([[214, 318], [232, 330], [246, 326]], 3, palette.birch, 'rope'); b.fire(470, 352, 1.3, 'fire'); b.crowd(4, 356, 124, 540, 66, ['spear', 'stands', 'spear', 'holds'], 10, 'guard'); },
});
/** People with everything they own on carts, outside, in the snow. */
const snow = (hour: Hour): Scenery => ({
  ground: hour === 'day' ? 'woad' : GROUND[hour],
  paint(b) { land(b, hour, 132); b.snow(190, 430, 120); b.cart(120, 268, 120, 'c1'); b.cart(600, 262, 120, 'c2', true); b.crowd(8, 276, 88, 190, 48, ['stands', 'carries', 'weeps', 'stands', 'holds', 'kneels'], 34, 'far'); b.cart(650, 380, 168, 'c3', true); b.crowd(6, 372, 132, 70, 92, ['stands', 'carries', 'holds', 'stands', 'weeps', 'walks'], 12, 'near'); b.snow(300, 470, 60); },
});
const open = (hour: Hour): Scenery => ({ empty: true, ground: GROUND[hour], paint(b) { land(b, hour, 176); b.water(240, 4, 'river'); b.put('map.tree', [120, 232], 52, {}, 'tree'); b.put('map.fir', [640, 226], 56, {}, 'fir'); b.put('map.fir', [676, 234], 46, {}, 'fir2'); } });

/** Spots of a camp end in what they are: "l:avarga/tent", "l:avarga/smiths". */
export function sceneryOf(v: View): Scenery {
  const at = typeof v.at === 'string' ? v.at : '', spot = at.split('/')[1] ?? '', hour = hourOf(v);
  const scene = v.scene, theirs = scene.kind === 'meeting' ? (scene.behind ?? []).filter((b) => b.of !== v.me.id).reduce((n, b) => n + (b.men?.value ?? 0), 0) : 0;
  if (theirs >= 8) return facing(hour, theirs);
  if (/tent$/.test(spot)) return { ground: 'plum', glow: [[50, 46, 46]], paint: inside };
  if (/smith/.test(spot)) return smiths;
  if (/snow|hill|families|outside/.test(spot)) return snow(hour);
  if (/chief|proud|herder/.test(spot)) return tied(hour);
  if (/ford|river|road/.test(spot) || typeof v.at !== 'string') return open(hour);
  return plainCamp(hour);
}
