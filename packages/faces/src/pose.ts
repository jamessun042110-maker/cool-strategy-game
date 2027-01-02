/** What a body shows, in degrees, units and pixels. Mind chooses the pose, this file only knows how it looks. docs/plan/look-sound-words.md, section 6. */
import type { Bearing, Venue } from '@holds/contracts';
import { hands, type Hands } from './gestures.ts';
import { calm, type Mood } from './head.ts';

export interface Posture {
  yaw: number; pitch: number; roll: number;
  /** The trunk turns less than the head, or more when somebody turns away. */
  body: number;
  /** Nearer or farther: size, and how far down the head sits, in units. */
  size: number; down: number; across: number;
  /** Shoulders, in units: how far they hang. */
  hang: number;
  /** The line of the shoulders, in degrees. */
  tilt: number;
  mood: Mood;
  hands: Hands & { side: -1 | 1 };
}
/** `look` is where the person of `bearing.at` sits, seen from here: -1 far to the left, 1 far to the right, null straight ahead. */
export interface Room { venue: Venue; look: number | null }

/** Near somebody the second letter answers, and it has postures of its own. Someone who still sits as in the hall is not near yet. */
export const isNear = (b: Bearing, venue: Venue): boolean => (venue === 'table' || venue === 'road') && !(b.habit === 'square' || b.habit === 'sideways' || b.habit === 'upright' || b.habit === 'set-back');

/**
 * Seven sit behind one table, and the picture has to tell a neighbour from the far end. Strangers read the side from any turned head, and the
 * distance from none. So the whole person does it: to a neighbour one turns round, shoulders and all, and bends over to them. To see the far end
 * one stays as one sits, puts the head forward past the others and turns it halfway.
 */
interface Toward { yaw: number; gaze: number; body: number; roll: number; across: number; size: number; down: number; pitch: number }
const SIGHT = { near: { yaw: 52, gaze: 0.95, body: 40, roll: 9, across: 16, size: 1, down: 2, pitch: 9 }, far: { yaw: 44, gaze: 1, body: 2, roll: 0, across: 12, size: 1.07, down: 10, pitch: -3 } };
function towards(look: number | null, eager: number): Toward {
  if (look === null || Math.abs(look) < 0.02) return { yaw: 0, gaze: 0, body: 0, roll: 0, across: 0, size: 1, down: 0, pitch: 0 };
  const side = Math.sign(look), t = Math.max(0, Math.min(1, (Math.abs(look) * 6 - 1) * 0.8)), { near, far } = SIGHT, at = (k: keyof Toward): number => near[k] + (far[k] - near[k]) * t;
  return { yaw: side * at('yaw') * eager, gaze: side * at('gaze'), body: side * at('body') * eager, roll: side * at('roll'), across: side * at('across'), size: at('size'), down: at('down'), pitch: at('pitch') };
}

