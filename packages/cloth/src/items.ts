/**
 * What is sewn on the map, thing by thing. Each thing knows from a short text when it must be sewn anew, so a changed View costs only what changed.
 * The six ways to sew a place are the table in look-sound-words.md, section 5. No thing knows more than the View.
 */
import type { FactId, KnownBand, KnownPlace, KnownPower, Minute, Motif, PlaceId, PowerId, View } from '@holds/contracts';
import { about, hand, hash } from './chance.ts';
import { away, beside, CLOTH, free, inside, lay, wet, type Box, type Lay, type Patch } from './lay.ts';
import { markOf, motif } from './motifs.ts';
import { figure } from './people.ts';
import { far, type Point } from './path.ts';
import { aged, fade, palette, isGround, rulers, shade } from './palette.ts';
import { basting, chain, place, rows, satin, sew, stem, type Roles, type Shape, type Stitch } from './sew.ts';

export type MapView = Pick<View, 'now' | 'at' | 'date' | 'look' | 'places' | 'roads' | 'powers' | 'bands' | 'matters'>;

export interface Sewn {
  /** Flat pieces of cloth under the stitches. */
  felts?: { shape: Shape; colour: string }[];
  stitches: Stitch[];
  /** Where stitches have been and are no more. */
  holes?: Point[];
}
export interface Item {
  id: string;
  /** Sewn anew when this text changes. */
  sig: string;
  /** `land` lies under everything and is kept in tiles. The others lie on it in the order of `z`. */
  layer: 'land' | 'hold';
  z: number;
  box: Box;
  /** Set for the patch of a place. If the ruler changes, the old thread is pulled out before the new one goes in. */
  held?: { place: PlaceId; whose: PowerId | null; as: Sewing; asOf: Minute };
  make(): Sewn;
}

const DAY = 1440;
export const faded = (asOf: Minute, now: Minute): 0 | 25 | 60 => (now - asOf >= 180 * DAY ? 60 : now - asOf >= 30 * DAY ? 25 : 0);
/** Slanted, and the same for a place for ever. Level is kept for a garrison. All lean one way: two that touch and lean apart would flicker. */
export const angleOf = (id: PlaceId): number => [42, 66, 90][hash(`angle ${id}`) % 3]!;
export const homeOf = (id: PlaceId): PlaceId => id.split('/')[0] as PlaceId;

/** The dye of the whole cloth. A name nobody knows is taken for the first. */
export const groundOf = (v: Pick<View, 'look'>): string => palette[isGround(v.look.ground) ? v.look.ground : 'ox-red'];

export function threadOf(power: KnownPower | undefined): string {
  if (!power) return palette.bone;
  return palette[power.thread === 0 ? 'saffron' : rulers[1 + ((power.thread - 1) % (rulers.length - 1))]!];
}

const round = (at: Point, r: number, up = r): Box => ({ left: at[0] - r, top: at[1] - up, right: at[0] + r, bottom: at[1] + r });
const about2 = (line: readonly Point[], by: number): Box => ({
  left: Math.min(...line.map((p) => p[0])) - by, top: Math.min(...line.map((p) => p[1])) - by,
  right: Math.max(...line.map((p) => p[0])) + by, bottom: Math.max(...line.map((p) => p[1])) + by,
});
/** A motif that stands with its foot on a point. */
function stand(m: Motif, foot: Point, size: number, roles: Roles, key: string, more: { yarn?: number; loose?: boolean; mirrored?: boolean } = {}): Stitch[] {
  const [fx, fy] = place({ x: 0, y: 0, size, ...(more.mirrored && { mirrored: true }) })(m.anchors['foot'] ?? [500, 900]);
  return sew(m, { x: foot[0] - fx, y: foot[1] - fy, size, yarn: 0.6, ...more }, roles, key);
}

// ------------------------------------------------------------------ everything a View shows

export function items(v: MapView, l: Lay = lay(v)): Item[] {
  const ground = groundOf(v), powers = new Map(v.powers.map((p) => [p.id, p]));
  const done: Item[] = [selvedge(ground), ...worn(v, l, ground), ...water(l), ...v.places.flatMap((p) => fields(p, l))];
  done.push(...roads(l, v, ground, done.filter((i) => i.id.startsWith('field ')).map((i) => i.box)));
  for (const p of v.places) done.push(...crossing(p, l));
  const taken: Taken[] = done.filter((i) => /^(field|tree|hill) /.test(i.id)).map(({ box: b }) => ({ at: [(b.left + b.right) / 2, (b.top + b.bottom) / 2], room: (b.right - b.left) / 2 }));
  for (const p of v.places) {
    const own = holding(p, l, powers, v, ground, taken);
    done.push(...own);
    for (const { id, box: b } of own) if (id.startsWith('mark ')) taken.push({ at: [(b.left + b.right) / 2, (b.top + b.bottom) / 2], room: 11 });
  }
  for (const b of v.bands) {
    const home = homeOf(b.at.value), patch = l.patches.get(home);
    if (!patch) continue;
    const from = hash(b.id) % 360, wide = 8 + ranks(b).wide * 7, at = open(patch, l, wide, Array.from({ length: 16 }, (_, i) => from + i * 22.5), taken);
    taken.push({ at: [at[0], at[1] - 14], room: wide });
    done.push(band(b, at, powers, v.now));
  }
  if (typeof v.at === 'string' ? l.patches.has(homeOf(v.at)) : true) done.push(me(v, l, taken));
  for (const [about, at] of points(v, l)) done.push(needle(about, at));
  return done;
}

