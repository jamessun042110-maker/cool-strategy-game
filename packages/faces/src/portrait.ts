/** One face as the View gives it, sewn for a picture of a certain size. No canvas is needed for this. */
import type { Face, Venue } from '@holds/contracts';
import { figure, type Work } from './figure.ts';
import { withLamp, type Reach } from './gestures.ts';
import { isNear, posture } from './pose.ts';
import { someone } from './person.ts';
import { chance } from './sew.ts';

/** The seat is as wide as `w`, or narrower: shoulders and elbows may run out to its edges, and the head follows from `h` alone.
 * `shut`: the moment of a blink. `nod`: 0 to 1, how far down in a nod. `dark`: only the shape of somebody nobody has met yet, or the shape and the eyes. */
export interface Portrait { w: number; h: number; venue: Venue; look: number | null; shut?: boolean; nod?: number; dark?: boolean | 'eyes';
  /** The table's far edge is at `h`, and the picture goes on for so many pixels below it: hands and sleeves lie on the wood. */
  over?: number;
  /** Nothing stands before them, neither a table nor the edge of a page: they end in loose threads. */
  loose?: boolean }

export function portrait(face: Face, o: Portrait): Work {
  // Under a roof whoever is near takes off what is for out of doors.
  const near = o.venue !== 'road' && isNear(face.bearing, o.venue), who = someone(face, near, o.venue === 'road'), p = posture(face.bearing, o, face.seed, face.wears.some((w) => /key|cord|knot|peg/.test(w.what)));
  // Whatever the picture's shape, the head keeps its share of the height, and the shoulders may touch the sides.
  const scale = Math.min(o.h / 440, o.w / 165) * who.small * p.size;
  const head = o.h * 0.35 + (1 - who.small) * o.h * 0.36 + (p.down + who.tall) * scale;
  if (face.wears.some((w) => w.what === 'lamp') && !['face-in-hands', 'hands-busy', 'turned-away'].includes(face.bearing.pose)) p.hands = withLamp(p.hands);
  // Where there is no table no hand lies on one, and nothing stands on it.
  if (o.loose) { const up = (r: Reach | null): Reach | null => (r && (r.face || r.up >= 40) ? r : null); p.hands = { ...p.hands, lead: up(p.hands.lead), other: up(p.hands.other), things: p.hands.things.filter((t) => t.up >= 40) }; }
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
