/** The door of the first night. `?light=0.8`, `?small`, and `?blows` hammers. */
import { drawNightDoor } from '@holds/cloth';
import type { Page } from '../main.ts';

export const page: Page = {
  size: [1440, 868],
  open(main, asked) {
    const canvas = document.createElement('canvas'), size = asked.has('small') ? { w: 1280, h: 692 } : { w: 1440, h: 868 }, from = performance.now();
    main.append(canvas);
    const door = drawNightDoor(canvas, size, { light: Number(asked.get('light') ?? 0.5) });
    const sewn = performance.now();
    for (let i = 0; i <= 20; i++) door.light(i / 20);
    door.light(Number(asked.get('light') ?? 0.5));
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
    console.log(`sewn in ${Math.round(sewn - from)} ms, a change of the light ${((performance.now() - sewn) / 22).toFixed(1)} ms`);
    if (!asked.has('blows')) return;
    let last = -9999;
    const beat = (now: number): void => {
      const t = (now % 2600) / 1000, blow = [0, 0.42, 0.84].reduce((v, at) => (t >= at ? Math.max(v, Math.exp(-(t - at) * 6)) : v), 0);
      if (now - last > 15) { last = now; door.light(0.32 + 0.6 * blow); }
      requestAnimationFrame(beat);
    };
    requestAnimationFrame(beat);
  },
};
