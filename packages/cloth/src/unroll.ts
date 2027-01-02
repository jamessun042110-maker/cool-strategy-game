/** The finished hem as one picture to keep: every deed opened, with its words under it, row by row on one piece of cloth. */
import type { Picture } from '@holds/contracts';
import { behind, drawBehind } from './back.ts';
import { draw } from './draw.ts';
import { drawCloth, drawPicture, letters, pictureSize, width, type PictureHow } from './picture.ts';
import type { Stitch } from './sew.ts';

export interface Unrolled { w: number; h: number; px: number; columns: number; at: [x: number, y: number][] }
/** Some browsers give up on a canvas of more than sixteen million pixels, so a long reign is sewn smaller. */
const MOST = 16_000_000, EDGE = 48, GAP = 14, LABEL = 30;

/** Where each of `many` pictures lies. `head` is the room for the title. The whole is a little wider than high, whatever the number. */
export function unroll(many: number, head = 0): Unrolled {
  for (let px = 420; ; px -= 20) {
    const { h: high } = pictureSize(px), cell = [px + GAP, high + LABEL + GAP] as const;
    let columns = 1;
    while (columns < many && columns * cell[0] * 1.0 < 1.35 * Math.ceil(many / columns) * cell[1]) columns++;
    const rows = Math.max(1, Math.ceil(many / columns)), w = 2 * EDGE + columns * cell[0] - GAP, h = 2 * EDGE + head + rows * cell[1] - GAP;
    // Under 300 px a picture has no words.
    if (w * h <= MOST || px <= 300) return { w, h, px, columns, at: Array.from({ length: many }, (_, i) => [EDGE + (i % columns) * cell[0], EDGE + head + Math.floor(i / columns) * cell[1] + LABEL]) };
  }
}

/** `title`: one or two lines in the stitched alphabet. `year` says what stands over the first picture of a year. `back` turns the whole cloth over: what was on the left is on the right. */
export function drawReign(canvas: HTMLCanvasElement, hem: readonly Picture[], how: { ground: string; title?: string[]; year?: (at: number) => string; dress?: PictureHow['dress']; back?: boolean }): Unrolled {
  const title = how.title ?? [], head = title.length > 0 ? 40 + title.length * 58 : 0, all = [...hem].sort((a, b) => a.at - b.at), plan = unroll(all.length, head);
  if (how.back) plan.at = plan.at.map(([x, y]) => [plan.w - x - plan.px, y]);
  /** What is written on the cloth itself, from in front or from behind. */
  const write = (sewn: Stitch[], yarn: number, key: string): void => { if (how.back) drawBehind(g, behind(sewn, plan.w, yarn, key, 0.7)); else draw(g, sewn); };
  drawCloth(canvas, plan, how.ground, 1);
  const g = canvas.getContext('2d')!, one = document.createElement('canvas');
  title.forEach((line, i) => { const most = i === 0 ? 44 : 24, high = Math.min(most, (most * (plan.w - 2 * EDGE)) / width(line, most)); write(letters(line, [(plan.w - width(line, high)) / 2, EDGE + 44 + i * 58], high, 'bone', `title ${i}`), 1.4, `title ${i}`); });
  let last = '';
  all.forEach((p, i) => {
    const [x, y] = plan.at[i]!, year = how.year?.(p.at) ?? '';
    drawPicture(one, p, plan.px, { ratio: 1, on: how.ground, ...(how.back && { back: true }), ...(how.dress && { dress: how.dress }) });
    g.drawImage(one, x, y);
    if (year !== last) write(letters(year, [(how.back ? plan.w - x - plan.px : x) + 14, y - 4], 15, 'saffron', `year ${year}`), 0.7, `year ${year}`);
    last = year;
  });
  return plan;
}
