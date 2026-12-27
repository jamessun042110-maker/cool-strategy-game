/** The whole table without a browser: orders become samples, are laid over one another, and go through the room, as the page does it. */
import { make, type Sounding } from '../src/making.ts';
import { room, WET } from '../src/room.ts';
import { RATE, silence, type Samples } from '../src/tone.ts';
import { sides } from '../src/player.ts';
import { fft } from './measure.ts';

/** Both ears, `seconds` long. */
export function mix(list: readonly Sounding[], seconds: number): [Samples, Samples] {
  const dry = [silence(seconds), silence(seconds)], wet = silence(seconds), n = wet.length;
  for (const s of list) {
    const from = Math.round(s.at * RATE);
    if (from >= n) continue;
    const sound = make(s.make), [l, r] = sides(s.pan), end = Math.min(sound.length, n - from), send = s.gain * WET[s.where];
    for (let i = 0; i < end; i++) { const x = sound[i]!; dry[0]![from + i]! += x * s.gain * l; dry[1]![from + i]! += x * s.gain * r; wet[from + i]! += x * send; }
  }
  return room().map((ear, side) => { const back = through(wet, ear); for (let i = 0; i < n; i++) back[i]! += dry[side]![i]!; return back; }) as [Samples, Samples];
}
export function through(s: Samples, ear: Samples): Samples {
  let size = 1;
  while (size < ear.length * 4) size *= 2;
  const step = size - ear.length, out = new Float32Array(s.length), er = new Float64Array(size), ei = new Float64Array(size);
  er.set(ear);
  fft(er, ei);
  for (let at = 0; at < s.length; at += step) {
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let i = 0; i < step && at + i < s.length; i++) re[i] = s[at + i]!;
    fft(re, im);
    // Backwards is the same way with the other sign.
    for (let i = 0; i < size; i++) { const a = re[i]! * er[i]! - im[i]! * ei[i]!, b = re[i]! * ei[i]! + im[i]! * er[i]!; re[i] = a; im[i] = -b; }
    fft(re, im);
    for (let i = 0; i < size && at + i < s.length; i++) out[at + i]! += re[i]! / size;
  }
  return out;
}
