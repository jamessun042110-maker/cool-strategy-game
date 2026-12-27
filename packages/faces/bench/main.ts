/** The bench: ?page=heads, poses, ages, folk, table, close or live. */
import { draw, felt, palette } from '@holds/cloth';
import type { Bearing, Face } from '@holds/contracts';
import { openFace, portrait } from '../src/index.ts';

const ask = new URLSearchParams(location.search), page = ask.get('page') ?? 'folk', from = Number(ask.get('from') ?? 0), size = Number(ask.get('size') ?? 170);
document.body.style.cssText = `margin:0;background:${palette.oak};color:${palette.bone}`;
const PEOPLES = ['n:river', 'n:salt', 'n:immery', 'n:walkers', 'n:low-boats', 'n:twice-housed'] as const;
const rest: Bearing = { pose: 'still', at: null, tired: 0, hands: null };
const face = (seed: number, more: Partial<Face> = {}): Face => ({
  id: `p:${seed}`, name: `${seed}`, they: (seed * 7) % 13 < 7 ? 'he' : 'she', seed, age: 19 + ((seed * 37) % 52), people: PEOPLES[(seed * 5) % 6]!, bearing: rest, wears: [], ...more,
});
interface Cell { face: Face; look?: number | null; venue?: 'hall' | 'table'; w?: number; h?: number; note?: string }

function sheet(cells: Cell[], cols: number, w = size, h = Math.round((size * 248) / 170)): void {
  const c = document.body.appendChild(document.createElement('canvas')), ratio = devicePixelRatio, g = c.getContext('2d')!;
  c.width = cols * w * ratio; c.height = Math.ceil(cells.length / cols) * h * ratio;
  c.style.width = `${cols * w}px`;
  g.scale(ratio, ratio);
  g.fillStyle = palette.oak; g.fillRect(0, 0, c.width, c.height);
  let ms = 0, n = 0;
  cells.forEach((cell, i) => {
    const t = performance.now(), work = portrait(cell.face, { w, h, venue: cell.venue ?? 'hall', look: cell.look ?? null });
    g.save();
    g.translate((i % cols) * w, Math.floor(i / cols) * h);
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    for (const f of work.felt) felt(g, f.outline, f.colour);
    draw(g, work.stitches);
    g.restore();
    ms += performance.now() - t; n += work.stitches.length;
  });
  document.title = `${cells.length} faces, ${Math.round(ms / cells.length)} ms and ${Math.round(n / cells.length)} stitches each`;
}

const POSES: Bearing['pose'][] = ['still', 'leaning-in', 'eyes-shut', 'looking-at', 'amused', 'jaw-set', 'nodding-fast', 'looking-down', 'looking-at-door', 'slumped', 'laughing', 'face-in-hands', 'turned-away', 'moved-closer', 'hands-busy'];
const HABITS: NonNullable<Bearing['habit']>[] = ['square', 'sideways', 'upright', 'set-back', 'good-seat', 'feet-up', 'sleeves-up', 'cup-in-hands'];
const row = (at: (i: number) => { look: number | null; bearing: Bearing }): Cell[] => Array.from({ length: 7 }, (_, i) => { const { look, bearing } = at(i); return { face: face(from + i * 5 + 3, { bearing }), look }; });

if (page === 'folk') sheet(Array.from({ length: 24 }, (_, i) => ({ face: face(from + i) })), 8);
if (page === 'heads') sheet(Array.from({ length: 14 }, (_, i) => ({ face: face(from + i, { age: 30, they: ask.get('they') === 'she' ? 'she' : 'he' }) })), 7);
if (page === 'ages') sheet([0, 1, 2].flatMap((k) => [8, 14, 22, 35, 47, 60, 78].map((age) => ({ face: face(from + k, { age }) }))), 7);
if (page === 'poses') sheet(POSES.map((pose) => ({ face: face(from + 6, { bearing: { ...rest, pose } }), look: pose === 'looking-at' ? 0.7 : null, venue: 'table' as const })), 8);
if (page === 'habits') sheet([from, from + 1].flatMap((s) => HABITS.map((habit, i) => ({ face: face(s, { bearing: { ...rest, habit } }), venue: i > 3 ? 'table' as const : 'hall' as const }))), 8);
if (page === 'close') sheet([0, 1, 2].map((i) => ({ face: face(from + i, { bearing: { ...rest, habit: 'sleeves-up' } }), venue: 'table' as const })), 3, 420, 440);
// Three look at a fourth, the others at the player.
if (page === 'table') {
  const at = Number(ask.get('at') ?? 4), who = (ask.get('who') ?? '0,2,6').split(',').map(Number);
  sheet(row((i) => (who.includes(i) ? { look: (at - i) / 6, bearing: { ...rest, pose: 'looking-at', at: 'p:x' } } : { look: null, bearing: rest })), 7);
}
if (page === 'live') Array.from({ length: 7 }, (_, i) => {
  const c = document.body.appendChild(document.createElement('canvas')), open = openFace(c);
  c.style.cssText = `width:${size}px;height:${(size * 248) / 170}px`;
  const show = (pose: Bearing['pose']): void => open.show(face(from + i, { bearing: { ...rest, pose } }), { w: size, h: (size * 248) / 170, venue: 'hall', look: null, still: false });
  show('still');
  c.onclick = () => show(POSES[Math.floor(performance.now()) % 9]!);
});
document.documentElement.dataset.done = '1';
