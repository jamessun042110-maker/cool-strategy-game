/** The contact sheet: every motif at the size it is mostly seen in, and larger. */
import { draw, felt, motifs, palette, sew } from '@holds/cloth';
import type { Page } from '../main.ts';

const wide = 12, w = 122, h = 176, from = new URLSearchParams(location.search).get('of') ?? '', all = [...motifs.values()].filter((m) => m.id.startsWith(from));
export const page: Page = {
  size: [wide * w, Math.ceil(all.length / wide) * h],
  draw(g, [width, height]) {
    felt(g, `M0 0H${width}V${height}H0Z`, palette['ox-red']);
    all.forEach((m, i) => {
      const x = (i % wide) * w, y = Math.floor(i / wide) * h;
      const roles = { owner: 'saffron', mark: 'bone', 'cloth-a': 'rose', 'cloth-b': 'bone', skin: palette.skin[2]!, hair: palette.hair[1]! };
      felt(g, `M${x + 4} ${y + 4}h114v142h-114z`, new URLSearchParams(location.search).has('light') ? palette.birch : palette.alder);
      const small = m.id.startsWith('mark.') ? 14 : 24;
      draw(g, sew(m, { x: x + 62, y: y + 52, size: 88 }, roles, 'sheet'));
      draw(g, sew(m, { x: x + 30, y: y + 122, size: small, yarn: 0.55 }, roles, 'sheet'));
      draw(g, sew(m, { x: x + 82, y: y + 122, size: 40, yarn: 0.7 }, roles, 'sheet'));
      g.fillStyle = palette.bone;
      g.font = '14px "Alegreya Sans", sans-serif';
      g.fillText(m.id, x + 6, y + 164);
    });
  },
};