export function posture(b: Bearing, room: Room, seed: number, shows = false): Posture {
  // Somebody who is not in the row is on the left, because the door is on the right. The eyes must not rest on the player.
  if (b.pose === 'looking-at' && b.at !== null && room.look === null) room = { ...room, look: -0.5 };
  const side = seed % 2 === 0 ? 1 : -1, w = 1 + (seed % 5) * 0.06, eye = towards(room.look, b.pose === 'looking-at' ? 1 : 0.85);
  const p: Posture = { yaw: eye.yaw, pitch: eye.pitch, roll: eye.roll, body: eye.body, tilt: 0, size: eye.size, down: eye.down, across: eye.across, hang: 0, mood: structuredClone(calm), hands: hands(b, seed, shows) }, m = p.mood;
  m.gaze[0] = eye.gaze;
  // Eyes alone would steal a glance. Whoever looks for a word turns the head after it.
  if (p.hands.gaze && b.pose === 'still' && room.look === null) { m.gaze = [...p.hands.gaze]; p.yaw += 15 * m.gaze[0]; p.pitch += 6 * m.gaze[1]; }

  switch (b.habit) {
    case 'square': p.size *= 1.03; p.body *= 0.7; break;
    case 'sideways': p.body += side * 30 * w; p.yaw += side * 5; p.roll += side * 3; if (room.look === null) m.gaze[0] = -side * 0.3; break;
    case 'upright': p.down -= 5; p.hang = -5; p.pitch -= 2; break;
    case 'set-back': p.size *= 0.93; p.down += 3; p.roll += side * 7 * w; break;
    case 'good-seat': p.size *= 1.05; p.hang = -2; break;
    case 'feet-up': p.pitch -= 5; p.body += side * 24; p.roll += side * 5; p.across += side * 6; break;
    case 'sleeves-up': p.size *= 1.02; p.hang = 1; break;
    case 'cup-in-hands': p.size *= 1.02; p.roll += side * 6; p.pitch += 2; break;
    case undefined: break;
  }
  // A chair, an elbow and a habit of one's own: nobody sits as straight as a post.
  const sits = p.hands.sits, lean = p.hands.side, own = (seed % 7) - 3;
  p.tilt = sits ? 0 : own * 0.9;
  if (sits && b.pose !== 'turned-away') {
    const calmly = room.look === null ? 1 : 0.4;
    p.tilt = lean * (sits.tilt ?? 0) + own * 0.4; p.roll += lean * (sits.roll ?? 0) * calmly; p.body += lean * (sits.body ?? 0) * calmly; p.across += lean * (sits.across ?? 0) * calmly;
    p.down += sits.down ?? 0; p.pitch += sits.pitch ?? 0; p.hang += sits.hang ?? 0;
  }
  const lids = (a: number): void => { m.lids[0] = Math.max(m.lids[0], a); m.lids[1] = Math.max(m.lids[1], a); };
  switch (b.pose) {
    case 'still': case 'looking-at': break;
    case 'leaning-in': p.size *= 1.083; p.down += 13; p.pitch += 3; m.brow = [2, 2]; break;
    case 'eyes-shut': lids(1); break;
    // Both corners go up, one a little more: one alone is a sneer.
    case 'amused': m.corners = side > 0 ? [2.8, 5.4] : [5.4, 2.8]; m.brow = side > 0 ? [0.8, 2.5] : [2.5, 0.8]; m.squint = 0.35; p.roll += side * 6; break;
    case 'jaw-set': m.press = 1; m.frown = 0.8; m.corners = [-1, -1]; break;
    case 'nodding-fast': p.yaw = 0; m.gaze[0] = 0; m.brow = [4, 4]; m.corners = [1.4, 1.4]; m.squint = -0.25; break;
    case 'looking-down': p.pitch += 17; p.yaw *= 0.3; m.gaze = [0, 1]; lids(0.5); break;
    case 'looking-at-door': p.yaw = 32; p.body = 24; m.gaze = [1, -0.1]; m.brow = [1, 1]; break;
    case 'slumped': p.pitch += 13; p.down += 16; p.hang += 15; p.roll += side * 5; m.gaze = [m.gaze[0] * 0.4, 0.5]; m.corners = [-2, -2]; m.brow = [-1, -1]; lids(0.45); break;
    case 'laughing': p.pitch -= 9; p.roll += side * 5; m.corners = [6.5, 6.5]; m.open = 1; m.squint = 1; m.brow = [3, 3]; break;
    case 'face-in-hands': p.pitch += 24; p.down += 26; p.hang += 8; p.yaw = 0; m.gaze = [0, 0.8]; lids(1); break;
    case 'turned-away': { const away = room.look !== null && room.look > 0 ? 1 : room.look !== null ? -1 : side; p.yaw = away * 66; p.body = away * 50; m.gaze = [away, 0.2]; m.press = 0.5; break; }
    case 'moved-closer': p.size *= 1.1; p.down += 9; p.roll += side * 3; m.brow = [1.5, 1.5]; break;
    case 'hands-busy': p.pitch += 13; p.yaw *= 0.4; m.gaze = [m.gaze[0] * 0.3, 0.7]; lids(0.86); break;
  }
  // Each step of tired: lids a pixel lower, shoulders three.
  if (b.tired > 0) { lids(0.13 + 0.12 * b.tired); p.hang += 4.8 * b.tired; p.down += 2.4 * b.tired; p.pitch += 1.5 * b.tired; m.brow = [m.brow[0] - 0.6 * b.tired, m.brow[1] - 0.6 * b.tired]; }
  return p;
}
