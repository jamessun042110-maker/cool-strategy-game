/**
 * What hands do. Places are given from the person's own side: `x` is how far out from the middle, `up` how far above the table, `z` how near to us.
 * "Lead" is the hand somebody uses for everything, the right one for eight people in nine.
 */
import type { Bearing } from '@holds/contracts';
import type { Curl } from './hands.ts';
import { chance } from './sew.ts';
import type { P3 } from './solid.ts';

export type Thing =
  | { what: 'cup' | 'jug' | 'stone' | 'bone' | 'tally' | 'bird' | 'crumb' | 'needle' | 'cloth' | 'lamp'; x: number; up: number; z: number; lean?: P3; size?: number }
  ;
export interface Reach {
  x: number; up: number; z: number;
  /** Which way the fingers point, and the back of the hand. */
  to: P3; back: P3;
  curl: Curl; spread: number;
  /** Counted from the eyes instead of from the table. */
  face?: boolean;
  elbow?: P3;
  /** The hand is out of sight behind the other arm. */
  tucked?: boolean;
}
export interface Hands {
  /** Null: the arm hangs, and the hand is under the table. */
  lead: Reach | null; other: Reach | null;
  things: Thing[];
  gaze?: [number, number];
  bare?: boolean;
  /** How the rest of somebody sits who holds the hands like this. */
  sits?: Sits;
}
/** Degrees and units, towards the side of the hand that leads. `tilt`: the line of the shoulders. */
export interface Sits { tilt?: number; roll?: number; body?: number; across?: number; down?: number; pitch?: number; hang?: number }

const FLAT: Curl = [0.25, 0.1, 0.08, 0.1, 0.14], LOOSE: Curl = [0.35, 0.3, 0.36, 0.42, 0.48], FIST: Curl = [0.95, 1, 1, 1, 1], ONE: Curl = [0.8, 0.06, 0.92, 0.96, 1], TWO: Curl = [0.9, 0.06, 0.08, 0.95, 1];
const OPEN: Curl = [0.05, 0.08, 0.05, 0.08, 0.12], PINCH: Curl = [0.6, 0.52, 0.5, 0.62, 0.7], HOLD: Curl = [0.45, 0.5, 0.5, 0.52, 0.55], LIMP: Curl = [0.4, 0.42, 0.5, 0.55, 0.6];

/** A hand that lies on the table, palm down. */
const lying = (x: number, more: Partial<Reach> = {}): Reach => ({ x, up: 11, z: 95, to: [-0.86, 0.1, 0.5], back: [0, -0.82, 0.57], curl: FLAT, spread: 0.3, ...more });
/** A hand held up before the chest. */
const held = (x: number, up: number, more: Partial<Reach> = {}): Reach => ({ x, up, z: 100, to: [-0.35, -0.85, 0.4], back: [0.3, 0.3, -0.9], curl: LOOSE, spread: 0.4, ...more });
const both = (r: Reach): Pick<Hands, 'lead' | 'other'> => ({ lead: r, other: { ...r } });

const folded: Hands = { lead: lying(16, { up: 24, z: 104, to: [-0.97, 0.2, 0.25], curl: LOOSE }), other: lying(24, { up: 10, z: 96, to: [-0.97, 0, 0.3], curl: LOOSE }), things: [] };
const lap: Hands = { lead: null, other: null, things: [] };

/**
 * Ways to sit and do nothing, for seven in one row. They say nothing about anybody, and stay the same for life. Strangers took seven people with
 * folded hands for puppets, so each of these has another outline.
 */
