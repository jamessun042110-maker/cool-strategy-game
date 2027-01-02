/**
 * A battle as whoever stands in it sees it. What you see from there is sewn, and everything else is an outline in basting, as you last heard of it.
 * How a part is doing can only be read from how its men stand (war.md, section 10): no bar, no arrow and no number.
 */
import type { FieldScene, KnownPower, Minute, Part, View } from '@holds/contracts';
import { about, hand, hash, type Hand } from './chance.ts';
import { cord, draw, punch, sized, type Canvas2D } from './draw.ts';
import { groundOf, stand, standardOf, threadOf } from './items.ts';
import type { Box } from './lay.ts';
import { markOf, motif } from './motifs.ts';
import { fade, palette, shade } from './palette.ts';
import type { Point } from './path.ts';
import { figure, type Looks } from './people.ts';
import { basting, rows, sew, stem, type Stitch } from './sew.ts';
import { lie, surface, weave } from './weave.ts';

type Seen = FieldScene['see'][number];
type Stance = Seen['stance'];
type Side = Seen['side'];
/** What the field reads from a View whose scene is a field. */
export type FieldView = Pick<View, 'now' | 'at' | 'scene' | 'look' | 'places' | 'roads' | 'powers' | 'bands'>;
export interface FieldHow {
  /** The field one breath earlier. What has changed since is pulled out and sewn anew, one part after another, from the left. */
  before?: FieldScene | null;
  /** Nothing moves: thread is there or gone. */
  still?: boolean;
  /** Where people may stand, if a sheet lies over a part of the canvas. The cloth and the ground go on below it. */
  room?: Box;
  /** What somebody has told you about the ground in front of your parts. */
  ground?: { bank?: readonly Part[]; wet?: readonly Part[] };
  /** How you look, if it is known better. */
  you?: Partial<Looks>;
  ratio?: number;
  /** Called when nothing is being sewn. */
  settled?: () => void;
}
/** A part as it lies on the canvas, in CSS pixels: a box to press, and the point on which the first line of its name is centred. */
export interface FieldSpot { part: Part; side: Side; box: Box; name: Point; /** The name of the part you are in begins at its point. */ align: 'middle' | 'start' }
export interface DrawnField { spots: FieldSpot[]; finish(): void; busy(): boolean; close(): void }

const PARTS: readonly Part[] = ['left', 'middle', 'right', 'reserve'];
/** Seconds: to pull one part out, to sew what comes instead, and all of it together at most. */
const OUT = 0.7, IN = 0.8, ALL = 4;
/** News that is no older than this is from the last breath. */
const FRESH: Minute = 40;

/** One person, one pole or one patch of holes. What stands lower on the canvas is nearer and lies above the rest. */
interface Thing { y: number; stitches: Stitch[]; holes?: Point[]; cords?: { line: Point[]; w: number; thread: string }[] }
interface Group { id: string; sig: string; z: number; things: Thing[]; home: Point; thread: string }