/** At most five matters show, the first to close first (screens.md, section 2). One without a place stands at your seat, round the upper edge like the others. */
export function points(v: MapView, l: Lay): Map<FactId, Point> {
  const own = v.places.filter((p) => p.whose.value === 'w:you').sort((a, b) => (b.households?.value ?? 0) - (a.households?.value ?? 0)), seat = own[0]?.id;
  const count = new Map<PlaceId, number>(), found = new Map<FactId, Point>();
  for (const m of [...v.matters].sort((a, b) => (a.due?.value ?? Infinity) - (b.due?.value ?? Infinity) || 0)) {
    const home = m.at ? homeOf(m.at) : seat, patch = home && l.patches.get(home);
    if (!patch || found.size === 5) continue;
    const i = count.get(home) ?? 0, t = ((-90 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 52) * Math.PI) / 180;
    count.set(home, i + 1);
    found.set(m.about, [patch.at[0] + Math.cos(t) * patch.radius * 1.02, patch.at[1] + Math.sin(t) * patch.radius * 0.92]);
  }
  return found;
}
/** What waits is a needle that still hangs on its thread. */
const needle = (about: FactId, at: Point): Item => ({
  id: `matter ${about}`, sig: `${Math.round(at[0])} ${Math.round(at[1])}`, layer: 'hold', z: 8, box: round(at, 30, 50),
  make: () => ({ stitches: stand(motif('map.needle'), at, 46, {}, `matter ${about}`, { yarn: 0.85 }) }),
});

// ------------------------------------------------------------------ the land

/** The cloth ends in a cord, and the table begins. */
function selvedge(ground: string): Item {
  const { left, top, right, bottom } = CLOTH, line = (by: number): Point[] => [[left + by, top + by], [right - by, top + by], [right - by, bottom - by], [left + by, bottom - by], [left + by, top + by]];
  return {
    id: 'selvedge', sig: ground, layer: 'land', z: -1, box: CLOTH,
    make: () => ({ stitches: [...stem(line(4), 3.4, shade(ground, 45), 'selvedge', 1.7), ...stem(line(8), 2.2, shade(ground, -45), 'selvedge b', 1.7)] }),
  };
}

/**
 * This cloth is older than the reign. Here a few rows are rubbed thin, there somebody has let in a piece whose rows run the other way, and in one corner the red
 * has gone browner. The spots are dealt once for each reign, and only those on bare ground show, so that none is taken for a sign.
 */
function worn(v: MapView, l: Lay, ground: string): Item[] {
  const h = hand(`worn ${v.look.ground} ${v.look.scale} ${v.look.root}`), { left, top, right, bottom } = CLOTH;
  return Array.from({ length: 9 }, (_, i): Item | null => {
    const at: Point = [left + 60 + h() * (right - left - 120), top + 50 + h() * (bottom - top - 100)], key = `worn ${i}`, kind = i % 3, room = [30, 24, 40][kind]!;
    if (!free(at, l, room) || l.coast?.some((q) => q[1] < at[1] + room)) return null;
    const [x, y] = at, sew = hand(`${key} ${v.look.root}`);
    return {
      id: key, sig: `${ground} ${Math.round(x)}`, layer: 'land', z: -0.5, box: round(at, room + 14),
      make: () => {
        const stitches: Stitch[] = [];
        if (kind === 0) for (let row = -4; row <= 4; row++) {
          // The upper threads are gone, and one sees the pale ones that run beneath.
          const half = 34 * Math.sqrt(1 - (row / 5) ** 2) * (0.75 + sew() * 0.35);
          for (let u = -half; u < half; u += 7 + sew() * 6) if (sew() < 0.78) stitches.push({ x1: x + u, y1: y + row * 2.7, x2: x + u + 4 + sew() * 4, y2: y + row * 2.7 + about(sew, 0.5), w: 1.1, thread: shade(ground, 28 + Math.round(sew() * 3) * 9) });
        }
        if (kind === 1) {
          const turn = about(sew, 0.12), c = Math.cos(turn), s = Math.sin(turn), at2 = (u: number, w: number): Point => [x + u * c - w * s, y + u * s + w * c], area = [at2(-17, -14), at2(16, -15), at2(18, 13), at2(-16, 15)];
          stitches.push(...rows(area, 90, shade(ground, 16), key, 'rows', 1.1, 0.75), ...basting([...area, area[0]!], shade(ground, 62), `${key} edge`, 0.42));
        }
        if (kind === 2) for (let n = 0; n < 420; n++) {
          // Thick in the middle and thin at the rim, like a stain.
          const t = sew() * 6.3, r = Math.sqrt(sew()) * 44, u = Math.cos(t) * r, w = Math.sin(t) * r * 0.72;
          if (sew() > 1.25 - r / 44) continue;
          stitches.push({ x1: x + u - 3, y1: y + w, x2: x + u + 3, y2: y + w + about(sew, 0.4), w: 1.3, thread: n % 3 ? fade(ground, palette.clay, 94) : shade(ground, -24) });
        }
        return { stitches };
      },
    };
  }).filter((i) => i !== null);
}