const IDLE: readonly Hands[] = [
  { ...folded, sits: { tilt: 2, roll: -2 } },
  { ...both(lying(56, { to: [-0.66, 0.16, 0.74], z: 92, spread: 0.45 })), things: [], sits: { down: 4, pitch: 2 } },
  { ...lap, sits: { body: 16, roll: -4, tilt: -3 } },
  // Chin on the back of one hand.
  { lead: { x: 10, up: 110, z: 56, face: true, to: [-0.95, -0.08, 0.3], back: [0.05, -0.86, 0.5], curl: [0.5, 0.5, 0.54, 0.58, 0.62], spread: 0, elbow: [62, 4, 78] }, other: lying(10, { up: 11, z: 100, curl: LOOSE, to: [-0.97, 0.05, 0.22] }), things: [], sits: { roll: 7, tilt: 6, down: 8, across: 6 } },
  // Arms folded.
  { lead: held(-58, 62, { to: [-0.95, 0.02, -0.3], back: [-0.2, -0.1, 0.97], curl: [0.55, 0.34, 0.4, 0.44, 0.5], spread: 0.1, z: 66, elbow: [104, 46, 46] }), other: held(-76, 46, { to: [-0.95, -0.1, -0.2], back: [0, 0.1, 1], z: 30, elbow: [104, 36, 24], tucked: true }), things: [], sits: { tilt: -3, pitch: -3, down: -2 } },
  // Forearms crossed on the table.
  { lead: lying(-26, { up: 27, z: 108, to: [-0.95, 0.24, 0.2], curl: LOOSE }), other: lying(-18, { up: 11, z: 94, to: [-0.96, 0.05, 0.26], curl: LOOSE }), things: [], sits: { down: 8, tilt: 3 } },
  // Elbows on the table and one hand in the other.
  { lead: held(17, 50, { to: [-0.93, -0.2, 0.3], back: [0.2, -0.45, 0.87], curl: HOLD, spread: 0, z: 112, elbow: [78, 5, 66] }), other: held(17, 42, { to: [-0.93, -0.2, 0.3], back: [0.2, 0.2, 0.95], curl: FIST, spread: 0, z: 96, elbow: [78, 5, 60] }), things: [], sits: { down: 7, pitch: 2 } },
  // Leaning on one arm.
  { lead: lying(30, { up: 13, z: 92, to: [-0.95, 0.1, 0.3], curl: LOOSE }), other: null, things: [], sits: { tilt: 8, across: 12, roll: -5, body: -12 } },
  // A cup within reach.
  { lead: held(46, 26, { to: [-0.6, -0.12, 0.78], back: [0.82, -0.25, 0.5], curl: HOLD, spread: 0 }), other: null, things: [{ what: 'cup', x: 32, up: 5, z: 112 }], sits: { body: 12, tilt: 3, roll: 3 } },
  // One hand holds the other arm.
  { lead: held(-66, 52, { to: [-0.93, -0.12, -0.34], back: [-0.18, -0.12, 0.97], curl: [0.3, 0.34, 0.4, 0.44, 0.5], spread: 0.1, z: 52, elbow: [96, 14, 62] }), other: lying(34, { up: 12, z: 92, curl: LOOSE }), things: [], sits: { tilt: -5, roll: 3, body: 8 } },
];

/** Which way belongs to which head. People at one table have different heads, so never more than two of them hold their hands alike. */
const WAY = [0, 4, 2, 6, 8, 3, 5, 9, 1, 7, 2, 8, 6, 4] as const;

/** These hide what hangs on a chest. */
const COVERS: ReadonlySet<Hands> = new Set([IDLE[4]!, IDLE[6]!, IDLE[9]!]);
const idle = (seed: number, shows: boolean): Hands => { const way = IDLE[WAY[((seed % 14) + 14) % 14]!]!; return shows && COVERS.has(way) ? IDLE[1]! : way; };