export function drawField(canvas: HTMLCanvasElement, size: { w: number; h: number }, view: FieldView, how: FieldHow = {}): DrawnField {
  if (size.w < 1 || size.h < 1) return { spots: [], finish: () => undefined, busy: () => false, close: () => undefined };
  const g = sized(canvas, size, how.ratio), scale = g.getTransform().a, dye = groundOf(view), scene = view.scene as FieldScene;
  const room = how.room ?? { left: 0, top: 0, right: size.w, bottom: size.h }, plan = layout(scene, room), base = surface(canvas.width, canvas.height), b = base.getContext('2d') as Canvas2D;
  b.setTransform(scale, 0, 0, scale, 0, 0);
  lie(b, weave(b, dye, scale), dye, { left: 0, top: 0, right: size.w, bottom: size.h }, scale);
  draw(b, land(view, size, room, plan, how.ground ?? {}));

  const now = groups(view, scene, plan, how), old = !how.still && how.before && how.before.mine === scene.mine && how.before.phase === scene.phase ? groups(view, how.before, layout(how.before, room), how) : [];
  const was = new Map(old.map((o) => [o.id, o])), all = [...new Set([...now, ...old].map((x) => x.id))];
  const changed = old.length === 0 ? [] : all.filter((id) => was.get(id)?.sig !== now.find((n) => n.id === id)?.sig).sort((p, q) => turn(p) - turn(q)), step = Math.min(OUT + IN, ALL / Math.max(1, changed.length));
  const order = all.map((id) => ({ id, from: changed.indexOf(id) * step, old: was.get(id), now: now.find((n) => n.id === id) })).sort((p, q) => (p.now ?? p.old)!.z - (q.now ?? q.old)!.z);

  const paint = (pen: Canvas2D, t: Thing, share = 1): void => {
    if (t.holes) punch(pen, t.holes, dye);
    for (const c of t.cords ?? []) if (share === 1) cord(pen, c.line, c.w, c.thread);
    draw(pen, t.stitches, 0, Math.ceil(t.stitches.length * share));
  };
  const wipe = (): void => { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.setTransform(scale, 0, 0, scale, 0, 0); };
  const rest = (): void => { wipe(); for (const o of order) for (const t of o.now?.things ?? []) paint(g, t); };

  let asked = 0, over = changed.length === 0;
  /** While the needle works, whoever stands still is a small picture of their own. */
  const kept = new Map<Thing, { sheet: ReturnType<typeof surface>; x: number; y: number }>();
  const put = (t: Thing): void => {
    let k = kept.get(t);
    if (!k) {
      const at = bounds(t), x = Math.floor(at.left * scale), y = Math.floor(at.top * scale), sheet = surface(Math.max(1, Math.ceil(at.right * scale) - x), Math.max(1, Math.ceil(at.bottom * scale) - y)), pen = sheet.getContext('2d') as Canvas2D;
      pen.setTransform(scale, 0, 0, scale, -x, -y);
      paint(pen, t);
      kept.set(t, (k = { sheet, x, y }));
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(k.sheet, k.x, k.y);
    g.setTransform(scale, 0, 0, scale, 0, 0);
  };
  const end = (): void => { cancelAnimationFrame(asked); if (over) return; over = true; rest(); kept.clear(); how.settled?.(); };
  const began = performance.now();
  const frame = (): void => {
    const seconds = (performance.now() - began) / 1000;
    if (seconds >= changed.length * step) { end(); return; }
    wipe();
    for (const o of order) {
      const t = seconds - o.from, out = o.old && o.old.things.length > 0 ? (step * OUT) / (OUT + IN) : 0;
      if (!changed.includes(o.id)) o.now?.things.forEach(put);
      else if (t < out) o.old!.things.forEach((x, i, list) => pull(o.old!, x, Math.max(0, t) / out, i / list.length));
      else o.now?.things.forEach((x, i, list) => { const share = ((t - out) / (step - out)) * 1.5 - (i / list.length) * 0.5; if (share >= 1) put(x); else if (share > 0) paint(g, x, share); });
    }
    asked = requestAnimationFrame(frame);
  };
  /** One after another they are pulled out, and the thread runs away towards home. */
  const pull = (o: Group, t: Thing, done: number, turnOf: number): void => {
    const share = Math.min(1, Math.max(0, done * 1.6 - turnOf * 0.6));
    if (share === 0) put(t); else if (share < 1) paint(g, { ...t, stitches: t.stitches.slice(0, Math.ceil(t.stitches.length * (1 - share))) });
    if (share > 0 && share < 1 && t.stitches.length > 0) { const s = t.stitches[Math.floor((t.stitches.length - 1) * (1 - share))]!; cord(g, trail([s.x1, s.y1], o.home, share, hash(`${o.id}${turnOf}`)), 2.4, s.thread); }
  };
  if (over) { rest(); how.settled?.(); } else frame();
  return { spots: spots(plan, now), finish: end, busy: () => !over, close: () => { cancelAnimationFrame(asked); over = true; kept.clear(); } };
}
/** First from left to right on your side, then on theirs. */
const turn = (id: string): number => { const [side, part] = id.split(' '); return PARTS.indexOf(part as Part) * 2 + (side === 'theirs' ? 1 : 0); };
export function bounds(t: Thing): Box {
  const box: Box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  const add = (x: number, y: number): void => { box.left = Math.min(box.left, x - 5); box.right = Math.max(box.right, x + 5); box.top = Math.min(box.top, y - 5); box.bottom = Math.max(box.bottom, y + 5); };
  for (const s of t.stitches) { add(s.x1, s.y1); add(s.x2, s.y2); }
  for (const [x, y] of [...(t.holes ?? []), ...(t.cords ?? []).flatMap((c) => c.line)]) add(x, y);
  return box.left > box.right ? { left: 0, top: 0, right: 1, bottom: 1 } : box;
}

// ------------------------------------------------------------------ where everybody stands

interface Place { part: Part; side: Side; /** The middle of the front row, at their feet. */ at: Point; /** How tall one of them is. */ size: number; near: boolean; seen: Seen | null }
interface Plan { k: number; room: Box; places: Place[]; you: Point; tall: number }

/** The part you are in is large and seen from behind, its enemy small and beyond bare cloth. The others lie to the side where they are. */
export function layout(f: FieldScene, room: Box): Plan {
  const w = room.right - room.left, h = room.bottom - room.top, k = Math.max(0.5, Math.min(w / 800, h / 590, 1.35)), at = (x: number, y: number): Point => [room.left + x * w, room.top + y * h];
  const last = (part: Part, side: Side): Seen | null => f.see.filter((s) => s.part === part && s.side === side).reduce<Seen | null>((a, s) => (a && a.asOf >= s.asOf ? a : s), null);
  const known = (part: Part, side: Side): boolean => last(part, side) !== null || (side === 'ours' && f.told.some((t) => t.part === part));
  const places: Place[] = [], add = (part: Part, side: Side, where: Point, size: number, near = false): void => { if (known(part, side)) places.push({ part, side, /* Room for two lines of words below them. */ at: [where[0], near ? where[1] : Math.min(where[1], room.bottom - size * k * 0.45 - 34)], size: size * k, near, seen: last(part, side) }); };
  const front = PARTS.indexOf(f.mine ?? 'reserve');
  if (f.phase === 'eve') {
    // You walk among your own fires.
    (['left', 'middle', 'right'] as const).forEach((p, i) => add(p, 'ours', at([0.17, 0.5, 0.82][i]!, [0.53, 0.47, 0.54][i]!), 74));
    add('reserve', 'ours', at(0.72, 0.9), 80);
    const by = places.find((p) => p.part === f.mine);
    return { k, room, places, you: by ? [by.at[0] - 24 * k, by.at[1] + 52 * k] : at(0.3, 0.92), tall: (by ? 98 : 118) * k };
  }
  if (front === 3) {
    // From the reserve you see the backs of the other three. While you ride you see nobody.
    const rides = f.mine === null;
    (['left', 'middle', 'right'] as const).forEach((p, i) => add(p, 'ours', at([0.17, 0.5, 0.83][i]!, [0.47, 0.43, 0.46][i]!), rides ? 60 : 56));
    (['left', 'middle', 'right'] as const).forEach((p, i) => add(p, 'theirs', at([0.2, 0.52, 0.8][i]!, 0.22), 34));
    add('reserve', 'ours', rides ? at(0.8, 0.88) : at(0.5, 0.79), rides ? 60 : 92, !rides);
    return { k, room, places, you: rides ? at(0.36, 0.88) : at(0.47, 0.955), tall: (rides ? 150 : 126) * k };
  }
  const x = [0.3, 0.48, 0.7][front]!, mine = at(x, 0.775);
  add((['left', 'middle', 'right'] as const)[front]!, 'theirs', at(x + 0.02, 0.35), 44, false);
  add('reserve', 'theirs', at(x + 0.16, 0.22), 32);
  (['left', 'middle', 'right'] as const).forEach((p, i) => {
    if (i === front) { add(p, 'ours', mine, 92, true); return; }
    const where = [[NaN, 0.665, 0.88], [0.125, NaN, 0.87], [0.12, 0.345, NaN]][front]![i]!, away = Math.abs(i - front);
    add(p, 'ours', at(where, away === 2 ? 0.55 : 0.63), away === 2 ? 46 : 56);
  });
  // Yours stand in front of the reserve, so it lies nearer to whoever looks, and to one side.
  add('reserve', 'ours', at(front === 2 ? 0.15 : 0.87, 0.915), 52);
  return { k, room, places, you: [mine[0] - 34 * k, mine[1] + 100 * k], tall: 126 * k };
}

export function spots(plan: Plan, all: readonly Group[]): FieldSpot[] {
  return plan.places.map((p) => {
    const mine = all.find((x) => x.id === `${p.side} ${p.part}`)!, things = mine.things.filter((t) => !t.cords).map(bounds);
    const box = things.reduce<Box>((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }), { left: p.at[0] - p.size, top: p.at[1] - p.size, right: p.at[0] + p.size, bottom: p.at[1] + p.size * 0.2 }), below = Math.min(box.bottom - 5, p.at[1] + p.size * 0.62), foot = Math.abs(plan.you[0] - p.at[0]) < p.size * 1.5 && Math.abs(plan.you[1] - below) < 30 * plan.k ? Math.max(below, plan.you[1]) : below;
    // Under a part, and under your own beside your feet.
    const name: Point = p.near ? [plan.you[0] + plan.tall * 0.36, Math.min(plan.you[1] - 2, plan.room.bottom - 12)] : [p.at[0], Math.min(foot + 16, plan.room.bottom - 12)];
    return { part: p.part, side: p.side, box, name, align: p.near ? 'start' : 'middle' };
  });
}