function water(l: Lay): Item[] {
  const done: Item[] = [];
  l.rivers.forEach(({ line, wide }, i) => {
    const key = `river ${i} ${Math.round(line[0]![0])} ${Math.round(line[0]![1])} ${Math.round(line[line.length - 1]![0])} ${line.length}`;
    done.push({
      id: key, sig: key, layer: 'land', z: 1, box: about2(line, 12),
      make: () => {
        const stitches: Stitch[] = [], colours = [palette.sky, palette['deep-woad'], shade(palette.sky, -22), palette['deep-woad'], palette.sky], n = colours.length, towns = [...l.patches.values()].filter((p) => away(p.at, line) < p.radius * 1.2);
        for (let k = 0; k < n; k++) {
          const across = (k / (n - 1)) * 2 - 1;
          const strand = line.map((p, j): Point => {
            const a = line[Math.max(0, j - 1)]!, b = line[Math.min(line.length - 1, j + 1)]!, d = far(a, b) || 1;
            const off = across * (wide[j]! / 2) * 0.86;
            return [p[0] - ((b[1] - a[1]) / d) * off, p[1] + ((b[0] - a[0]) / d) * off];
          });
          const w = (Math.max(...wide) / n) * 1.12;
          stitches.push(...stem(strand, w, colours[k]!, `${key}/${k}`, 1.35));
        }
        return { stitches: stitches.filter((s) => !wet([s.x2, s.y2], l) && towns.every((p) => !inside([s.x1, s.y1], p.edge))) };
      },
    });
  });
  if (l.coast) {
    const coast = l.coast, first = coast[0]!, last = coast[coast.length - 1]!, key = `sea ${Math.round(first[0])} ${Math.round(first[1])} ${Math.round(last[0])}`;
    const deep = 118, low = CLOTH.bottom - 14;
    done.push({
      id: 'sea', sig: key, layer: 'land', z: 0, box: { ...about2(coast, 8), bottom: Math.min(low + 2, Math.max(...coast.map((p) => p[1])) + deep + 12) },
      make: () => {
        const h = hand(key), stitches: Stitch[] = [];
        for (let y = 3, k = 0; y < deep; y += 5.4, k++) {
          // Each row begins and ends somewhere else, further in the further out it lies: nobody has said where the sea stops.
          const from = h() * 26 + (y / deep) ** 2 * 60, to = h() * 26 + (y / deep) ** 2 * 60;
          const row = coast.filter((p) => p[0] > first[0] + from && p[0] < last[0] - to)
            .map((p): Point => [p[0], p[1] + y + Math.sin(p[0] / 11 + k * 1.9) * 1.7]);
          // Where the cloth ends the sea ends too.
          if (row.length < 3 || row.some((p) => p[1] > low)) continue;
          stitches.push(...stem(row, 3, k === 0 || k % 6 === 4 ? palette.sky : palette['deep-woad'], `${key}/${k}`, 1.6));
        }
        return { stitches };
      },
    });
  }
  return done;
}

function roads(l: Lay, v: MapView, ground: string, ploughed: readonly Box[]): Item[] {
  const winter = v.date.season === 'winter';
  return l.ways.flatMap((w): Item[] => {
    const { kind, days } = w.road, shut = winter && days.winter === null, key = `${w.id} ${Math.round(w.line[0]![0])} ${Math.round(w.line[0]![1])}`;
    const ends = [l.patches.get(w.road.a)!, l.patches.get(w.road.b)!];
    // Where it goes through water, one stitch in three is left: stones to step on.
    let stones = 0;
    const dry = (all: Stitch[]) => all.filter((s) => {
      const m: Point = [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2];
      if (ends.some((e) => inside(m, e.edge))) return false;
      const deep = l.rivers.some((r) => away(m, r.line) <= Math.max(...r.wide) / 2 + 1);
      return !deep || (stones = (stones + 1) % 3) === 1;
    });
    const road: Item = {
      id: w.id, sig: `${key} ${shut}`, layer: 'land', z: 2, box: about2(w.line, 6),
      make: () => ({
        stitches: dry(
          kind === 'road' ? stem(w.line, 2.8, palette.bone, w.id, 1.25)
          : kind === 'track' ? stem(w.line, 1.7, fade(palette.bone, ground, 10), w.id, 0.95)
          : stem(w.line, 2, fade(palette.bone, ground, shut ? 70 : 20), w.id),
        ),
      }),
    };
    if (kind === 'pass') return [road, ...hills(w.id, l, w.line)];
    if (kind !== 'track') return [road];
    const trees = beside(w, l, 2 + (hash(w.id) % 4), [13, 26], 11).filter(([x, y]) => ploughed.every((f) => x < f.left - 4 || x > f.right + 4 || y < f.top - 4 || y > f.bottom + 16));
    return [road, ...trees.map((at, i): Item => ({
      id: `tree ${w.id} ${i}`, sig: `${Math.round(at[0])} ${Math.round(at[1])}`, layer: 'land', z: 3 + at[1] / 10_000, box: round(at, 12, 26),
      make: () => ({ stitches: stand(motif(hash(`${w.id}${i}`) % 3 === 0 ? 'map.fir' : 'map.tree'), at, 21, {}, `tree ${w.id} ${i}`, { yarn: 0.6 }) }),
    }))];
  });
}
/** Nobody crosses a ridge but by a pass, so the ridge stands on both sides of it. */
function hills(id: string, l: Lay, line: readonly Point[]): Item[] {
  const h = hand(`hills ${id}`), m = line[line.length >> 1]!, found: { at: Point; size: number }[] = [];
  for (let i = 0; i < 26 && found.length < 9; i++) {
    const size = 34 + h() * 26, at: Point = [m[0] + (i % 2 ? 1 : -1) * (22 + (i / 26) * 130 + h() * 14), m[1] + about(h, 26)];
    if (free(at, l, size * 0.36) && found.every((q) => far(at, q.at) > (size + q.size) * 0.36)) found.push({ at, size });
  }
  return found.map(({ at, size }, i) => ({
    id: `hill ${id} ${i}`, sig: `${Math.round(at[0])} ${Math.round(at[1])}`, layer: 'land', z: 3 + at[1] / 10_000, box: round(at, size * 0.6, size),
    make: () => ({ stitches: stand(motif('map.hill'), at, size, {}, `hill ${id} ${i}`, { yarn: 0.75, mirrored: h() < 0.3 }) }),
  }));
}