/** How somebody sits who shows nothing else, several ways for each habit. */
const REST: Record<NonNullable<Bearing['habit']>, readonly Hands[]> = {
  // Both forearms on the cloth.
  square: [
    IDLE[1]!, IDLE[5]!,
    { lead: lying(42, { curl: FIST, up: 20, to: [-0.6, 0.1, 0.8], back: [0, -0.92, 0.4] }), other: lying(48, { spread: 0.5 }), things: [], sits: { tilt: 3 } },
    { lead: lying(10, { up: 25, z: 106, to: [-0.96, 0.22, 0.2], curl: HOLD }), other: lying(34, { up: 11, z: 94, curl: FIST }), things: [], sits: { tilt: -2, roll: 2 } },
  ],
  // A new angle each time.
  sideways: [IDLE[7]!, IDLE[3]!, IDLE[9]!, { lead: lying(30, { curl: LIMP, to: [-0.8, 0.35, 0.5], up: 14 }), other: null, things: [], sits: { tilt: 5, roll: -3 } }],
  // Fastened.
  upright: [folded, lap, IDLE[6]!, { lead: lying(24, { up: 12, z: 100, curl: FLAT, to: [-0.9, 0.1, 0.42] }), other: null, things: [] }],
  'set-back': [lap, IDLE[4]!, IDLE[8]!, { lead: null, other: lying(62, { curl: LOOSE, z: 84 }), things: [], sits: { tilt: -4 } }],
  'good-seat': [
    { lead: held(58, 38, { to: [-0.5, -0.1, 0.85], back: [0.86, -0.25, 0.45], curl: HOLD, spread: 0 }), other: lying(52), things: [{ what: 'jug', x: 40, up: 0, z: 112 }] },
    { lead: lying(56, { spread: 0.5 }), other: held(56, 38, { to: [-0.5, -0.1, 0.85], back: [0.86, -0.25, 0.45], curl: HOLD, spread: 0 }), things: [{ what: 'jug', x: -38, up: 0, z: 112 }, { what: 'cup', x: 12, up: 5, z: 118 }] },
    { lead: held(38, 52, { to: [-0.6, -0.12, 0.78], back: [0.82, -0.25, 0.5], curl: HOLD, spread: 0 }), other: null, things: [{ what: 'cup', x: 24, up: 32, z: 116 }, { what: 'jug', x: -44, up: 0, z: 104 }], sits: { tilt: 4 } },
  ],
  // Something off your shelf.
  'feet-up': [
    { lead: held(24, 62, { to: [-0.6, -0.45, 0.65], back: [0.5, 0.75, 0.2], curl: HOLD }), other: null, things: [{ what: 'bird', x: 8, up: 86, z: 124 }] },
    { lead: held(30, 60, { to: [-0.62, -0.62, 0.45], back: [0.45, 0.6, 0.45], curl: PINCH, spread: 0.1 }), other: lying(40, { curl: LIMP }), things: [{ what: 'stone', x: 0, up: 90, z: 124 }] },
    { lead: held(40, 44, { to: [-0.55, -0.18, 0.8], back: [0.1, 0.96, -0.2], curl: [0.2, 0.28, 0.24, 0.28, 0.34], spread: 0.3 }), other: null, things: [{ what: 'bone', x: 26, up: 94, z: 122 }] },
  ],
  'sleeves-up': [
    { ...both(lying(38, { curl: LOOSE, up: 13 })), things: [] },
    { lead: lying(-22, { up: 27, z: 108, to: [-0.95, 0.24, 0.2], curl: LOOSE }), other: lying(-14, { up: 11, z: 94, to: [-0.96, 0.05, 0.26], curl: LOOSE }), things: [], sits: { down: 6, tilt: 3 } },
    { lead: IDLE[3]!.lead, other: IDLE[3]!.other, things: [], sits: { roll: 5, tilt: 5, down: 6, across: 4 } },
    { lead: lying(26, { up: 13, z: 104, curl: HOLD, to: [-0.86, 0.14, 0.5] }), other: lying(62, { curl: FIST, up: 18, z: 86, to: [-0.5, 0.1, 0.86] }), things: [], sits: { tilt: -3 } },
  ],
  'cup-in-hands': [
    { ...both(held(25, 32, { to: [-0.62, -0.28, 0.72], back: [0.9, 0, 0.42], curl: HOLD, spread: 0.1, z: 100 })), things: [{ what: 'cup', x: 0, up: 12, z: 112 }] },
    { ...both(held(25, 62, { to: [-0.62, -0.3, 0.72], back: [0.9, 0.1, 0.42], curl: HOLD, spread: 0.1, z: 100, elbow: [84, 8, 64] })), things: [{ what: 'cup', x: 0, up: 42, z: 112 }], sits: { down: 5 } },
    { lead: held(26, 30, { to: [-0.6, -0.12, 0.78], back: [0.82, -0.25, 0.5], curl: HOLD, spread: 0 }), other: lying(26, { up: 12, z: 92, curl: LOOSE }), things: [{ what: 'cup', x: 10, up: 10, z: 114 }] },
  ],
};

