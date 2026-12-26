/** Somebody at the table: head, hair, clothes, and the thread that all of it is sewn in. */
import { fade, palette, shade, type Stitch } from '@holds/cloth';
import { beard, hair, type BeardStyle, type HairStyle } from './hair.ts';
import { calm, ear, head, skull, STUFF, type Head, type HeadDesign, type Mood } from './head.ts';
import { chance, edges, even, pieces, satin, smooth, stem, type XY } from './sew.ts';
import type { Hands, Reach, Thing } from './gestures.ts';
import { hand, lathe, tube } from './hands.ts';
import type { Uneven } from './person.ts';
import { form, look, turned, turner, type Form, type P3, type Place } from './solid.ts';
import { arm, chest, cloak, dress, hood, shoulders, woven, type Build, type Cloth, type Garment, type Part, type Seam } from './wear.ts';

/** `name` tells a test what it is looking at. */
export interface Felt { outline: XY[]; colour: string; name?: 'pupil' }
/** `shape` is the dye of a figure nobody has met yet. */
export interface Work { felt: Felt[]; stitches: Stitch[]; shape: string }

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
  garment: Garment;
  dyes: string[];
  cloak?: [string, string];
  hood?: [string, string];
  uneven?: Uneven;
  /** Ears grow with age, and a child is smaller. */
  grown?: number;
  small?: number;
}
export interface Shot { w: number; h: number; place: Place; yaw: number; pitch: number; roll: number; body: number; key: string; thread?: number; hands?: Hands & { side: -1 | 1 } }

/** Areas of the face that thread does not cross. */
const PATCH = { skin: 1, lid: 2, white: 3, iris: 4, pupil: 5, upper: 6, lower: 7, gap: 8, teeth: 9 } as const;
const LIGHT = (() => { const l = [-0.5, -0.56, 0.66], n = Math.hypot(...l); return l.map((v) => v / n) as P3; })();
const bell = (d: number): number => Math.exp(-d * d);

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

