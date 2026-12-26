/** A wave: five towns leave one after another. `t` is the second at which the picture is taken, without it the wave runs. `zoom`, `seed`, `ground`. */
import { openMap, type Ground } from '@holds/cloth';
import type { View } from '@holds/contracts';
import type { Page } from '../main.ts';
import { label } from '../label.ts';
import { country } from '../region.ts';

export const page: Page = {
  size: [1256, 440],
  async open(main, asked) {
    const canvas = document.createElement('canvas'), size = { w: 1256, h: 440 }, zoom = Number(asked.get('zoom') ?? 1);
    canvas.style.cssText = `width: ${size.w}px; height: ${size.h}px`;
    main.append(canvas);
    const before = country(asked.get('seed') ?? 'a', (asked.get('ground') ?? 'ox-red') as Ground);
    // Whoever follows the ruler with the most places loses the five nearest to one of them.
    const count = new Map<string, number>();
    for (const p of before.places) if (p.whose.value) count.set(p.whose.value, (count.get(p.whose.value) ?? 0) + 1);
    const big = [...count].sort((a, b) => b[1] - a[1])[0]![0], theirs = before.places.filter((p) => p.whose.value === big);
    for (const p of theirs) p.proven = true;
    const first = theirs[0]!, order = theirs.sort((a, b) => Math.hypot(a.x - first.x, a.y - first.y) - Math.hypot(b.x - first.x, b.y - first.y)).slice(0, 5);
    const after: View = {
      ...before, now: before.now + 1440,
      places: before.places.map((p) => { const i = order.indexOf(p); return i < 0 ? p : { ...p, proven: false, whose: { ...p.whose, value: i % 2 ? null : 'w:you', asOf: before.now + i * 60 } }; }),
    };
    const camera = { x: Number(asked.get('x') ?? order[1]!.x), y: Number(asked.get('y') ?? order[1]!.y), zoom }, map = openMap(canvas), t = asked.get('t');
    let clock = performance.now(), next: (() => void) | null = null;
    if (t !== null) {
      performance.now = () => clock;
      globalThis.requestAnimationFrame = (f) => { next = () => f(clock); return 1; };
    }
    const from = Date.now();
    map.show(before, camera, size);
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
    console.log(`first picture ${Date.now() - from} ms`);
    for (const s of map.spots()) label(main, s, before.places.find((p) => p.id === s.id)!.name, camera, size);
    if (t === '0') return;
    const again = Date.now();
    map.show(after, camera, size, { settled: () => console.log(`settled after ${Date.now() - again} ms`) });
    if (t === null) return;
    let frames = 0;
    const start = Date.now();
    for (const end = clock + Number(t) * 1000; clock < end; frames++) { clock += 50; (next as (() => void) | null)?.(); }
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
    console.log(`${frames} frames, ${Math.round((Date.now() - start) / frames)} ms each`);
  },
};
