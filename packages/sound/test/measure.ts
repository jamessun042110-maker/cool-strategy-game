/** What a test can say about a sound without ears: how loud it is, how bright, how long it rings, how fast it begins, where its pitch goes. */
import { weighed } from '../src/loud.ts';
import { RATE, type Samples } from '../src/tone.ts';
export { loudest } from '../src/loud.ts';

const known = new Map<number, [Float64Array, Float64Array]>();
function turns(n: number): [Float64Array, Float64Array] {
  let t = known.get(n);
  if (!t) known.set(n, t = [new Float64Array(n / 2).map((_, k) => Math.cos((2 * Math.PI * k) / n)), new Float64Array(n / 2).map((_, k) => -Math.sin((2 * Math.PI * k) / n))]);
  return t;
}
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  const [cos, sin] = turns(n);
  for (let len = 2; len <= n; len <<= 1) {
    const half = len / 2, hop = n / len;
    for (let from = 0; from < n; from += len) {
      for (let k = 0; k < half; k++) {
        const c = cos[k * hop]!, s = sin[k * hop]!, i = from + k, j = i + half, x = re[j]! * c - im[j]! * s, y = re[j]! * s + im[j]! * c;
        re[j] = re[i]! - x; im[j] = im[i]! - y; re[i]! += x; im[i]! += y;
      }
    }
  }
}
/** Strength for each frequency of the piece between two moments. One bin is `RATE / size` wide. */
export function spectrum(s: Samples, from = 0, to = s.length / RATE, size = 0): { at: Float64Array; wide: number } {
  const a = Math.round(from * RATE), n = Math.min(s.length, Math.round(to * RATE)) - a;
  let big = size || 1024;
  while (big < n) big *= 2;
  const re = new Float64Array(big), im = new Float64Array(big);
  for (let i = 0; i < n; i++) re[i] = s[a + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n));
  fft(re, im);
  const at = new Float64Array(big / 2);
  for (let i = 0; i < big / 2; i++) at[i] = Math.hypot(re[i]!, im[i]!) / (n / 4);
  return { at, wide: RATE / big };
}
/** The middle of the spectrum in Hz, weighed by strength. */
export function middle(s: Samples, from = 0, to = 0.06): number {
  const { at, wide } = spectrum(s, from, to, 8192);
  let sum = 0, all = 0;
  for (let i = Math.ceil(40 / wide); i * wide < 12000 && i < at.length; i++) { sum += at[i]! * i * wide; all += at[i]!; }
  return sum / all;
}
/** How strong one frequency is, moment by moment, `step` seconds apart. */
export function partial(s: Samples, f: number, step = 0.02, wide = 0.06): number[] {
  const n = Math.round(wide * RATE), found: number[] = [];
  for (let at = 0; at + n < s.length; at += Math.round(step * RATE)) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = (2 * Math.PI * f * i) / RATE; re += s[at + i]! * w * Math.cos(a); im -= s[at + i]! * w * Math.sin(a); }
    found.push((Math.hypot(re, im) * 4) / n);
  }
  return found;
}
/** Seconds until a partial is 60 dB down, from the line through its fall between 5 and 35 dB below its peak. */
export function rings(s: Samples, f: number): number {
  const step = 0.02, line = partial(s, f, step, Math.max(0.05, 8 / f)).map((x) => 20 * Math.log10(x + 1e-9)), top = Math.max(...line), from = line.indexOf(top);
  const pts = line.map((y, i) => [i * step, y] as const).slice(from).filter(([, y]) => y < top - 5 && y > top - 35);
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const slope = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  return -60 / slope;
}
/** Strength in windows of `wide` seconds. */
export function hull(s: Samples, wide = 0.01): number[] {
  const n = Math.round(wide * RATE), found: number[] = [];
  for (let i = 0; i + n <= s.length; i += n) { let e = 0; for (let k = 0; k < n; k++) e += s[i + k]! ** 2; found.push(Math.sqrt(e / n)); }
  return found;
}
/** Seconds until a blown note first has nine tenths of the strength it keeps. */
export function rises(s: Samples): number {
  const line = hull(s, 0.01), kept = line.slice(40, 140).sort((a, b) => a - b), full = kept[kept.length >> 1]!;
  return (line.findIndex((x) => x > full * 0.9) - line.findIndex((x) => x > full * 0.05)) * 0.01;
}
/** Where the pitch goes, in cents from `f`, read from how the phase of a partial turns. */
export function pitch(s: Samples, f: number, step = 0.02, wide = 0.08): number[] {
  const n = Math.round(wide * RATE), hop = Math.round(step * RATE), found: number[] = [];
  let last: number | null = null;
  for (let at = 0; at + n < s.length; at += hop) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = (2 * Math.PI * f * (at + i)) / RATE; re += s[at + i]! * w * Math.cos(a); im -= s[at + i]! * w * Math.sin(a); }
    const phase = Math.atan2(im, re);
    if (last !== null) { let d = phase - last; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); found.push(1200 * Math.log2(1 + d / (2 * Math.PI * f * (hop / RATE)))); }
    last = phase;
  }
  return found;
}
export const spread = (x: readonly number[]): number => { const m = x.reduce((a, b) => a + b, 0) / x.length; return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length); };

/** Loudness as broadcasters measure it (ITU-R BS.1770, with both gates). Channels of equal weight. */
export function lufs(...channels: Samples[]): number {
  const n = channels[0]!.length, block = Math.round(0.4 * RATE), hop = Math.round(0.1 * RATE);
  const power = new Float64Array(Math.max(1, Math.floor((n - block) / hop) + 1));
  for (const s of channels) {
    const k = weighed(s), sums = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) sums[i + 1] = sums[i]! + k[i]! ** 2;
    for (let b = 0; b < power.length; b++) power[b]! += (sums[Math.min(n, b * hop + block)]! - sums[b * hop]!) / block;
  }
  const loud = (p: number) => -0.691 + 10 * Math.log10(p + 1e-15), mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
  const heard = [...power].filter((p) => loud(p) > -70), gate = loud(mean(heard)) - 10;
  return loud(mean(heard.filter((p) => loud(p) > gate)));
}
/** Air of a blown note against its tone, 1 to 5 kHz, in dB: what lies halfway between the partials against all that is there. */
export function air(s: Samples, f: number, from: number, to: number): number {
  const { at, wide } = spectrum(s, from, to, 65536);
  let between = 0, cells = 0, all = 0;
  for (let i = 1; i < at.length; i++) {
    const hz = i * wide, n = hz / f, off = Math.abs(n - Math.round(n));
    if (hz < 5000) all += at[i]! ** 2;
    if (hz > 1000 && hz < 5000 && off > 0.35) { between += at[i]! ** 2; cells++; }
  }
  return 10 * Math.log10(((between / cells) * (4000 / wide)) / all);
}
/** The middle of the partials alone, in multiples of the pitch, so that air does not count as brightness. */
export function colour(s: Samples, f: number, from: number, to: number): number {
  const { at, wide } = spectrum(s, from, to, 65536);
  let sum = 0, all = 0;
  for (let n = 1; n * f < 6000; n++) { let top = 0; for (let i = Math.floor((n - 0.03) * f / wide); i <= Math.ceil((n + 0.03) * f / wide); i++) top = Math.max(top, at[i]!); sum += top * n; all += top; }
  return sum / all;
}
