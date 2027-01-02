/** The country with its rulers. `?ground=`, `?frame=all|first|<land>` or `?lon=&lat=&km=`, `?w=`, `?h=`, `?mute` without names, `?after` a war later, `?mark=<land>`, `?rooms` shows where names of lands have room. */
import { openCountry, type CountryView, type Held, type Ruler, type World } from '../../src/country.ts';
import type { Ground } from '@holds/cloth';
import type { Page } from '../main.ts';
import { steppe } from '@holds/contracts/content';

const asked = new URLSearchParams(location.search), num = (k: string, d: number) => Number(asked.get(k) ?? d);
export const world = steppe as World;
export const RULERS: Ruler[] = [
  { id: 'w:you', big: 'YOU', small: 'khan of the Mongols', seat: 'l:blue-lake' },
  { id: 'w:kerait', big: 'KERAITS', small: 'Togrul', near: true, seat: 'l:black-forest' },
  { id: 'w:jadaran', big: 'JAMUKA', small: 'your rival', near: true, seat: 'l:khorkhonag' },
  { id: 'w:tayichiud', big: 'TARGUTAI', small: 'khan of your cousins', near: true, seat: 'l:lower-onon' },
  { id: 'w:suldus', big: 'SULDUS', small: 'Mongols too', near: true, seat: 'l:deluun', under: 'w:tayichiud' },
  { id: 'w:tatar', big: 'TATARS', small: 'Megujin', near: true, seat: 'l:buir' },
  { id: 'w:merkit', big: 'MERKITS', small: 'Toktoa', near: true, seat: 'l:buur' },
  { id: 'w:naiman', big: 'NAIMANS', small: 'Inanch', seat: 'l:altai-south' },
  { id: 'w:onggirat', big: 'ONGGIRAT', small: 'Dei', seat: 'l:khalkha' },
  { id: 'w:oirat', big: 'OIRATS', small: 'Khutukha', seat: 'l:darkhad' },
  { id: 'w:kyrgyz', big: 'KYRGYZ', seat: 'l:kem' },
  { id: 'w:jin', big: 'JIN EMPIRE', small: 'the emperor', wall: 0.72, seat: 'l:zhongdu', looks: 'town' },
  { id: 'w:ongut', big: 'ONGUT', seat: 'l:ongut' },
  { id: 'w:xixia', big: 'TANGUT KINGDOM', seat: 'l:wulahai', looks: 'town' },
  { id: 'w:uyghur', big: 'UYGHURS', seat: 'l:beshbalik', looks: 'town' },
];
if (asked.get('me') === 'name') RULERS[0] = { ...RULERS[0]!, big: 'MONGOLS', small: 'you' };
export const SIGNS: NonNullable<CountryView['signs']> = [
  { text: 'The Gobi, where nobody rules', at: [107, 43.2] }, { text: 'Altai Mountains', at: [91, 47.6] }, { text: 'Hingan Mountains', at: [121.6, 51.4] }, { text: 'Zhongdu, today’s Beijing', at: [116.4, 39.6] },
];
const first = new Map(world.realms.flatMap((r) => r.lands.map((l) => [l.at, { whose: r.id as string, kind: l.held === 'sworn' ? 'sworn' : 'own' } as const])));
export const held = (after: boolean): Held[] => world.lands.map(({ id }): Held => {
  const at = first.get(id), take = (whose: string, kind: Held['kind'] = 'own'): Held => ({ id, whose, kind });
  if (after && id === 'l:khorkhonag') return take('w:you');
  if (after && (id === 'l:bars' || id === 'l:ulz-heads')) return take('w:you', 'force');
  if (after && id === 'l:deluun') return take('w:you', 'sworn');
  if (after && id === 'l:choir') return { ...take('w:kerait'), claimedBy: 'w:you' };
  return !at ? { id, whose: null } : take(at.whose, at.whose === 'w:you' && (id === 'l:avarga' || id === 'l:long-meadow') ? 'sworn' : 'own');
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
    country.show({ size: { w: W, h: H }, ground: (asked.get('ground') ?? 'alder') as Ground, frame: asked.has('km') ? { at: [num('lon', 110.6), num('lat', 48.15)], km: num('km', 1437) } : asked.get('frame') ?? 'all', you: 'w:you', rulers: RULERS, lands: held(asked.has('after')), signs: SIGNS, ...(asked.has('mute') ? { mute: true } : {}) });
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
