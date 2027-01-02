/** Your camp at Blue Lake. `?w=`, `?h=`, `?ground=`, `?after` two years later, `?month=`, `?waiting=`, `?odd` shows what is strange, `?words` lays Taste's words over it, `?spots` shows where a finger finds what. */
import { drawCamp, type CampPlace } from '../../src/camp.ts';
import { palette, type Ground } from '@holds/cloth';
import { fonts } from './country.ts';
import type { Page } from '../main.ts';

const asked = new URLSearchParams(location.search), num = (k: string, d: number) => Number(asked.get(k) ?? d), W = num('w', 850), H = num('h', 640), after = asked.has('after');
const PLACES: CampPlace[] = [
  { id: 'khan', kind: 'khan', tents: after ? 160 : 80, busy: 2 }, { id: 'felt', kind: 'felt', tents: 72, busy: after ? 3 : 2, stock: after ? 3 : 2 }, { id: 'families', kind: 'families', tents: 100, busy: after ? 3 : 2, stock: 2 },
  { id: 'smiths', kind: 'smiths', tents: after ? 54 : 45, busy: after ? 3 : 2, stock: after ? 3 : 1 }, { id: 'bows', kind: 'bows', tents: after ? 36 : 27, busy: after ? 3 : 2, stock: after ? 3 : 1 }, { id: 'stores', kind: 'stores', tents: 0, busy: 1, stock: after ? 3 : 1 },
  { id: 'newcomers', kind: 'newcomers', tents: after ? 63 : 31, busy: 2, stock: after ? 2 : 1 }, { id: 'horses', kind: 'horses', tents: 20, busy: after ? 3 : 2, stock: after ? 3 : 2 },
  ...(after ? [{ id: 'traders', kind: 'traders', tents: 27, busy: 3, stock: 2 } as const] : []),
];
const WORDS: Record<string, [string, string]> = {
  khan: ['Your tent', ''], felt: ['The widows’ tents', 'making felt for forty new tents'], families: ['The old families', 'moving to summer grass in May'], smiths: ['The smiths’ row', 'three of four fires burn. 90 arrowheads a day'],
  bows: ['The bow makers', 'a bow begun today is ready next spring'], stores: ['Your stores', ''], newcomers: ['The newcomers', '31 families who left Jamuka'], horses: ['The horse herders', '300 foals so far this spring'], traders: ['The traders', 'from Samarkand, until the first snow'],
};
export const page: Page = {
  size: [W, H],
  async open(main) {
    await fonts();
    const canvas = document.createElement('canvas'), ground = (asked.get('ground') ?? 'alder') as Ground, dye = palette[ground];
    canvas.style.display = 'block';
    main.style.position = 'relative';
    main.append(canvas);
    const from = performance.now(), spots = drawCamp(canvas, { size: { w: W, h: H }, ground, places: PLACES, month: num('month', 5), waiting: num('waiting', 2), ...(asked.has('odd') ? { odd: [{ id: 'fire', what: 'cold-fire' }, { id: 'cart', what: 'no-wheels' }, { id: 'man', what: 'stranger' }] as const } : {}) });
    console.log(`camp ${Math.round(performance.now() - from)} ms`);
    for (const s of spots) {
      const add = (css: string, html = ''): void => { const d = document.createElement('div'); d.style.cssText = `position:absolute;${css}`; d.innerHTML = html; main.append(d); };
      if (asked.has('spots')) add(`left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;outline:1px dashed linen`);
      if (asked.has('words') && WORDS[s.id]) add(`left:${s.label[0] - s.wide / 2}px;top:${s.label[1] - 19}px;width:${s.wide}px;text-align:center;font:400 15px/17px Vollkorn;color:${palette.bone};text-shadow:0 0 5px ${dye},0 0 3px ${dye},0 0 2px ${dye},0 0 8px ${dye}`, `<b style="display:block;font:600 18px/21px Vollkorn;color:${palette.cream}">${WORDS[s.id]![0]}</b>${WORDS[s.id]![1]}`);
    }
  },
};
