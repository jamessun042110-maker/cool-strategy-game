/** The bare country: a river from the hills to the coast, a ridge with three passes, 48 spots and 95 links between them. */
import type { Dice, Int } from '@holds/contracts';

export const WIDE = 1100, HIGH = 900;
export type Where = 'river' | 'mouth' | 'coast' | 'pass' | 'hill' | 'land';
export interface Spot { x: Int; y: Int; where: Where }
export interface Link { a: Int; b: Int; units: Int; kind: 'river' | 'coast' | 'pass' | 'land' }
export interface Ground { spots: Spot[]; links: Link[] }

export type Roll = (low: Int, high: Int, ...key: (string | Int)[]) => Int;
export const rollWith = (dice: Dice, ...first: string[]): Roll => (low, high, ...key) => dice.int(low, high, ...first, ...key.map(String));

/** The eight places on the river and the harbour at its mouth come first, from the hills down. */
const RIVER = 8, HARBOURS = 5, PASSES = 3, HILLS = 7, LAND = 25;
const APART = 60, LINKS = 95, MOST = 6;

const span = (n: Int): Int[] => Array.from({ length: n }, (_, i) => i);
export const units = (a: { x: Int; y: Int }, b: { x: Int; y: Int }): Int => Math.round(Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)));

/** The height of a line that has one point for every fifth of the width. */
function heightAt(line: readonly Int[], x: Int): Int {
  const step = WIDE / (line.length - 1), i = Math.min(line.length - 2, Math.max(0, Math.floor(x / step)));
  return Math.round(line[i]! + ((line[i + 1]! - line[i]!) * (x - i * step)) / step);
}

interface Bones { ridge: Int[]; coast: Int[]; river: { x: Int; y: Int }[] }
function bones(roll: Roll): Bones {
  const ridge = span(6).map((i) => roll(200, 260, 'ridge', i));
  const coast = span(6).map((i) => roll(835, 870, 'coast', i));
  let x = roll(380, 720, 'source'), lean = roll(-30, 30, 'lean');
  let y = heightAt(ridge, x) + 40;
  const river = [{ x, y }];
  for (let i = 0; y < heightAt(coast, x); i++) {
    lean = Math.max(-45, Math.min(45, lean + roll(-30, 30, 'bend', i)));
    if (x + lean < 260 || x + lean > 840) lean = -lean;
    x += lean;
    y = Math.min(y + 60, heightAt(coast, x));
    river.push({ x, y });
  }
  return { ridge, coast, river };
}
/** Where the river is at this height. Null above its source. */
function riverAt(b: Bones, y: Int): Int | null {
  for (let i = 1; i < b.river.length; i++) {
    const from = b.river[i - 1]!, to = b.river[i]!;
    if (y >= from.y && y <= to.y) return to.y === from.y ? to.x : Math.round(from.x + ((to.x - from.x) * (y - from.y)) / (to.y - from.y));
  }
  return null;
}

function spots(b: Bones, roll: Roll): Spot[] | null {
  const got: Spot[] = [];
  const far = (p: { x: Int; y: Int }): Int => got.reduce((least, q) => Math.min(least, units(p, q)), 9999);
  /** The best of a few tries keeps places from huddling, and few enough tries keep the country uneven. */
  const drop = (where: Where, tries: Int, key: string, one: (t: Int) => { x: Int; y: Int } | null): boolean => {
    let best: Spot | null = null, room = APART - 1, seen = 0;
    for (let t = 0; t < 80 && seen < tries; t++) {
      const p = one(t);
      if (!p || far(p) < APART) continue;
      seen++;
      if (far(p) > room) { best = { ...p, where }; room = far(p); }
    }
    if (best) got.push(best);
    return best !== null;
  };

  const legs = b.river.slice(1).map((p, i) => units(b.river[i]!, p));
  const long = legs.reduce((sum, l) => sum + l, 0);
  for (const i of span(RIVER)) {
    let left = Math.floor((long * (2 * i + 1)) / (2 * RIVER + 1)) + roll(-9, 9, 'river', i), leg = 0;
    while (left > legs[leg]!) left -= legs[leg++]!;
    const from = b.river[leg]!, to = b.river[leg + 1]!;
    const p: Spot = { x: Math.round(from.x + ((to.x - from.x) * left) / legs[leg]!), y: Math.round(from.y + ((to.y - from.y) * left) / legs[leg]!), where: 'river' };
    if (far(p) < APART) return null;
    got.push(p);
  }
  const mouth = b.river[b.river.length - 1]!;
  if (far(mouth) < APART) return null;
  got.push({ ...mouth, where: 'mouth' });

  for (const i of span(HARBOURS - 1)) {
    if (!drop('coast', 5, 'harbour', (t) => { const x = roll(40, WIDE - 40, 'harbour', i, t); return { x, y: heightAt(b.coast, x) }; })) return null;
  }
  for (const i of span(PASSES)) {
    const third = Math.floor(WIDE / PASSES);
    if (!drop('pass', 1, 'pass', (t) => { const x = roll(i * third + 60, (i + 1) * third - 60, 'pass', i, t); return { x, y: heightAt(b.ridge, x) }; })) return null;
  }
  for (const i of span(HILLS)) {
    if (!drop('hill', 5, 'hill', (t) => {
      const x = roll(40, WIDE - 40, 'hill-x', i, t);
      return { x, y: roll(35, heightAt(b.ridge, x) - 50, 'hill-y', i, t) };
    })) return null;
  }
  for (const i of span(LAND)) {
    if (!drop('land', 4, 'land', (t) => {
      const x = roll(35, WIDE - 35, 'land-x', i, t), y = roll(heightAt(b.ridge, x) + 50, heightAt(b.coast, x) - 45, 'land-y', i, t);
      const river = riverAt(b, y);
      return river !== null && Math.abs(river - x) < 45 ? null : { x, y };
    })) return null;
  }
  return got;
}

