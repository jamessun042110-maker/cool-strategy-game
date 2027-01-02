/** One face as the View gives it, sewn for a picture of a certain size. No canvas is needed for this. */
import type { Face, Venue } from '@holds/contracts';
import { figure, HIP, type Work } from './figure.ts';
import { withFalcon, withLamp, writing, type Reach } from './gestures.ts';
import { isNear, posture } from './pose.ts';
import { someone } from './person.ts';
import type { Mood } from './head.ts';
import { HORSES, type Gait } from './rider.ts';
import { chance } from './sew.ts';
import { STANCES, working as scene, type Craft } from './work.ts';

/** The seat is as wide as `w`, or narrower: shoulders and elbows may run out to its edges, and the head follows from `h` alone.
 * `shut`: the moment of a blink. `nod`: 0 to 1, how far down in a nod. `dark`: only the shape of somebody nobody has met yet, or the shape and the eyes. */
export interface Portrait { w: number; h: number; venue: Venue; look: number | null; shut?: boolean; nod?: number; dark?: boolean | 'eyes';
  /** The table's far edge is at `h`, and the picture goes on for so many pixels below it: hands and sleeves lie on the wood. */
  over?: number;
  /** Nothing stands before them, neither a table nor the edge of a page: they end in loose threads. */
  loose?: boolean }

export function portrait(face: Face, o: Portrait): Work {
  // Under a roof whoever is near takes off what is for out of doors.
  const near = o.venue !== 'road' && isNear(face.bearing, o.venue), who = someone(face, near, o.venue === 'road'), p = posture(face.bearing, o, face.seed);
  // Whatever the picture's shape, the head keeps its share of the height, and the shoulders may touch the sides.
  const scale = Math.min(o.h / 440, o.w / 165) * who.small * p.size;
  const head = o.h * 0.35 + (1 - who.small) * o.h * 0.36 + (p.down + who.tall) * scale;
  const has = (what: string): boolean => face.wears.some((w) => w.what === what), idle = !['face-in-hands', 'turned-away', 'laughing', 'slumped'].includes(face.bearing.pose) && !face.bearing.hands;
  if (has('lamp') && !['face-in-hands', 'hands-busy', 'turned-away'].includes(face.bearing.pose)) p.hands = withLamp(p.hands);
  else if (has('office') && idle) p.hands = writing(p.hands);
  else if (has('falcon') && idle) p.hands = withFalcon(p.hands);
  // Where there is no table no hand lies on one, and nothing stands on it.
  if (o.loose) { const up = (r: Reach | null): Reach | null => (r && (r.face || r.up >= 40) ? r : null); p.hands = { ...p.hands, lead: up(p.hands.lead), other: up(p.hands.other), things: p.hands.things.filter((t) => t.up >= 40) }; }
  if (who.squints) p.mood.squint = Math.max(p.mood.squint, who.squints);
  if (o.shut) p.mood.lids = [1, 1];
  if (o.nod) { p.pitch += 9 * o.nod; p.mood.gaze[1] -= 0.7 * o.nod; }
  if (who.bent) p.pitch += 6;
  // In a crowd everybody looks somewhere else.
  if (o.dark && face.bearing.at === null) { const turn = Math.round((chance(face.seed, 'crowd')() * 2 - 1) * 38); p.yaw += turn; p.body += turn * 0.5; }
  who.build = { ...who.build, drop: who.build.drop + p.hang };
  return figure(who, p.mood, {
    w: o.w, h: o.h, place: { scale, x: o.w / 2 + p.across * scale, y: head }, yaw: p.yaw, pitch: p.pitch, roll: p.roll, body: p.body, tilt: p.tilt, key: `${face.seed}`, hands: p.hands, ...(o.dark && { dark: o.dark }), ...(o.over && { over: o.over }), ...(o.loose && { loose: true }),
    thread: Math.min(2, 1.4 * Math.max(1, (o.h / 248) ** 0.45)),
  });
}

