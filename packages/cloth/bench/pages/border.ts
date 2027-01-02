/** A border moves. `?t=1.2` stops it at that second. Without it, it runs. `?lose` is a land lost instead of won, `?time` says how long the sewing takes. */
import { openCountry, type CountryView, type Held } from '../../src/country.ts';
import type { Page } from '../main.ts';
import { fonts, held, RULERS, SIGNS, world } from './country.ts';

const asked = new URLSearchParams(location.search), W = Number(asked.get('w') ?? 850), H = Number(asked.get('h') ?? 640);
const now = held(false), takes = (id: string, whose: string, kind: Held['kind'] = 'own'): Held[] => now.map((l) => (l.id === id ? { id, whose, kind } : l));
const what = asked.has('lose') ? takes('l:khurkh', 'w:tayichiud') : takes(asked.get('land') ?? 'l:khorkhonag', 'w:you', (asked.get('kind') ?? 'own') as 'own');
const view = (lands: Held[]): CountryView => ({ size: { w: W, h: H }, ground: 'alder', frame: asked.get('frame') ?? 'first', you: 'w:you', rulers: RULERS, lands, signs: SIGNS });
export const page: Page = {
  size: [W, H],
  async open(main) {
    await fonts();
    const canvas = document.createElement('canvas'), country = openCountry(canvas, world), clock = (name: string, run: () => void): void => { const from = performance.now(); run(); canvas.getContext('2d')!.getImageData(0, 0, 1, 1); console.log(`${name} ${Math.round(performance.now() - from)} ms`); };
    canvas.style.display = 'block';
    main.append(canvas);
    clock('show', () => country.show(view(now)));
    if (!asked.has('t')) { clock('begins', () => void country.move(view(what)).then(() => console.log('done'))); if (asked.has('end')) clock('ends', () => country.finish()); return; }
    // Time stands still where it is asked to, in steps of a thirtieth of a second before it.
    const real = requestAnimationFrame, until = Number(asked.get('t')) * 1000, calls: FrameRequestCallback[] = [];
    globalThis.requestAnimationFrame = (f) => calls.push(f);
    void country.move(view(what));
    const from = performance.now();
    let n = 0;
    for (let t = 1; t <= until; t += 33) { calls.shift()?.(t); n++; }
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
    console.log(`${n} frames, each ${((performance.now() - from) / n).toFixed(1)} ms`);
    globalThis.requestAnimationFrame = real;
  },
};
