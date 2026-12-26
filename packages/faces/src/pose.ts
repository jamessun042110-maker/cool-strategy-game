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
  mood: Mood;
  hands: Hands & { side: -1 | 1 };
}
/** `look` is where the person of `bearing.at` sits, seen from here: -1 far to the left, 1 far to the right, null straight ahead. */
export interface Room { venue: Venue; look: number | null }

/** Near somebody the second letter answers, and it has postures of its own. Someone who still sits as in the hall is not near yet. */
export const isNear = (b: Bearing, venue: Venue): boolean => venue !== 'hall' && !(b.habit === 'square' || b.habit === 'sideways' || b.habit === 'upright' || b.habit === 'set-back');

/** How far a head turns to see a neighbour, and somebody at the other end, in degrees. The eyes go ahead of the head. */
export const SIGHT: { near: number; far: number } = { near: 16, far: 34 };
function towards(look: number | null, eager: number): { yaw: number; gaze: number; body: number } {
  if (look === null || Math.abs(look) < 0.02) return { yaw: 0, gaze: 0, body: 0 };
  const side = Math.sign(look), far = Math.max(0, Math.min(1, (Math.abs(look) * 6 - 1) / 5)), yaw = SIGHT.near + (SIGHT.far - SIGHT.near) * far;
  return { yaw: side * yaw * eager, gaze: side * Math.min(1, 0.62 + yaw / 90), body: side * yaw * 0.22 * eager };
}

export function posture(b: Bearing, room: Room, seed: number): Posture {
  const side = seed % 2 === 0 ? 1 : -1, w = 1 + (seed % 5) * 0.06, eye = towards(room.look, b.pose === 'looking-at' ? 1.15 : 1);
  const p: Posture = { yaw: eye.yaw, pitch: 0, roll: 0, body: eye.body, size: 1, down: 0, across: 0, hang: 0, mood: structuredClone(calm), hands: hands(b, seed) }, m = p.mood;
  m.gaze[0] = eye.gaze;
  if (p.hands.gaze && b.pose === 'still' && room.look === null) m.gaze = [...p.hands.gaze];

  switch (b.habit) {
    case 'square': p.size = 1.03; p.body *= 0.4; break;
    case 'sideways': p.body += side * 30 * w; p.yaw += side * 5; p.roll += side * 3; if (room.look === null) m.gaze[0] = -side * 0.3; break;
    case 'upright': p.down = -5; p.hang = -5; p.pitch -= 2; break;
    case 'set-back': p.size = 0.93; p.down = 3; p.roll += side * 7 * w; break;
    case 'good-seat': p.size = 1.05; p.hang = -2; break;
    case 'feet-up': p.pitch -= 5; p.body += side * 24; p.roll += side * 5; p.across = side * 6; break;
    case 'sleeves-up': p.size = 1.02; p.hang = 1; break;
    case 'cup-in-hands': p.size = 1.02; p.roll += side * 6; p.pitch += 2; break;
    case undefined: break;
  }
  const lids = (a: number): void => { m.lids[0] = Math.max(m.lids[0], a); m.lids[1] = Math.max(m.lids[1], a); };
  switch (b.pose) {
    case 'still': case 'looking-at': break;
    case 'leaning-in': p.size *= 1.083; p.down += 13; p.pitch += 3; m.brow = [2, 2]; break;
    case 'eyes-shut': lids(1); break;
    case 'amused': m.corners = side > 0 ? [0.4, 5.4] : [5.4, 0.4]; m.brow = side > 0 ? [0, 2.5] : [2.5, 0]; m.squint = 0.35; break;
    case 'jaw-set': m.press = 1; m.frown = 0.8; m.corners = [-1, -1]; break;
    case 'nodding-fast': p.yaw = 0; m.gaze[0] = 0; m.brow = [4, 4]; m.corners = [1.4, 1.4]; m.squint = -0.25; break;
    case 'looking-down': p.pitch += 15; p.yaw *= 0.3; m.gaze = [0, 0.8]; lids(0.62); break;
    case 'looking-at-door': p.yaw = 27; p.body = Math.max(p.body, 6); m.gaze = [1, -0.1]; m.brow = [1, 1]; break;
    case 'slumped': p.pitch += 13; p.down += 16; p.hang += 15; p.roll += side * 5; m.gaze = [m.gaze[0] * 0.4, 0.5]; m.corners = [-2, -2]; lids(0.4); break;
    case 'laughing': p.pitch -= 9; p.roll += side * 5; m.corners = [6.5, 6.5]; m.open = 1; m.squint = 1; m.brow = [3, 3]; lids(0.32); break;
    case 'face-in-hands': p.pitch += 24; p.down += 26; p.hang += 8; p.yaw = 0; m.gaze = [0, 0.8]; lids(1); break;
    case 'turned-away': { const away = room.look !== null && room.look > 0 ? 1 : room.look !== null ? -1 : side; p.yaw = away * 66; p.body = away * 50; m.gaze = [away, 0.2]; m.press = 0.5; break; }
    case 'moved-closer': p.size *= 1.1; p.down += 9; p.roll += side * 3; m.brow = [1.5, 1.5]; break;
    case 'hands-busy': p.pitch += 13; p.yaw *= 0.4; m.gaze = [m.gaze[0] * 0.3, 0.7]; lids(0.5); break;
  }
  // Each step of tired: lids a pixel lower, shoulders three.
  if (b.tired > 0) { lids(0.13 + 0.12 * b.tired); p.hang += 4.8 * b.tired; p.down += 2.4 * b.tired; p.pitch += 1.5 * b.tired; m.brow = [m.brow[0] - 0.6 * b.tired, m.brow[1] - 0.6 * b.tired]; }
  return p;
}
