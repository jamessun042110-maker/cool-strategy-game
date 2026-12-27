/** What every sound is made of: a row of samples, a struck thing that rings, and air that is pushed through a gap. */
import { hand, type Hand } from './chance.ts';

/** Samples a second. The room and the page work at the same speed, so nothing is converted while the game runs. */
export const RATE = 44100;
export type Samples = Float32Array;
export const silence = (seconds: number): Samples => new Float32Array(Math.max(1, Math.ceil(seconds * RATE)));
export const db = (n: number): number => 10 ** (n / 20);
export const cents = (n: number): number => 2 ** (n / 1200);
/** By how much something shrinks with every sample if it is 60 dB quieter after `t60` seconds. */
const fall = (t60: number): number => Math.exp(-6.9078 / (Math.max(t60, 0.001) * RATE));

export interface Mode { f: number; t60: number; loud: number }
/**
 * Something hard that is struck and rings: iron, wood, bone, skin. `contact` is how long the blow lasts, in seconds. A soft, slow blow
 * wakes only the low modes, and that is most of what tells a finger from a hammer.
 */
export function strike(out: Samples, at: number, modes: readonly Mode[], loud: number, contact: number, bend = 0): void {
  const from = Math.max(0, Math.round(at * RATE)), rise = Math.max(2, contact * 0.5 * RATE);
  for (const m of modes) {
    // The spectrum of a blow shaped like half a wave.
    const x = m.f * contact, woken = Math.abs(1 - 4 * x * x) < 0.01 ? 0.785 : Math.abs(Math.cos(Math.PI * x) / (1 - 4 * x * x));
    let size = m.loud * loud * Math.max(woken, 0.04 / (1 + x * x));
    if (size < 1e-6 || m.f > RATE * 0.45) continue;
    const shrink = fall(m.t60), end = Math.min(out.length, from + Math.ceil(m.t60 * 1.2 * RATE));
    let phase = 0, higher = bend;
    const step = (2 * Math.PI * m.f) / RATE, settle = fall(0.12);
    for (let i = from; i < end; i++) {
      const n = i - from;
      out[i]! += Math.sin(phase) * size * (n < rise ? n / rise : 1);
      phase += step * (1 + higher);
      higher *= settle;
      size *= shrink;
    }
  }
}

/** Air or a rub: noise that a moving gap colours. `f` is the middle of the gap at `x` from 0 to 1, `q` how narrow it is, `size` how loud. */
export function rush(out: Samples, at: number, seconds: number, f: (x: number) => number, q: number, size: (x: number) => number, key: string): void {
  const from = Math.max(0, Math.round(at * RATE)), many = Math.round(seconds * RATE), h = hand(key), damp = 1 / q;
  let low = 0, band = 0, g = 0, amp = 0;
  for (let n = 0; n < many && from + n < out.length; n++) {
    if (n % 32 === 0) { const x = n / many; g = Math.tan((Math.PI * Math.min(f(x), RATE * 0.4)) / RATE); amp = size(x); }
    const noise = h() * 2 - 1, high = (noise - low - (g + damp) * band) / (1 + g * (g + damp));
    band += g * high;
    const mid = band;
    band += g * high;
    low += 2 * g * mid;
    out[from + n]! += mid * damp * amp;
  }
}
/** A hill: up within `rise` of its length, then down. `bow` above 1 falls fast and trails off. */
export const hill = (rise: number, bow = 1) => (x: number): number => (x < rise ? Math.sin((x / rise) * (Math.PI / 2)) ** 2 : Math.max(0, 1 - (x - rise) / (1 - rise)) ** (1 + bow));

/** Takes away what lies below `f`, gently. */
export function lift(s: Samples, f: number): Samples {
  const k = Math.exp((-2 * Math.PI * f) / RATE);
  let last = 0, y = 0;
  for (let i = 0; i < s.length; i++) { const x = s[i]!; y = k * (y + x - last); last = x; s[i] = y; }
  return s;
}
/** Takes away what lies above `f`, gently. */
export function dull(s: Samples, f: number): Samples {
  const k = 1 - Math.exp((-2 * Math.PI * f) / RATE);
  let y = 0;
  for (let i = 0; i < s.length; i++) { y += k * (s[i]! - y); s[i] = y; }
  return s;
}
/** No sound begins or ends with a click. */
export function softEnds(s: Samples, seconds = 0.004): Samples {
  const n = Math.min(Math.round(seconds * RATE), s.length >> 1);
  for (let i = 0; i < n; i++) { const g = i / n; s[s.length - 1 - i]! *= g; if (i < 32) s[i]! *= i / 32; }
  return s;
}
export const peak = (s: Samples): number => { let m = 0; for (const x of s) { const a = x < 0 ? -x : x; if (a > m) m = a; } return m; };
export function scale(s: Samples, by: number): Samples { for (let i = 0; i < s.length; i++) s[i]! *= by; return s; }
export const jitter = (h: Hand, n: number, by: number): number => n * (1 + (h() + h() - 1) * by);
