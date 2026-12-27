/** What stands round the cloth: the candle at five hours, the door shut, open and with somebody in it, a table for five and one for three. */
import { drawBoard, drawCandle, drawDoor, drawGuest, palette } from '@holds/cloth';
import type { Page } from '../main.ts';

export const page: Page = {
  size: [1380, 800],
  open(main) {
    main.style.position = 'relative'; main.style.background = palette.oak;
    const put = (x: number, y: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.style.cssText = `position:absolute;left:${x}px;top:${y}px`; main.append(c); return c; };
    [1, 0.76, 0.44, 0.2, 0].forEach((left, i) => drawCandle(put(20 + i * 100, 20), { w: 84, h: 170 }, { left, burning: i !== 1 }));
    drawCandle(put(520, 10), { w: 120, h: 248 }, { left: 0.44, burning: true });
    drawDoor(put(680, 10), { w: 120, h: 440 }, { open: false }); drawDoor(put(820, 10), { w: 120, h: 440 }, { open: true });
    const met = { head: 'beard', dress: 'cloak', 'cloth-a': palette.mallow, 'cloth-b': palette.birch, skin: palette.skin[3]!, hair: palette.hair[1]!, owner: 'saffron', mark: 'bone' } as const;
    for (const [x, size, looks] of [[960, { w: 120, h: 440 }, null], [1100, { w: 104, h: 356 }, null], [1240, { w: 120, h: 440 }, met]] as const) { const c = put(x, 10); drawGuest(c, drawDoor(c, size, { open: true }), { key: 'waits', ...(looks && { looks }) }); }
    drawBoard(put(20, 480), { w: 1200, h: 90 }, { places: [0.1, 0.3, 0.5, 0.7, 0.9] });
    drawBoard(put(20, 610), { w: 1200, h: 90 }, { places: [0.2, 0.42, 0.78], gone: [0.62] });
  },
};