// ------------------------------------------------------------------ the parts

/** Nobody stands where the cloth ends, however far they have run. */
const within = ([x, y]: Point, s: number, room: Box, m: Man): Point => { const by = s * (m.does === 'runs' ? 0.8 : 0.52); return [Math.min(room.right - by, Math.max(room.left + by, x)), Math.min(room.bottom - 5, y)]; };
interface Man { x: number; y: number; /** Degrees by which he leans to the right. */ lean?: number; does?: 'home' | 'runs' }
/** Twelve or seventeen men as their heart lets them stand, in heights of a man round the middle of the front row. Y grows away from the enemy. */
function men(n: number, stance: Stance, key: string): Man[] {
  const h = hand(`${key} ${stance}`), slope = hash(key) % 2 ? 1 : -1, first = Math.ceil(n / 2), row = (i: number): Man => {
    const second = i >= first, of = second ? n - first : first, at = second ? i - first : i;
    // The second row looks between the heads of the first.
    return { x: (at - (of - 1) / 2) * 0.47 + (second && first === n - first ? 0.235 : 0) + about(h, 0.04), y: (second ? 0.43 : 0) + about(h, 0.05) };
  };
  const rank = Array.from({ length: n }, (_, i) => row(i));
  switch (stance) {
    case 'straight': return rank;
    // One end has given way, and everybody leans to where it is going.
    case 'leaning': return rank.map((m) => ({ x: m.x, y: m.y + (m.x * slope + 1) * 0.17, lean: slope * (7 + h() * 5) }));
    case 'bunching': return rank.map((_, i): Man => {
      if (i >= n - 4) return { x: (i % 2 ? 1 : -1) * (i >= n - 2 ? 2.15 : 1.62) + about(h, 0.12), y: 0.16 + about(h, 0.2), lean: (i % 2 ? -1 : 1) * 5 };
      const r = Math.sqrt((i + 0.4) / (n - 4)), a = i * 2.39996;
      return { x: Math.cos(a) * r * 1.02 + about(h, 0.05), y: 0.2 + Math.sin(a) * r * 0.36, lean: -Math.cos(a) * r * 6 };
    });
    case 'leaking': {
      // Every third has turned round and goes, each for himself and nobody through anybody. In the middle of the large part you stand.
      const way = rank.filter((_, i) => i % 3 === 1).length, ways = way === 6 ? [-2.42, 1.3, -1.1, 2.1, -1.76, 0.3] : Array.from({ length: way }, (_, i) => (i - (way - 1) / 2) * 0.82);
      let gone = 0;
      return rank.map((m, i): Man => (i % 3 !== 1 ? { ...m, lean: about(h, 5) } : { x: ways[gone]! + about(h, 0.05), y: 0.8 + (gone++ % 2) * 0.2 + about(h, 0.04), does: 'home' }));
    }
    // To both sides, and nobody beside anybody.
    case 'running': { const many = Math.ceil(n / 3); return Array.from({ length: many }, (_, i): Man => { const x = ((i + 0.5) / many - 0.5) * 4.9, out = x < 0 ? -1 : 1; return { x: x + out * 0.35 + about(h, 0.15), y: [0.42, 0.88, 0.62][i % 3]! + about(h, 0.08), lean: out * 7, does: 'runs' }; }); }
    case 'gone': return [];
  }
}

