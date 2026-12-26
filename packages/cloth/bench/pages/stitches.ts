/** Each stitch once, large and small, and how long many of them take. */
import { basting, chain, draw, palette, rows, satin, stem, type Stitch } from '@holds/cloth';
import type { Page } from '../main.ts';

const blob = (x: number, y: number, r: number) => `M${x - r} ${y}C${x - r} ${y - r * 1.2} ${x + r * 0.7} ${y - r * 1.2} ${x + r} ${y - r * 0.1}C${x + r * 1.1} ${y + r} ${x - r * 0.9} ${y + r * 1.2} ${x - r} ${y}Z`;
const wave = (x: number, y: number, w: number) => `M${x} ${y}C${x + w / 3} ${y - 30} ${x + w / 2} ${y + 34} ${x + w} ${y - 4}`;

export const page: Page = {
  size: [1200, 640],
  draw(g) {
    g.fillStyle = palette['ox-red'];
    g.fillRect(0, 0, 1200, 640);
    const all: Stitch[] = [
      ...stem(wave(20, 40, 180), 2.2, palette.bone, 'a'), ...basting(wave(220, 40, 180), palette.bone, 'b'), ...chain(wave(420, 40, 180), palette.bone, 'c'),
      ...stem(wave(620, 40, 180), 3.2, palette.sky, 'd'),
      ...rows(blob(70, 140, 40), 45, palette.saffron, 'e', 'field'), ...chain(blob(70, 140, 40), palette.saffron, 'f'),
      ...rows(blob(170, 140, 40), 0, palette.shell, 'g', 'field'), ...chain(blob(170, 140, 40), palette.shell, 'h'),
      ...rows(blob(270, 140, 40), 135, palette.willow, 'i'), ...stem(blob(270, 140, 40), 2.2, palette.willow, 'j'),
      ...satin(blob(370, 140, 40), 90, palette.mallow, 'k'), ...stem(blob(370, 140, 40), 2.2, palette.mallow, 'l'),
      ...basting(blob(470, 140, 40), palette.verdigris, 'm'),
    ];
    draw(g, all);
    g.save();
    g.translate(0, 210);
    g.scale(3, 3);
    draw(g, all.filter((s) => s.y1 < 200 && s.x1 < 400).map((s) => ({ ...s, y1: s.y1 - 14, y2: s.y2 - 14 })));
    g.restore();
  },
};