/** Those who live from beasts, boats or salt plough nothing. */
const PLOUGH = /river|immery|hills/;
/** Fields beside a town that farms, if there is room for them: long strips, terraces that follow the slope, or a few crofts behind a hedge. */
function fields(p: KnownPlace, l: Lay): Item[] {
  if (p.kind === 'camp' || p.kind === 'fort' || (p.households?.value ?? 0) < 200 || !(PLOUGH.test(p.people) || hash(`${p.id} ploughs`) % 2 === 0)) return [];
  const h = hand(`fields ${p.id}`), patch = l.patches.get(p.id)!, turn = Math.floor(h() * 360), key = `field ${p.id}`, kind = hash(`${p.id} fields`) % 3;
  for (let i = 0; i < 12; i++) {
    const t = ((turn + i * 30) * Math.PI) / 180, x = patch.at[0] + Math.cos(t) * (patch.radius * 1.12 + 33), y = patch.at[1] + Math.sin(t) * (patch.radius + 28) * 0.94, by = about(h, 24) * (Math.PI / 180), c = Math.cos(by), s = Math.sin(by);
    const at = (u: number, v: number): Point => [x + u * c - v * s, y + (u * s + v * c) * 0.92];
    if (![at(-21, -14), at(21, -14), at(21, 14), at(-21, 14), at(0, 0)].every((q) => free(q, l, 3, undefined, p.id))) continue;
    const cut = about(h, 6), turned = (by * 180) / Math.PI;
    // Outline, the way it was ploughed, and how light the thread is. Stubble and fallow lie beside what is green.
    const strips: [Point[], number, string][] = kind === 0 ? [
      [[at(-22, -13), at(-3, -14), at(-1, 13), at(-20, 12)], turned + 88, shade(palette.leaf, -40)], [[at(-0.5, -14), at(8, -14), at(10, 13), at(1.5, 13)], turned + 88, shade(palette.birch, -70)], [[at(10.5, -14), at(21, -12), at(22, 11), at(12.5, 13)], turned + 88, shade(palette.leaf, -80)],
    ] : kind === 1 ? [-1, 0, 1].map((k): [Point[], number, string] => {
      const wave = (v: number): Point[] => Array.from({ length: 9 }, (_, j) => at((j - 4) * (5.4 - Math.abs(k) * 0.7), v - 5 * Math.cos(((j - 4) / 4) * 1.3) + 3));
      return [[...wave(k * 9.4 - 3.6), ...wave(k * 9.4 + 3.4).reverse()], turned, shade(palette.leaf, [-85, -30, -60][k + 1]!)];
    }) : [
      [[at(-21, -10), at(cut - 1, -13), at(cut - 2, 1), at(-19, 2)], turned + 84, shade(palette.leaf, -45)], [[at(cut + 1.5, -13), at(16, -10), at(21, 1), at(cut + 0.5, 1)], turned + 4, shade(palette.leaf, -85)], [[at(-17, 4.5), at(12, 3.5), at(9, 13), at(-12, 12)], turned + 170, shade(palette.birch, -70)],
    ];
    return [{
      id: key, sig: `${Math.round(x)} ${Math.round(y)}`, layer: 'land', z: 2.5, box: round([x, y], 28),
      make: () => ({ stitches: strips.flatMap(([strip, angle, thread], k) => rows(strip, angle, thread, `${key} ${k}`, 'rows', 1.2, 0.8)) }),
    }];
  }
  return [];
}

/** What the river has at a town: the weir or the ford it is named after, and the bridge or the bank that somebody had built. */
function crossing(p: KnownPlace, l: Lay): Item[] {
  const patch = l.patches.get(p.id)!, works = p.works?.value ?? [], done: Item[] = [];
  const river = l.rivers.map((r) => ({ ...r, d: away(patch.at, r.line) })).sort((a, b) => a.d - b.d)[0];
  if (!river || river.d > patch.radius + 24) return done;
  const near = river.line.reduce((best, q, i) => (far(q, patch.at) < far(river.line[best]!, patch.at) ? i : best), 0);
  /** A point of the river so many steps from the town, moved across it, and which way it runs there. */
  const on = (step: number, across: number): Point => {
    const i = Math.min(river.line.length - 2, Math.max(0, near + step)), a = river.line[i]!, b = river.line[i + 1]!, d = far(a, b) || 1;
    return [a[0] - ((b[1] - a[1]) / d) * across, a[1] + ((b[0] - a[0]) / d) * across];
  };
  // A bridge carries the road that meets the water nearest to the town. Without a road it stands a little upstream.
  const wet = l.ways.filter((w) => w.road.a === p.id || w.road.b === p.id).flatMap((w) => w.line.filter((q) => far(q, patch.at) < patch.radius * 2.6))
    .map((q) => ({ q, d: away(q, river.line) })).filter((q) => q.d < 4).sort((a, b) => far(a.q, patch.at) - far(b.q, patch.at))[0];
  const over = wet ? river.line.reduce((best, q, i) => (far(q, wet.q) < far(river.line[best]!, wet.q) ? i : best), 0) - near : -10;
  const half = river.wide[near]! / 2 + 4, add = (what: string, steps: number, make: () => Stitch[]): void => {
    const box = about2([on(-steps, -half), on(-steps, half), on(steps, -half), on(steps, half), on(0, -half), on(0, half)], 12);
    done.push({ id: `${what} ${p.id}`, sig: `${box.left.toFixed(1)} ${box.top.toFixed(1)} ${box.right.toFixed(1)}`, layer: 'land', z: 2.2, box, make: () => ({ stitches: make() }) });
  };
  const spread = (n: number): number[] => Array.from({ length: n }, (_, i) => (i / (n - 1)) * 2 - 1);
  // A fence of stakes and wattle that slants across the water, and baskets behind it where the eels end up.
  const weir = works.includes('bridge') && Math.abs(over) < 14 ? over + (over < 0 ? 14 : -14) : 0;
  // It slants to whichever side shows more of it, because the stakes stand upright.
  const slant = Math.abs(on(weir + 4, half)[0] - on(weir - 4, -half)[0]) > Math.abs(on(weir - 4, half)[0] - on(weir + 4, -half)[0]) ? 4 : -4;
  const stake = (t: number, up: number): Point => { const q = on(weir + Math.round(t * slant), t * half * 1.15); return [q[0], q[1] - up]; };
  if (/weir/i.test(p.name)) add('weir', Math.abs(weir) + 9, () => [
    ...[-0.45, 0.3].flatMap((t, i) => { const [x, y] = on(weir + Math.round(t * slant) + 4, t * half), oval = Array.from({ length: 12 }, (_, k): Point => [x + Math.cos(k * 0.5236) * 4.2, y + Math.sin(k * 0.5236) * 2.7]); return [...satin(oval, 20, palette.birch, `weir ${p.id} b${i}`, 1.1), ...stem([...oval, oval[0]!], 1.1, palette.ink, `weir ${p.id} e${i}`, 0.7)]; }),
    ...[1.2, 3.8].flatMap((y, i) => stem(spread(13).map((t) => stake(t, y)), 1.9, i ? shade(palette.clay, 30) : palette.clay, `weir ${p.id} r${i}`, 0.9)),
    ...spread(8).flatMap((t, i) => stem([stake(t, -2), stake(t, 7.5)], 1.7, palette.ink, `weir ${p.id} ${i}`, 1.2)),
  ]);
  if (/ford/i.test(p.name)) add('ford', 3, () => spread(5).flatMap((t, i) => { const [x, y] = on(i % 2, t * half * 0.8); return stem([[x - 2, y], [x + 2, y]], 3.2, shade(palette.birch, -30), `ford ${p.id} ${i}`, 0.7); }));
  if (works.includes('bridge')) add('bridge', Math.abs(over) + 4, () => [
    ...spread(9).flatMap((t, i) => stem([on(over - 2, t * half * 1.25), on(over + 1, t * half * 1.25)], 3, palette.bone, `bridge ${p.id} ${i}`, 0.9)),
    ...[-2, 1].flatMap((s) => stem([on(over + s, -half * 1.4), on(over + s, half * 1.4)], 1.8, palette.clay, `bridge ${p.id} s${s}`, 0.9)),
  ]);
  if (works.includes('bank')) add('bank', 12, () => {
    const side = Math.sign((patch.at[0] - on(0, 0)[0]) * (on(0, 1)[0] - on(0, 0)[0]) + (patch.at[1] - on(0, 0)[1]) * (on(0, 1)[1] - on(0, 0)[1])) || 1;
    return stem(Array.from({ length: 25 }, (_, i) => on(i - 12, side * half)), 3, palette.clay, `bank ${p.id}`, 1.2);
  });
  return done;
}