const WOOL = [[palette.clay, -45], [palette.birch, -75], [palette.leaf, -40], [palette.hair[2]!, -10], [palette.rose, -80], [palette.grey, 10], [palette.oak, 25]] as const;
const wool = (n: number): string => { const [hex, by] = WOOL[n % WOOL.length]!; return shade(hex, by); };
const LEGS = [shade(palette.clay, -75), shade(palette.grey, -45), shade(palette.birch, -95), shade(palette.leaf, -85)];
const HEADS = { back: ['back-short', 'back', 'back-wrap', 'back-short', 'back-hood', 'back-short'], front: ['front', 'front-beard', 'front-band', 'front-hood', 'front-beard', 'front'] } as const;

export function groups(view: FieldView, f: FieldScene, plan: Plan, how: FieldHow): Group[] {
  const power = view.powers.find((p) => p.id === 'w:you'), here = view.bands.find((b) => b.whose !== 'w:you' && b.at.value === view.at), foe = view.powers.find((p) => p.id === here?.whose), them = foe ? threadOf(foe) : palette.bone;
  // Where somebody lies already, where your standard stands and where your men do.
  const mine = plan.places.find((p) => p.near), taken: Box[] = mine ? [{ left: mine.at[0] + (pole(mine) - 0.1) * mine.size, right: mine.at[0] + (pole(mine) + 0.72) * mine.size, top: mine.at[1] - 1.8 * mine.size, bottom: mine.at[1] }, { left: mine.at[0] - 2.3 * mine.size, right: mine.at[0] + 2.3 * mine.size, top: mine.at[1] - 1.12 * mine.size, bottom: mine.at[1] + mine.size }] : [];
  const all = plan.places.map((p): Group => {
    const { seen } = p, stance = seen?.stance ?? 'straight', id = `${p.side} ${p.part}`, saw = seen?.how === 'saw' && (seen.asOf === view.now || f.phase === 'eve' || f !== view.scene), age = !seen ? 'never' : view.now - seen.asOf <= FRESH ? 'fresh' : 'old';
    const thread = p.side === 'ours' ? threadOf(power) : them, down = p.side === 'ours' ? 1 : -1, home: Point = [p.at[0] + (hash(id) % 2 ? -1 : 1) * p.size * (down > 0 ? 1.5 : 5), p.at[1] + down * p.size * (down > 0 ? 3.4 : 2.7)];
    const things = f.phase === 'eve' ? fireside(p, id, plan.k) : saw ? sewn(p, stance, id, f.phase === 'after', plan.room, { power: p.side === 'ours' ? power : foe, thread, home }, taken) : outlined(p, stance, id, age, plan.room, groundOf(view));
    return { id, sig: `${stance} ${saw || age} ${f.phase}`, z: p.at[1] + (p.near ? 40 * plan.k : 0), things: things.sort((a, b) => a.y - b.y), home, thread };
  });
  // You stand nearest to whoever looks. Nobody ever pulls you out, whatever becomes of the others.
  all.push({ id: 'ours you', sig: 'you', z: plan.you[1], things: [you(plan, f, how.you ?? {})], home: plan.you, thread: palette.saffron });
  return all;
}

