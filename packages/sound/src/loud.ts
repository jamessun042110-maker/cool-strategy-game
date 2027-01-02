/** Loudness as an ear weighs it, so that everything can be set by loudness and never by its peaks (docs/taste/sound.md). The two filters and the sum are those of the broadcasters' standard, ITU-R BS.1770. */
import { RATE, type Samples } from './tone.ts';

export function weighed(s: Samples): Float64Array {
  const y = Float64Array.from(s);
  // The two filters of the standard, worked out for this rate.
  { const f = 1681.974450955533, g = 10 ** (3.999843853973347 / 20), q = 0.7071752369554196, k = Math.tan((Math.PI * f) / RATE), v = g ** 0.4996667741545416, a = 1 + k / q + k * k;
    biquad(y, (g + (v * k) / q + k * k) / a, (2 * (k * k - g)) / a, (g - (v * k) / q + k * k) / a, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a); }
  { const f = 38.13547087602444, q = 0.5003270373238773, k = Math.tan((Math.PI * f) / RATE), a = 1 + k / q + k * k;
    biquad(y, 1, -2, 1, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a); }
  return y;
}
function biquad(y: Float64Array, b0: number, b1: number, b2: number, a1: number, a2: number): void {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < y.length; i++) { const x = y[i]!, o = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = o; y[i] = o; }
}
/** The loudest four tenths of a second. It is what counts for a short sound, also for one that is shorter than that. */
export function loudest(...channels: Samples[]): number {
  const block = Math.round(0.4 * RATE), hop = Math.round(0.05 * RATE), all = channels.map(weighed), n = all[0]!.length, sums = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { let p = 0; for (const k of all) p += k[i]! ** 2; sums[i + 1] = sums[i]! + p; }
  let most = 0;
  for (let at = hop - block; at < n; at += hop) most = Math.max(most, sums[Math.min(n, at + block)]! - sums[Math.max(0, at)]!);
  return -0.691 + 10 * Math.log10(most / block + 1e-15);
}
