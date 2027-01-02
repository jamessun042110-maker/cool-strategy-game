/** The first map of the steppe with its lands and rulers. `?ground=`, `?at=x,y`, `?zoom=`, `?w=`, `?h=`, `?mute` without names, `?after` a conquest later. */
import { fade, palette, shade } from '@holds/cloth';
import { paint, type Ground2, type Land, type Ruler, type Sign } from '../../src/realm.ts';
import type { Page } from '../main.ts';
import steppe from '../steppe.json' with { type: 'json' };

const asked = new URLSearchParams(location.search), num = (k: string, d: number) => Number(asked.get(k) ?? d);
const ground = asked.get('ground') ?? 'alder';
const P = palette;
/** Name, khan, thread, and how loud. */
const RULERS: Ruler[] = [
  { id: 'mongol', name: 'Mongols', khan: 'you', thread: P.saffron, me: true },
  { id: 'kerait', name: 'Keraits', khan: 'Toghrul', thread: fade(P.sky, P['deep-woad'], 42), near: true },
  { id: 'jadaran', name: 'Jadaran', khan: 'Jamukha', thread: shade(P.mallow, 15), near: true },
  { id: 'tayichiud', name: 'Tayichiud', khan: 'Targutai', thread: shade(P.verdigris, -22), near: true },
  { id: 'tatar', name: 'Tatars', khan: 'Megujin', thread: fade(P.rose, P['ox-red'], 36), near: true },
  { id: 'merkit', name: 'Merkits', khan: 'Tokhtoa', thread: fade(P.shell, P.bone, 25), near: true },
  { id: 'naiman', name: 'Naimans', khan: 'Inancha', thread: fade(P.willow, P.bone, 20) },
  { id: 'onggirat', name: 'Onggirat', khan: 'Dei', thread: shade(P.clay, 30) },
  { id: 'oirat', name: 'Oirats', khan: 'Khudukha', thread: shade(fade(P.grey, P.bone, 35), -40) },
  { id: 'kyrgyz', name: 'Kyrgyz', thread: fade(P['deep-woad'], P.verdigris, 15) },
  { id: 'jin', name: 'Jin Empire', khan: 'Emperor Zhangzong', thread: P.birch },
  { id: 'ongut', name: 'Ongut', thread: fade(P.leaf, P.bone, 25) },
  { id: 'xixia', name: 'Xi Xia', thread: fade(P.clay, P['ox-red'], 45) },
  { id: 'uyghur', name: 'Uyghurs', thread: fade(P.plum, P.mallow, 45) },
];
const PEOPLES: Record<string, string> = { mongol: P.birch, ...Object.fromEntries(RULERS.slice(1).map((r) => [r.id, r.thread])) };
const sworn = new Set(['seven-hills', 'khurkh']), held = new Set<string>([]);
const lands: Land[] = (steppe.lands as unknown as (Omit<Land, 'ruler'> & { power: string })[]).map((l) => ({ ...l, ruler: l.power === 'free' || l.power === 'empty' ? null : l.power, hold: sworn.has(l.id) ? 'sworn' : held.has(l.id) ? 'held' : 'own' }));
if (asked.has('after')) for (const l of lands) { if (['bars', 'ulz-heads'].includes(l.id)) { l.ruler = 'mongol'; l.hold = 'held'; } if (['khorkhonag'].includes(l.id)) { l.ruler = 'mongol'; l.hold = 'own'; } if (['deluun'].includes(l.id)) { l.ruler = 'mongol'; l.hold = 'sworn'; } }

const SIGNS: Sign[] = [
  { text: 'Lake Baikal', at: [727, 44], turn: -38, water: true }, { text: 'The Gobi, where nobody rules', at: [722, 566] }, { text: 'Altai Mountains', at: [120, 292], turn: 32 }, { text: 'Khingan Mountains', at: [1222, 92], turn: 58 },
  { text: 'Zhongdu, today’s Beijing', at: [1180, 752] },
  { text: 'Onon', at: [846, 262], water: true, from: 1.4 }, { text: 'Kherlen', at: [846, 368], water: true, from: 1.4 }, { text: 'Tuul', at: [660, 330], water: true, from: 1.4 },
];
const W = num('w', 1280), H = num('h', 720);
export const page: Page = {
  size: [W, H],
  async open(main) {
    for (const [f, file, more] of [['Vollkorn', 'vollkorn.woff2', { weight: '400 900' }], ['Vollkorn', 'vollkorn-italic.woff2', { weight: '400 900', style: 'italic' }], ['Alegreya Sans', 'alegreya-sans-500.woff2', { weight: '500' }], ['Alegreya Sans', 'alegreya-sans-700.woff2', { weight: '700' }]] as const) {
      const font = new FontFace(f, `url(${new URL(`../../../../apps/game/src/fonts/${file}`, import.meta.url)})`, more); await font.load(); document.fonts.add(font);
    }
    const canvas = document.createElement('canvas');
    canvas.style.cssText = `width:${W}px;height:${H}px;display:block`; main.append(canvas);
    const [x, y] = (asked.get('at') ?? `${steppe.w / 2},${steppe.h / 2}`).split(',').map(Number) as [number, number], zoom = num('zoom', 100 * Math.min(W / steppe.w, H / steppe.h)) / 100;
    const { note } = paint(canvas, { w: W, h: H }, { x, y, zoom }, lands, RULERS, steppe as unknown as Ground2, { ground, peoples: PEOPLES, lands: zoom >= 1.5 && !asked.has('mute'), camp: [802.5, 370.8], wall: 'jin', ...(asked.has('mute') ? {} : { names: SIGNS }) });
    console.log(note);
  },
};