/** You, from behind, in the one bright colour there is. */
function you(plan: Plan, f: FieldScene, more: Partial<Looks>): Thing {
  const looks: Looks = { head: 'back', dress: 'long', 'cloth-a': palette.saffron, 'cloth-b': palette.clay, skin: palette.skin[2]!, hair: palette.clay, ...more };
  const own = f.see.find((s) => s.side === 'ours' && s.part === f.mine)?.stance, pose = f.phase === 'day' && f.mine === null ? 'rides' : f.phase !== 'day' ? 'stands' : own === 'leaking' || own === 'bunching' ? 'raises' : own === 'straight' || own === 'leaning' ? 'points' : 'stands';
  return { y: plan.you[1], stitches: figure(pose, plan.you, plan.tall, looks, 'you', { yarn: 0.85 * plan.k }) };
}

/** How far to the right of its middle your standard stands. That of the reserve keeps clear of the part in front of it. */
const pole = (p: Place): number => (p.part === 'reserve' ? 1.66 : 0.62);
/** Men in thread. Yours are seen from behind and theirs from the front, unless they have turned round. */
function sewn(p: Place, stance: Stance, key: string, after: boolean, room: Box, who: { power: KnownPower | undefined; thread: string; home: Point }, taken: Box[]): Thing[] {
  const ours = p.side === 'ours', down = ours ? 1 : -1, s = p.size, n = p.near ? 17 : ours ? 12 : 24, yarn = Math.min(0.72, Math.max(0.4, s / 140)), things: Thing[] = [];
  const at = (m: Man): Point => within([p.at[0] + m.x * s, p.at[1] + m.y * s * down * (ours ? 1 : 0.8)], s, room, m);
  const looks = (i: number, back: boolean): Looks => {
    const of = (what: string): number => hash(`${key} ${what} ${i}`), cloth = ours || of('own') % 3 === 0 ? wool(of('wool')) : shade(who.thread, -45 - (of('dye') % 3) * 25);
    return { head: HEADS[back ? 'back' : 'front'][of('head') % 6]!, dress: (['short', 'riders', 'cloak', 'short', 'riders'] as const)[of('dress') % 5]!, 'cloth-a': cloth, 'cloth-b': LEGS[of('legs') % LEGS.length]!, skin: palette.skin[of('skin') % palette.skin.length]!, hair: palette.hair[of('hair') % 5]! };
  };
  const man = (m: Man, i: number): Thing => {
    const foot = at(m), away = m.does !== undefined, pose = m.does === 'runs' ? 'runs' : m.does === 'home' ? 'walks' : i % 5 === 3 || (p.near && m.y > 0.3 && Math.abs(m.x + 0.2) < 0.4) ? 'stands' : 'spear', mirrored = away ? m.x < 0 : i % 3 === 1;
    return { y: foot[1], stitches: tilt(figure(pose, foot, s * (0.96 + (hash(`${key} tall ${i}`) % 9) / 100), looks(i, ours !== away), `${key} ${i}`, { yarn, mirrored }), foot, m.lean ?? 0) };
  };
  const stood = men(n, 'straight', key), crowd = men(n, stance, key);
  if (stance === 'running' || stance === 'gone') things.push(...left(p, stood.map(at), key, who, stance === 'running'));
  // Behind the cloth of the reserve's standard nobody stands, or he would have no head.
  things.push(...crowd.filter((m) => !p.near || p.part !== 'reserve' || m.does !== undefined || m.y > 0.3 || m.x < pole(p)).map(man));
  const high = s * (ours ? 1.95 : 1.8), foot: Point = [p.at[0] + (ours ? pole(p) : 0.08) * s, p.at[1] + down * s * (ours ? 0.2 : 0.3)];
  // It is upright as long as anybody stands round it.
  const falls = stance === 'gone' ? 84 : stance === 'running' ? 58 : stance === 'leaking' ? 9 : 0, side = p.at[0] < (room.left + room.right) / 2 ? 1 : -1;
  const standard = [...stand(motif(standardOf(who.power)), foot, high, { owner: who.thread }, `${key} standard`, { yarn: yarn * 1.5 }), ...(who.power ? sew(markOf(who.power.mark), { x: foot[0] + 0.14 * high, y: foot[1] - 0.73 * high, size: high * 0.17, yarn: yarn * 1.25 }, { mark: palette.bone }, `${key} mark`) : [])];
  if (!ours || p.near) things.push({ y: foot[1] - 0.1, stitches: tilt(standard, foot, falls * side) });
  if (after) things.push(...fallen(p, stance, key, looks, yarn, room, taken));
  return things;
}
/** Where they stood: the holes, stubs of their thread, what they let fall, and the lengths of yarn that lead home. */
function left(p: Place, feet: readonly Point[], key: string, who: { thread: string; home: Point }, running: boolean): Thing[] {
  const h = hand(`${key} left`), s = p.size, yarn = Math.min(0.72, Math.max(0.4, s / 140)), holes: Point[] = [], stubs: Stitch[] = [], things: Thing[] = [];
  feet.forEach((foot, i) => {
    for (const t of figure(i % 5 === 3 ? 'stands' : 'spear', foot, s, { head: 'back-short', 'cloth-a': wool(i), 'cloth-b': LEGS[i % 4]!, skin: palette.skin[i % 5]!, hair: palette.hair[i % 5]! }, `${key} ${i}`, { yarn, mirrored: i % 3 === 1 })) {
      if (t.thread === palette.ink || h() < 0.2) { if (h() < 0.5) holes.push([t.x1, t.y1]); }
      if (h() < 0.02) { const d = Math.hypot(t.x2 - t.x1, t.y2 - t.y1) || 1; stubs.push({ x1: t.x1, y1: t.y1, x2: t.x1 + ((t.x2 - t.x1) / d) * 4, y2: t.y1 + ((t.y2 - t.y1) / d) * 4, w: t.w, thread: t.thread }); }
    }
  });
  things.push({ y: Math.min(...feet.map((q) => q[1])) - 1, holes, stitches: stubs });
  const thrown = ['thing.shield', 'thing.spears-b', 'thing.shield'].map((id, i): Thing => { const foot = feet[(3 + i * 5) % feet.length]!; return { y: foot[1] - s * 0.2, stitches: tilt(stand(motif(id), foot, s * 0.5, { owner: shade(palette.birch, -20) }, `${key} thrown ${i}`, { yarn: yarn * 0.9 }), foot, [74, -82, 100][i]!) }; });
  things.push(...thrown);
  if (running) things.push({ y: -Infinity, stitches: [], cords: feet.filter((_, i) => i % 3 !== 0).map((foot, i) => ({ line: trail(foot, who.home, 0.62 + h() * 0.45, hash(`${key} ${i}`)), w: Math.max(1.6, s / 34), thread: i % 4 === 0 ? who.thread : wool(hash(`${key} yarn ${i}`)) })) });
  return things;
}
/** A length of yarn that runs home. It never lies quite straight. */
function trail(from: Point, home: Point, share: number, seed: number): Point[] {
  const dx = home[0] - from[0] + ((seed % 100) - 50) * 1.1, dy = home[1] - from[1], whole = Math.hypot(dx, dy) * share, ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy), n = Math.max(2, Math.round(whole / 4)), phase = (seed % 63) / 10, long = 17 + (seed % 9);
  return Array.from({ length: n + 1 }, (_, i): Point => { const t = (i / n) * whole, off = Math.sin(t / long + phase) * Math.min(7, t * 0.2) + Math.sin(t / 7.3 + phase * 2) * 1.4; return [from[0] + ux * t - uy * off, from[1] + uy * t + ux * off]; });
}
const dropped = ([x, y]: Point, s: number, key: string): Stitch[] => [...stem([[x, y], [x + 1.02 * s, y - 0.05 * s]], Math.max(1.4, s * 0.03), shade(palette.clay, -20), key), ...stem([[x + 1.02 * s, y - 0.05 * s], [x + 1.13 * s, y - 0.056 * s]], Math.max(1.8, s * 0.045), palette.birch, `${key} tip`)];
/** The hour after. The worse a part stood, the more of them lie there, on their backs or on their faces, and beside some of them what they held. */
function fallen(p: Place, stance: Stance, key: string, looks: (i: number, back: boolean) => Looks, yarn: number, room: Box, taken: Box[]): Thing[] {
  const n = { straight: 1, leaning: 2, bunching: 3, leaking: 4, running: 5, gone: 6 }[stance], h = hand(`${key} after`), ahead = p.side === 'ours' ? -1 : 1, things: Thing[] = [];
  // Each of them lies alone, and none of them behind a standard.
  for (let tries = 0, i = 0; i < n && tries < 400; tries++) {
    const at = { x: (h() - 0.5) * 4.4, y: 0.75 + h() * 1.4 }, s = p.size * (1 + 0.13 * ahead * at.y), foot = within([p.at[0] + at.x * p.size, p.at[1] + ahead * at.y * p.size], s * (i % 3 === 2 ? 1.1 : 2.3), room, at);
    const box: Box = { left: foot[0] - s * (i % 3 === 0 ? 0.95 : 0.68), right: foot[0] + s * (i % 3 === 0 ? 0.95 : 0.68), top: foot[1] - s * 0.36, bottom: foot[1] + s * 0.14 };
    if (taken.some((t) => box.left < t.right && t.left < box.right && box.top < t.bottom && t.top < box.bottom)) continue;
    taken.push(box);
    const face = h() < 0.45, mirrored = h() < 0.5, lean = about(h, 9), put = (all: Stitch[]): Stitch[] => tilt(all, foot, lean);
    things.push({ y: foot[1], stitches: [
      ...(i % 3 === 0 ? put(stand(motif('thing.shield'), [foot[0] + (mirrored ? -0.84 : 0.84) * s, foot[1] + 0.02 * s], s * 0.4, { owner: shade(palette.birch, -20) }, `${key} dropped ${i}`, { yarn: yarn * 0.9 })) : i % 3 === 1 ? dropped([foot[0] - 0.55 * s, foot[1] + 0.13 * s], s, `${key} dropped ${i}`) : []),
      ...put(figure(face ? 'sprawls' : 'fallen', foot, s, { ...looks(40 + i, face), ...(!face && { head: 'asleep' }) }, `${key} fallen ${i}`, { yarn, mirrored })),
    ] });
    i++;
  }
  return things;
}

