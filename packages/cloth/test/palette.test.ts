import { expect, it } from 'vitest';
import { contrast, fade, grounds, palette, rulers, shade } from '@holds/cloth';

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
