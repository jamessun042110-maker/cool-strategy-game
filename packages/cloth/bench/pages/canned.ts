/** The map of a canned View as large as Screens shows it: `view`, `zoom`, `w` and `h`. Names stand where Screens would put them. */
import { openMap } from '@holds/cloth';
import type { View } from '@holds/contracts';
import type { Page } from '../main.ts';
import { label } from '../label.ts';

const all = import.meta.glob<{ view?: View }>('../../../contracts/canned/*.ts');
export const page: Page = {
  size: [1256, 440],
  async open(main, asked) {
    const module = await all[`../../../contracts/canned/${asked.get('view') ?? 'night-map'}.ts`]!(), view = module.view!;
    const size = { w: Number(asked.get('w') ?? 1256), h: Number(asked.get('h') ?? 440) }, canvas = document.createElement('canvas');
    canvas.style.cssText = `width: ${size.w}px; height: ${size.h}px`;
    main.style.cssText = canvas.style.cssText;
    main.append(canvas);
    const xs = view.places.map((p) => p.x), ys = view.places.map((p) => p.y), map = openMap(canvas);
    const camera = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, zoom: Number(asked.get('zoom') ?? 1) };
    map.show(view, camera, size);
    for (const s of map.spots()) label(main, s, view.places.find((p) => p.id === s.id)!.name, camera, size);
  },
};
