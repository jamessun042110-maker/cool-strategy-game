/**
 * Thread through cloth. Thick wool goes through a woven ground, and its twist catches on every thread it passes: that is the rasp.
 * Tight and loose are heard as they are seen. Pulled out again, a row gives way slowly at first and then runs.
 */
import { about, between, hand, wander, type Hand } from './chance.ts';
import { RATE, dull, hill, lift, rush, silence, softEnds, strike, type Samples } from './tone.ts';

/** Thread drawn through cloth for `lasts` seconds. `speed` is how fast, from 0 to 1, at each moment. */
function drawn(out: Samples, at: number, lasts: number, speed: (x: number) => number, tight: number, loud: number, h: Hand, key: string): void {
  const sound = silence(lasts), low = 900 + 650 * tight, twist = between(h, 95, 125), catches = wander(`${key}/catch`, 60);
  rush(sound, 0, lasts, (x) => low * (0.75 + 0.9 * speed(x)), 1.1, (x) => loud * speed(x) ** 1.3, `${key}/drawn`);
  rush(sound, 0, lasts, (x) => low * 2.3 * (0.8 + 0.5 * speed(x)), 1.4, (x) => loud * 0.35 * speed(x) ** 1.6, `${key}/fine`);
  const from = Math.round(at * RATE);
  for (let i = 0, turn = 0; i < sound.length && from + i < out.length; i++) {
    const x = i / sound.length;
    turn += (twist * (0.25 + speed(x))) / RATE;
    const ridge = 0.5 - 0.5 * Math.cos(2 * Math.PI * turn);
    out[from + i]! += sound[i]! * (0.35 + 0.75 * ridge * (0.7 + 0.3 * catches(x)));
  }
}
/** The point goes through: the cloth is a small slack drum. */
function prick(out: Samples, at: number, loud: number, h: Hand): void {
  strike(out, at, [{ f: between(h, 205, 245), t60: 0.05, loud: 0.8 }, { f: between(h, 480, 560), t60: 0.025, loud: 0.5 }, { f: between(h, 1700, 2100), t60: 0.008, loud: 0.4 }], loud, 0.0012);
}
/** One stitch. Somebody who saw it has it sewn tight: a longer pull and a tug at the end. Hearsay is sewn loosely. */
export function stitch(tight: boolean, key: string): Samples {
  const h = hand(key), lasts = tight ? between(h, 0.3, 0.4) : between(h, 0.36, 0.5), out = silence(lasts + 0.22), peak = between(h, 0.35, 0.6);
  prick(out, 0.004, 0.2, h);
  const go = (x: number) => hill(peak, 0.2)(x) * (tight ? 1 : 0.7);
  drawn(out, between(h, 0.045, 0.075), lasts, go, tight ? between(h, 0.7, 1) : between(h, 0, 0.3), 0.5 * between(h, 0.85, 1.1), h, key);
  if (tight) strike(out, lasts + 0.055, [{ f: 164 * (1 + about(h, 0.08)), t60: 0.07, loud: 1 }, { f: 330, t60: 0.04, loud: 0.4 }], 0.16, 0.004);
  return softEnds(lift(dull(out, 6000), 90), 0.02);
}
/** How far a thread is out after a share of the time: the same curve by which Cloth pulls it on the map. */
const out = (t: number): number => t * t * (1.6 - 0.6 * t);
/** A town's thread is pulled out of the map. Every hole lets go with a small knock, and the end of the thread runs through the last. */
export function unpick(key: string, lasts = 0.9, holes = 9): Samples {
  const h = hand(key), all = silence(lasts * 1.35 + 0.12), tight = between(h, 0.45, 0.7);
  drawn(all, 0, lasts * 1.3, (x) => { const t = Math.min(1, x * 1.3); return x < 0.77 ? 0.2 + 0.8 * t : Math.max(0, (1 - x) / 0.23); }, tight, 0.34, h, key);
  for (let i = 1, t = 0; i <= holes; i++) {
    while (t < 1 && out(t) < (i - 0.5 + about(h, 0.2)) / holes) t += 0.002;
    const loud = 0.3 * between(h, 0.6, 1) * (0.6 + (0.4 * i) / holes);
    strike(all, t * lasts, [{ f: between(h, 235, 300), t60: 0.05, loud: 1 }, { f: between(h, 560, 690), t60: 0.03, loud: 0.6 }, { f: between(h, 1500, 1900), t60: 0.01, loud: 0.35 }], loud, 0.0014);
  }
  return softEnds(lift(dull(all, 6000), 90), 0.03);
}
/**
 * Shears of one bent piece of iron, once, through a thread. It is kept for somebody who is gone for good, and for a town that a visitor
 * cuts out at the end. Nothing trivial ever makes this sound.
 */
export function cut(key: string): Samples {
  const h = hand(key), all = silence(0.7), lasts = between(h, 0.15, 0.19);
  rush(all, 0.01, lasts, (x) => 2300 + 1500 * x, 1.6, (x) => 0.26 * hill(0.75, 0.3)(x), `${key}/blades`);
  const ring = between(h, 0.97, 1.03);
  strike(all, 0.01 + lasts, [{ f: 1480 * ring, t60: 0.22, loud: 0.5 }, { f: 2890 * ring, t60: 0.14, loud: 0.3 }, { f: 4710 * ring, t60: 0.07, loud: 0.12 }, { f: 310, t60: 0.05, loud: 0.8 }], 0.34, 0.0007);
  // The spring opens again.
  strike(all, 0.01 + lasts + between(h, 0.2, 0.25), [{ f: 1395 * ring, t60: 0.1, loud: 0.5 }, { f: 260, t60: 0.05, loud: 0.5 }], 0.1, 0.0012);
  return softEnds(lift(dull(all, 6500), 80), 0.03);
}