/** Only the line of them, in long loose stitches. The older the news, the paler. */
function outlined(p: Place, stance: Stance, key: string, age: 'fresh' | 'old' | 'never', room: Box, dye: string): Thing[] {
  const s = p.size, down = p.side === 'ours' ? 1 : -1, thread = shade(palette.bone, { fresh: -28, old: -78, never: -118 }[age]), size = Math.max(0.5, s / 92);
  const body: Point[] = [[-0.16, 0], [-0.19, -0.48], [-0.11, -0.71], [0.11, -0.71], [0.19, -0.48], [0.16, 0]], head: Point[] = [[-0.09, -0.75], [-0.13, -0.9], [-0.05, -1.01], [0.05, -1.01], [0.13, -0.9], [0.09, -0.75]];
  const put = (m: Man, line: Point[], name: string): Stitch[] => { const foot = within([p.at[0] + m.x * s, p.at[1] + m.y * s * down], s, room, m); return tilt(basting(line.map(([u, v]): Point => [foot[0] + u * s, foot[1] + v * s]), thread, name, size), foot, m.does === 'runs' ? (m.x < 0 ? -24 : 24) : m.lean ?? 0); };
  const all = men(13, stance === 'gone' ? 'straight' : stance, key), list = all.filter((m, i) => m.does !== undefined || i < 7).slice(0, 9).map((m, i): Man => ({ ...m, y: m.does ? m.y * 0.8 : m.y + (i % 2) * 0.17 }));
  const man = (m: Man, i: number): Stitch[] => [...put(m, body, `${key} b${i}`), ...put(m, head, `${key} h${i}`)];
  // They have gone, he says. So nothing is sewn there, only the ground they stood on.
  // One sees the furrows where the basting lay, and a few ends of it hang there still.
  if (stance === 'gone') {
    const was = list.flatMap(man), h = hand(`${key} ends`), old = shade(palette.bone, -60);
    const ends = was.filter(() => h() < 0.1).map((t): Stitch => ({ ...t, x2: t.x2 + about(h, 4 * size), y2: t.y2 + (2 + h() * 4) * size, bend: about(h, 3), thread: old }));
    return [{ y: p.at[1], stitches: [...was.map((t): Stitch => ({ ...t, w: 1.5 * size, thread: shade(dye, -95) })), ...ends], holes: was.flatMap((t): Point[] => [[t.x1, t.y1], [t.x2, t.y2]]) }];
  }
  const runs = stance === 'running' ? [0, 1, 2].flatMap((i) => basting(trail([p.at[0] + (i - 1) * s * 0.8, p.at[1] + s * 0.3 * down], [p.at[0] + (i - 1) * s * 1.5, p.at[1] + s * 1.5 * down], 1, hash(`${key} ${i}`)), thread, `${key} way ${i}`, size * 0.8)).filter((t) => Math.max(t.y1, t.y2) < room.bottom - 4 && Math.min(t.x1, t.x2) > room.left + 4 && Math.max(t.x1, t.x2) < room.right - 4) : [];
  return list.map((m, i): Thing => ({ y: p.at[1] + m.y * s * down, stitches: man(m, i) })).concat(runs.length > 0 ? [{ y: p.at[1] + s, stitches: runs }] : []);
}