/** Accentuation shows in the hands. At least four for each, so that none becomes a label. */
const GESTURES: Record<string, readonly Hands[]> = {
  // Closes on things.
  F: [
    { lead: lying(36, { curl: FIST, up: 20, to: [-0.7, 0.1, 0.7], back: [0, -0.9, 0.44] }), other: lying(54), things: [] },
    { lead: lying(4, { up: 26, z: 112, curl: HOLD, to: [-0.95, 0.3, 0.1] }), other: lying(30, { up: 12, curl: FIST }), things: [] },
    { lead: held(30, 30, { to: [-0.75, 0, 0.66], back: [0.62, -0.3, 0.72], curl: [0.8, 0.72, 0.72, 0.74, 0.76], spread: 0 }), other: null, things: [{ what: 'cup', x: 12, up: 8, z: 108 }] },
    { ...both(lying(30, { curl: FIST, up: 20, to: [-0.4, 0.16, 0.9], back: [0, -0.94, 0.34] })), things: [] },
  ],
  // Feels the cloth.
  S: [
    { lead: held(34, 30, { to: [-0.5, 0.62, 0.6], back: [0.3, -0.7, 0.65], curl: PINCH }), other: lying(52), things: [{ what: 'cloth', x: 24, up: 0, z: 108 }] },
    { lead: lying(20, { up: 24, z: 108, to: [-0.95, 0.28, 0.1], spread: 0.1 }), other: lying(18, { up: 10, z: 92, curl: LOOSE }), things: [] },
    { lead: lying(44, { to: [-0.2, 0.3, 0.93], spread: 0.75, curl: [0.1, 0.02, 0.02, 0.02, 0.02] }), other: null, things: [] },
    { lead: held(-34, 46, { to: [-0.72, 0.5, 0.48], back: [0.2, -0.6, 0.77], curl: PINCH, z: 118 }), other: lying(38, { up: 15 }), things: [] },
  ],
  // Paints the air.
  E: [
    { lead: held(64, 78, { to: [0.1, -0.8, 0.6], back: [0.25, 0.45, -0.85], curl: OPEN, spread: 0.7 }), other: lying(48), things: [] },
    { ...both(held(68, 58, { to: [0.25, -0.62, 0.74], back: [0.55, 0.66, -0.4], curl: OPEN, spread: 0.6 })), things: [] },
    { lead: held(8, 66, { to: [-0.9, -0.34, 0.2], back: [0, 0.05, 1], z: 84, curl: FLAT, spread: 0.4 }), other: lying(50), things: [] },
    { ...both(held(76, 108, { to: [0.22, -0.95, 0.2], back: [0.1, 0.1, -1], curl: OPEN, spread: 0.95 })), things: [] },
  ],
  // Finds a neighbour's sleeve.
  R: [
    { lead: lying(46, { curl: LOOSE }), other: held(112, 44, { to: [0.95, -0.05, 0.3], back: [0, -0.7, 0.7], curl: LOOSE, z: 70 }), things: [] },
    { lead: lying(64, { to: [0.55, 0.3, 0.78], back: [0, 0.75, -0.66], curl: LOOSE, up: 16, spread: 0.4 }), other: lying(40), things: [] },
    { lead: held(104, 24, { to: [0.95, 0.12, 0.3], back: [0.1, -0.85, 0.5], curl: FLAT, z: 80 }), other: null, things: [] },
    { lead: held(6, 70, { to: [-0.92, -0.28, 0.2], back: [0, 0.05, 1], z: 84, curl: FLAT }), other: held(108, 30, { to: [0.95, 0, 0.3], back: [0, -0.8, 0.6], curl: LOOSE, z: 72 }), things: [] },
  ],
  // Turns objects over.
  I: [
    { lead: held(30, 60, { to: [-0.62, -0.62, 0.45], back: [0.45, 0.6, 0.45], curl: PINCH, spread: 0.1 }), other: lying(50), things: [{ what: 'stone', x: 0, up: 90, z: 124 }] },
    { lead: held(38, 42, { to: [-0.62, -0.1, 0.78], back: [0.8, -0.4, 0.45], curl: HOLD, spread: 0.1 }), other: held(34, 28, { to: [-0.8, -0.1, 0.58], back: [0.25, 0.85, 0.4], curl: LOOSE }), things: [{ what: 'cup', x: 6, up: 46, z: 116, lean: [0.55, 0.62, 0.56] }] },
    { lead: held(28, 48, { to: [-0.8, -0.32, 0.5], back: [0.4, 0.75, 0.5], curl: PINCH }), other: held(30, 44, { to: [-0.8, -0.2, 0.55], back: [0.5, 0.5, 0.7], curl: PINCH }), things: [{ what: 'tally', x: 0, up: 62, z: 120, lean: [0.93, -0.3, 0.2] }] },
    { lead: held(42, 40, { to: [-0.55, -0.18, 0.8], back: [0.1, 0.96, -0.2], curl: [0.2, 0.28, 0.24, 0.28, 0.34], spread: 0.3 }), other: null, things: [{ what: 'bone', x: 28, up: 90, z: 122 }] },
  ],
  // Goes still, and the eyes find the window.
  T: [
    { ...folded, gaze: [-0.8, -0.55] },
    { ...both(lying(44, { to: [-0.45, 0.2, 0.87], spread: 0.05 })), things: [], gaze: [0.8, -0.6] },
    { lead: held(24, 0, { face: true, up: 108, z: 78, to: [-0.42, -0.88, 0.2], back: [0.4, 0.25, 0.88], curl: [0.3, 0.42, 0.8, 0.86, 0.9], spread: 0.1, elbow: [62, 4, 70] }), other: lying(40), things: [], gaze: [-0.85, -0.5] },
    { ...lap, gaze: [0.85, -0.55] },
  ],
  // Taps out sums.
  P: [
    { lead: lying(30, { up: 30, to: [-0.45, 0.72, 0.53], back: [0, -0.6, 0.8], curl: ONE }), other: lying(54), things: [] },
    { lead: held(20, 52, { to: [-0.85, 0.05, 0.5], back: [0.3, -0.75, 0.6], curl: ONE, z: 118 }), other: held(30, 46, { to: [-0.3, -0.9, 0.3], back: [0.1, 0.1, -1], curl: TWO, spread: 0.6, z: 90 }), things: [] },
    { lead: held(46, 74, { to: [-0.05, -0.98, 0.18], back: [0.1, 0.05, -1], curl: [0.9, 0.05, 0.04, 0.06, 1], spread: 0.5 }), other: lying(48), things: [] },
    { lead: lying(34, { up: 30, to: [-0.35, 0.72, 0.6], back: [0, -0.62, 0.78], curl: [0.3, 0.25, 0.2, 0.25, 0.35], spread: 0.6 }), other: lying(52, { curl: LOOSE }), things: [] },
  ],
  // Lines up crumbs.
  L: [
    { lead: lying(26, { up: 30, to: [-0.5, 0.68, 0.53], back: [0, -0.62, 0.78], curl: ONE }), other: lying(58), things: [-34, -24, -14, -4, 6].map((x) => ({ what: 'crumb' as const, x, up: 3, z: 128 })) },
    { ...both(lying(40, { up: 26, to: [-0.12, 0.1, 0.99], back: [1, -0.1, 0.1], curl: FLAT, spread: 0 })), things: [] },
    { lead: held(26, 34, { to: [-0.5, 0.66, 0.55], back: [0.2, -0.65, 0.73], curl: PINCH }), other: lying(56), things: [...[-30, -19, -8, 3].map((x) => ({ what: 'crumb' as const, x, up: 3, z: 124 })), { what: 'crumb', x: 13, up: 12, z: 130 }] },
    { ...both(lying(44, { up: 16, to: [-0.75, 0.25, 0.6], curl: PINCH })), things: [{ what: 'tally', x: 0, up: 8, z: 124, lean: [1, 0, 0] }] },
  ],
};

