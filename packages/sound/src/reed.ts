/**
 * A reed pipe, blown. One breath can carry several notes, as breath does: a tune without gaps, each note reached by a short bend.
 * What makes a reed sound alive is not noise. It is the slow beginning, a pitch that is never quite still, and a colour that follows
 * the pressure of the breath.
 */
import { between, hand, wander } from './chance.ts';
import { RATE, cents, rush, silence, softEnds, type Samples } from './tone.ts';

export type ReedName = 'low' | 'high' | 'drone';
export interface Blown { f: number; seconds: number }
interface Pipe {
  /** dB lost with each octave of partials, when blown hard and when blown softly. */
  steep: readonly [hard: number, soft: number];
  /** How much weaker the even partials are, in dB. A narrow straight pipe has little of them low down. */
  even: number;
  body: readonly [f: number, wide: number, more: number][];
  top: number;
  /** Nothing in the tone is high, so it is worked out at a half or a quarter of the speed, and the samples between are laid in. */
  coarse: 2 | 4;
  /** Noise of the breath against the tone, in dB, blown hard and softly. */
  air: readonly [number, number];
}
const PIPES: Record<ReedName, Pipe> = {
  low: { steep: [8, 13], even: 7, body: [[720, 0.7, 5], [1500, 0.6, 2]], top: 4200, coarse: 2, air: [-41, -34] },
  high: { steep: [9.6, 14.6], even: 5, body: [[1050, 0.8, 4]], top: 4600, coarse: 2, air: [-42, -35] },
  drone: { steep: [6.5, 10], even: 4, body: [[420, 1, 4], [900, 0.8, 1]], top: 1900, coarse: 4, air: [-60, -56] },
};
/** Samples of the tone between two looks at breath and pitch. */
const STEP = 32;

