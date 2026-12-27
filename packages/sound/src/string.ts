/**
 * A plucked string on a harp whose trough is covered with skin. Skin takes the sound out of a string quickly, so the note is loud at
 * first, dry, a little nasal, and soon gone. It is worked out partial by partial, because then every partial can die in its own time.
 */
import { about, between, hand } from './chance.ts';
import { RATE, cents, db, rush, silence, softEnds, strike, type Samples } from './tone.ts';

export type StringName = 'low' | 'middle' | 'high';
interface Harp {
  /** Where the skin and the trough answer, how broadly, and by how many dB. */
  body: readonly [f: number, wide: number, more: number][];
  /** Seconds until the lowest partial of a note of 110 Hz is 60 dB down. Higher notes are shorter. */
  rings: number;
  /** Above this a soft finger wakes little. */
  finger: number;
}
const HARPS: Record<StringName, Harp> = {
  low: { body: [[230, 0.8, 5], [520, 0.7, 5], [1150, 0.8, 1]], rings: 3.4, finger: 380 },
  middle: { body: [[340, 0.7, 4], [760, 0.7, 6], [1600, 0.8, 3]], rings: 3.6, finger: 900 },
  high: { body: [[560, 0.8, 3], [1250, 0.8, 5], [2400, 0.8, 2]], rings: 3.6, finger: 1500 },
};
const answer = (harp: Harp, f: number): number => {
  let more = 0;
  for (const [at, wide, by] of harp.body) { const x = Math.log2(f / at) / wide; more += by * Math.exp(-x * x); }
  // A small trough moves too little air for the deepest partials.
  return db(more) / Math.sqrt(1 + (95 / f) ** 4);
};

/** `loud` from 0 to 1. The key makes each note a little different: strength, place of the finger, pitch by a few cents. */
export function pluck(name: StringName, f0: number, loud: number, key: string): Samples {
  const h = hand(key), harp = HARPS[name], f = f0 * cents(about(h, 3));
  const force = Math.min(1, Math.max(0.1, loud * (1 + about(h, 0.18)))), place = between(h, 0.27, 0.41);
  const t60 = Math.max(1.15, harp.rings * (110 / f) ** 0.42) * between(h, 0.93, 1.07);
  const finger = harp.finger * (0.55 + 1.1 * force) + f * 0.7, slow = cents(between(h, 0.5, 1.4));
  const out = silence(Math.min(4.2, t60 * 1.12) + 0.05);
  for (let n = 1; n * f < 7000; n++) {
    const fn = n * f * Math.sqrt(1 + 0.00012 * n * n);
    const size = (Math.abs(Math.sin(n * Math.PI * place)) + 0.04) / n * answer(harp, fn) * Math.exp(-((((n - 1) * f) / finger) ** 0.85));
    if (size < 3e-4) continue;
    const lasts = t60 / (1 + 0.16 * (n - 1) + 0.012 * (n - 1) ** 2);
    // One string swings in two directions. One dies quickly, the other lingers a hair out of tune.
    ringing(out, fn, size * 0.72, lasts * 0.62, 0.0016 + 0.002 / n, h() * 0.5);
    ringing(out, fn * slow, size * 0.28, lasts * 1.18, 0.003, h() * 0.5);
  }
  // The skin jumps as the finger lets go, and the finger itself is heard a little.
  strike(out, 0, [{ f: 148 * between(h, 0.97, 1.03), t60: 0.16, loud: 0.09 }, { f: 262, t60: 0.11, loud: 0.07 }, { f: 415, t60: 0.08, loud: 0.05 }], 1, 0.004);
  rush(out, 0, 0.022, () => harp.finger * 1.7, 0.7, (x) => 0.045 * force * (1 - x) ** 2, `${key}/finger`);
  const level = 0.5 * (0.35 + 0.65 * force);
  for (let i = 0; i < out.length; i++) out[i]! *= level;
  return softEnds(out, 0.06);
}
function ringing(out: Samples, f: number, size: number, t60: number, rise: number, start: number): void {
  // Turning a pointer step by step is much quicker than asking for a sine each time.
  const a = (2 * Math.PI * f) / RATE, shrink = Math.exp(-6.9078 / (t60 * RATE)), cos = Math.cos(a) * shrink, sin = Math.sin(a) * shrink;
  const end = Math.min(out.length, Math.ceil(t60 * 1.1 * RATE)), soft = Math.exp(-1 / (rise * RATE));
  let x = size * Math.cos(start), y = size * Math.sin(start), late = 1;
  for (let i = 0; i < end; i++) {
    late *= soft;
    out[i]! += y * (1 - late);
    const next = x * cos - y * sin;
    y = x * sin + y * cos;
    x = next;
  }
}
