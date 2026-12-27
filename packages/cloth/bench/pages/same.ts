/**
 * Does the live map do what it says? A map that has sewn, panned, zoomed and been hurried must look exactly like one that was opened just now.
 * And what do the first picture, a change and a step to the side cost? The console tells. `x` marks what is wrong.
 */
import { openMap, type Camera, type ClothMap, type How } from '@holds/cloth';
import type { View } from '@holds/contracts';
import type { Page } from '../main.ts';
import { country } from '../region.ts';

const size = { w: 1256, h: 440 }, wait = (ms: number) => new Promise((go) => setTimeout(go, ms));
export const page: Page = {
  size: [1256, 880],
  async open(main) {
    const make = (): [ClothMap, HTMLCanvasElement] => {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'width: 1256px; height: 440px; display: block';
      return [openMap(canvas), canvas];
    };
    const pixels = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const timed = (what: string, limit: number, c: HTMLCanvasElement, does: () => void) => {
      const from = performance.now();
      does();
      c.getContext('2d')!.getImageData(0, 0, 1, 1);
      const ms = performance.now() - from;
      console.log(`${ms <= limit ? ' ' : 'x'} ${what}: ${ms.toFixed(0)} ms of ${limit}`);
    };
    const same = (what: string, a: HTMLCanvasElement, b: HTMLCanvasElement) => {
      const p = pixels(a), q = pixels(b);
      let off = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!) > 6) off++;
      console.log(`${off === 0 ? ' ' : 'x'} ${what}: ${off} pixels differ`);
    };
    const v = country('a'), seen = (c: Camera, view: View, how: How = {}) => { const [m, canvas] = make(); m.show(view, c, size, { still: true, ...how }); return canvas; };
    const here: Camera = { x: 550, y: 330, zoom: 1 }, near: Camera = { x: 500, y: 460, zoom: 2 };
    const gone: View = { ...v, now: v.now + 60, places: v.places.map((p, i) => (i % 5 ? p : { ...p, proven: !p.proven, whose: { ...p.whose, value: p.whose.value === 'w:you' ? null : 'w:you', asOf: v.now + i } })), bands: v.bands.slice(0, 1) };

    const [map, canvas] = make();
    main.append(canvas);
    let settled = 0;
    const how: How = { settled: () => settled++ };
    timed('first picture', 2000, canvas, () => map.show(v, here, size, how));
    timed('one step to the side', 60, canvas, () => map.show(v, { ...here, x: 556 }, size, how));
    map.show(v, here, size, how);
    timed('a change of one place', 100, canvas, () => map.show({ ...v, places: v.places.map((p) => (p.id === v.at ? { ...p, proven: !p.proven } : p)) }, here, size, how));
    map.show(v, here, size, how);
    map.finish();
    same('after a change and back', canvas, seen(here, v, { holes: map.holes() }));
    timed('a change of ten places', 100, canvas, () => map.show(gone, here, size, how));
    console.log(`${map.busy() ? ' ' : 'x'} busy while it sews`);
    await wait(500);
    const before = settled;
    map.finish();
    console.log(`${!map.busy() && settled === before + 1 ? ' ' : 'x'} finished at once, and said so once`);
    same('a wave that was cut short', canvas, seen(here, gone, { holes: map.holes() }));
    map.show(gone, near, size, how);
    await wait(400);
    same('after coming nearer', canvas, seen(near, gone, { holes: map.holes() }));
    map.show(v, near, size, { ...how, still: true });
    same('without motion', canvas, seen(near, v, { holes: map.holes() }));
    map.show(gone, near, size, how);
    const from = performance.now();
    while (map.busy() && performance.now() - from < 9000) await wait(50);
    console.log(`${performance.now() - from < 6200 ? ' ' : 'x'} a wave ends by itself after ${((performance.now() - from) / 1000).toFixed(1)} s`);
    same('a wave that ran to its end', canvas, seen(near, gone, { holes: map.holes() }));
    const other: View = { ...v, look: { ...v.look, ground: 'woad' } };
    map.show(other, here, size, how);
    await wait(300);
    map.finish();
    same('on another ground', canvas, seen(here, other, { holes: map.holes() }));
    main.append(seen(here, other, { holes: map.holes() }));
  },
};