export function blow(name: ReedName, notes: readonly Blown[], loud: number, key: string): Samples {
  const h = hand(key), pipe = PIPES[name], drone = name === 'drone';
  const lasts = notes.reduce((sum, n) => sum + n.seconds, 0), ends = drone ? lasts * 0.4 : between(h, 0.14, 0.24), out = silence(lasts + (drone ? 0 : ends)), rate = RATE / pipe.coarse, tone = new Float32Array(Math.ceil(out.length / pipe.coarse) + 3);
  const rise = drone ? lasts * between(h, 0.36, 0.44) : between(h, 0.16, 0.27) * (1.15 - 0.3 * loud);
  const scoop = drone ? 4 : between(h, 18, 38), sinks = drone ? 3 : between(h, 8, 20);
  const slow = wander(`${key}/slow`, drone ? 0.12 : 0.9), quick = wander(`${key}/quick`, drone ? 0.4 : 3.1), grain = wander(`${key}/grain`, 34), swell = wander(`${key}/swell`, drone ? 0.2 : 0.7);
  const lowest = Math.min(...notes.map((n) => n.f)), many = Math.min(32, Math.floor(pipe.top / lowest));
  const at: number[] = [];
  notes.reduce((t, n) => (at.push(t), t + n.seconds), 0);
  const stir = Array.from({ length: many }, (_, i) => wander(`${key}/partial${i}`, drone ? between(h, 0.05, 0.12) : between(h, 1.2, 3)));
  const turn = Array.from({ length: many }, () => h() * 6.283), cs = turn.map(Math.cos), sn = turn.map(Math.sin);
  const now = new Float64Array(many), next = new Float64Array(many), air = new Float32Array(Math.ceil(tone.length / STEP) + 1);
  let phase = 0, f = notes[0]!.f, note = 0;

  const breath = (t: number): number => {
    const up = t < rise ? Math.sin((t / rise) * (Math.PI / 2)) ** 1.6 : 1, left = lasts + (drone ? 0 : ends) - t;
    const down = left < ends ? Math.sin((Math.max(0, left) / ends) * (Math.PI / 2)) ** 1.4 : 1;
    // The tongue touches the reed between two notes, and the tone sinks for a moment without breaking off.
    let touch = 1;
    if (!drone) for (let i = 1; i < at.length; i++) { const x = (t - at[i]!) / 0.035; if (x > -3 && x < 3) touch -= 0.42 * Math.exp(-x * x); }
    return up * down * touch * (0.93 + 0.07 * swell(t));
  };
  for (let i = 0; i < tone.length; i += STEP) {
    const t = i / rate;
    while (note + 1 < notes.length && t >= at[note + 1]! - 0.02) note++;
    const p = breath(t), force = Math.max(0, Math.min(1, p * (0.35 + 0.65 * loud)));
    // The pitch goes to the next note within a few hundredths of a second.
    f += (notes[note]!.f - f) * (1 - Math.exp(-STEP / rate / 0.018));
    const left = out.length / RATE - t, off = (drone ? 1.6 : 4.2) * slow(t) + (drone ? 0.8 : 2.6) * quick(t) + (drone ? 0 : 1.1) * grain(t)
      - scoop * Math.exp(-t / (rise * 0.55)) - (left < ends ? sinks * (1 - left / ends) ** 2 : 0);
    const step = (2 * Math.PI * f * cents(off)) / rate, steep = pipe.steep[1] + (pipe.steep[0] - pipe.steep[1]) * force;
    for (let n = 1; n <= many; n++) {
      const fn = n * f;
      let more = -steep * Math.log2(n) - (n % 2 === 0 ? pipe.even / (1 + (n - 2) * 0.35) : 0) + (drone ? 3.5 : n === 1 ? 0.5 : 1.5) * stir[n - 1]!(t);
      for (const [mid, wide, by] of pipe.body) { const x = Math.log2(fn / mid) / wide; more += by * Math.exp(-x * x); }
      // Upper partials need more breath than the lowest one, so they come later and go earlier.
      next[n - 1] = fn > pipe.top ? 0 : 10 ** (more / 20) * p ** (1 + 0.22 * Math.min(n - 1, 9));
    }
    const end = Math.min(STEP, tone.length - i);
    for (let k = 0; k < end; k++) {
      const x = k / STEP, c = Math.cos(phase), s = Math.sin(phase);
      let cn = c, sN = s, sum = 0;
      for (let n = 0; n < many; n++) {
        sum += (now[n]! + (next[n]! - now[n]!) * x) * (sN * cs[n]! + cn * sn[n]!);
        const c2 = cn * c - sN * s;
        sN = sN * c + cn * s;
        cn = c2;
      }
      tone[i + k] = sum;
      phase += step;
    }
    now.set(next);
    phase %= 2 * Math.PI;
    air[i / STEP] = p;
  }
  finer(tone, out, pipe.coarse);
  // The level follows the breath, and each pipe is brought to the same strength whatever its partials are.
  const size = (0.07 + 0.11 * loud) * (drone ? 0.8 : 1);
  let power = 0;
  for (const x of out) power += x * x;
  const by = size / Math.sqrt(power / out.length + 1e-12);
  for (let i = 0; i < out.length; i++) out[i]! *= by;
  const noise = size * 10 ** ((pipe.air[1] + (pipe.air[0] - pipe.air[1]) * loud) / 20) * 5.5;
  rush(out, 0, out.length / RATE, () => (name === 'high' ? 2300 : 1900), 0.8, (x) => noise * (air[Math.floor((x * out.length) / pipe.coarse / STEP)] ?? 0) ** 0.7, `${key}/air`);
  return softEnds(out, 0.03);
}
/** Lays a curve through a coarse row of samples and reads it as often as is needed. */
function finer(from: Samples, to: Samples, by: number): void {
  for (let i = 0; i < to.length; i++) {
    const p = Math.floor(i / by), x = i / by - p, b = from[p]!, c = from[p + 1]!, a = p > 0 ? from[p - 1]! : b, d = from[p + 2]!;
    to[i] = b + 0.5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - d + x * (3 * (b - c) + d - a)));
  }
}
