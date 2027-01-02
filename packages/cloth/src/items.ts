/**
 * What is sewn on the map, thing by thing. Each thing knows from a short text when it must be sewn anew, so a changed View costs only what changed.
 * The six ways to sew a place are the table in look-sound-words.md, section 5. No thing knows more than the View.
 */
import type { FactId, KnownBand, KnownPlace, KnownPower, Minute, Motif, PlaceId, PowerId, View } from '@holds/contracts';
import { about, hand, hash } from './chance.ts';
import { away, beside, CLOTH, free, inside, lay, wet, type Box, type Lay, type Patch } from './lay.ts';
import { markOf, motif } from './motifs.ts';
import { figure } from './people.ts';
import { far, parts, print, spans, type Point } from './path.ts';
import { aged, fade, palette, isGround, rulers, shade } from './palette.ts';
import { basting, chain, place, rows, satin, sew, stem, type Roles, type Shape, type Stitch } from './sew.ts';

export type MapView = Pick<View, 'now' | 'at' | 'date' | 'look' | 'places' | 'roads' | 'powers' | 'bands' | 'matters'>;

export interface Sewn {
  /** Flat pieces of cloth under the stitches. */
  felts?: { shape: Shape; colour: string }[];
  stitches: Stitch[];
  /** Where stitches have been and are no more. */
  holes?: Point[];
  /** Here the cloth itself is gone, and one looks down on the table. Threads that led there hang over the edge. */
  gone?: { edge: Point[]; snips: Point[][]; hanging: Stitch[] };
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
export function stand(m: Motif, foot: Point, size: number, roles: Roles, key: string, more: { yarn?: number; loose?: boolean; mirrored?: boolean } = {}): Stitch[] {
  const [fx, fy] = place({ x: 0, y: 0, size, ...(more.mirrored && { mirrored: true }) })(m.anchors['foot'] ?? [500, 900]);
  return sew(m, { x: foot[0] - fx, y: foot[1] - fy, size, yarn: 0.6, ...more }, roles, key);
}

// ------------------------------------------------------------------ everything a View shows

export function items(v: MapView, l: Lay = lay(v), hung: ReadonlyMap<FactId, number> = new Map(), out: ReadonlySet<PlaceId> = new Set()): Item[] {
  const ground = groundOf(v), powers = new Map(v.powers.map((p) => [p.id, p]));
  const done: Item[] = [selvedge(ground), ...worn(v, l, ground), ...water(l), ...v.places.flatMap((p) => fields(p, l))];
  done.push(...roads(l, v, ground, done.filter((i) => i.id.startsWith('field ')).map((i) => i.box)));
  for (const p of v.places) done.push(...crossing(p, l));
  const taken: Taken[] = done.filter((i) => /^(field|tree|hill) /.test(i.id)).map(({ box: b }) => ({ at: [(b.left + b.right) / 2, (b.top + b.bottom) / 2], room: (b.right - b.left) / 2 }));
  for (const p of v.places) {
    // Cut out of the cloth. Nothing of it is left, not even the holes of a needle.
    if (out.has(p.id)) { done.push(cutting(p.id, l, v, ground)); continue; }
    const own = holding(p, l, powers, v, ground, taken);
    done.push(...own);
    for (const { id, box: b } of own) if (id.startsWith('mark ')) taken.push({ at: [(b.left + b.right) / 2, (b.top + b.bottom) / 2], room: 11 });
  }
  for (const b of v.bands) {
    const home = homeOf(b.at.value), patch = l.patches.get(home);
    if (!patch) continue;
    const from = hash(b.id) % 360, wide = 8 + ranks(b).wide * 7, far = l.rivers.some((q) => away(patch.at, q.line) < patch.radius * 1.9) ? /[/]far/.test(b.at.value) : undefined, at = open(patch, l, wide, Array.from({ length: 16 }, (_, i) => from + i * 22.5), taken, far);
    // The men stand in a row, and over them hangs the standard.
    for (let x = -wide + 11; x <= wide - 11 + 0.1; x += Math.max(8, (wide - 11) / 2)) taken.push({ at: [at[0] + x, at[1] - 13], room: 17 });
    taken.push({ at: [at[0] + 9, at[1] - 50], room: 17 });
    done.push(band(b, at, powers, v.now));
  }
  if (typeof v.at === 'string' ? l.patches.has(homeOf(v.at)) : true) done.push(me(v, l, taken));
  for (const [about, { at }] of points(v, l, hung)) done.push(needle(about, at));
  return done;
}

/**
 * At most five matters show, the first to close first (screens.md, section 2). One without a place stands at your seat, round the upper edge like the others.
 * `hung` are the places round the edge that needles had before: whatever else is settled, a needle that hangs stays where it is.
 */
export function points(v: MapView, l: Lay, hung: ReadonlyMap<FactId, number> = new Map()): Map<FactId, { at: Point; place: number }> {
  const own = v.places.filter((p) => p.whose.value === 'w:you').sort((a, b) => (b.households?.value ?? 0) - (a.households?.value ?? 0)), seat = own[0]?.id;
  const found = new Map<FactId, { at: Point; place: number }>(), taken = new Set<string>();
  const first = [...v.matters].sort((a, b) => (a.due?.value ?? Infinity) - (b.due?.value ?? Infinity) || 0).flatMap((m) => { const home = m.at ? homeOf(m.at) : seat, patch = home && l.patches.get(home); return patch ? [{ about: m.about, patch }] : []; }).slice(0, 5);
  const hang = ({ about, patch }: (typeof first)[number], place: number): void => {
    const t = ((-90 + (place % 2 ? 1 : -1) * Math.ceil(place / 2) * 52) * Math.PI) / 180;
    taken.add(`${patch.id} ${place}`);
    found.set(about, { place, at: [patch.at[0] + Math.cos(t) * patch.radius * 1.02, patch.at[1] + Math.sin(t) * patch.radius * 0.92] });
  };
  for (const m of first) { const place = hung.get(m.about); if (place !== undefined && !taken.has(`${m.patch.id} ${place}`)) hang(m, place); }
  for (const m of first) if (!found.has(m.about)) { let place = 0; while (taken.has(`${m.patch.id} ${place}`)) place++; hang(m, place); }
  return found;
}
/** What waits is a needle that still hangs on its thread. */
const needle = (about: FactId, at: Point): Item => ({
  id: `matter ${about}`, sig: print([at]), layer: 'hold', z: 8, box: round(at, 30, 50),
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
 * This cloth is older than the reign. Here a few rows are rubbed thin, and in one corner the red has gone browner. The spots are dealt once for each reign, and only
 * those on bare ground show. A piece that somebody had let in was here too, until three strangers out of three asked what the square means.
 */
function worn(v: MapView, l: Lay, ground: string): Item[] {
  const h = hand(`worn ${v.look.ground} ${v.look.scale} ${v.look.root}`), { left, top, right, bottom } = CLOTH;
  return Array.from({ length: 9 }, (_, i): Item | null => {
    const at: Point = [left + 60 + h() * (right - left - 120), top + 50 + h() * (bottom - top - 100)], key = `worn ${i}`, kind = i % 3, room = [30, 0, 40][kind]!;
    if (kind === 1 || !free(at, l, room) || l.coast?.some((q) => q[1] < at[1] + room)) return null;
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
  l.rivers.forEach(({ id, line, wide }) => {
    const key = `river ${id}`, towns = [...l.patches.values()].filter((p) => away(p.at, line) < p.radius * 1.4);
    done.push({
      id: key, sig: `${print(line, l.coast ?? [], ...towns.map((p) => p.edge))} ${Math.round(wide[0]! * 20)} ${Math.round(wide[wide.length - 1]! * 20)}`, layer: 'land', z: 1, box: about2(line, 12),
      make: () => {
        const stitches: Stitch[] = [], colours = [palette.sky, palette['deep-woad'], shade(palette.sky, -22), palette['deep-woad'], palette.sky], n = colours.length;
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
      id: 'sea', sig: print(coast), layer: 'land', z: 0, box: { ...about2(coast, 8), bottom: Math.min(low + 2, Math.max(...coast.map((p) => p[1])) + deep + 12) },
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
    const { kind, days } = w.road, shut = winter && days.winter === null, about = about2(w.line, 20);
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
      id: w.id, sig: `${shut} ${print(w.line, ...ends.map((e) => e.edge), ...l.rivers.map((r) => r.line.filter((q) => q[0] > about.left && q[0] < about.right && q[1] > about.top && q[1] < about.bottom)))}`, layer: 'land', z: 2, box: about2(w.line, 6),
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
      id: `tree ${w.id} ${i}`, sig: print([at]), layer: 'land', z: 3 + at[1] / 10_000, box: round(at, 12, 26),
      make: () => ({ stitches: stand(motif(hash(`${w.id}${i}`) % 3 === 0 ? 'map.fir' : 'map.tree'), at, 21, {}, `tree ${w.id} ${i}`, { yarn: 0.6 }) }),
    }))];
  });
}
/** Nobody crosses a ridge but by a pass, so the ridge stands on both sides of it. */
function hills(id: string, l: Lay, line: readonly Point[]): Item[] {
  const h = hand(`hills ${id}`), m = line[line.length >> 1]!, found: { at: Point; size: number; mirrored: boolean }[] = [];
  for (let i = 0; i < 26 && found.length < 9; i++) {
    const size = 34 + h() * 26, at: Point = [m[0] + (i % 2 ? 1 : -1) * (22 + (i / 26) * 130 + h() * 14), m[1] + about(h, 26)];
    if (free(at, l, size * 0.36) && found.every((q) => far(at, q.at) > (size + q.size) * 0.36)) found.push({ at, size, mirrored: hash(`${id} turned ${i}`) % 10 < 3 });
  }
  return found.map(({ at, size, mirrored }, i) => ({
    id: `hill ${id} ${i}`, sig: `${mirrored} ${print([at, [size, 0]])}`, layer: 'land', z: 3 + at[1] / 10_000, box: round(at, size * 0.6, size),
    make: () => ({ stitches: stand(motif('map.hill'), at, size, {}, `hill ${id} ${i}`, { yarn: 0.75, mirrored }) }),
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
    if (![at(-21, -14), at(21, -14), at(21, 14), at(-21, 14), at(0, 0)].every((q) => free(q, l, 3, undefined, p.id)) || l.ways.some((w) => crosses(w.line, [at(-24, -17), at(24, -17), at(24, 17), at(-24, 17)]))) continue;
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
      id: key, sig: print([[x, y]]), layer: 'land', z: 2.5, box: round([x, y], 28),
      make: () => ({ stitches: strips.flatMap(([strip, angle, thread], k) => rows(strip, angle, thread, `${key} ${k}`, 'rows', 1.2, 0.8)) }),
    }];
  }
  return [];
}

const crosses = (line: readonly Point[], area: readonly Point[]): boolean => line.some((q) => inside(q, area));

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
    done.push({ id: `${what} ${p.id}`, sig: `${over} ${print(river.line.slice(Math.max(0, near - 40), near + 40), [patch.at])}`, layer: 'land', z: 2.2, box, make: () => ({ stitches: make() }) });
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
  const patchAs = as === 'guarded' ? { ...patch, edge: patch.loose.edge } : patch;
  const form = print(patch.edge, patch.loose.edge, patch.loose.fold);
  const y = patch.at[1] / 10_000, solid = as === 'proven' || as === 'guarded' || as === 'proven-guarded', held = { place: p.id, whose: p.whose.value, as, asOf: p.whose.asOf };
  const done: Item[] = [{
    id: `patch ${p.id}`, sig: `${as} ${p.whose.value} ${thread} ${old} ${form} ${ground}`, layer: 'hold', z: 1, box: round(patch.at, patch.radius * 1.35 + 6), held,
    make: () => ({ stitches: [...patchwork(p.id, patch, as, thread, old, ground), ...(as === 'guarded' ? turned(p.id, patch.loose.fold, aged(thread, ground, old)) : [])], ...(as === 'burned' && { holes: holes(patchwork(p.id, patch, 'proven', thread, 0, ground)) }) }),
  }, {
    id: `houses ${p.id}`, sig: `${solid} ${as === 'burned'} ${as === 'free'} ${p.kind} ${p.people} ${roofs(p)} ${wall} ${seat} ${extras(p)} ${as === 'guarded'} ${form}`, layer: 'hold', z: 2 + y, box: round(patch.at, patch.radius * 1.3 + 8),
    make: () => ({ stitches: houses(p, patchAs, as, seat, wall) }),
  }];
  if (power && as !== 'burned') {
    // It stands behind the houses on the left, or on the right if the loose corner is there, a neighbour lies behind it or a road ends at its top, where the two would look like one line.
    const roadsIn = l.ways.filter((w) => w.road.a === p.id || w.road.b === p.id);
    const [foot] = [-0.66, seat ? 0.88 : 0.44, -0.36, 0.12].map((k): [Point, number] => {
      const at: Point = [patch.at[0] + patch.radius * k, patch.at[1] - patch.radius * 0.24], cloth: Point = [at[0] + 6, at[1] - 36];
      return [at, (as === 'guarded' && patch.loose.fold.some((q) => far(q, at) < 13 || far(q, cloth) < 17) ? 1 : 0) + ([...l.patches.values()].some((o) => o !== patch && far(cloth, o.at) < o.radius + 8) ? 2 : 0) + (roadsIn.some((w) => away([at[0], at[1] - 48], w.line) < 9 || away([at[0] + 8, at[1] - 36], w.line) < 9) ? 1.5 : 0)];
    }).reduce((a, b) => (b[1] < a[1] ? b : a));
    const mark = markSpot(p, l, patchAs, as, seat, p.garrisoned.value ? [...taken, { at: [foot[0] + 6, foot[1] - 32], room: 13 }] : taken);
    done.push({
      id: `mark ${p.id}`, sig: `${power.mark} ${mark.on && solid} ${print([mark.at])}`, layer: 'hold', z: 3 + y, box: round(mark.at, 11),
      make: () => ({ stitches: sew(markOf(power.mark), { x: mark.at[0], y: mark.at[1], size: 17, yarn: 0.72 }, { mark: mark.on && solid ? palette.ink : palette.bone }, `mark ${p.id}`) }),
    });
    if (p.garrisoned.value) {
      done.push({
        id: `standard ${p.id}`, sig: `${thread} ${power.id} ${print([foot])}`, layer: 'hold', z: 3 + y, box: { left: foot[0] - 20, top: foot[1] - 56, right: foot[0] + 22, bottom: foot[1] + 12 },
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
/**
 * Somebody has cut a town out of the cloth, with shears and in a hurry: straight snips, and twice he went too far. One sees the table. Of every road that led
 * there the last stitches hang in the air.
 */
function cutting(id: PlaceId, l: Lay, v: MapView, ground: string): Item {
  const patch = l.patches.get(id)!, reach = 1.07, ends = l.ways.flatMap((w) => (w.road.a === id ? [w.line] : w.road.b === id ? [[...w.line].reverse()] : []));
  return {
    id: `cut ${id}`, sig: `${ground} ${print(patch.edge, ...ends)}`, layer: 'land', z: 9, box: round(patch.at, patch.radius * 1.5 + 12),
    make: () => {
      const h = hand(`cut ${id}`), n = patch.edge.length, marks = Array.from({ length: 11 }, (_, i) => Math.floor(((i + about(h, 0.55)) / 11) * n + n) % n).sort((a, b) => a - b);
      const edge = marks.map((i): Point => { const q = patch.edge[i]!, by = reach + h() * 0.07; return [patch.at[0] + (q[0] - patch.at[0]) * by, patch.at[1] + (q[1] - patch.at[1]) * by]; });
      const snips = [Math.floor(h() * 4), 5 + Math.floor(h() * 4)].map((i): Point[] => { const a = edge[i]!, b = edge[(i + 1) % edge.length]!, d = far(a, b) || 1, on = 7 + h() * 5; return [b, [b[0] + ((b[0] - a[0]) / d) * on, b[1] + ((b[1] - a[1]) / d) * on]]; });
      const hanging = ends.flatMap((line, k): Stitch[] => {
        const i = line.findIndex((q) => !inside(q, edge)), out = line[i], from = line[i + 4] ?? line[line.length - 1]!;
        if (i < 0 || !out) return [];
        // It still knows the way it was sewn, and then it does not know where to go.
        const turn = Math.atan2(out[1] - from[1], out[0] - from[0]), long = 19 + h() * 9, sway = (k % 2 ? 1 : -1) * (0.7 + h() * 0.5), way: Point[] = [[from[0], from[1]], out];
        let [x, y] = out, to = turn;
        for (let s = 0; s < long; s += 1.8) { to += sway * 0.16 * Math.sin((s / long) * 5); x += Math.cos(to) * 1.8; y += Math.sin(to) * 1.8; way.push([x, y]); }
        return stem(way.slice(1), 2.6, palette.bone, `cut ${id} ${k}`, 1.4);
      });
      return { stitches: [], gone: { edge, snips, hanging } };
    },
  };
}
/** The mark of the house stands upright on bare cloth close to the edge, above the place if it can, because the name stands below. If no side is free it stands on the patch, in ink. `sewn` is the patch as it really is: without the corner that has come loose. */
function markSpot(p: KnownPlace, l: Lay, sewn: Patch, as: Sewing, seat: boolean, taken: readonly Taken[]): { at: Point; on: boolean } {
  const patch = l.patches.get(p.id)!;
  for (const d of [-52, -128, -28, -152, -90, 14, 166, 40, 140]) {
    const t = (d * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    // The corner of the scrap that lies farthest that way.
    const out = patch.edge.reduce((most, q) => { const u = q[0] - patch.at[0], w = q[1] - patch.at[1], turn = Math.abs(u * s - w * c); return turn < 9 && u * c + w * s > 0 ? Math.max(most, u * c + w * s) : most; }, 0);
    const at: Point = [patch.at[0] + c * (out + 10), patch.at[1] + s * (out + 10)];
    const free = [...l.patches.values()].every((o) => o === patch ? !inside(at, o.edge) : far(at, o.at) > o.radius * 1.25 + 8) && l.ways.every((w) => away(at, w.line) > 11) && l.rivers.every((r) => away(at, r.line) > 17) && taken.every((q) => far(at, q.at) > q.room + 9);
    if (free) return { at, on: false };
  }
  // On the filling, then, and all of it: clear of the roofs if that can be, and as far from the edge as it has to be.
  const roof = village(p, sewn, as, seat).put, box = about2(sewn.edge, 0), depth = (q: Point): number => (inside(q, sewn.edge) ? Math.min(...sewn.edge.map((e) => far(e, q))) : -1);
  let best: Point = patch.at, most = -Infinity;
  for (let y = box.top + 8; y < box.bottom - 6; y += 4) for (let x = box.left + 8; x < box.right - 6; x += 4) {
    const q: Point = [x, y], clear = Math.min(14, ...roof.map((b) => Math.hypot((x - b.at[0]) / (b.size * 0.5 + 8), (y - b.at[1] + b.size * 0.36) / (b.size * 0.42 + 8)) * 14)), worth = Math.min(10, depth(q)) * 3 + clear - y * 0.01 - Math.max(0, ...taken.map((t) => t.room + 6 - far(q, t.at))) * 2;
    if (worth > most) [best, most] = [q, worth];
  }
  return { at: best, on: true };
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

interface Building { m: string; at: Point; size: number }
/** Where every building of a place stands, and how far the front row reaches. */
function village(p: KnownPlace, patch: Patch, as: Sewing, seat: boolean): { put: Building[]; front: number; west: number; east: number } {
  const h = hand(`houses ${p.id}`);
  // The middle of the scrap, which is not where the place is if a river or a neighbour has cut into it.
  const ys = patch.edge.map((q) => q[1]), high = Math.max(...ys) - Math.min(...ys), cy = Math.min(...ys) + high / 2, reach = (y: number): [number, number] => {
    // How wide the scrap is from the roof down to the doorstep.
    let [from, to] = [-Infinity, Infinity];
    for (const at of [y - 13, y - 6, y]) { const [a, b] = spans([{ points: patch.edge, closed: true }], at).reduce<readonly [number, number]>((best, q) => (q[1] - q[0] > best[1] - best[0] ? q : best), [patch.at[0], patch.at[0]]); from = Math.max(from, a); to = Math.min(to, b); }
    return from < to ? [from, to] : [patch.at[0], patch.at[0]];
  };
  const [near, off] = reach(cy + 6), cx = (near + off) / 2, n = roofs(p), size = 23, camp = p.kind === 'camp', lines = camp ? 1 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : 4, kinds = HOMES[p.kind in HOMES ? (p.kind as keyof typeof HOMES) : 'camp'];
  // Two ways of building in each place, so that one can tell one town from the next.
  const first = hash(`${p.people} builds`) % kinds.length, own = [kinds[first]!, kinds[(first + 1 + (hash(p.id) % (kinds.length - 1))) % kinds.length]!];
  const put: Building[] = [];
  if (camp) {
    // Everybody who moves leaves room beside their cart. A tent or two behind, and in front a hurdle, or a third tent, and the cart.
    const y = cy + high * 0.2, [from, to] = reach(y), [back, end] = reach(y - high * 0.34), turn = hash(p.id) % 2 ? 1 : -1, mid = (from + to) / 2, gap = Math.min(15, (to - from) / 4), m = (back + end) / 2;
    if (n > 3) put.push({ m: 'map.tent', at: [m - gap * 0.95 + about(h, 2), y - high * 0.33], size: 23 }, { m: 'map.tent', at: [m + gap * 0.95 + about(h, 2), y - high * 0.31], size: 21 });
    else put.push({ m: 'map.tent', at: [m + turn * 4 + about(h, 3), y - high * 0.32], size: 25 });
    put.push({ m: hash(`${p.id} hurdle`) % 2 ? 'map.hurdle' : 'map.tent', at: [mid - turn * gap, y + about(h, 2)], size: 20 }, { m: 'map.wagon', at: [mid + turn * gap, y + 2 + about(h, 1)], size: 21 });
  }
  let left = camp ? 0 : n;
  for (let row = 0; row < lines && left > 0; row++) {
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
  if (middle && seat && !camp) Object.assign(middle, { m: 'map.hall', size: 25 + patch.radius * 0.22 });
  const front = Math.max(...put.map((b) => b.at[1])), ends = reach(front), west = Math.max(ends[0] - 5, Math.min(...put.map((b) => b.at[0] - b.size * 0.62))), east = Math.min(ends[1] + 5, Math.max(...put.map((b) => b.at[0] + b.size * 0.62)));
  if (p.kind === 'harbour' && as !== 'burned') put.push({ m: 'map.boat', at: [cx - patch.radius * 0.35, cy + high * 0.5 + 3], size: 24 });
  extras(p).forEach((m, i) => { const big = m === 'map.oven' ? 14 : 23, y = front + 3 - i * 4, [from, to] = reach(y); put.push({ m, at: [Math.min(to - big * 0.4, Math.max(from + big * 0.4, cx + (i % 2 ? -1 : 1) * patch.radius * (0.5 + 0.12 * i))), y], size: big }); });
  if (as === 'burned') for (const b of put) b.m = 'map.ruin';
  put.sort((a, b) => a.at[1] - b.at[1]);
  return { put, front, west, east };
}
function houses(p: KnownPlace, patch: Patch, as: Sewing, seat: boolean, wall: 0 | 1 | 2): Stitch[] {
  const h = hand(`${p.id} turned`), solid = as !== 'said' && as !== 'heard-of' && as !== 'free', roof = hash(`${p.people} roof`) % 2 ? palette.rose : palette.clay, { put, front, west, east } = village(p, patch, as, seat);
  const roles: Roles = { 'cloth-a': roof, 'cloth-b': palette.bone, ...(!solid && ({ ink: palette.bone } as Roles)) };
  const stitches = put.flatMap((b, i) => stand(solid || as === 'free' ? motif(b.m) : hollow(motif(b.m)), b.at, b.size, roles, `${p.id} ${i}`, { mirrored: h() < 0.5 }));
  if (wall > 0 && as !== 'burned') {
    // It runs straight along the front of the houses. With its ends up it looked like a boat.
    const line = Array.from({ length: 13 }, (_, i): Point => [west + (i / 12) * (east - west), front + 4.5 - ((i / 6 - 1) ** 2) * 0.8]);
    stitches.push(...bank(line, wall === 2 ? 2 : 1, solid, `wall ${p.id}`));
  }
  return stitches;
}
/** What nobody has seen for certain has no filling, and of a tent or a cart only the outline. More lines than that would run together. */
const hollow = (m: Motif): Motif => {
  const lines = m.strokes.filter((s) => s.stitch !== 'satin' && s.stitch !== 'rows');
  return { ...m, strokes: /tent|hurdle|wagon/.test(m.id) ? lines.filter((s) => s.thread === 'ink').slice(0, m.id === 'map.wagon' ? 3 : 1) : lines };
};
/** An earth bank is a thick rope of clay. The better wall has a level fence of battens on it, held by one rail. What is only said to be there is a line. */
function bank(line: Point[], wall: 1 | 2, solid: boolean, key: string): Stitch[] {
  const up = (by: number) => line.map((p): Point => [p[0], p[1] - by]), first = line[0]!, last = line[line.length - 1]!;
  if (!solid) return wall === 1 ? stem(line, 1.6, palette.clay, key, 1) : [...stem(line, 1.4, palette.bone, key, 0.8), ...stem(up(5), 1.4, palette.bone, `${key} b`, 0.8)];
  const earth = [...stem(line, 4.6, palette.ink, `${key} under`, 1.2), ...stem(up(0.7), 3, palette.clay, key, 1.1)];
  if (wall === 1) return earth;
  // Battens as high as the door of a house, one rail, and in the middle the gate.
  const n = Math.round((last[0] - first[0]) / 2.6) | 1, half = (n - 1) / 2, high = 8, gate = [half - 2, half + 2].map((i): Point => [first[0] + ((i + 0.5) / n) * (last[0] - first[0]), walkY(line, (i + 0.5) / n)]) as [Point, Point];
  const battens = Array.from({ length: n }, (_, i): Point => [first[0] + ((i + 0.5) / n) * (last[0] - first[0]), walkY(line, (i + 0.5) / n)]).filter((_, i) => Math.abs(i - half) > 2);
  const rail = (part: readonly Point[], i: number): Stitch[] => stem(part.map((p): Point => [p[0], p[1] - high + 3.2]), 1.2, palette.clay, `${key} rail ${i}`, 1), post = (p: Point, w: number, thread: string, to: number): Stitch[] => stem([[p[0], p[1] - 1], [p[0], p[1] - to]], w, thread, `${key} post ${p[0]} ${w}`, 1.5);
  return [
    ...battens.flatMap((p, i) => stem([[p[0], p[1] - 1], [p[0], p[1] - high - 0.6]], 3.3, palette.ink, `${key} b${i}`, 1.5)),
    ...battens.flatMap((p, i) => stem([[p[0], p[1] - 1], [p[0], p[1] - high + 0.5]], 1.7, shade(palette.bone, i % 4 === 1 ? -60 : -25), `${key} i${i}`, 1.5)),
    ...[battens.slice(0, battens.length / 2), battens.slice(battens.length / 2)].flatMap(rail), ...earth,
    ...[0.1, 0.37, 0.63, 0.9].flatMap((t, i) => { const x = gate[0][0] + t * (gate[1][0] - gate[0][0]); return stem([[x, gate[0][1] + 1], [x, gate[0][1] - high - 1]], 3.4, palette.ink, `${key} gate ${i}`, 1.5); }),
    ...gate.flatMap((p) => [...post(p, 3.6, palette.ink, high + 4), ...post(p, 2, palette.clay, high + 3.4)]), ...stem([[gate[0][0] - 2, gate[0][1] - high - 2], [gate[1][0] + 2, gate[1][1] - high - 2]], 2, palette.clay, `${key} lintel`, 1),
  ];
}
const walkY = (line: Point[], t: number): number => {
  const k = t * (line.length - 1), i = Math.min(line.length - 2, Math.floor(k));
  return line[i]![1] + (line[i + 1]![1] - line[i]![1]) * (k - i);
};

// ------------------------------------------------------------------ people on the road

/** What hangs on the pole beside the strips differs from house to house. */
export const standardOf = (power: KnownPower | undefined): string => (hash(`standard ${power?.id}`) % 2 ? 'map.standard' : 'map.standard-jaw');
/** Men stand in one or two rows, one for about forty. */
function ranks(b: KnownBand): { many: number; wide: number } {
  const many = Math.min(12, Math.max(2, Math.round(b.men.value / 40) + 1));
  return { many, wide: many <= 4 ? many : Math.ceil(many / 2) };
}
function band(b: KnownBand, at: Point, powers: ReadonlyMap<PowerId, KnownPower>, now: Minute): Item {
  const power = powers.get(b.whose), old = faded(b.at.asOf, now), thread = threadOf(power), loose = b.at.how === 'told' || b.at.how === 'guessed';
  const { many, wide } = ranks(b);
  return {
    id: `band ${b.id}`, sig: `${thread} ${b.whose} ${power?.mark} ${many} ${loose} ${old} ${print([at])}`, layer: 'hold', z: 5 + at[1] / 10_000,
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

/** Beside a town, on the far bank or on its own if that is known, where there is most room for something `wide` to either side: in one of the directions given. The first wins a tie. */
function open(patch: Patch, l: Lay, wide: number, degrees: readonly number[], taken: readonly Taken[], across?: boolean): Point {
  let at = patch.at, best = -Infinity;
  // If everything round the town is taken, a little further out.
  for (const ring of [0, 34, 68]) {
    if (best > 1) break;
    for (const d of degrees) {
      const t = (d * Math.PI) / 180, x = patch.at[0] + Math.cos(t) * (patch.radius * 1.06 + wide + 8 + ring), y = patch.at[1] + Math.sin(t) * (patch.radius * 0.9 + 14 + wide * 0.4 + ring) + 9;
      let room = 34 - ring * 0.2;
      // Whoever stands on the far bank has the river between himself and the town.
      if (across !== undefined && l.rivers.some((r) => parts(r.line, patch.at, [x, y - 8])) !== across) room -= across ? 60 : 12;
      for (const q of [[x, y], [x - wide, y - 10], [x + wide, y - 10], [x, y - 14 - wide * 0.6], [x + wide * 0.3, y - 12 - wide]] as const) {
        for (const o of l.patches.values()) if (o !== patch) room = Math.min(room, far(q, o.at) - o.radius);
        for (const w of l.ways) room = Math.min(room, away(q, w.line) * 1.4);
        for (const r of l.rivers) room = Math.min(room, away(q, r.line) * 1.2 - 4);
        for (const c of taken) room = Math.min(room, far(q, c.at) - c.room);
        if (q[0] < CLOTH.left + 16 || q[0] > CLOTH.right - 16 || q[1] < CLOTH.top + 16 || q[1] > CLOTH.bottom - 16 || wet(q, l)) room = Math.min(room, -20);
      }
      if (room > best + 2) [best, at] = [room, [x, y]];
    }
  }
  return at;
}
/** What stands somewhere already, and how near one may come to its middle. */
interface Taken { at: Point; room: number }

function me(v: MapView, l: Lay, taken: readonly Taken[]): Item {
  let at: Point, afloat = false;
  if (typeof v.at === 'string') {
    const p = l.patches.get(homeOf(v.at))!;
    at = open(p, l, 9, [120, 60, 150, 30, 180, 0, 90, 210, 330, 240, 300, 270, 135, 45, 165, 15, 195, 345], taken);
  } else {
    const { road: [a, b], left, due } = v.at, t = Math.min(1, Math.max(0, (v.now - left) / Math.max(1, due - left))), way = journey(v, l, homeOf(a), homeOf(b));
    at = way.line[Math.round(t * (way.line.length - 1))]!;
    afloat = way.water;
  }
  return {
    id: 'me', sig: `${print([at])} ${afloat}`, layer: 'hold', z: 9, box: round(at, 20, 40),
    make: () => ({ stitches: [
      ...figure('stands', afloat ? [at[0] - 2, at[1] - 1] : at, 31, { head: 'back', 'cloth-a': 'saffron', 'cloth-b': 'clay', skin: palette.skin[2]!, hair: palette.clay }, 'me', { yarn: 0.42 }),
      // On the water you stand in a boat, and one does not see your feet.
      ...(afloat ? [...satin(BOAT.map(([x, y]): Point => [at[0] + x, at[1] + y]), 0, palette.clay, 'my boat', 1.5), ...stem([...BOAT, BOAT[0]!].map(([x, y]): Point => [at[0] + x, at[1] + y]), 1.5, palette.ink, 'my boat edge')] : []),
    ] }),
  };
}
const BOAT: readonly Point[] = [[-17, -8], [-9, -5.5], [0, -5], [9, -5.5], [17, -8], [13, -1], [7, 3], [0, 4], [-7, 3], [-13, -1]];
/** The road, the river or the shore between two places, from where it leaves the one scrap to where it reaches the other. */
export function journey(v: MapView, l: Lay, a: PlaceId, b: PlaceId): { line: Point[]; water: boolean } {
  const from = l.patches.get(a), to = l.patches.get(b), A: Point = from?.at ?? [0, 0], B: Point = to?.at ?? A, kind = v.roads.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))?.kind;
  const near = (line: readonly Point[], p: Point): number => line.reduce((best, q, i) => (far(q, p) < far(line[best]!, p) ? i : best), 0);
  const way = l.ways.find((w) => (w.road.a === a && w.road.b === b) || (w.road.a === b && w.road.b === a)), waters = kind === 'river' ? l.rivers.map((r) => r.line) : kind === 'coast' && l.coast ? [l.coast.map((q): Point => [q[0], q[1] + 17])] : [];
  const water = waters.map((line) => ({ line, i: near(line, A), j: near(line, B) })).sort((p, q) => far(p.line[p.i]!, A) + far(p.line[p.j]!, B) - far(q.line[q.i]!, A) - far(q.line[q.j]!, B))[0];
  const line = way ? (way.road.a === a ? way.line : [...way.line].reverse())
    : water && water.i !== water.j ? (water.i < water.j ? water.line.slice(water.i, water.j + 1) : water.line.slice(water.j, water.i + 1).reverse())
    : Array.from({ length: 33 }, (_, i): Point => [A[0] + ((B[0] - A[0]) * i) / 32, A[1] + ((B[1] - A[1]) * i) / 32]);
  // Whoever has left is outside the town, and whoever is not there yet is too.
  const on = (q: Point, p: Patch | undefined): boolean => p !== undefined && (inside(q, p.edge) || inside([q[0], q[1] - 6], p.edge)), start = line.findLastIndex((q) => on(q, from)) + 1, stop = line.findIndex((q, i) => i >= start && on(q, to)), out = line.slice(start, stop < 0 ? undefined : stop);
  return { line: out.length > 0 ? out : [line[line.length >> 1]!], water: !way && water !== undefined };
}
