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

/**
 * A ruler's thread that nobody has renewed for a month (25) or half a year (60). Old wool loses its depth and keeps its hue, so in OKLab only the lightness
 * goes towards the cloth. Mixed like other thread, two old dyes would look alike and saffron on woad would turn olive.
 */
export function aged(hex: string, ground: string, old: 0 | 25 | 60): string {
  if (old === 0) return hex;
  const key = `${hex}${ground} aged ${old}`, had = mixed.get(key), k = old === 60 ? 0.45 : 0.2;
  if (had) return had;
  const [l, a, b] = lab(hex), [into] = lab(ground), done = unlab(l + (into - l) * k, a * (1 - 0.25 * k), b * (1 - 0.25 * k));
  mixed.set(key, done);
  return done;
}
const line = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
function lab(hex: string): Three {
  const [r, g, b] = parts(hex).map(line) as unknown as Three;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function unlab(light: number, a: number, b: number): string {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${rgb.map((v) => Math.min(255, Math.max(0, Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))).toString(16).padStart(2, '0')).join('')}`;
}

const light = (hex: string) => {
  const [r, g, b] = parts(hex).map(line) as unknown as Three;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Contrast by the WCAG formula, 1 to 21. Text needs 4.5. */
export function contrast(a: string, b: string): number {
  const x = light(a), y = light(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
