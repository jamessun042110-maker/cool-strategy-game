/** The things of the steppe on a contact sheet, `?of=` the beginning of the name, on the cloth of the map. */
import { draw, felt, motifs, palette, sew, shade } from '@holds/cloth';
import type { Page } from '../main.ts';

const from = `steppe.${new URLSearchParams(location.search).get('of') ?? ''}`, all = [...motifs.values()].filter((m) => from.slice(7).split(',').some((f) => m.id.startsWith(`steppe.${f}`)));
const wide = 6, w = 240, h = 250;
export const page: Page = {
  size: [wide * w, Math.max(1, Math.ceil(all.length / wide)) * h],
  draw(g, [width, height]) {
    felt(g, `M0 0H${width}V${height}H0Z`, palette['ox-red']);
    all.forEach((m, i) => {
      const x = (i % wide) * w, y = Math.floor(i / wide) * h, roles = { owner: 'saffron', mark: 'bone', 'cloth-a': 'rose', 'cloth-b': 'bone', skin: palette.skin[2]!, hair: palette.hair[0]! };
      felt(g, `M${x + 5} ${y + 5}h${w - 10}v${h - 30}h${10 - w}z`, i % 2 ? shade(palette.alder, 20) : shade(palette.clay, -95));
      draw(g, sew(m, { x: x + 88, y: y + 92, size: 160 }, roles, 'sheet'));
      draw(g, sew(m, { x: x + 200, y: y + 50, size: 48, yarn: 0.65 }, roles, 'sheet'));
      draw(g, sew(m, { x: x + 200, y: y + 110, size: 28, yarn: 0.5 }, roles, 'sheet'));
      draw(g, sew(m, { x: x + 200, y: y + 168, size: 48, yarn: 0.65 }, { ...roles, owner: 'willow', 'cloth-a': 'deep-woad' }, 'sheet'));
      g.fillStyle = palette.bone; g.font = '15px "Alegreya Sans", sans-serif'; g.fillText(m.id.slice(7), x + 8, y + h - 9);
    });
  },
};