/** The evening before: a fire, and those who sit and stand round it. */
function fireside(p: Place, key: string, k: number): Thing[] {
  const s = p.size, looks = (i: number, back: boolean): Looks => ({ head: back ? HEADS.back[hash(`${key} ${i}`) % 6]! : (['short', 'beard', 'wrap', 'band', 'hood', 'long'] as const)[hash(`${key} ${i}`) % 6]!, dress: (['short', 'cloak', 'riders'] as const)[hash(`${key} d${i}`) % 3]!, 'cloth-a': wool(hash(`${key} w${i}`)), 'cloth-b': LEGS[i % 4]!, skin: palette.skin[hash(`${key} s${i}`) % 7]!, hair: palette.hair[hash(`${key} x${i}`) % 5]! });
  const yarn = Math.max(0.42, s / 130), who = (pose: string, x: number, y: number, i: number, mirrored: boolean, back = false): Thing => { const foot: Point = [p.at[0] + x * s, p.at[1] + y * s]; return { y: foot[1], stitches: figure(pose, foot, s * (pose === 'sits' ? 0.98 : 1), looks(i, back), `${key} ${i}`, { yarn, mirrored }) }; };
  const more = hash(key) % 3;
  return [
    who('stands', -0.42, -0.26, 0, false), who(more === 0 ? 'holds' : 'stands', 0.34, -0.3, 1, true), who('sits', -0.98, 0.04, 2, false), who(more === 1 ? 'gives' : 'sits', 0.95, 0.02, 3, true),
    who(more === 2 ? 'sits' : 'stands', 0.62, 0.4, 4, more === 2, more !== 2),
    { y: p.at[1] + 0.05 * s, stitches: stand(motif('thing.hearth'), [p.at[0], p.at[1] + 0.12 * s], s * 0.8, {}, `${key} fire`, { yarn: 0.7 * k }) },
  ];
}