export function figure(who: Looks, mood: Mood = calm, shot: Shot): Work {
  const { design: d, uneven } = who, h = head(d, uneven ? { ...mood, brow: [mood.brow[0] + uneven.brow[0], mood.brow[1] + uneven.brow[1]], corners: [mood.corners[0] + uneven.mouth, mood.corners[1] - uneven.mouth] } : mood), px = shot.place.scale, W = shot.thread ?? 1.4, roll = chance(shot.key, 'form');
  const bent = turner({ yaw: shot.yaw, pitch: shot.pitch, roll: shot.roll, pivot: [0, 66, -22], move: [0, 0, 0] });
  // One half of every face is a little wider than the other, and hangs a little lower.
  const turn = (p: P3): P3 => (uneven ? bent([p[0] * (1 + uneven.side * Math.sign(p[0])) + uneven.lean * p[1], p[1] + uneven.lean * p[0] * 1.4, p[2]]) : bent(p));
  const trunk = turner({ yaw: shot.body, pitch: 0, roll: 0, pivot: [0, 120, -18], move: [0, 0, 0] });

  const skin = skinDyes(who.skin), flesh: Cloth = { dyes: [skin], rim: skin[5]!, dark: skin[0]!, long: 9 + 3 * px, w: 1, gap: 1.02, lift: 0, depth: 1 };
  // The palm of a hand is paler than its back, and the darker the skin, the more so.
  const handy: Cloth = { ...flesh, dyes: [skin, skin.map((c, i) => shade(c, i < 2 ? 0 : 8 + 7 * who.skin))], pick: (u) => (u > 0.5 ? 1 : 0) };
  const locks = hairDyes(who.hair), hairy: Cloth = { dyes: [locks], rim: who.hair === 0 ? palette['hair-rim'] : locks[5]!, dark: locks[0]!, long: 20, w: 1, gap: 1.04, lift: -0.06, depth: 1.15 };
  const parts: Part[] = [], seams: (Seam & { turn: (p: P3) => P3 })[] = [];
  const add = (f: Form, cloth: Cloth, by: (p: P3) => P3): void => { parts.push({ form: turned(f, by), cloth }); };

  add({ ...skull(h, Math.min(1, 0.45 + 0.5 * px)), closed: true }, flesh, turn);
  const ears = ([-1, 1] as const).map((side) => ear(h, side, who.grown));
  for (const e of ears) add(e.shell, flesh, turn);
  const at = shoulders(who.build), over = shoulders(who.build, true);
  add(neck(h), flesh, (p) => { const t = Math.min(1, Math.max(0, (p[1] - 62) / 60)), a = turn(p), b = trunk(p); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; });
  add(chest(at), flesh, trunk);
  if (who.style) for (const f of hair(h, who.style, roll)) add(f, hairy, turn);
  if (who.beard) for (const f of beard(h, who.beard, roll)) add(f, { ...hairy, long: 14 }, turn);
  const worn = [dress(who.garment, at, over, who.dyes, roll), ...(who.cloak ? [cloak(over, who.cloak[0], who.cloak[1], roll)] : [])];
  for (const w of worn) { for (const p of w.parts) add(p.form, p.cloth, trunk); for (const q of w.seams) seams.push({ ...q, turn: trunk }); }
  if (who.hood) { const w = hood(h, who.hood[0], who.hood[1], true); for (const p of w.parts) add(p.form, p.cloth, turn); }

  if (shot.hands) {
    // Hands lie where the table is, whichever way the body has turned.
    const doing = shot.hands, table = (shot.h - shot.place.y) / px, k = 0.98 * (0.4 + 0.6 * who.build.wide), sleeve = woven([who.dyes[who.garment === 'mantle' || who.garment === 'cape' ? 1 : 0] ?? who.dyes[0]!]);
    const spot = (r: Reach, side: number, [x, up, z]: P3): P3 => (r.face ? turn([side * x, up, z]) : [side * x, table - up, z]);
    ([-1, 1] as const).forEach((side, i) => {
      const r = side === doing.side ? doing.lead : doing.other, top = trunk([side * 93 * who.build.wide, 150 + who.build.drop, -18]), layer = 20 + 10 * i;
      let line: [P3, P3, P3] = [top, [side * 100 * who.build.wide, table + 12, 0], [side * 70, table + 60, 50]];
      if (r) {
        const h = hand(side, { at: spot(r, side, [r.x, r.up, r.z]), to: [side * r.to[0], r.to[1], r.to[2]], back: [side * r.back[0], r.back[1], r.back[2]], curl: r.curl, spread: r.spread }, k, layer);
        const elbow: P3 = r.elbow ? [side * r.elbow[0], table - r.elbow[1], r.elbow[2]] : [side * (r.up > 34 ? 112 : 108) * who.build.wide, table - (r.up > 34 ? 16 : 22), r.up > 34 ? 40 : 14];
        line = [top, elbow, h.wrist];
        for (const f of h.forms) add(f, handy, (p) => p);
      }
      const w = arm(line, { size: who.build.wide, bare: doing.bare ?? false, skin: flesh, cloth: sleeve, trim: who.dyes[1] ?? palette.bone, layer: layer + 6, roll });
      for (const p of w.parts) add(p.form, p.cloth, (q) => q);
      for (const q of w.seams) seams.push({ ...q, turn: (p) => p });
    });
    doing.things.forEach((t, i) => { const w = thing(t, doing.side, table, 40 + 2 * i); for (const p of w.parts) add(p.form, p.cloth, (q) => q); for (const q of w.seams) seams.push({ ...q, turn: (p) => p }); });
  }

  // From here on `stuff` in the view is the number of the part, plus one.
  const grain = Math.min(2.2, Math.sqrt(240_000 / (shot.w * shot.h)));
  const s = look(parts.map((p, i) => ({ ...p.form, stuff: i + 1 })), shot.w, shot.h, grain, shot.place);
  const is = (m: number): number => (s.stuff[m] ? parts[s.stuff[m]! - 1]!.form.stuff : STUFF.none);

  // What lies where on the face: only near the eyes and the mouth does anything but skin.
  const n = s.z.length, patch = new Uint8Array(n);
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
      if (y <= top) { if (y > e.crease(u)) patch[m] = PATCH.lid; } else if (y < e.bottom(u)) {
        const r = Math.hypot(x - e.iris.x, y - e.iris.y) / e.iris.r;
        patch[m] = r < 0.46 ? PATCH.pupil : r < 1 ? PATCH.iris : PATCH.white;
      }
    } else if (y > lipTop && y < lipLow && Math.abs(x) < lipEnd) {
      const l = h.lips(x / lipEnd);
      if (y > l.top && y < l.mid[0]) patch[m] = PATCH.upper; else if (y >= l.mid[1] && y < l.bottom) patch[m] = PATCH.lower;
      else if (y >= l.mid[0] && y < l.mid[1]) patch[m] = y < l.mid[0] + 5 && Math.abs(x) > d.mouth.gap ? PATCH.teeth : PATCH.gap;
    }
  }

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
    t -= 0.24 * bell((y - d.eye.y + 4) / 11) * bell((x - e.x + side * 6) / 15);
    t -= 0.16 * bell((y - d.nose.base - 2) / 3.5) * bell(x / (d.nose.wings + 2));
    t -= 0.12 * bell((y - d.mouth.y - d.mouth.lower - 7) / 4) * bell(x / 17);
    warm = 0.42 * bell((Math.abs(x) - d.cheek.x + 6) / 13) * bell((y - d.cheek.y - 12) / 12) + 0.3 * bell((x - h.noseX(y)) / 9) * bell((y - d.nose.tip) / 8);
    return p === PATCH.lid ? t + 0.1 : p === PATCH.upper ? t - 0.12 : t;
  };

  const rose = palette.rose, lip = [shade(rose, -90), shade(rose, -55), shade(rose, -15), shade(rose, 40)], deep = who.skin > 3;
  const greys = hairDyes(4), whites = hairDyes(5), { grey = 0, white = 0 } = who;
  const colour = (m: number, r: number): string | null => {
    const t = toned(m) + (r - 0.5) * 0.13;
    switch (patch[m]) {
      case PATCH.white: return shade(palette.bone, t < 0.55 ? -60 : 0);
      case PATCH.iris: return shade(who.iris, r < 0.4 ? -40 : r > 0.8 ? 35 : 0);
      case PATCH.pupil: case PATCH.gap: return palette.soot;
      case PATCH.teeth: return shade(palette.bone, -25);
      case PATCH.upper: return deep ? shade(lip[Math.max(0, Math.min(1, Math.floor(t * 2.6)))]!, -20) : lip[Math.max(0, Math.min(2, Math.floor(t * 3)))]!;
      case PATCH.lower: return lip[Math.max(0, Math.min(deep ? 2 : 3, Math.floor(t * (deep ? 2.7 : 4))))]!;
    }
    const cloth = parts[s.stuff[m]! - 1]!.cloth, dyes = cloth.dyes[cloth.pick?.(s.u[m]!, s.v[m]!) ?? 0]!, k = Math.min(dyes.length - 1, Math.max(0, Math.floor(t * dyes.length)));
    if (dyes === locks && grey > 0) { const g = (r * 7.919) % 1; if (g < grey) return ((r * 31.7) % 1 < white ? whites : greys)[k]!; }
    if (r < warm * 1.5 && k > 1) return fade(rose, dyes[k]!, deep ? 72 : 60);
    return dyes[k]!;
  };

  const work: Work = { felt: [], stitches: [], shape: shade(palette.grey, -100) };
  const lay = (label: Uint8Array, dye: (label: number) => string, name?: Felt['name']): void => { for (const e of edges(s, label)) work.felt.push({ outline: smooth(e.points, 1.1 * grain, true), colour: dye(e.label), ...(name && { name }) }); };
  lay(s.stuff, (i) => { const dyes = parts[i - 1]!.cloth.dyes[0]!; return dyes === locks && grey > 0.45 ? (white > 0.5 ? whites : greys)[2]! : dyes[2]!; });
  const some = (from: number, to: number): Uint8Array => patch.map((p) => (p >= from && p <= to ? 1 : 0));
  lay(some(PATCH.white, PATCH.pupil), () => palette.bone);
  lay(some(PATCH.iris, PATCH.pupil), () => shade(who.iris, -40));
  lay(some(PATCH.pupil, PATCH.pupil), () => palette.soot, 'pupil');

  // Areas: the patches of the face by their number, and every other layer from 20 on.
  const area = new Uint8Array(n), how = new Map<number, Cloth>();
  for (let m = 0; m < n; m++) {
    const i = s.stuff[m]!, p = patch[m]!;
    if (i === 0 || p === PATCH.pupil) continue;
    area[m] = p > 1 ? p : 20 + s.layer[m]!;
    if (!how.has(area[m]!)) how.set(area[m]!, parts[i - 1]!.cloth);
  }
  work.stitches.push(...satin(s, {
    area, thread: colour, key: `${shot.key}/satin`,
    how: (a) => { if (a === PATCH.white || a === PATCH.iris) return { long: 5, w: W * 0.8, gap: W * 0.85 }; const c = how.get(a)!; return { long: c.long, w: W * c.w, gap: W * c.gap }; },
    way: (m) => (patch[m] === PATCH.iris ? [0.1, 1] : patch[m] === PATCH.white ? [1, 0.05] : null),
  }));

  // Lines on a surface: a point of it, its place in the picture, and whether something stands before it.
  const place = (p: P3, by: (p: P3) => P3): { at: XY; open: boolean } => {
    const q = by(p), x = q[0] * px + shot.place.x, y = q[1] * px + shot.place.y, i = Math.floor(x * grain), j = Math.floor(y * grain);
    return { at: [x, y], open: i < 0 || j < 0 || i >= s.w || j >= s.h || s.z[j * s.w + i]! < q[2] + 3 };
  };
  const line = (points: P3[], w: number | ((t: number) => number), dye: string, by = turn, least = 2): void => {
    const p = points.map((q) => place(q, by));
    for (const piece of pieces(p.map((a) => a.at), (i) => p[i]!.open, false, least)) work.stitches.push(...stem(even(piece, 1), w, dye));
  };
  const on = (x: number, y: number, up = 1.5): P3 => [x, y, h.z(x, y) + up];
  const along = (a: number, b: number, f: (u: number) => P3, k = 24): P3[] => Array.from({ length: k + 1 }, (_, i) => f(a + ((b - a) * i) / k));

  // Edges: every form is edged where something farther off begins. Against the dark table in a light thread, against itself in a dark one.
  for (const e of edges(s, s.layer)) {
    const p = smooth(e.points, 1.8 * grain, true);
    const edge = e.points.map((_, i) => { const b = e.beyond[i]!; return b < 0 ? 0 : s.layer[b] === 0 ? 1 : s.z[b]! < s.z[e.within[i]!]! - 1 ? 2 : 0; });
    const cloth = parts[s.stuff[e.within[0]!]! - 1]!.cloth;
    for (const kind of [1, 2]) for (const piece of pieces(p, (i) => edge[i] === kind, true, 4)) work.stitches.push(...stem(even(piece, 1), W * 1.15, kind === 1 ? cloth.rim : cloth.dark));
  }
  for (const e of ears) for (const l of e.lines) line(l, W * 0.9, skin[0]!);
  for (const q of seams) line(q.points, W * q.w, q.thread, q.turn);

  const dark = palette.soot, brown = skin[0]!, soft = skin[1]!;
  for (const side of [-1, 1] as const) {
    const e = h.eye(side), { nose } = d, nx = h.noseX(nose.base);
    line(along(-0.99, 1.08, (u) => on(e.at(u), e.top(Math.min(1, u)) - (u > 1 ? 1.2 : 0.3), 3)), (t) => W * (1.1 + 0.9 * Math.sin(Math.PI * Math.min(1, t * 1.05))), dark);
    line(along(-0.9, 0.98, (u) => on(e.at(u), e.bottom(u) + 0.4, 3)), W * 0.85, brown);
    line(along(-0.8, 1.02, (u) => on(e.at(u), e.crease(Math.min(1, u)), 2)), W * 0.9, brown);
    line(along(0, 1, (t) => { const a = -2.1 + t * 2.9; return on(nx + side * (nose.wings - 1.5 + 3.2 * Math.cos(a * 0.9)), nose.base - 5 + 6 * Math.sin(a), 2.5); }, 12), W * 0.95, brown);
    line(along(0, 1, (t) => on(nx + side * (nose.wings * 0.32 + t * nose.wings * 0.5), nose.base + 0.5 - 1.5 * Math.sin(Math.PI * t), 3), 8), W * 1.3, dark);
    if (d.fold > 2.6) line(along(0.06, Math.min(1, 0.3 + d.fold * 0.1), (t) => on(side * (nose.wings + 4 + t * (d.mouth.wide - nose.wings + 5)), nose.base - 7 + t * (d.mouth.y - nose.base + 8 + d.fold * 1.6)), 14), (t) => W * (0.35 + 0.08 * d.fold) * (1.2 - 0.6 * t), d.fold > 5 ? brown : soft);
    // The brow is a strip of satin, each stitch laid outwards and up.
    const r = chance(shot.key, 'brow', side), dye = (): string => (r() < grey * 0.8 ? shade(palette.hair[4]!, -30) : shade(palette.hair[who.hair]!, who.hair === 3 ? -70 : 0));
    for (let k = 0; k < 110 * Math.min(1, d.brow.thick); k++) {
      const u = r(), [bx, by] = h.brow(side, u), thick = d.brow.thick * (u < 0.25 ? 0.7 + 1.2 * u : 1.05 - 0.75 * ((u - 0.25) / 0.75));
      const v = (r() - 0.5) * thick, [cx, cy] = h.brow(side, Math.min(1, u + 0.16));
      const a = place(on(bx, by + v + 1.2, 2.5), turn), b = place(on(cx, cy + v * 0.8 - 0.6, 2.5), turn);
      if (a.open && b.open) work.stitches.push({ x1: a.at[0], y1: a.at[1], x2: b.at[0], y2: b.at[1], w: W * 0.95, thread: dye() });
    }
    const g = place(on(e.iris.x - e.iris.r * 0.38, e.iris.y - e.iris.r * 0.42, 3), turn);
    if (g.open && mood.lids[side < 0 ? 0 : 1]! < 0.5) work.stitches.push({ x1: g.at[0] - 0.6, y1: g.at[1] + 0.3, x2: g.at[0] + 0.7, y2: g.at[1] - 0.3, w: W * 1.05, thread: palette.cream });
  }
  {
    const { nose } = d, far = shot.yaw > 4 ? 1 : shot.yaw < -4 ? -1 : 1;
    line(along(0, 1, (t) => { const y = nose.top - 6 + t * (nose.tip - nose.top + 4); return on(h.noseX(y) + far * (nose.bridge * 0.95 + t * t * (nose.wide - nose.bridge) * 0.9), y, 2.5); }, 18), (t) => W * (0.6 + 0.6 * t), soft);
  }
  line(along(-1, 1, (u) => { const l = h.lips(u); return on(l.x, (l.mid[0] + l.mid[1]) / 2, 8); }, 30), (t) => W * (0.8 + 0.7 * Math.sin(Math.PI * t)), d.mouth.apart > 1 || mood.open > 0 ? brown : palette.ink);
  for (const l of d.lines) line(l.at.map(([x, y]) => on(x, y)), W * l.w, brown);
  return work;
}

