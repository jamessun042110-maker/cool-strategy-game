/**
 * What hands do. Places are given from the person's own side: `x` is how far out from the middle, `up` how far above the table, `z` how near to us.
 * "Lead" is the hand somebody uses for everything, the right one for eight people in nine.
 */
import type { Bearing } from '@holds/contracts';
import type { Curl } from './hands.ts';
import { chance } from './sew.ts';
import type { P3 } from './solid.ts';

export type Thing =
  | { what: 'cup' | 'jug' | 'stone' | 'bone' | 'tally' | 'bird' | 'crumb' | 'needle' | 'cloth' | 'lamp' | 'bowl' | 'sheet' | 'brush' | 'falcon'; x: number; up: number; z: number; lean?: P3; size?: number }
  ;
export interface Reach {
  x: number; up: number; z: number;
  /** Which way the fingers point, and the back of the hand. */
  to: P3; back: P3;
  curl: Curl; spread: number;
  /** Counted from the eyes instead of from the table. */
  face?: boolean;
  elbow?: P3;
}
export interface Hands {
  /** Null: the arm hangs, and the hand is under the table. */
  lead: Reach | null; other: Reach | null;
  things: Thing[];
  gaze?: [number, number];
  bare?: boolean;
  /** Ink on the fingers. */
  inked?: boolean;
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

/** Both hands in the lap, out of sight. */
const lap: Hands = { lead: null, other: null, things: [] };
/** A hand closed round something upright, `size` times as thick as a cup. The fingers go round the side that is near to us, so the cup is behind them and its rim above. */
const GRASP: Curl = [0.08, 0.5, 0.56, 0.62, 0.68];
const grasp = (x: number, up: number, turn = 0): Reach => held(x, up, { to: [-0.55 - turn, -0.1, 0.82], back: [0.84, -0.12, 0.54 + turn], curl: GRASP, spread: 0.03 });
const cup = (r: Reach, size = 1.25, lower = 16): Thing => ({ what: 'cup', x: r.x - 0.84 * (21 * size + 9) - 7, up: r.up - lower * size, z: r.z - 0.54 * (21 * size + 9) + 11, size });
/** A jug is held by its neck. */
const jug = (r: Reach): Thing => ({ what: 'jug', x: r.x - 0.84 * 28 - 7, up: r.up - 74, z: r.z - 0.54 * 28 + 11, size: 1.1 });
/** A bowl stands on the palm and the fingertips, as one holds it who has held it all their life. */
const bowl = (x: number, up: number): Hands => ({ lead: held(x, up, { to: [-0.86, 0.02, 0.5], back: [0, 0.97, 0.24], curl: [0.45, 0.4, 0.42, 0.46, 0.52], spread: 0.3 }), other: null, things: [{ what: 'bowl', x: x - 17, up: up + 9, z: 112 }] });
const ROUND = { ...grasp(37, 0), curl: [0.62, 0.5, 0.56, 0.62, 0.68] as Curl }, sip = (up: number, x = 32): Hands => ({ lead: grasp(x, up), other: null, things: [cup(grasp(x, up))] });
/** Both hands round a cup. */
const warm = (up: number): Hands => ({ ...both({ ...ROUND, up }), things: [{ ...cup({ ...ROUND, up }), x: 0 }] });

/**
 * Ways to sit and do nothing, for seven in one row. They say nothing about anybody, and stay the same for life. Strangers took seven people with
 * folded hands for puppets, so each of these has another outline. And they saw gloves and roots wherever a hand lay about, so a hand is only seen when it does something.
 */
const IDLE: readonly Hands[] = [
  { ...lap, sits: { tilt: 2, roll: -2 } },
  { ...warm(34), sits: { down: 4, pitch: 2 } },
  { ...lap, sits: { body: 16, roll: -4, tilt: -3 } },
  // Chin on the back of one hand.
  { lead: { x: 10, up: 110, z: 56, face: true, to: [-0.95, -0.08, 0.3], back: [0.05, -0.86, 0.5], curl: [0.5, 0.5, 0.54, 0.58, 0.62], spread: 0, elbow: [64, -34, 50] }, other: null, things: [], sits: { roll: 5, tilt: 5, down: 6, across: 4 } },
  { ...lap, sits: { tilt: -4, pitch: -2, down: -3 } },
  { ...lap, sits: { down: 8, tilt: 3 } },
  { ...lap, sits: { down: 5, pitch: 3, roll: 4, body: 10 } },
  // Leaning on one arm.
  { ...lap, sits: { tilt: 8, across: 12, roll: -5, body: -12 } },
  // A cup within reach.
  { ...bowl(40, 34), sits: { body: 12, tilt: 3, roll: 3 } },
  { ...lap, sits: { tilt: -5, roll: -6, body: 8 } },
];

/** Which way belongs to which head. People at one table have different heads, so never more than two of them hold their hands alike. */
const WAY = [0, 4, 2, 6, 8, 3, 5, 9, 1, 7, 2, 8, 6, 4] as const;

const idle = (seed: number): Hands => IDLE[WAY[((seed % 14) + 14) % 14]!]!;

/** How somebody sits who shows nothing else, several ways for each habit. */
const REST: Record<NonNullable<Bearing['habit']>, readonly Hands[]> = {
  // As broad as the place they sit in.
  square: [{ ...lap, sits: { tilt: 3 } }, { ...lap, sits: { body: 12, down: 2 } }, { ...lap, sits: { tilt: 4, body: -14, roll: 2 } }, { ...lap, sits: { tilt: -2, roll: 2 } }],
  // A new angle each time.
  sideways: [IDLE[7]!, IDLE[3]!, IDLE[9]!, { ...lap, sits: { tilt: 5, roll: -3 } }],
  // Fastened.
  upright: [{ ...lap, sits: { body: 8 } }, lap, { ...lap, sits: { body: -10, tilt: -2 } }, { ...lap, sits: { tilt: 2 } }],
  'set-back': [lap, IDLE[4]!, IDLE[8]!, { ...lap, sits: { tilt: -4 } }],
  'good-seat': [
    { lead: grasp(50, 78), other: null, things: [jug(grasp(50, 78))] },
    { lead: null, other: grasp(56, 78), things: [{ ...jug(grasp(56, 78)), x: -jug(grasp(56, 78)).x }, { what: 'cup', x: 26, up: 3, z: 112 }] },
    { ...sip(54, 40), things: [...sip(54, 40).things, { what: 'jug', x: -48, up: 0, z: 96 }], sits: { tilt: 4 } },
  ],
  // Something off your shelf.
  'feet-up': [
    { lead: held(24, 62, { to: [-0.6, -0.45, 0.65], back: [0.5, 0.75, 0.2], curl: HOLD }), other: null, things: [{ what: 'bird', x: 8, up: 86, z: 124 }] },
    { lead: held(30, 60, { to: [-0.62, -0.62, 0.45], back: [0.45, 0.6, 0.45], curl: PINCH, spread: 0.1 }), other: null, things: [{ what: 'stone', x: 0, up: 90, z: 124 }] },
    { lead: held(40, 44, { to: [-0.55, -0.18, 0.8], back: [0.1, 0.96, -0.2], curl: [0.2, 0.28, 0.24, 0.28, 0.34], spread: 0.3 }), other: null, things: [{ what: 'bone', x: 40, up: 58, z: 165 }] },
  ],
  // Bare arms have no sleeves to put a hand in.
  'sleeves-up': [{ ...lap, sits: { down: 4, tilt: 3 } }, warm(36), IDLE[3]!, { ...lap, sits: { tilt: -3, body: 8 } }],
  'cup-in-hands': [warm(32), { ...bowl(34, 50), sits: { down: 3 } }, { ...sip(50), sits: { tilt: 3 } }, { ...bowl(48, 30), sits: { tilt: 4, roll: 3 } }],
};

/** Accentuation shows in the hands. At least four for each, so that none becomes a label. */
const GESTURES: Record<string, readonly Hands[]> = {
  // Closes on things.
  F: [
    { lead: lying(36, { curl: FIST, up: 20, to: [-0.7, 0.1, 0.7], back: [0, -0.9, 0.44] }), other: null, things: [] },
    { lead: lying(4, { up: 26, z: 112, curl: HOLD, to: [-0.95, 0.3, 0.1] }), other: lying(30, { up: 12, curl: FIST }), things: [] },
    sip(40),
    { ...both(lying(30, { curl: FIST, up: 20, to: [-0.4, 0.16, 0.9], back: [0, -0.94, 0.34] })), things: [] },
  ],
  // Feels the cloth.
  S: [
    { lead: held(34, 30, { to: [-0.5, 0.62, 0.6], back: [0.3, -0.7, 0.65], curl: PINCH }), other: null, things: [{ what: 'cloth', x: 24, up: 0, z: 108 }] },
    { lead: lying(20, { up: 24, z: 108, to: [-0.95, 0.28, 0.1], spread: 0.1 }), other: lying(18, { up: 10, z: 92, curl: LOOSE }), things: [] },
    { lead: lying(44, { to: [-0.2, 0.3, 0.93], spread: 0.75, curl: [0.1, 0.02, 0.02, 0.02, 0.02] }), other: null, things: [] },
    { lead: held(-34, 46, { to: [-0.72, 0.5, 0.48], back: [0.2, -0.6, 0.77], curl: PINCH, z: 118 }), other: lying(38, { up: 15 }), things: [] },
  ],
  // Paints the air.
  E: [
    { lead: held(64, 78, { to: [0.1, -0.8, 0.6], back: [0.25, 0.45, -0.85], curl: OPEN, spread: 0.7 }), other: null, things: [] },
    { ...both(held(68, 58, { to: [0.25, -0.62, 0.74], back: [0.55, 0.66, -0.4], curl: OPEN, spread: 0.6 })), things: [] },
    { lead: held(8, 66, { to: [-0.9, -0.34, 0.2], back: [0, 0.05, 1], z: 84, curl: FLAT, spread: 0.4 }), other: null, things: [] },
    { ...both(held(76, 108, { to: [0.22, -0.95, 0.2], back: [0.1, 0.1, -1], curl: OPEN, spread: 0.95 })), things: [] },
  ],
  // Finds a neighbour's sleeve.
  R: [
    { lead: lying(46, { curl: LOOSE }), other: held(112, 44, { to: [0.95, -0.05, 0.3], back: [0, -0.7, 0.7], curl: LOOSE, z: 70 }), things: [] },
    { lead: lying(64, { to: [0.55, 0.3, 0.78], back: [0, 0.75, -0.66], curl: LOOSE, up: 16, spread: 0.4 }), other: null, things: [] },
    { lead: held(104, 24, { to: [0.95, 0.12, 0.3], back: [0.1, -0.85, 0.5], curl: FLAT, z: 80 }), other: null, things: [] },
    { lead: held(6, 70, { to: [-0.92, -0.28, 0.2], back: [0, 0.05, 1], z: 84, curl: FLAT }), other: held(108, 30, { to: [0.95, 0, 0.3], back: [0, -0.8, 0.6], curl: LOOSE, z: 72 }), things: [] },
  ],
  // Turns objects over.
  I: [
    { lead: held(30, 60, { to: [-0.62, -0.62, 0.45], back: [0.45, 0.6, 0.45], curl: PINCH, spread: 0.1 }), other: null, things: [{ what: 'stone', x: 0, up: 90, z: 124 }] },
    { lead: held(38, 42, { to: [-0.62, -0.1, 0.78], back: [0.8, -0.4, 0.45], curl: HOLD, spread: 0.1 }), other: held(34, 28, { to: [-0.8, -0.1, 0.58], back: [0.25, 0.85, 0.4], curl: LOOSE }), things: [{ what: 'cup', x: 6, up: 46, z: 116, lean: [0.55, 0.62, 0.56] }] },
    { lead: held(28, 48, { to: [-0.8, -0.32, 0.5], back: [0.4, 0.75, 0.5], curl: PINCH }), other: held(30, 44, { to: [-0.8, -0.2, 0.55], back: [0.5, 0.5, 0.7], curl: PINCH }), things: [{ what: 'tally', x: 0, up: 62, z: 120, lean: [0.93, -0.3, 0.2] }] },
    { lead: held(42, 40, { to: [-0.55, -0.18, 0.8], back: [0.1, 0.96, -0.2], curl: [0.2, 0.28, 0.24, 0.28, 0.34], spread: 0.3 }), other: null, things: [{ what: 'bone', x: 42, up: 54, z: 165 }] },
  ],
  // Goes still, and the eyes find the window.
  T: [
    { ...lap, sits: { tilt: 3 }, gaze: [-0.8, -0.55] },
    { ...both(lying(44, { to: [-0.45, 0.2, 0.87], spread: 0.05 })), things: [], gaze: [0.8, -0.6] },
    { lead: held(24, 0, { face: true, up: 108, z: 78, to: [-0.42, -0.88, 0.2], back: [0.4, 0.25, 0.88], curl: [0.3, 0.42, 0.8, 0.86, 0.9], spread: 0.1, elbow: [62, 4, 70] }), other: null, things: [], gaze: [-0.85, -0.5] },
    { ...lap, gaze: [0.85, -0.55] },
  ],
  // Taps out sums.
  P: [
    { lead: lying(30, { up: 30, to: [-0.45, 0.72, 0.53], back: [0, -0.6, 0.8], curl: ONE }), other: null, things: [] },
    { lead: held(20, 52, { to: [-0.85, 0.05, 0.5], back: [0.3, -0.75, 0.6], curl: ONE, z: 118 }), other: held(30, 46, { to: [-0.3, -0.9, 0.3], back: [0.1, 0.1, -1], curl: TWO, spread: 0.6, z: 90 }), things: [] },
    { lead: held(46, 74, { to: [-0.05, -0.98, 0.18], back: [0.1, 0.05, -1], curl: [0.9, 0.05, 0.04, 0.06, 1], spread: 0.5 }), other: null, things: [] },
    { lead: lying(34, { up: 30, to: [-0.35, 0.72, 0.6], back: [0, -0.62, 0.78], curl: [0.3, 0.25, 0.2, 0.25, 0.35], spread: 0.6 }), other: null, things: [] },
  ],
  // Lines up crumbs.
  L: [
    { lead: lying(26, { up: 30, to: [-0.5, 0.68, 0.53], back: [0, -0.62, 0.78], curl: ONE }), other: null, things: [-34, -24, -14, -4, 6].map((x) => ({ what: 'crumb' as const, x, up: 3, z: 128 })) },
    { ...both(lying(40, { up: 26, to: [-0.12, 0.1, 0.99], back: [1, -0.1, 0.1], curl: FLAT, spread: 0 })), things: [] },
    { lead: held(26, 34, { to: [-0.5, 0.66, 0.55], back: [0.2, -0.65, 0.73], curl: PINCH }), other: null, things: [...[-30, -19, -8, 3].map((x) => ({ what: 'crumb' as const, x, up: 3, z: 124 })), { what: 'crumb', x: 13, up: 12, z: 130 }] },
    { ...both(lying(44, { up: 16, to: [-0.75, 0.25, 0.6], curl: PINCH })), things: [{ what: 'tally', x: 0, up: 8, z: 124, lean: [1, 0, 0] }] },
  ],
};

/** Private poses and strong ones have hands of their own, whatever the letters say. */
const POSE: Partial<Record<Bearing['pose'], Hands>> = {
  'face-in-hands': { ...both({ x: 27, up: -26, z: 108, face: true, to: [-0.16, -0.97, -0.05], back: [0.3, 0.05, 0.95], curl: [0.2, 0.16, 0.12, 0.14, 0.2], spread: 0.35, elbow: [66, 3, 80] }), things: [] },
  slumped: lap,
  laughing: { lead: held(4, 62, { to: [-0.9, -0.3, 0.2], back: [0, 0.05, 1], z: 84, curl: LOOSE, spread: 0.1 }), other: null, things: [] },
  'nodding-fast': { ...lap, sits: { tilt: 2 } },
  'jaw-set': { ...lap, sits: { hang: -4 } },
  'turned-away': lap,
  'hands-busy': { lead: held(38, 56, { to: [-0.72, 0.1, 0.68], back: [0.45, -0.75, 0.48], curl: PINCH }), other: held(30, 34, { to: [-0.85, -0.1, 0.5], back: [0.3, 0.7, 0.6], curl: PINCH }), things: [{ what: 'cloth', x: -8, up: 16, z: 112, size: 1.5 }, { what: 'needle', x: 6, up: 62, z: 126, lean: [-0.8, 0.5, 0.2] }] },
};

/** The hand somebody uses, and what both of them do now. The same View gives the same hands. */
export function hands(b: Bearing, seed: number): Hands & { side: -1 | 1 } {
  const side = chance(seed, 'hand')() < 0.11 ? 1 : -1, own = POSE[b.pose], many = b.hands ? GESTURES[b.hands.slice(b.hands.lastIndexOf('.') + 1)] : undefined;
  const busy = b.pose === 'face-in-hands' || b.pose === 'turned-away' || b.pose === 'laughing' || b.pose === 'slumped';
  const pick = many?.[Math.floor(chance(seed, b.pose, b.at ?? '-', b.hands ?? '')() * many.length)];
  const ways = b.habit ? REST[b.habit] : null, rest = ways ? ways[(((seed % 14) + 14) % 14) % ways.length]! : idle(seed);
  // Half of the people talk with their hands even when they are silent. The others wait until something happens.
  const quiet = b.pose === 'still' && chance(seed, 'calm')() < 0.5;
  const chosen = busy ? own! : quiet ? rest : pick ?? own ?? rest;
  return { ...chosen, bare: b.habit === 'sleeves-up', side };
}
/** Whoever keeps the lamp holds it in the hand that is free. */
export const withLamp = <H extends Hands>(h: H): H => ({ ...h, other: held(64, 48, { to: [-0.55, -0.16, 0.82], back: [0.5, 0.8, 0.3], curl: HOLD, spread: 0.1, z: 96 }), things: [...h.things.filter((t) => t.what !== 'cup'), { what: 'lamp', x: -46, up: 72, z: 120, size: 1.4 }] });
/** Whoever writes for a living always has a sheet before them, and the brush in their hand. */
export const writing = <H extends Hands>(h: H): H => ({ ...h, lead: held(46, 74, { to: [-0.52, 0.56, 0.64], back: [0.34, -0.72, 0.6], curl: [0.62, 0.5, 0.52, 0.72, 0.8], spread: 0.05, z: 92 }), other: held(124, 42, { to: [-0.95, 0.1, 0.28], back: [0.25, -0.45, 0.86], curl: FLAT, spread: 0.1, z: 92 }), things: [{ what: 'sheet', x: -14, up: 2, z: 82 }, { what: 'brush', x: 22, up: 24, z: 112, lean: [0.1, -0.98, -0.1] }], inked: true });
/** A small falcon on the fist. */
export const withFalcon = <H extends Hands>(h: H): H => ({ ...h, lead: held(40, 44, { to: [-0.94, -0.06, 0.34], back: [0.28, 0.2, 0.94], curl: FIST, spread: 0 }), other: null, things: [{ what: 'falcon', x: 26, up: 64, z: 104 }] });
/** What hands can do for a function, for a test or a page that shows them all. */
export const gestures = (fn: string): readonly Hands[] => GESTURES[fn] ?? [];
