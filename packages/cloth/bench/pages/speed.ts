/** 40,000 stitches, about what a full map holds. The title says how long they took. */
import { draw, felt, palette, rows, type Stitch } from '@holds/cloth';
import type { Page } from '../main.ts';

export const page: Page = {
  size: [1256, 880],
  draw(g) {
    felt(g, 'M0 0H1256V880H0Z', palette['ox-red']);
    const all: Stitch[] = [];
    const from = performance.now();
    for (let i = 0; all.length < 40_000; i++) {
      const x = (i % 15) * 84 + 2, y = Math.floor(i / 15) % 10 * 88 + 2;
      all.push(...rows(`M${x} ${y}h80v80h-80z`, (i * 45) % 180, palette[(['saffron', 'shell', 'willow', 'mallow'] as const)[i % 4]!], `${i}`, 'field'));
    }
    const sewn = performance.now();
    draw(g, all);
    g.getImageData(0, 0, 1, 1);
    const drawn = performance.now();
    draw(g, all.slice(0, 4000));
    g.getImageData(0, 0, 1, 1);
    console.log(`${all.length} stitches sewn in ${Math.round(sewn - from)} ms, drawn in ${Math.round(drawn - sewn)} ms, 4000 more in ${Math.round(performance.now() - drawn)} ms`);
  },
};