const tilt = (all: Stitch[], [x, y]: Point, degrees: number): Stitch[] => {
  if (degrees === 0) return all;
  const c = Math.cos((degrees * Math.PI) / 180), s = Math.sin((degrees * Math.PI) / 180), at = (u: number, v: number): Point => [x + (u - x) * c - (v - y) * s, y + (u - x) * s + (v - y) * c];
  return all.map((t) => { const [x1, y1] = at(t.x1, t.y1), [x2, y2] = at(t.x2, t.y2); return { ...t, x1, y1, x2, y2 }; });
};

// ------------------------------------------------------------------ the ground

/** The far side of the field: the river if there is one, a few trees, somebody's strips. In front of your parts what you were told: a bank, a meadow. */
function land(view: FieldView, size: { w: number; h: number }, room: Box, plan: Plan, told: NonNullable<FieldHow['ground']>): Stitch[] {
  const at = typeof view.at === 'string' ? view.at : view.at.road[1], h: Hand = hand(`field ${at}`), { k } = plan, dye = groundOf(view), high = room.bottom - room.top, y = room.top + high * 0.105, done: Stitch[] = [];
  const wave = h() * 6, wavy = (x: number): number => y + Math.sin(x / 170 + wave) * 9 * k + Math.sin(x / 61 + wave * 2) * 2.5 * k, run = (by: number): Point[] => Array.from({ length: Math.ceil(size.w / 24) + 3 }, (_, i): Point => [-24 + i * 24, wavy(-24 + i * 24) + by * k]);
  const quiet = (hex: string): string => fade(hex, dye, 34), wet = view.roads.some((r) => r.kind === 'river' && (r.a === at || r.b === at)) || /ford|weir|ferry/i.test(view.places.find((p) => p.id === at)?.name ?? '');
  const tree = (x: number, down: number, i: number): Stitch[] => stand(motif(h() < 0.5 ? 'map.tree' : 'map.fir'), [x, wavy(x) + down * k], (30 + h() * 14) * k, {}, `tree ${at} ${i}`, { yarn: 0.6 * k, mirrored: h() < 0.5 });
  if (wet) {
    [palette.woad, palette.sky, palette.woad].forEach((hex, i) => done.push(...stem(run((i - 1) * 8), 9 * k, i === 1 ? shade(hex, -40) : hex, `river ${at} ${i}`)));
    for (let i = 0, x = 26 + h() * 60; x < size.w - 30; x += 60 + h() * 190, i++) done.push(...tree(x, -16 - h() * 5, i));
  } else for (let i = 0, x = 30 + h() * 40; x < size.w - 30; x += (h() < 0.6 ? 26 : 130) + h() * 40, i++) done.push(...tree(x, h() * 18, i));
  // Two strips that somebody will not reap this year.
  for (const [i, x] of [0.06 + h() * 0.1, 0.72 + h() * 0.1].entries()) {
    const left = room.left + x * (room.right - room.left), top = room.top + high * (0.2 + h() * 0.05), wide = (90 + h() * 70) * k, low = (20 + h() * 16) * k, lean = about(h, 12) * k;
    if (plan.places.some((p) => Math.abs(p.at[0] - left - wide / 2) < wide / 2 + p.size * 2.7 && p.at[1] - p.size * 2.6 < top + low)) continue;
    done.push(...rows([[left, top], [left + wide, top - 6 * k + lean], [left + wide + 8 * k, top + low + lean], [left + 5 * k, top + low + 7 * k]], (lean - 6 * k) / wide * 57, quiet(fade(i ? palette.leaf : palette.clay, palette.grey, 40)), `strip ${at} ${i}`, 'field', 1.9, 0.9 * k));
  }
  for (const p of plan.places) {
    if (p.side !== 'ours') continue;
    const wide = p.size * (p.near ? 2.2 : 1.7), front = p.at[1] - p.size * (p.near ? 0.3 : 0.28);
    if (told.wet?.includes(p.part)) done.push(...[0, 1, 2, 3].flatMap((i) => stand(motif('thing.meadow'), [p.at[0] - wide + (i + 0.4 + h() * 0.3) * wide * 0.52, front - p.size * (0.95 + h() * 0.25)], p.size * 0.62, {}, `wet ${p.part} ${i}`, { yarn: 0.6 * k })), ...stem([[p.at[0] - wide, front - p.size * 0.9], [p.at[0], front - p.size * 0.86], [p.at[0] + wide, front - p.size * 0.93]], 2.4 * k, shade(palette.sky, -60), `wet ${p.part}`));
    if (told.bank?.includes(p.part)) done.push(...rows([[p.at[0] - wide, front], [p.at[0] + wide, front - 4 * k], [p.at[0] + wide + 14 * k, front + p.size * 0.22], [p.at[0] - wide - 12 * k, front + p.size * 0.25]], -1, shade(palette.clay, -55), `bank ${p.part}`, 'level', 1, 1.1 * k));
  }
  return done;
}
