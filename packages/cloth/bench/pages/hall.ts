/** What stands round the cloth: the candle at five hours, the door shut, open and with somebody in it, a table for five and one for three. */
import { draw, drawBoard, drawCandle, drawDoor, figure, palette, shade, type Looks } from '@holds/cloth';
import type { Page } from '../main.ts';

export const page: Page = {
  size: [1240, 800],
  open(main) {
    main.style.position = 'relative'; main.style.background = palette.oak;
    const put = (x: number, y: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.style.cssText = `position:absolute;left:${x}px;top:${y}px`; main.append(c); return c; };
    [1, 0.76, 0.44, 0.2, 0].forEach((left, i) => drawCandle(put(20 + i * 100, 20), { w: 84, h: 170 }, { left, burning: i !== 1 }));
    drawCandle(put(520, 10), { w: 120, h: 248 }, { left: 0.44, burning: true });
    drawDoor(put(680, 10), { w: 120, h: 440 }, { open: false }); drawDoor(put(820, 10), { w: 120, h: 440 }, { open: true });
    for (const [x, size] of [[960, { w: 120, h: 440 }], [1100, { w: 104, h: 356 }]] as const) {
      const c = put(x, 10), way = drawDoor(c, size, { open: true }), dark = shade(palette.soot, 4), rim = palette.grey;
      draw(c.getContext('2d')!, figure('stands', [way.x, way.y], way.h * 0.72, { head: 'hood', dress: 'cloak', 'cloth-a': dark, 'cloth-b': dark, skin: dark, hair: dark, ink: rim, bone: dark, clay: dark } as Looks, 'waits', { yarn: 0.85 * way.w / 70, mirrored: true }));
    }
    drawBoard(put(20, 480), { w: 1200, h: 90 }, { places: [0.1, 0.3, 0.5, 0.7, 0.9] });
    drawBoard(put(20, 610), { w: 1200, h: 90 }, { places: [0.2, 0.42, 0.78], gone: [0.62] });
  },
};
