/** Every pose, small as in the hem and large as in the opened picture. */
import { draw, felt, motifs, palette } from '@holds/cloth';
import { dresses, figure, poses } from '../../src/people.ts';
import type { Page } from '../main.ts';

const wide = 8, w = 180, h = 250, ask = new URLSearchParams(location.search), all = poses.flatMap((pose) => (ask.has('all') && motifs.has(`body.${pose}.short`) ? dresses : [undefined]).map((dress) => ({ pose, dress })));
export const page: Page = {
  size: [wide * w, Math.ceil(all.length / wide) * h],
  draw(g, [width, height]) {
    felt(g, `M0 0H${width}V${height}H0Z`, ask.has('light') ? palette.birch : palette.grey);
    all.forEach(({ pose, dress }, i) => {
      const x = (i % wide) * w, y = Math.floor(i / wide) * h, heads = ask.has('front') ? ['front', 'front-long', 'front-knot', 'front-beard', 'front-hood', 'front-band', 'front-bald', 'front-wrap', 'back-short'] : ['short', 'long', 'knot', 'beard', 'hood', 'band', 'bald', 'wrap', 'back'], thread = (['shell', 'verdigris', 'mallow', 'willow', 'rose', 'sky', 'leaf', 'saffron'] as const)[i % 8]!;
      const roles = { 'cloth-a': thread, 'cloth-b': 'clay', skin: palette.skin[i % 7]!, hair: palette.hair[i % 6]!, ...(dress && { dress }) };
      draw(g, figure(pose, [x + 88, y + 180], 170, { ...roles, head: heads[i % 9]! }, `a${i}`, { yarn: 0.75 }));
      draw(g, figure(pose, [x + 50, y + 244], 56, { ...roles, head: heads[(i + 3) % 9]! }, `b${i}`, { yarn: 0.45 }));
      draw(g, figure(pose, [x + 130, y + 244], 56, { ...roles, 'cloth-a': 'oak', head: heads[(i + 5) % 9]! }, `c${i}`, { yarn: 0.45, mirrored: true }));
    });
  },
};
