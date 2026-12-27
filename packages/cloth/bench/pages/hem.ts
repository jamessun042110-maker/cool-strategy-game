/** The hem of a canned view as Screens lays it, at 104 and at 80 px, and three of its pictures opened. */
import { drawCloth, drawPicture, drawSeam } from '@holds/cloth';
import { view } from '@holds/contracts/canned/wave';
import type { Page } from '../main.ts';

export const page: Page = {
  size: [1440, 1220],
  open(main, asked) {
    const ground = asked.get('ground') ?? 'ox-red';
    const put = (x: number, y: number, paint: (c: HTMLCanvasElement) => void) => { const c = document.createElement('canvas'); paint(c); c.style.position = 'absolute'; c.style.left = `${x}px`; c.style.top = `${y}px`; main.append(c); };
    main.style.position = 'relative';
    const from = performance.now();
    put(0, 0, (c) => drawCloth(c, { w: 1440, h: 140 }, ground));
    view.hem.forEach((p, i) => put(30 + i * 146 + (i > 3 ? 40 : 0), 8 + ((i * 7) % 5) * 3, (c) => drawPicture(c, p, 104)));
    put(30 + 4 * 146 - 6, 0, (c) => drawSeam(c, 140, { ground }));
    put(0, 160, (c) => drawCloth(c, { w: 1280, h: 104 }, ground));
    view.hem.forEach((p, i) => put(30 + i * 112, 164 + ((i * 7) % 5) * 2, (c) => drawPicture(c, { ...p, loose: !p.loose }, 80)));
    view.hem.forEach((p, i) => put(10 + (i % 3) * 440, 285 + Math.floor(i / 3) * 480, (c) => { if (i < 6) drawPicture(c, p, 420, { ground }); }));
    console.log(`all in ${Math.round(performance.now() - from)} ms`);
  },
};