/** Somebody in a small box, 60 to 90 pixels high, beside a line of text. Head and shoulders fill the box to its edges, and whoever shows it cuts it straight there. */
export function small(face: Face, o: { w: number; h: number; venue?: Venue }): Work {
  const who = someone(face, false, o.venue === 'road'), p = posture({ ...face.bearing, hands: null }, { venue: o.venue ?? 'hall', look: null }, face.seed), hat = who.cover && who.cover.kind !== 'knotted' ? 1 : 0, scale = Math.min(o.h / (300 + 46 * hat), o.w / 236) * (0.6 + 0.4 * who.small);
  // Narrow shoulders come as far as the edges too: in so small a box that is the only thing that looks cut out.
  who.build = { ...who.build, wide: Math.max(who.build.wide, o.w / scale / 236) };
  if (who.squints) p.mood.squint = Math.max(p.mood.squint, who.squints);
  // A smile must survive in a mouth of a dozen pixels.
  const smile = (c: number): number => (c + who.design.mouth.corner > 0.3 ? 2.6 * c + 2 : c);
  return figure(who, { ...p.mood, corners: [smile(p.mood.corners[0]), smile(p.mood.corners[1])] }, { w: o.w, h: o.h, place: { scale, x: o.w / 2, y: o.h * (0.45 + 0.06 * hat) }, yaw: p.yaw * 0.7, pitch: p.pitch * 0.6, roll: p.roll, body: p.body, tilt: p.tilt, key: `${face.seed}`, small: true, thread: Math.max(0.75, Math.min(1.1, o.h / 80)) });
}

/** Somebody on a horse, with a bow. `h` is the height of the picture, and the width follows from it. At 60 pixels one sees that it is a rider, at 160 who it is. */
export interface Mounted { h: number; gait: Gait; way?: -1 | 1; /** Which horse. Without it chance deals one, and it stays theirs. */ coat?: number }
export function rider(face: Face, o: Mounted): Work & { w: number; h: number } {
  const who = someone(face, false, true), g = o.gait === 'gallop', way = o.way ?? (g ? 1 : -1), tall = 1452, wide = g ? 1760 : 1330, scale = o.h / tall, w = Math.round(wide * scale), p = posture({ ...face.bearing, pose: g ? 'still' : face.bearing.pose, habit: 'square' }, { venue: 'road', look: null }, face.seed);
  const thread = Math.max(0.8, Math.min(1.7, 1.4 * (o.h / 560) ** 0.45));
  return { ...figure(who, { ...p.mood, ...(g && { gaze: [way * 0.35, 0], squint: 0.35, frown: 0.25 }) } as Mood, {
    w, h: o.h, place: { scale, x: w * (g ? (way > 0 ? 0.46 : 0.54) : way > 0 ? 0.43 : 0.57), y: 176 * scale }, yaw: way * (g ? 56 : 14), pitch: g ? 3 : 0, roll: way * (g ? 5 : 0), body: way * (g ? 14 : 30), tilt: way * (g ? 5 : 0), key: `${face.seed}`, thread, ride: { gait: o.gait, way, coat: o.coat ?? Math.floor(chance(face.seed, 'horse')() * HORSES) },
  }), w, h: o.h };
}

/** Somebody at work. `size` is how many pixels a grown person is high who stands, so that everybody in one scene has one measure, and `foot` is where they stand or kneel in the picture. */
export interface Task { doing: Craft; size: number; way?: -1 | 1; /** They look up because you came. Let it be one of them, the one who wants to talk. Everybody else looks at the work. */ looks?: boolean }
export function working(face: Face, o: Task): Work & { w: number; h: number; foot: [number, number] } {
  const who = someone(face, false, false), st = STANCES[o.doing], way = o.way ?? 1, scale = (o.size / 1110) * who.small, w = Math.round((st.left + st.right) * scale), h = Math.round((st.over + HIP + st.hip + st.low) * scale), x = (way > 0 ? st.left : st.right) * scale;
  const p = posture({ ...face.bearing, pose: face.bearing.pose === 'laughing' || face.bearing.pose === 'amused' ? face.bearing.pose : 'still', habit: 'square' }, { venue: 'road', look: null }, face.seed), up = o.looks ?? o.doing === 'idle', lids = Math.max(...p.mood.lids, 0.42);
  return { ...figure(who, { ...p.mood, ...(up ? { gaze: [0, 0] } : { gaze: [way * 0.8, 1], lids: [lids, lids], squint: Math.min(0, p.mood.squint) }) } as Mood, {
    w, h, place: { scale, x, y: st.over * scale }, yaw: way * (up ? 12 : Math.min(44, st.yaw)), pitch: up ? 2 : st.pitch + 12, roll: 0, body: way * st.yaw, tilt: o.doing === 'idle' ? way * 3 : 0, key: `${face.seed}`, thread: Math.max(0.8, Math.min(1.7, 1.4 * ((1452 * scale) / 560) ** 0.45)), tip: st.tip, scene: (l, on, roll) => scene(l, o.doing, way, on, roll),
  }), w, h, foot: [x, (st.over + HIP + st.hip) * scale] };
}
