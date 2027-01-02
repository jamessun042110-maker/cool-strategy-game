/** Every composition of the hem, `?px` wide, from the number `?from` on, as many as fit. The names of the files stand under them. `?whole=20` is a reign of twenty deeds as one cloth to keep. `?long` writes up to ninety letters under each. */
import { drawPicture, drawReign, motifs, palette } from '@holds/cloth';
import type { PersonId, Picture } from '@holds/contracts';
import type { Page } from '../main.ts';

const LONG = [
  'THE WARDEN PROMISED KEMMU OF OXWAIT FORTY SACKS OF GRAIN AND SENT ELEVEN.', 'ULPET AND HARKET SWORE PEACE OVER THE FIELD. IT LASTED UNTIL THE HARVEST WAS IN THE BARN.',
  'DORREM HELD THE GATE WITH ELEVEN MEN WHILE THE RIDERS CROSSED. NOBODY THANKED HIM.', '', 'NOBODY ASKED TESKE.', 'THE TOWN OF THIN ACRE LEFT THE WARDEN AFTER THE LOST BATTLE AT GREY STAIRS. SO DID I.',
];

export const page: Page = {
  size: [1440, 1220],
  open(main, asked) {
    const px = Number(asked.get('px') ?? 150), from = Number(asked.get('from') ?? 0), all = [...motifs.values()].filter((m) => m.id.startsWith('hem.')).sort((a, b) => (a.id < b.id ? -1 : 1));
    main.style.cssText += ';display:flex;flex-wrap:wrap;align-content:flex-start;gap:8px;font:12px sans-serif;overflow:hidden';
    main.style.background = palette['ox-red']; main.style.color = palette.bone;
    const whole = Number(asked.get('whole') ?? 0), many = whole || Math.floor(1440 / (px + 8)) * Math.floor(1220 / (px * 1.12 + 24));
    const reign: Picture[] = [];
    all.slice(from, from + many).forEach((m, i) => {
      const n = Math.max(0, ...Object.keys(m.anchors).map((a) => Number(/^cast-(\d)/.exec(a)?.[1] ?? 0))), cast = (['p:you', 'p:nessit', 'p:hob', 'p:orla', 'p:tam', 'p:sil'] as PersonId[]).slice(0, n);
      const picture: Picture = {
        at: 1440 * (from + i), shows: m.id.slice(4), scrap: ['sack', 'sail', 'cloak', 'leather', 'sheet'][(from + i) % 5]!, cast, sizes: cast.map(() => 10), places: [], loose: false, sewnBy: 'p:nessit',
        margin: asked.has('long') && i % 2 === 0 ? 'egg' : null, behind: [], finished: true, caption: { who: null, text: i === 3 ? '' : asked.has('long') ? LONG[i % LONG.length]! : m.id.slice(4).replaceAll('-', ' '), key: i === 3 ? 'caption.unpicked' : 'caption', fact: null } as Picture['caption'], back: [],
      };
      reign.push(picture);
      if (whole) return;
      const box = document.createElement('div'), canvas = document.createElement('canvas');
      box.append(canvas, Object.assign(document.createElement('div'), { textContent: m.id.slice(4) }));
      main.append(box);
      drawPicture(canvas, picture, px);
    });
    if (!whole) return;
    const canvas = document.createElement('canvas'), start = performance.now(), { w, h } = drawReign(canvas, reign, { back: asked.has('back'), ground: asked.get('ground') ?? 'ox-red', title: ['Nessit of Eel Weir', 'nine years and a winter'], year: (at) => `year ${Math.floor(at / 1440 / 6) + 1}` });
    console.log(`${w} by ${h} in ${Math.round(performance.now() - start)} ms`);
    canvas.style.cssText = 'max-width:1440px;max-height:1220px';
    main.append(canvas);
  },
};
