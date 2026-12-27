import { expect, it } from 'vitest';
import { aged, contrast, fade, grounds, palette, rulers, shade } from '@holds/cloth';

const on = (thread: string, ground: string) => Number(contrast(thread, ground).toFixed(2));

it('has the contrasts that look-sound-words.md, section 3, promises', () => {
  expect([on(palette.bone, palette['ox-red']), on(palette.sky, palette.woad), on(palette.saffron, palette.oak)]).toEqual([10.33, 5.54, 8.17]);
  expect([on(palette.bone, palette['deep-woad']), on(palette.ink, palette.saffron), on(palette.birch, palette.ink)]).toEqual([5.78, 7.89, 11.68]);
  expect([on(palette.birch, palette['ox-red']), on(palette.birch, palette.grey)]).toEqual([9.31, 4.9]);
});
it('writes in bone, sky and saffron on every ground and on oak', () => {
  for (const thread of [palette.bone, palette.sky, palette.saffron]) for (const ground of [...grounds, 'oak'] as const)
    expect(on(thread, palette[ground])).toBeGreaterThanOrEqual(4.5);
});
it('fades old news as far as the plan says', () => {
  const old = (percent: number) => on(fade(palette.saffron, palette['ox-red'], percent), palette['ox-red']);
  expect([old(25), old(60)]).toEqual([4.21, 2.19]);
});
it('never invents a colour when nothing is asked of it', () => {
  for (const name of rulers) expect([shade(palette[name], 0), fade(palette[name], palette.plum, 0)]).toEqual([palette[name], palette[name]]);
  expect(shade(palette.bone, -100)).not.toBe(palette.bone);
});

/** How far apart two colours look, OKLab times a hundred. */
const apart = (a: string, b: string): number => {
  const lab = (hex: string): number[] => {
    const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt) as [number, number, number];
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const [x, y] = [lab(a), lab(b)];
  return 100 * Math.hypot(...x.map((v, i) => v - y[i]!));
};
it('keeps the hue of a ruler however old the news is', () => {
  expect(aged(palette.saffron, palette['ox-red'], 60)).toBe('#996900');
  for (const ground of grounds) for (const a of rulers) for (const b of rulers) if (a < b) {
    const old = (name: typeof a, how: (hex: string, ground: string) => string) => how(palette[name], palette[ground]), mixed = (hex: string, on: string) => fade(hex, on, 60), wool = (hex: string, on: string) => aged(hex, on, 60);
    expect(apart(old(a, wool), old(b, wool)), `${a} and ${b} on ${ground}`).toBeGreaterThan(Math.max(6, apart(old(a, mixed), old(b, mixed))));
  }
});