function neck(h: Head): Form {
  const { neck: k } = h.d;
  return form(56, 26, true, STUFF.neck, 5, (i, j) => {
    const a = ((i / 56) * 2 - 1) * Math.PI, t = j / 25, y = 52 + t * k.long * 1.2, wide = k.wide * (1 + 0.9 * Math.max(0, t - 0.6) ** 1.3);
    const cords = 2.2 * bell((Math.abs(a) - 0.75 + 0.5 * t) / 0.16) + k.apple * bell(a / 0.17) * bell((t - 0.42) / 0.1);
    return { p: [wide * Math.sin(a), y, -20 + 3 * t + (40 * (1 + 0.12 * t) + cords) * Math.cos(a)], along: [0.12, 1], u: 0, v: y };
  });
}

/** Things that hands turn, hold and line up. */
function thing(t: Thing, side: number, table: number, layer: number): { parts: Part[]; seams: Seam[] } {
  const k = t.size ?? 1, at: P3 = [side * t.x, table - t.up, t.z], lean: P3 = t.lean ? [side * t.lean[0], t.lean[1], t.lean[2]] : [0, -1, 0], S = STUFF.metal;
  const of = (f: Form, dye: string, more: Partial<Cloth> = {}): Part => ({ form: f, cloth: woven([dye], { w: 1.05, gap: 1, ...more }) });
  const none: Seam[] = [];
  switch (t.what) {
    case 'cup': return { parts: [of(lathe([[1, 0], [16, 0], [18.5, 8], [21.5, 26], [23, 46], [20.5, 46], [18.5, 26], [15, 8], [1, 6]].map(([r, y]) => [r! * k, y! * k] as [number, number]), at, lean, S, layer), palette.clay)], seams: none };
    case 'jug': return { parts: [of(lathe([[1, 0], [22, 0], [31, 16], [35, 34], [30, 54], [18, 68], [16, 80], [21, 90], [18, 90], [13, 80], [1, 70]].map(([r, y]) => [r! * k, y! * k] as [number, number]), at, lean, S, layer), shade(palette.clay, -25))], seams: none };
    case 'stone': return { parts: [of(tube([{ p: [at[0] - 9, at[1], at[2]], r: 8 }, { p: at, r: 11.5 }, { p: [at[0] + 9, at[1] + 2, at[2]], r: 9 }], { cols: 18, rows: 14, stuff: S, layer, ends: [true, true] }), palette.birch)], seams: none };
    case 'bone': return { parts: [of(tube([{ p: [at[0] - 9, at[1] + 1, at[2]], r: 8.5 }, { p: at, r: 6 }, { p: [at[0] + 9, at[1] - 1, at[2]], r: 9 }], { cols: 18, rows: 16, stuff: S, layer, ends: [true, true], flat: 0.8 }), palette.bone)], seams: none };
    case 'crumb': return { parts: [of(tube([{ p: [at[0] - 2.4, at[1], at[2]], r: 2.6 }, { p: [at[0] + 2.4, at[1], at[2]], r: 3 }], { cols: 10, rows: 8, stuff: S, layer, ends: [true, true] }), palette.birch)], seams: none };
    case 'tally': {
      const end = (d: number): P3 => [at[0] + lean[0] * d, at[1] + lean[1] * d, at[2] + lean[2] * d];
      return { parts: [of(tube([{ p: end(-46), r: 6 }, { p: at, r: 6.4 }, { p: end(46), r: 5.6 }], { cols: 14, rows: 20, stuff: S, layer, ends: [true, true] }), palette.birch)], seams: Array.from({ length: 9 }, (_, i) => { const p = end(-34 + i * 7 + (i > 4 ? 8 : 0)); return { points: [[p[0] - lean[1] * 5, p[1] + lean[0] * 5, p[2] + 6], [p[0], p[1], p[2] + 7], [p[0] + lean[1] * 5, p[1] - lean[0] * 5, p[2] + 6]] as P3[], w: 1.1, thread: palette.ink }; }) };
    }
    case 'needle': return { parts: [], seams: [{ points: [[at[0] - lean[0] * 16, at[1] - lean[1] * 16, at[2] + 8], at, [at[0] + lean[0] * 20, at[1] + lean[1] * 20, at[2] + 8]], w: 1.4, thread: palette.cream }] };
    case 'cloth': return { parts: [of(tube([{ p: [at[0] - 30 * k, at[1] + 4, at[2] - 8], r: 6 * k }, { p: [at[0] - 8 * k, at[1] - 9 * k, at[2]], r: 11 * k }, { p: [at[0] + 14 * k, at[1] - 13 * k, at[2]], r: 9 * k }, { p: [at[0] + 36 * k, at[1] + 3, at[2] - 6], r: 5 * k }], { cols: 20, rows: 24, stuff: S, layer, ends: [true, true], along: [1, 0.3], fold: (a, s) => 1.6 * Math.sin(a * 5 + s * 9) }), palette.bone, { w: 1.2, gap: 1.1 })], seams: none };
    case 'bird': return { parts: [of(tube([{ p: [at[0] - 26, at[1] + 6, at[2]], r: 3 }, { p: [at[0] - 8, at[1] + 2, at[2]], r: 11 }, { p: [at[0] + 8, at[1] - 4, at[2]], r: 11 }, { p: [at[0] + 17, at[1] - 16, at[2]], r: 6.5 }, { p: [at[0] + 24, at[1] - 18, at[2]], r: 3 }], { cols: 18, rows: 24, stuff: S, layer, ends: [true, true], flat: 0.8 }), palette.birch)], seams: none };
  }
}
export { woven };
