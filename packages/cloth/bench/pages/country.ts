/** The country with its rulers. `?ground=`, `?frame=all|first|<land>` or `?lon=&lat=&km=`, `?w=`, `?h=`, `?mute` without names, `?after` a war later, `?mark=<land>`, `?rooms` shows where names of lands have room. */
import { openCountry, type CountryView, type Held, type Ruler, type World } from '../../src/country.ts';
import type { Ground } from '@holds/cloth';
import type { Page } from '../main.ts';
import lands from '../lands.json' with { type: 'json' };
import rivers from '../rivers.json' with { type: 'json' };

const asked = new URLSearchParams(location.search), num = (k: string, d: number) => Number(asked.get(k) ?? d);
export const world = { ...lands, rivers: rivers.rivers } as unknown as World;
export const RULERS: Ruler[] = [
  { id: 'mongol', big: 'YOU', small: 'khan of the Mongols', seat: 'blue-lake' },
  { id: 'kerait', big: 'KERAITS', small: 'Togrul', near: true, seat: 'black-forest' },
  { id: 'jadaran', big: 'JAMUKA', small: 'your rival', near: true, seat: 'khorkhonag' },
  { id: 'tayichiud', big: 'TARGUTAI', small: 'khan of your cousins', near: true, seat: 'lower-onon' },
  { id: 'suldus', big: 'SULDUS', small: 'Mongols too', near: true, seat: 'deluun', under: 'tayichiud' },
  { id: 'tatar', big: 'TATARS', small: 'Megujin', near: true, seat: 'buir' },
  { id: 'merkit', big: 'MERKITS', small: 'Toktoa', near: true, seat: 'buur' },
  { id: 'naiman', big: 'NAIMANS', small: 'Inanch', seat: 'altai-south' },
  { id: 'onggirat', big: 'ONGGIRAT', small: 'Dei', seat: 'khalkha' },
  { id: 'oirat', big: 'OIRATS', small: 'Khutukha', seat: 'darkhad' },
  { id: 'kyrgyz', big: 'KYRGYZ', seat: 'kem' },
  { id: 'jin', big: 'JIN EMPIRE', small: 'the emperor', wall: 0.72, seat: 'zhongdu', looks: 'town' },
  { id: 'ongut', big: 'ONGUT', seat: 'ongut' },
  { id: 'xixia', big: 'TANGUT KINGDOM', seat: 'wulahai', looks: 'town' },
  { id: 'uyghur', big: 'UYGHURS', seat: 'beshbalik', looks: 'town' },
];
if (asked.get('me') === 'name') RULERS[0] = { ...RULERS[0]!, big: 'MONGOLS', small: 'you' };
export const SIGNS: NonNullable<CountryView['signs']> = [
  { text: 'The Gobi, where nobody rules', at: [107, 43.2] }, { text: 'Altai Mountains', at: [91, 47.6] }, { text: 'Hingan Mountains', at: [121.6, 51.4] }, { text: 'Zhongdu, today’s Beijing', at: [116.4, 39.6] },
];
export const held = (after: boolean): Held[] => world.lands.map((l): Held => {
  const whose = l.power === 'free' || l.power === 'empty' ? null : l.id === 'deluun' ? 'suldus' : l.power;
  if (after && l.id === 'khorkhonag') return { id: l.id, whose: 'mongol', kind: 'own' };
  if (after && (l.id === 'bars' || l.id === 'ulz-heads')) return { id: l.id, whose: 'mongol', kind: 'force' };
  if (after && l.id === 'deluun') return { id: l.id, whose: 'mongol', kind: 'sworn' };
  if (after && l.id === 'choir') return { id: l.id, whose: 'kerait', claimedBy: 'mongol' };
  return { id: l.id, whose, kind: l.id === 'avarga' || l.id === 'long-meadow' ? 'sworn' : 'own' };
});
export async function fonts(): Promise<void> {
  for (const [file, style] of [['vollkorn.woff2', 'normal'], ['vollkorn-italic.woff2', 'italic']] as const) {
    const font = new FontFace('Vollkorn', `url(${new URL(`../../../../apps/game/src/fonts/${file}`, import.meta.url)})`, { weight: '400 900', style });
    document.fonts.add(await font.load());
  }
}
const W = num('w', 1280), H = num('h', 720);
export const page: Page = {
  size: [W, H],
  async open(main) {
    await fonts();
    const canvas = document.createElement('canvas'), country = openCountry(canvas, world);
    canvas.style.display = 'block';
    main.append(canvas);
    const from = performance.now();
    country.show({ size: { w: W, h: H }, ground: (asked.get('ground') ?? 'alder') as Ground, frame: asked.has('km') ? { at: [num('lon', 110.6), num('lat', 48.15)], km: num('km', 1437) } : asked.get('frame') ?? 'all', you: 'mongol', rulers: RULERS, lands: held(asked.has('after')), signs: SIGNS, ...(asked.has('mute') ? { mute: true } : {}) });
    console.log(`show ${Math.round(performance.now() - from)} ms`);
    if (asked.has('mark')) country.mark(asked.get('mark'));
    if (asked.has('rooms')) for (const l of world.lands) {
      const at = country.room(l.id, l.name.length * 7.5, 18);
      if (!at) continue;
      const tag = document.createElement('div');
      tag.textContent = l.name;
      tag.style.cssText = `position:absolute;left:${at[0] - 80}px;top:${at[1] - 10}px;width:160px;text-align:center;font:500 14px/20px Vollkorn;color:cream;color:linen`;
      main.style.position = 'relative';
      main.append(tag);
    }
  },
};