// ------------------------------------------------------------------ a place

export type Sewing = 'proven' | 'guarded' | 'proven-guarded' | 'said' | 'free' | 'heard-of' | 'burned';
export function sewing(p: KnownPlace): Sewing {
  if (p.households?.value === 0) return 'burned';
  if (p.whose.value === null) return p.whose.how === 'saw' || p.whose.how === 'counted' ? 'free' : 'heard-of';
  return p.proven ? (p.garrisoned.value ? 'proven-guarded' : 'proven') : p.garrisoned.value ? 'guarded' : 'said';
}

/** The filling and the edge of a patch. The edge comes last, so it is the first to be pulled out. */
export function patchwork(id: PlaceId, patch: Patch, as: Sewing, thread: string, old: 0 | 25 | 60, ground: string): Stitch[] {
  const key = `patch ${id}`, line = [...patch.edge, patch.edge[0]!], fill = aged(thread, ground, old);
  switch (as) {
    case 'proven': return [...rows(patch.edge, angleOf(id), fill, key, 'field'), ...chain(line, thread, `${key} edge`)];
    case 'proven-guarded': return [...rows(patch.edge, 0, fill, key, 'level'), ...chain(line, thread, `${key} edge`)];
    // Nothing but the soldiers holds it, so one corner has come loose.
    case 'guarded': return rows(patch.loose.edge, 0, fill, key, 'level');
    case 'said': {
      const [cx, cy] = patch.at, clear = (x: number, y: number) => ((x - cx) / (patch.radius * 0.72)) ** 2 + ((y - cy - patch.radius * 0.08) / (patch.radius * 0.5)) ** 2 > 1;
      return [...rows(patch.edge, angleOf(id), fill, key, 'field', (patch.radius * 2) / 4.2 / 4.6).filter((s) => clear((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2)), ...basting(line, thread, `${key} edge`)];
    }
    case 'free': return stem(line, 2, palette.bone, `${key} edge`);
    case 'heard-of': return basting(line, palette.bone, `${key} edge`);
    case 'burned': return [];
  }
}

/** The back of a corner that is turned over: the same dye, never washed out by the sun, so it is darker. */
const turned = (id: PlaceId, fold: Point[], thread: string): Stitch[] => [...satin(fold, angleOf(id) + 71, shade(thread, -70), `fold ${id}`, 1.6), ...stem([...fold, fold[0]!], 1.3, shade(thread, -130), `fold ${id} edge`, 0.8)];

/** Where the needle went through. */
export const holes = (all: readonly Stitch[]): Point[] => all.flatMap((s): Point[] => [[s.x1, s.y1], [s.x2, s.y2]]);

function holding(p: KnownPlace, l: Lay, powers: ReadonlyMap<PowerId, KnownPower>, v: MapView, ground: string, taken: readonly Taken[]): Item[] {
  const patch = l.patches.get(p.id)!;
  const as = sewing(p), power = p.whose.value ? powers.get(p.whose.value) : undefined, thread = threadOf(power), old = faded(p.whose.asOf, v.now);
  const seat = v.powers.some((w) => w.id === p.whose.value && !w.id.startsWith('w:own:')) && seatOf(v, p), wall = p.wall?.value ?? 0;
  const form = `${patch.edge.length} ${Math.round(patch.radius)} ${Math.round(patch.edge.reduce((sum, q) => sum + far(q, patch.at), 0))}`;
  const y = patch.at[1] / 10_000, solid = as === 'proven' || as === 'guarded' || as === 'proven-guarded', held = { place: p.id, whose: p.whose.value, as, asOf: p.whose.asOf };
  const done: Item[] = [{
    id: `patch ${p.id}`, sig: `${as} ${thread} ${old} ${form} ${ground}`, layer: 'hold', z: 1, box: round(patch.at, patch.radius * 1.35 + 6), held,
    make: () => ({ stitches: [...patchwork(p.id, patch, as, thread, old, ground), ...(as === 'guarded' ? turned(p.id, patch.loose.fold, aged(thread, ground, old)) : [])], ...(as === 'burned' && { holes: holes(patchwork(p.id, patch, 'proven', thread, 0, ground)) }) }),
  }, {
    id: `houses ${p.id}`, sig: `${solid} ${as === 'burned'} ${as === 'free'} ${p.kind} ${roofs(p)} ${wall} ${seat} ${extras(p)} ${form}`, layer: 'hold', z: 2 + y, box: round(patch.at, patch.radius * 1.3 + 8),
    make: () => ({ stitches: houses(p, patch, as, seat, wall) }),
  }];
  if (power && as !== 'burned') {
    // It stands behind the houses on the left, or on the right if the loose corner is there or a neighbour lies behind it.
    const [foot] = [-0.66, 0.44].map((k): [Point, number] => {
      const at: Point = [patch.at[0] + patch.radius * k, patch.at[1] - patch.radius * 0.24], cloth: Point = [at[0] + 6, at[1] - 36];
      return [at, (as === 'guarded' && patch.loose.fold.some((q) => far(q, at) < 13 || far(q, cloth) < 17) ? 1 : 0) + ([...l.patches.values()].some((o) => o !== patch && far(cloth, o.at) < o.radius + 8) ? 2 : 0)];
    }).reduce((a, b) => (b[1] < a[1] ? b : a));
    const mark = markSpot(p, l, p.garrisoned.value ? [...taken, { at: [foot[0] + 6, foot[1] - 32], room: 13 }] : taken);
    done.push({
      id: `mark ${p.id}`, sig: `${power.mark} ${mark.on && solid} ${mark.at.map(Math.round)}`, layer: 'hold', z: 3 + y, box: round(mark.at, 11),
      make: () => ({ stitches: sew(markOf(power.mark), { x: mark.at[0], y: mark.at[1], size: 17, yarn: 0.72 }, { mark: mark.on && solid ? palette.ink : palette.bone }, `mark ${p.id}`) }),
    });
    if (p.garrisoned.value) {
      done.push({
        id: `standard ${p.id}`, sig: `${thread} ${form}`, layer: 'hold', z: 3 + y, box: { left: foot[0] - 20, top: foot[1] - 56, right: foot[0] + 22, bottom: foot[1] + 12 },
        make: () => ({ stitches: [
          ...stand(motif(standardOf(power)), foot, 47, { owner: thread }, `standard ${p.id}`, { yarn: 0.6 }),
          // Two of those who hold it stand by the pole.
          ...[-7.5, 7].flatMap((x, i) => stand(motif('map.spearman'), [foot[0] + x, foot[1] + 6 + i], 22, { owner: thread, 'cloth-b': palette.skin[2]! }, `guard ${p.id} ${i}`, { yarn: 0.56 })),
        ] }),
      });
    }
  }
  return done;
}
/** The mark of the house stands upright on bare cloth close to the edge, above the place if it can, because the name stands below. If no side is free it stands on the patch, in ink. */
function markSpot(p: KnownPlace, l: Lay, taken: readonly Taken[]): { at: Point; on: boolean } {
  const patch = l.patches.get(p.id)!;
  for (const d of [-52, -128, -28, -152, -90, 14, 166, 40, 140]) {
    const t = (d * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    // The corner of the scrap that lies farthest that way.
    const out = patch.edge.reduce((most, q) => { const u = q[0] - patch.at[0], w = q[1] - patch.at[1], turn = Math.abs(u * s - w * c); return turn < 9 && u * c + w * s > 0 ? Math.max(most, u * c + w * s) : most; }, 0);
    const at: Point = [patch.at[0] + c * (out + 10), patch.at[1] + s * (out + 10)];
    const free = [...l.patches.values()].every((o) => o === patch ? !inside(at, o.edge) : far(at, o.at) > o.radius * 1.25 + 8) && l.ways.every((w) => away(at, w.line) > 11) && l.rivers.every((r) => away(at, r.line) > 17) && taken.every((q) => far(at, q.at) > q.room + 9);
    if (free) return { at, on: false };
  }
  return { at: [patch.at[0] + patch.radius * 0.7, patch.at[1] - patch.radius * 0.42], on: true };
}
const seatOf = (v: MapView, p: KnownPlace): boolean => {
  const mine = v.places.filter((q) => q.whose.value === p.whose.value && q.households);
  return mine.length > 0 && mine.every((q) => (q.households!.value < (p.households?.value ?? 0) || q.id === p.id));
};
const ring = ([x, y]: Point, r: number): Point[] => Array.from({ length: 20 }, (_, i) => [x + Math.cos(i * 0.314159) * r, y + Math.sin(i * 0.314159) * r]);

/** How many buildings stand for so many households. Twelve is a city. */
export const roofs = (p: KnownPlace): number => {
  const n = p.households?.value;
  if (n === undefined) return p.kind === 'town' ? 4 : 3;
  return n < 120 ? 3 : n < 250 ? 4 : n < 460 ? 5 : n < 700 ? 6 : n < 900 ? 7 : n < 1300 ? 9 : n < 1900 ? 11 : 13;
};
/** Smaller things among the houses: the ovens a place is known for, and the granary somebody had built. */
const extras = (p: KnownPlace): string[] => [...(/eel weir|kiln|oven|kitchen/i.test(p.name) ? ['map.oven', 'map.oven'] : []), ...(p.works?.value.includes('granary') ? ['map.granary'] : [])];
const HOMES = { town: ['house', 'gable', 'longhouse', 'hut'], harbour: ['house', 'longhouse', 'gable'], fort: ['longhouse', 'house'], shrine: ['hut', 'house'], camp: ['tent', 'hurdle', 'tent'] } as const;

function houses(p: KnownPlace, patch: Patch, as: Sewing, seat: boolean, wall: 0 | 1 | 2): Stitch[] {
  const h = hand(`houses ${p.id}`), solid = as !== 'said' && as !== 'heard-of' && as !== 'free';
  // The middle of the scrap, which is not where the place is if a river or a neighbour has cut into it.
  const ys = patch.edge.map((q) => q[1]), high = Math.max(...ys) - Math.min(...ys), cy = Math.min(...ys) + high / 2, reach = (y: number): [number, number] => {
    const [a, b] = [y - 11, y].map((at) => { const near = patch.edge.filter((q) => Math.abs(q[1] - at) < 7).map((q) => q[0]); return near.length > 1 ? [Math.min(...near), Math.max(...near)] as const : [patch.at[0], patch.at[0]] as const; }) as [readonly [number, number], readonly [number, number]];
    return [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
  };
  const [near, off] = reach(cy + 6), cx = (near + off) / 2, n = roofs(p), size = 23, lines = p.kind === 'camp' && n > 1 ? 2 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : 4, kinds = HOMES[p.kind in HOMES ? (p.kind as keyof typeof HOMES) : 'camp'];
  // Two ways of building in each place, so that one can tell one town from the next.
  const first = hash(`${p.people} builds`) % kinds.length, own = [kinds[first]!, kinds[(first + 1 + (hash(p.id) % (kinds.length - 1))) % kinds.length]!];
  const roof = hash(`${p.people} roof`) % 2 ? palette.rose : palette.clay;
  const roles: Roles = { 'cloth-a': roof, 'cloth-b': palette.bone, ...(!solid && ({ ink: palette.bone } as Roles)) };
  const put: { m: string; at: Point; size: number }[] = [];
  let left = n;
  for (let row = 0; row < lines; row++) {
    const here = Math.min(left, Math.ceil(left / (lines - row))), y = cy + high * 0.05 + (row - (lines - 1) / 2) * Math.min(17, (high - 26) / lines) + 9;
    const [from, to] = reach(y), room = Math.min(Math.max(to - from - 8, here * 11), here * (size + 3)), mid = (from + to) / 2 + (cx - (from + to) / 2) * Math.min(1, Math.max(0, (to - from - room) / 30));
    // Rows of a village are never in step.
    const shift = lines > 1 ? (row % 2 ? 1 : -1) * Math.min(6, room / here / 4) : 0;
    for (let i = 0; i < here; i++) put.push({ m: `map.${own[h() < 0.62 ? 0 : 1]}`, at: [mid + shift + ((i + 0.5) / here - 0.5) * room + about(h, 4), y + about(h, 4)], size: size + about(h, 4) });
    left -= here;
  }
  const middle = put[Math.floor(put.length / 2)];
  if (middle && p.kind === 'shrine') Object.assign(middle, { m: hash(p.id) % 2 ? 'map.shrine' : 'map.stone', size: 32 });
  if (middle && p.kind === 'fort') Object.assign(middle, { m: 'map.gatehouse', size: 33, at: [cx, cy + high * 0.24] });
  if (middle && seat && p.kind !== 'camp') Object.assign(middle, { m: 'map.hall', size: 25 + patch.radius * 0.22 });
  const front = Math.max(...put.map((b) => b.at[1])), ends = reach(front), west = Math.max(ends[0] - 5, Math.min(...put.map((b) => b.at[0] - b.size * 0.62))), east = Math.min(ends[1] + 5, Math.max(...put.map((b) => b.at[0] + b.size * 0.62)));
  if (p.kind === 'harbour') put.push({ m: 'map.boat', at: [cx - patch.radius * 0.35, cy + high * 0.5 + 3], size: 24 });
  if (p.kind === 'camp') put.push({ m: 'map.wagon', at: [cx + patch.radius * 0.45, cy + high * 0.33], size: 20 });
  extras(p).forEach((m, i) => put.push({ m, at: [cx + (i % 2 ? -1 : 1) * patch.radius * (0.5 + 0.12 * i), front + 3 - i * 4], size: m === 'map.oven' ? 14 : 23 }));
  if (as === 'burned') for (const b of put) b.m = 'map.ruin';
  put.sort((a, b) => a.at[1] - b.at[1]);
  const stitches = put.flatMap((b, i) => {
    const all = motif(b.m), m = solid || as === 'free' ? all : { ...all, strokes: all.strokes.filter((s) => s.stitch !== 'satin' && s.stitch !== 'rows') };
    return stand(m, b.at, b.size, roles, `${p.id} ${i}`, { mirrored: h() < 0.5 });
  });
  if (wall > 0 && as !== 'burned') {
    const line = Array.from({ length: 13 }, (_, i): Point => [west + (i / 12) * (east - west), front + 5 - ((i / 6 - 1) ** 2) * 3]);
    stitches.push(...bank(line, wall === 2 ? 2 : 1, solid, `wall ${p.id}`));
  }
  return stitches;
}
/** An earth bank is a thick rope of clay. The better wall has a level fence of battens on it, held by one rail. What is only said to be there is a line. */
function bank(line: Point[], wall: 1 | 2, solid: boolean, key: string): Stitch[] {
  const up = (by: number) => line.map((p): Point => [p[0], p[1] - by]), first = line[0]!, last = line[line.length - 1]!;
  if (!solid) return wall === 1 ? stem(line, 1.6, palette.clay, key, 1) : [...stem(line, 1.4, palette.bone, key, 0.8), ...stem(up(5), 1.4, palette.bone, `${key} b`, 0.8)];
  const earth = [...stem(line, 4.6, palette.ink, `${key} under`, 1.2), ...stem(up(0.7), 3, palette.clay, key, 1.1)];
  if (wall === 1) return earth;
  const n = Math.round((last[0] - first[0]) / 2.6), level = Math.min(...line.map((p) => p[1])) - 8;
  const battens = Array.from({ length: n }, (_, i): Point => [first[0] + ((i + 0.5) / n) * (last[0] - first[0]), walkY(line, (i + 0.5) / n)]);
  return [
    ...battens.flatMap((p, i) => stem([[p[0], p[1] - 1], [p[0], level - 0.6]], 3.3, palette.ink, `${key} b${i}`, 1.5)),
    ...battens.flatMap((p, i) => stem([[p[0], p[1] - 1], [p[0], level + 0.5]], 1.7, shade(palette.bone, i % 4 === 1 ? -60 : -25), `${key} i${i}`, 1.5)),
    ...stem([[first[0] + 0.5, level + 3.2], [last[0] - 0.5, level + 3.2]], 1.2, palette.clay, `${key} rail`, 1), ...earth,
  ];
}
const walkY = (line: Point[], t: number): number => {
  const k = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(k));
  return line[i]![1] + (line[i + 1]![1] - line[i]![1]) * (k - i);
};

// ------------------------------------------------------------------ people on the road

/** What hangs on the pole beside the strips differs from house to house. */
const standardOf = (power: KnownPower | undefined): string => (hash(`standard ${power?.id}`) % 2 ? 'map.standard' : 'map.standard-jaw');
/** Men stand in one or two rows, one for about forty. */
function ranks(b: KnownBand): { many: number; wide: number } {
  const many = Math.min(12, Math.max(2, Math.round(b.men.value / 40) + 1));
  return { many, wide: many <= 4 ? many : Math.ceil(many / 2) };
}
function band(b: KnownBand, at: Point, powers: ReadonlyMap<PowerId, KnownPower>, now: Minute): Item {
  const power = powers.get(b.whose), old = faded(b.at.asOf, now), thread = threadOf(power), loose = b.at.how === 'told' || b.at.how === 'guessed';
  const { many, wide } = ranks(b);
  return {
    id: `band ${b.id}`, sig: `${thread} ${power?.mark} ${many} ${loose} ${old} ${Math.round(at[0])} ${Math.round(at[1])}`, layer: 'hold', z: 5 + at[1] / 10_000,
    box: { left: at[0] - wide * 8 - 16, top: at[1] - 80, right: at[0] + wide * 8 + 30, bottom: at[1] + 8 },
    make: () => {
      const roles: Roles = { owner: thread, 'cloth-b': palette.skin[2]!, ...(loose && ({ ink: thread } as Roles)) }, h = hand(b.id), stitches: Stitch[] = [];
      const man = motif('map.spearman'), drawn = loose ? { ...man, strokes: man.strokes.filter((s) => s.stitch !== 'satin' && s.thread !== 'bone') } : man;
      stitches.push(...stand(motif(standardOf(power)), [at[0] + 3, at[1] - 9], 60, { owner: thread }, `${b.id} standard`, { yarn: 0.68 }));
      if (power) stitches.push(...sew(markOf(power.mark), { x: at[0] + 11.4, y: at[1] - 53, size: 10.5, yarn: 0.5 }, { mark: palette.bone }, `${b.id} mark`));
      for (let i = 0; i < many; i++) {
        const back = many > 4 && i < many - wide, k = back ? i : i - (many - wide), of = back ? many - wide : wide;
        stitches.push(...stand(drawn, [at[0] + (k - (of - 1) / 2) * 14.5 + (back ? 6 : 0) + about(h, 1), at[1] - (back ? 10 : 0) + about(h, 1.5)], 25, roles, `${b.id} ${i}`, { yarn: 0.62 }));
      }
      return { stitches };
    },
  };
}

/** Beside a town, where there is most room for something `wide` to either side: in one of the directions given. The first wins a tie. */
function open(patch: Patch, l: Lay, wide: number, degrees: readonly number[], taken: readonly Taken[]): Point {
  let at = patch.at, best = -Infinity;
  for (const d of degrees) {
    const t = (d * Math.PI) / 180, x = patch.at[0] + Math.cos(t) * (patch.radius * 1.06 + wide + 8), y = patch.at[1] + Math.sin(t) * (patch.radius * 0.9 + 14 + wide * 0.4) + 9;
    let room = 34;
    for (const q of [[x, y], [x - wide, y - 10], [x + wide, y - 10], [x, y - 14 - wide * 0.6], [x + wide * 0.3, y - 12 - wide]] as const) {
      for (const o of l.patches.values()) if (o !== patch) room = Math.min(room, far(q, o.at) - o.radius);
      for (const w of l.ways) room = Math.min(room, away(q, w.line) * 1.4);
      for (const r of l.rivers) room = Math.min(room, away(q, r.line) * 1.2 - 4);
      for (const c of taken) room = Math.min(room, far(q, c.at) - c.room);
    }
    if (room > best + 2) [best, at] = [room, [x, y]];
  }
  return at;
}
/** What stands somewhere already, and how near one may come to its middle. */
interface Taken { at: Point; room: number }

function me(v: MapView, l: Lay, taken: readonly Taken[]): Item {
  let at: Point;
  if (typeof v.at === 'string') {
    const p = l.patches.get(homeOf(v.at))!;
    at = open(p, l, 9, [120, 60, 150, 30, 180, 0, 90, 210, 330, 240, 300, 270, 135, 45, 165, 15, 195, 345], taken);
  } else {
    const { road: [a, b], left, due } = v.at, way = l.ways.find((w) => (w.road.a === a && w.road.b === b) || (w.road.a === b && w.road.b === a));
    const t = Math.min(1, Math.max(0, (v.now - left) / Math.max(1, due - left)));
    const line = way ? (way.road.a === a ? way.line : [...way.line].reverse()) : [l.patches.get(homeOf(a))?.at ?? [0, 0], l.patches.get(homeOf(b))?.at ?? [0, 0]] as Point[];
    at = line[Math.min(line.length - 1, Math.round(t * (line.length - 1)))]!;
  }
  return {
    id: 'me', sig: `${Math.round(at[0])} ${Math.round(at[1])}`, layer: 'hold', z: 9, box: round(at, 18, 36),
    make: () => ({ stitches: figure('stands', at, 31, { head: 'back', 'cloth-a': 'saffron', 'cloth-b': 'clay', skin: palette.skin[2]!, hair: palette.clay }, 'me', { yarn: 0.42 }) }),
  };
}
