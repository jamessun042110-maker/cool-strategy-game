/** A frame drum struck with the hand, and the wood of its hoop. The skin answers differently in the middle and near the edge, as skins do. */
import { about, between, hand } from './chance.ts';
import { cents, rush, silence, softEnds, strike, type Mode, type Samples } from './tone.ts';

/** The ways a round skin can swing: how many lines across, the turning point of its Bessel function, how long it rings against the lowest. */
const SKIN = [[0, 2.405, 1], [1, 3.832, 1.35], [2, 5.136, 1.0], [0, 5.52, 0.5], [3, 6.38, 0.8], [1, 7.016, 0.45], [4, 7.588, 0.6], [2, 8.417, 0.4], [0, 8.654, 0.3], [3, 9.761, 0.3]] as const;
function bessel(order: number, x: number): number {
  let term = 1;
  for (let i = 1; i <= order; i++) term *= x / 2 / i;
  let sum = term;
  for (let k = 1; k < 24; k++) { term *= -((x / 2) ** 2) / (k * (k + order)); sum += term; }
  return sum;
}
/** `where`: 0 is the middle of the skin, 1 the edge. */
export function drum(where: number, loud: number, key: string): Samples {
  const h = hand(key), out = silence(0.9), r = Math.min(0.93, Math.max(0.04, where + about(h, 0.05))), force = Math.min(1, loud * (1 + about(h, 0.16)));
  const f = 86 * cents(about(h, 6)), low = SKIN[0][1];
  const modes: Mode[] = SKIN.map(([lines, turns, rings]) => ({
    // Air clings to the skin and holds the lowest mode back.
    f: f * (turns / low) * (lines === 0 && turns === low ? 1 : 1.06), t60: 0.52 * rings * between(h, 0.94, 1.06),
    loud: Math.abs(bessel(lines, turns * r)) * (lines === 0 ? 1 : 0.8) * (turns / low) ** -0.25,
  }));
  strike(out, 0, modes, 0.55 * (0.3 + 0.7 * force), 0.0072 - 0.0032 * force - 0.0018 * r, 0.05 * force);
  rush(out, 0, 0.03, () => 700 + 900 * r, 0.8, (x) => 0.1 * force * (1 - x) ** 3, `${key}/hand`);
  return softEnds(out, 0.05);
}
/** Two fingers on the hoop. `where` moves the blow round the wood, and the sound a little higher. */
export function rim(where: number, loud: number, key: string): Samples {
  const h = hand(key), out = silence(0.35), force = Math.min(1, loud * (1 + about(h, 0.18))), up = (0.9 + 0.24 * where) * cents(about(h, 14));
  strike(out, 0, [{ f: 640 * up, t60: 0.075, loud: 0.5 }, { f: 1130 * up, t60: 0.06, loud: 0.42 }, { f: 1790 * up, t60: 0.045, loud: 0.22 }, { f: 2650 * up, t60: 0.03, loud: 0.12 }], 0.5 * (0.35 + 0.65 * force), 0.0011 - 0.0004 * force);
  // The skin hums along behind the wood.
  strike(out, 0, [{ f: 178, t60: 0.2, loud: 0.12 }, { f: 262, t60: 0.14, loud: 0.07 }], 0.5 * force, 0.004);
  rush(out, 0, 0.012, () => 1500, 0.8, (x) => 0.05 * force * (1 - x) ** 2, `${key}/finger`);
  return softEnds(out, 0.03);
}
