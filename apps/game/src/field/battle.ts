/** A battle from above, sewn: who stands where, who shoots, who rides after whom. Yours are at the left. Where a band stands follows from its part of the line and from what it does. */
import { fade, palette, shade, type Point } from '@holds/cloth';
import type { Fight, FightBand } from '../plainly.ts';
import type { Brush } from '../scene/paint.ts';

export const BROAD = 850;
const SIZE = 52, MOST = 18;
/** The line from your left to your right stands from the top of the picture to its foot. */
const ROW = { left: 132, middle: 300, right: 516, reserve: 372 } as const;
const some = (k: number): number => { const s = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

/** Where a band is, in the middle of its men, and where the words about it stand. */
export function standing(b: FightBand, all: readonly FightBand[]): { at: Point; words: Point; wide: number } {
  const facing = all.find((x) => x.mine !== b.mine && x.part === b.part), y = ROW[b.part];
  if (b.part === 'reserve') return b.mine ? { at: [84, y], words: [124, 444], wide: 220 } : { at: [770, 324], words: [758, 340], wide: 150 };
  const drawn = b.does === 'draws' || facing?.does === 'draws', close = b.does === 'strikes' || facing?.does === 'strikes';
  const x = b.mine ? (drawn ? 274 : close ? 350 : b.part === 'left' ? 236 : 300) : drawn ? 600 : close ? 520 : 645;
  return { at: [x, y], words: [b.mine && b.part === 'middle' && drawn ? 262 : x, b.part === 'left' ? 20 : b.part === 'middle' ? 190 : 570], wide: b.mine ? 300 : 280 };
}

export function paintBattle(b: Brush, f: Fight, his: string): void {
  const mine = palette.saffron, line = b.line, { base } = b;
  for (let i = 0; i < 620; i++) { const x = some(i) * (BROAD + 200) - 100, y = 30 + some(i + 900) * 610; line([[x, y], [x + 5 + some(i + 7) * 7, y + 0.6]], 1.4, fade(i % 4 ? palette.willow : palette.clay, base, 62), `grass${i}`); }
  const mound = (x0: number, x1: number, y: number, tall: number, key: string): void => {
    const top = Array.from({ length: 34 }, (_, i): Point => { const t = i / 33; return [x0 + t * (x1 - x0), y - tall * Math.sin(t * Math.PI) ** 1.3 - 2 * Math.sin(i)]; });
    b.ground(top, fade(palette.willow, base, 62));
    line(top, 2.8, fade(palette.willow, base, 20), key);
    for (let k = 1; k < 7; k++) line(top.slice(k * 2, -k * 2).map(([x, yy]): Point => [x + k, yy + k * 8]), 1.5, fade(palette.willow, base, 34 + k * 6), key + k);
  };
  if (f.slope && f.slope !== 'reserve') { const y = ROW[f.slope] + 40; mound(40, 420, y, 92, 'slope'); }
  interface Rider { x: number; y: number; left: boolean; coat: string; j: number; dust: boolean }
  const all: Rider[] = [];
  f.bands.forEach((band, n) => {
    if (band.does === 'gone' || (band.part === 'reserve' && !band.mine)) return;
    const { at: [cx, cy] } = standing(band, f.bands), men = Math.max(4, Math.min(MOST, Math.round((band.men ?? 100) / 10))), key = (n + 1) * 100, loose = band.does === 'chases' || band.does === 'runs', deep = loose ? 1 : band.does === 'draws' || band.banner ? 2 : 3;
    const away = band.does === 'draws' || band.does === 'runs', left = band.mine === away, coat = band.mine ? mine : his;
    for (let i = 0; i < men; i++) {
      const row = i % deep, col = Math.floor(i / deep), long = Math.ceil(men / deep);
      all.push(loose
        ? { x: cx - 175 + (i * 360) / men + some(i + key) * 12, y: cy + (some(i + key + 71) - 0.5) * 62, left, coat, j: i + key, dust: i % 2 === 1 }
        : { x: cx + (col - (long - 1) / 2) * 40 + (some(i + key) - 0.5) * 10 + row * 9, y: cy + (row - (deep - 1) / 2) * 24 + (some(i + key + 50) - 0.5) * 7, left, coat, j: i + key, dust: away && i % 2 === 1 });
    }
  });
  for (const r of all.sort((p, q) => p.y - q.y)) {
    b.shadow([r.x, r.y + 1], SIZE * 0.3);
    b.rider([r.x, r.y], SIZE, { coat: shade(r.coat, (r.j % 3) * 22 - 18), hat: shade(r.coat, 20), horse: r.j * 3, j: r.j, mirrored: r.left }, `b${r.j}`);
    if (r.dust) line([[r.x + (r.left ? 22 : -22), r.y - 2], [r.x + (r.left ? 34 : -34), r.y - 3]], 1.5, fade(palette.birch, base, 45), `dust${r.j}`);
  }
  // The hill stands before whoever waits behind it.
  if (f.hill) mound(70, 330, 420, 84, 'hill');
  const arrows = (n: number, x0: number, x1: number, y0: number, hex: string, key: string): void => {
    for (let i = 0; i < n; i++) { const t = some(i + key.length * 9 + y0), x = x0 + t * (x1 - x0), y = y0 + some(i + y0 + 9) * 42 - Math.sin(t * Math.PI) * 26; line([[x, y], [x + (x1 > x0 ? 11 : -11), y - Math.cos(t * Math.PI) * 6]], 1.5, hex, `arrow${key}${i}`); }
  };
  for (const band of f.bands) {
    const facing = f.bands.find((x) => x.mine !== band.mine && x.part === band.part);
    if (band.does !== 'shoots' || !facing || facing.does === 'gone') continue;
    const [x] = standing(band, f.bands).at, [to] = standing(facing, f.bands).at, y = ROW[band.part] - 34, n = Math.max(6, Math.min(22, Math.round((band.men ?? 100) / 9)));
    arrows(n, x + (band.mine ? 70 : -70), to + (band.mine ? -90 : 90), y, band.mine ? palette.birch : shade(his, 50), band.part + band.mine);
  }
  for (const band of f.bands) {
    if (!band.banner) continue;
    const { at: [cx, cy] } = standing(band, f.bands), x = band.part === 'reserve' ? cx + 36 : cx, y = band.part === 'reserve' ? cy : cy + 40, r = (d: string) => d.replace(/(-?\d+),(-?\d+)/g, (_, u: string, w: string) => `${x + Number(u)} ${y + Number(w)}`);
    line([[x, y], [x, y - 62]], 2.4, palette.clay, `pole${x}`);
    b.fill(r('M-8,-60Q0,-67 8,-60L10,-40L3,-46L0,-35L-4,-44L-10,-38Z'), 88, palette.soot, `hair${x}`, 0.7);
    b.fill(r('M-6,-66L6,-66L5,-60L-5,-60Z'), 0, band.mine ? mine : his, `top${x}`, 0.5);
  }
}
