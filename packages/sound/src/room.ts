/**
 * The one room in which everything is heard: long, low, timber and clay, wool on the table and thatch overhead. Every sound goes
 * through it, music too, because sounds from different rooms never belong together. The early part is counted wall by wall.
 */
import { hand } from './chance.ts';
import { RATE, db, dull, lift, silence, type Samples } from './tone.ts';

const SIZE = [8.2, 4.8, 2.7] as const, EAR = [3.7, 2.1, 1.25] as const, MOUTH = [4.9, 3.3, 1.15] as const;
/** What each wall gives back: the ends, the long sides, floor and thatch. */
const GIVES = [[0.72, 0.72], [0.7, 0.66], [0.74, 0.42]] as const;
const LASTS = 0.62, SPEED = 343;

/** Left and right. The straight way is left out: that is the dry sound. */
export function room(): [Samples, Samples] {
  return [side(-0.16, 'left'), side(0.16, 'right')];
}
function side(ear: number, name: string): Samples {
  const byBounces = Array.from({ length: 5 }, () => silence(LASTS)), n = byBounces[0]!.length, far = 0.075 * SPEED;
  const reach = SIZE.map((s) => Math.ceil(far / (2 * s)));
  for (let x = -reach[0]!; x <= reach[0]!; x++) for (let y = -reach[1]!; y <= reach[1]!; y++) for (let z = -reach[2]!; z <= reach[2]!; z++) for (let k = 0; k < 8; k++) {
    const way = [x, y, z].map((m, i) => { const flip = (k >> i) & 1; return { d: 2 * m * SIZE[i]! + (flip ? -MOUTH[i]! : MOUTH[i]!) - EAR[i]! - (i === 0 ? ear : 0), low: Math.abs(m - flip), high: Math.abs(m) }; });
    const bounces = way.reduce((sum, w) => sum + w.low + w.high, 0), d = Math.hypot(...way.map((w) => w.d));
    if (bounces === 0 || d > far) continue;
    const gain = way.reduce((g, w, i) => g * GIVES[i]![0] ** w.low * GIVES[i]![1] ** w.high, 1) / d, at = (d / SPEED) * RATE, i = Math.floor(at), f = at - i;
    const into = byBounces[Math.min(bounces, 5) - 1]!;
    into[i]! += gain * (1 - f);
    into[i + 1]! += gain * f;
  }
  const out = silence(LASTS);
  // Wool, clay and thatch take the high tones first, and more with every wall.
  byBounces.forEach((s, i) => { dull(s, 4300 / (i + 1) ** 0.6); dull(s, 7000 / (i + 1) ** 0.5); for (let k = 0; k < n; k++) out[k]! += s[k]!; });
  // Behind the walls that can be counted the sound is only a mist that sinks, the high part faster.
  const h = hand(`room/${name}`), low = silence(LASTS), high = silence(LASTS);
  for (let k = 0; k < n; k++) { const t = k / RATE, x = h() * 2 - 1; low[k] = x * Math.exp((-6.9078 * t) / 0.58); high[k] = x * Math.exp((-6.9078 * t) / 0.34); }
  dull(dull(low, 900), 1500);
  for (let k = 0; k < n; k++) high[k] = high[k]! * 0.42;
  dull(high, 2600);
  const start = 0.02 * RATE, full = 0.07 * RATE;
  for (let k = 0; k < n; k++) { const g = Math.min(1, Math.max(0, (k - start) / (full - start))); out[k]! += (low[k]! + high[k]!) * 0.055 * g; }
  for (let k = 0; k < 2000; k++) out[n - 1 - k]! *= k / 2000;
  // Between bare walls a low note is swallowed or trebled, depending on where one sits. Under a thatch and among people it is not so bad.
  lift(lift(out, 170), 170);
  // At 0 dB the room is as loud as the dry sound there where the music lies, and not over the whole range: it is dull, and would drown the low notes.
  const by = Math.sqrt(inTheMiddle(Float32Array.of(1, ...silence(LASTS))) / inTheMiddle(Float32Array.from(out)));
  for (let k = 0; k < n; k++) out[k]! *= by;
  return out;
}
/** The power between about 100 and 1,000 Hz. */
function inTheMiddle(s: Samples): number {
  let power = 0;
  for (const x of dull(dull(lift(lift(s, 100), 100), 1000), 1000)) power += x * x;
  return power;
}
/** How much of the room is mixed to the dry sound: at the table, and at the door farther away. */
export const WET = { table: db(-9), door: db(-4.5), cloth: db(-13) } as const;
export type Where = keyof typeof WET;
