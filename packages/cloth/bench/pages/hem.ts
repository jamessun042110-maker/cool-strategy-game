/** The hem of a canned view as Screens lays it, at 104 and at 80 px, and six of its pictures opened. `back` turns them all over. */
import { drawCloth, drawPicture, drawSeam, pictureWidths } from '@holds/cloth';
import { view } from '@holds/contracts/canned/wave';
import type { Page } from '../main.ts';

export const page: Page = {
  size: [1440, 1220],
  open(main, asked) {
    const ground = asked.get('ground') ?? 'ox-red', back = asked.has('back');
    const put = (x: number, y: number, paint: (c: HTMLCanvasElement) => void) => { const c = document.createElement('canvas'); paint(c); c.style.position = 'absolute'; c.style.left = `${x}px`; c.style.top = `${y}px`; main.append(c); };
    main.style.position = 'relative';
    const from = performance.now();
    put(0, 0, (c) => drawCloth(c, { w: 1440, h: 140 }, ground));
    const along = (average: number, gap: number, top: number, loose: boolean): number[] => {
      let x = 30;
      return pictureWidths(view.hem, average).map((w, i) => { const at = x; put(x, top + ((i * 7) % 5) * 2, (c) => drawPicture(c, { ...view.hem[i]!, loose: view.hem[i]!.loose !== loose }, w, { back })); x += w + gap + ((i * 5) % 3) * 9; return at; });
    };
    const seam = along(104, 32, 4, false)[4]!;
    put(seam - 28, 0, (c) => drawSeam(c, 140, { ground }));
    put(0, 160, (c) => drawCloth(c, { w: 1280, h: 104 }, ground));
    along(80, 26, 161, true);
    view.hem.forEach((p, i) => put(10 + (i % 3) * 440, 285 + Math.floor(i / 3) * 480, (c) => { if (i < 6) drawPicture(c, p, 420, { ground, back }); }));
    console.log(`all in ${Math.round(performance.now() - from)} ms`);
  },
};
