/** Every colour of the game. The names and what each thread is for: docs/plan/look-sound-words.md, section 3. */
import palette from '../palette.json' with { type: 'json' };

export { palette };

/** A colour with a name of its own. `skin` and `hair` are lists, and one is picked from them. */
export type Thread = Exclude<keyof typeof palette, 'skin' | 'hair'>;
/** The four dyes a map can be sewn on. The seed deals one (`View.look.ground`). */
export type Ground = 'ox-red' | 'woad' | 'alder' | 'plum';
export const grounds: readonly Ground[] = ['ox-red', 'woad', 'alder', 'plum'];
/** `KnownPower.thread` counts in this list. 0 is you. */
export const rulers: readonly Thread[] = ['saffron', 'shell', 'willow', 'mallow', 'verdigris', 'clay'];

export const isThread = (name: string): name is Thread => name in palette && name !== 'skin' && name !== 'hair';
export const isGround = (name: string): name is Ground => (grounds as readonly string[]).includes(name);

type Three = readonly [number, number, number];
const parts = (hex: string): Three => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const mixed = new Map<string, string>();
/** `percent` of `into`, the rest of `from`. */
function mix(from: string, into: string, percent: number): string {
  const key = `${from}${into}${percent}`;
  let hex = mixed.get(key);
  if (!hex) {
    const a = parts(from), b = parts(into);
    const [red, green, blue] = a.map((v, i) => Math.round(v + ((b[i]! - v) * percent) / 100)) as unknown as Three;
    hex = `#${((red << 16) | (green << 8) | blue).toString(16).padStart(6, '0')}`;
    mixed.set(key, hex);
  }
  return hex;
}

/**
 * The same thread in less or more light. −100 is a dark stroke (35 per cent soot), 100 a light one (30 per cent cream).
 * In between lies what one dye does from one length of yarn to the next.
 */
export const shade = (hex: string, by: number): string =>
  by === 0 ? hex : by < 0 ? mix(hex, palette.soot, (35 * -by) / 100) : mix(hex, palette.cream, (30 * by) / 100);
/** Old news: the thread goes back into the cloth it is sewn on. */
export const fade = (hex: string, ground: string, percent: number): string => (percent === 0 ? hex : mix(hex, ground, percent));

const light = (hex: string) => {
  const [r, g, b] = parts(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as unknown as Three;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Contrast by the WCAG formula, 1 to 21. Text needs 4.5. */
export function contrast(a: string, b: string): number {
  const x = light(a), y = light(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
