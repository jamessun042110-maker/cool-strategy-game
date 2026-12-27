/** A whole country, known from end to end. */
import { draw, felt, palette, type Ground } from '@holds/cloth';
import { items } from '../../src/items.ts';
import { CLOTH } from '../../src/lay.ts';
import { lie, weave } from '../../src/weave.ts';
import type { Page } from '../main.ts';
import { country } from '../region.ts';

const asked = new URLSearchParams(location.search);
export const page: Page = {
  size: [CLOTH.right - CLOTH.left, CLOTH.bottom - CLOTH.top],
  draw(g) {
    const ground = (asked.get('ground') ?? 'ox-red') as Ground, v = country(asked.get('seed') ?? 'a', ground), scale = g.getTransform().a;
    g.translate(-CLOTH.left, -CLOTH.top);
    const from = performance.now();
    lie(g, weave(g, palette[ground], scale), palette[ground], CLOTH, scale);
    const all = items(v), laid = performance.now();
    let n = 0;
    for (const item of all.sort((a, b) => (a.layer === b.layer ? a.z - b.z : a.layer === 'land' ? -1 : 1))) {
      const { felts, stitches } = item.make();
      for (const f of felts ?? []) felt(g, f.shape, f.colour);
      draw(g, stitches);
      n += stitches.length;
    }
    g.getImageData(0, 0, 1, 1);
    console.log(`${v.places.length} places, ${v.roads.length} roads, ${all.length} things, ${n} stitches. Laid in ${Math.round(laid - from)} ms, sewn in ${Math.round(performance.now() - laid)} ms`);
  },
};