/** Private poses and strong ones have hands of their own, whatever the letters say. */
const POSE: Partial<Record<Bearing['pose'], Hands>> = {
  'face-in-hands': { ...both({ x: 27, up: -26, z: 108, face: true, to: [-0.16, -0.97, -0.05], back: [0.3, 0.05, 0.95], curl: [0.2, 0.16, 0.12, 0.14, 0.2], spread: 0.35, elbow: [66, 3, 80] }), things: [] },
  slumped: { lead: lying(20, { curl: LIMP, up: 10 }), other: lying(36, { curl: LIMP, up: 9, z: 82 }), things: [] },
  laughing: { lead: held(10, 58, { to: [-0.92, -0.25, 0.2], back: [0, 0.05, 1], z: 84, curl: FLAT, spread: 0.5 }), other: lying(52, { spread: 0.7 }), things: [] },
  'leaning-in': { ...both(lying(30, { to: [-0.9, 0.12, 0.42], curl: LOOSE, up: 12 })), things: [] },
  'nodding-fast': { lead: lying(8, { up: 22, z: 110, curl: HOLD, to: [-0.92, 0.2, 0.3] }), other: lying(20, { up: 12, z: 94, curl: FIST }), things: [] },
  'jaw-set': { lead: lying(42, { curl: FIST, up: 20, to: [-0.6, 0.1, 0.8], back: [0, -0.92, 0.4] }), other: lying(50, { curl: LOOSE }), things: [] },
  'turned-away': lap,
  'hands-busy': { lead: held(38, 56, { to: [-0.72, 0.1, 0.68], back: [0.45, -0.75, 0.48], curl: PINCH }), other: held(30, 34, { to: [-0.85, -0.1, 0.5], back: [0.3, 0.7, 0.6], curl: PINCH }), things: [{ what: 'cloth', x: -8, up: 16, z: 112, size: 1.5 }, { what: 'needle', x: 6, up: 62, z: 126, lean: [-0.8, 0.5, 0.2] }] },
};