/** Only a pass leads over the ridge, and only from a place on the river does one cross it. A link that would cut a corner of either is none. */
function mayJoin(b: Bones, p: Spot, q: Spot): boolean {
  if (p.where === 'pass' && q.where === 'pass') return false;
  const wet = (s: Spot): boolean => s.where === 'river' || s.where === 'mouth';
  if (wet(p) && wet(q)) return false;
  let hills: boolean | null = null, bank: boolean | null = null;
  for (const t of span(9)) {
    if ((t === 0 && p.where === 'pass') || (t === 8 && q.where === 'pass')) continue;
    const x = Math.round((p.x * (8 - t) + q.x * t) / 8), y = Math.round((p.y * (8 - t) + q.y * t) / 8);
    const up = y < heightAt(b.ridge, x);
    if (hills !== null && hills !== up) return false;
    hills = up;
    const river = riverAt(b, y);
    if (river === null || (t === 0 && wet(p)) || (t === 8 && wet(q))) continue;
    if (bank !== null && bank !== river < x) return false;
    bank = river < x;
  }
  return true;
}
const side = (p: Spot, q: Spot, r: Spot): Int => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));

function links(b: Bones, all: Spot[]): Link[] | null {
  const got: Link[] = [], degree = all.map(() => 0);
  const cross = (a: Int, c: Int): boolean => got.some((l) => l.a !== a && l.a !== c && l.b !== a && l.b !== c
    && side(all[a]!, all[c]!, all[l.a]!) !== side(all[a]!, all[c]!, all[l.b]!) && side(all[l.a]!, all[l.b]!, all[a]!) !== side(all[l.a]!, all[l.b]!, all[c]!));
  const join = (a: Int, c: Int, kind: Link['kind']): void => {
    got.push({ a, b: c, units: units(all[a]!, all[c]!), kind });
    degree[a]!++;
    degree[c]!++;
  };
  for (const i of span(RIVER)) join(i, i + 1, 'river');
  const shore = all.map((_, i) => i).filter((i) => all[i]!.where === 'coast' || all[i]!.where === 'mouth').sort((i, j) => all[i]!.x - all[j]!.x);
  for (let i = 1; i < shore.length; i++) join(shore[i - 1]!, shore[i]!, 'coast');

  const wished: { a: Int; c: Int; long: Int; open: boolean }[] = [];
  for (const a of span(all.length)) for (let c = a + 1; c < all.length; c++) {
    const p = all[a]!, q = all[c]!;
    if (!mayJoin(b, p, q) || got.some((l) => l.a === a && l.b === c)) continue;
    const long = units(p, q);
    if (long > 330) continue;
    // Open: nobody lives in the circle that has this link as its width.
    const open = !all.some((r, i) => i !== a && i !== c && (r.x - p.x) * (r.x - q.x) + (r.y - p.y) * (r.y - q.y) < 0);
    wished.push({ a, c, long, open });
  }
  wished.sort((u, v) => Number(v.open) - Number(u.open) || u.long - v.long || u.a - v.a || u.c - v.c);
  for (const w of wished) {
    if (got.length >= LINKS) break;
    if (degree[w.a]! >= MOST || degree[w.c]! >= MOST || cross(w.a, w.c)) continue;
    join(w.a, w.c, all[w.a]!.where === 'pass' || all[w.c]!.where === 'pass' ? 'pass' : 'land');
  }
  return got.length === LINKS ? got : null;
}

/** Null if this throw leaves no room for a place or a link. The maker then throws again. */
export function ground(roll: Roll): Ground | null {
  const b = bones(roll), all = spots(b, roll), joined = all && links(b, all);
  return joined ? { spots: all, links: joined } : null;
}