/** The hand somebody uses, and what both of them do now. The same View gives the same hands. `shows`: something hangs on the chest, and idle hands leave it free. */
export function hands(b: Bearing, seed: number, shows = false): Hands & { side: -1 | 1 } {
  const side = chance(seed, 'hand')() < 0.11 ? 1 : -1, own = POSE[b.pose], many = b.hands ? GESTURES[b.hands.slice(b.hands.lastIndexOf('.') + 1)] : undefined;
  const busy = b.pose === 'face-in-hands' || b.pose === 'turned-away' || b.pose === 'laughing' || b.pose === 'slumped';
  const pick = many?.[Math.floor(chance(seed, b.pose, b.at ?? '-', b.hands ?? '')() * many.length)];
  const ways = b.habit ? REST[b.habit].filter((h) => !shows || !COVERS.has(h)) : null, rest = ways ? ways[(((seed % 14) + 14) % 14) % ways.length]! : idle(seed, shows);
  // Half of the people talk with their hands even when they are silent. The others wait until something happens.
  const quiet = b.pose === 'still' && chance(seed, 'calm')() < 0.5;
  const chosen = busy ? own! : quiet ? rest : pick ?? own ?? rest;
  return { ...chosen, bare: b.habit === 'sleeves-up', side };
}
/** Whoever keeps the lamp holds it in the hand that is free. */
export const withLamp = <H extends Hands>(h: H): H => ({ ...h, other: held(64, 48, { to: [-0.55, -0.16, 0.82], back: [0.5, 0.8, 0.3], curl: HOLD, spread: 0.1, z: 96 }), things: [...h.things.filter((t) => t.what !== 'cup'), { what: 'lamp', x: -46, up: 72, z: 120, size: 1.4 }] });
/** What hands can do for a function, for a test or a page that shows them all. */
export const gestures = (fn: string): readonly Hands[] => GESTURES[fn] ?? [];
