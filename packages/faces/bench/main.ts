/** The bench: ?page=heads, poses, ages, folk, table, close or live. */
import { draw, felt, palette, shade } from '@holds/cloth';
import type { Bearing, Face } from '@holds/contracts';
import { glance, openFace, portrait, rider, small, working, type Craft, someone } from '../src/index.ts';
import { gestures, hands } from '../src/gestures.ts';
import { chance } from '../src/sew.ts';

const ask = new URLSearchParams(location.search), page = ask.get('page') ?? 'folk', from = Number(ask.get('from') ?? 0), size = Number(ask.get('size') ?? 170);
document.body.style.cssText = `margin:0;background:${palette.oak};color:${palette.bone}`;
const PEOPLES = ['n:river', 'n:salt', 'n:immery', 'n:walkers', 'n:low-boats', 'n:twice-housed'] as const;
const rest: Bearing = { pose: 'still', at: null, tired: 0, hands: null };
const face = (seed: number, more: Partial<Face> = {}): Face => ({
  id: `p:${seed}`, name: `${seed}`, they: (seed * 7) % 13 < 7 ? 'he' : 'she', seed, age: 19 + ((seed * 37) % 52), people: (ask.has('people') ? `n:${ask.get('people')}` as Face['people'] : null) ?? PEOPLES[(seed * 5) % 6]!, bearing: rest, wears: [], ...more,
});
const HABITS: NonNullable<Bearing['habit']>[] = ['square', 'sideways', 'upright', 'set-back', 'good-seat', 'feet-up', 'sleeves-up', 'cup-in-hands'];
interface Cell { face: Face; look?: number | null; venue?: 'hall' | 'table' | 'road'; w?: number; h?: number; note?: string; dark?: boolean | 'eyes' }

const NAMES = ['Teske', 'Marroc', 'Nessit', 'Oddoc', 'Bannet', 'Harl', 'Ilmo', 'Sarne', 'Drusk', 'Ulpet', 'Hesk', 'Wenna'];
/** Twelve people as the game would deal them: chance decides everything but the head. */
const known = (i: number, bearing: Partial<Bearing> = {}): Face => { const r = chance('known', from, i), seed = 14 * Math.floor(r() * 4000) + ((i * 5 + from) % 14); return face(seed, { they: r() < 0.5 ? 'he' : 'she', age: 18 + Math.floor(r() * 55), people: PEOPLES[Math.floor(r() * 6)]!, bearing: { ...rest, ...bearing } }); };

/** As at the table: every picture is wider than its seat by `EDGE` on both sides, neighbours overlap, and every second one is in front. */
const EDGE = 28;
/** `over=20`: a table with a red cloth stands before each row, and hands lie on it. */
const over = Number(ask.get('over') ?? 0);
function sheet(cells: Cell[], cols: number, w = size, h = Math.round((size * 248) / 170)): void {
  const deep = over * (ask.has('chest') ? 1.08 : 2), foot = (cells.some((x) => x.note) ? 26 : 0) + deep, wide = w + 2 * EDGE;
  const c = document.body.appendChild(document.createElement('canvas')), ratio = devicePixelRatio, g = c.getContext('2d')!;
  c.width = (cols * w + 2 * EDGE) * ratio; c.height = Math.ceil(cells.length / cols) * (h + foot) * ratio;
  c.style.width = `${cols * w + 2 * EDGE}px`;
  g.scale(ratio, ratio);
  g.fillStyle = palette.oak; g.fillRect(0, 0, c.width, c.height);
  if (over) for (let r = 0; r < cells.length / cols; r++) for (const [y, dye] of (ask.has('chest') ? [[0, shade(palette.clay, -95)], [over * 0.3, shade(palette.clay, -130)]] : [[0, shade(palette.clay, -90)], [over * 0.75, palette['ox-red']]]) as [number, string][]) { g.fillStyle = dye; g.fillRect(0, r * (h + foot) + h + y, c.width, deep - y); }
  let ms = 0, n = 0;
  for (const turn of [1, 0]) cells.forEach((cell, i) => {
    if ((i % cols) % 2 !== turn) return;
    const t = performance.now(), work = portrait(cell.face, { w: wide, h, venue: cell.venue ?? 'hall', look: cell.look ?? null, ...(cell.dark && { dark: cell.dark }), ...(over && { over }), ...(ask.has('loose') && { loose: true }) });
    g.save();
    g.translate((i % cols) * w, Math.floor(i / cols) * (h + foot));
    if (cell.note) { g.fillStyle = palette.bone; g.font = '16px serif'; g.textAlign = 'center'; g.fillText(cell.note, wide / 2, h + deep + 18); }
    g.beginPath(); g.rect(0, 0, wide, h + over); g.clip();
    for (const f of work.felt) felt(g, f.outline, f.colour);
    draw(g, work.stitches);
    g.restore();
    ms += performance.now() - t; n += work.stitches.length;
  });
  // `glance=6-5`: as if the player pointed at the sixth, who looks at the fifth.
  const [who, whom] = (ask.get('glance') ?? '').split('-').map(Number);
  if (who && whom) draw(g, glance((who - 0.5) * w + EDGE, (whom - 0.5) * w + EDGE, h, 'bench'));
  document.title = `${cells.length} faces, ${Math.round(ms / cells.length)} ms and ${Math.round(n / cells.length)} stitches each`;
}

const POSES: Bearing['pose'][] = ['still', 'leaning-in', 'eyes-shut', 'looking-at', 'amused', 'jaw-set', 'nodding-fast', 'looking-down', 'looking-at-door', 'slumped', 'laughing', 'face-in-hands', 'turned-away', 'moved-closer', 'hands-busy'];
const row = (at: (i: number) => { look: number | null; bearing: Bearing }): Cell[] => Array.from({ length: 7 }, (_, i) => { const { look, bearing } = at(i); return { face: face(from + i * 5 + 3, { bearing }), look }; });

if (page === 'idle') sheet(Array.from({ length: 14 }, (_, i) => ({ face: face(from * 14 + i), note: `${i}` })), 7);
if (page === 'peoples') sheet(PEOPLES.flatMap((people) => Array.from({ length: 7 }, (_, i) => ({ face: face(from + i * 3 + PEOPLES.indexOf(people) * 5, { people, ...(ask.has('habits') && { bearing: { ...rest, habit: HABITS[(i * 3) % 4]! } }) }) }))), 7);
/** Somebody with this head who is dealt what we look for. */
const found = (head: number, more: Partial<Face>, want: (w: ReturnType<typeof someone>) => boolean, skip = 0): Face => { for (let seed = head, n = 0; seed < 14 * 3000; seed += 14) { const f = face(seed, more); if (want(someone(f)) && n++ === skip) return f; } return face(head, more); };
const on = (...what: string[]): Face['wears'] => what.map((w) => ({ what: w, from: null }));
/** Eight people of the first map, of different peoples and ranks. */
const h = (who: string, head: number): number => Number(ask.get(who) ?? head);
const EIGHT = (): Cell[] => [
  { note: 'Mongol, herds sheep, 64', face: found(1, { people: 'n:mongol', they: 'she', age: 64, wears: on('rank 0'), bearing: { ...rest, pose: 'laughing', habit: 'sideways' } }, (w) => w.cover?.kind === 'knotted' && w.skin === 3 && w.build.wide < 1, 1) },
  { note: 'Mulke, 22, speaks for the young guards', face: found(h('captain', 1), { people: 'n:mongol', they: 'he', age: 22, wears: on('plates', 'rank 1', 'bare'), bearing: { ...rest, habit: 'square' } }, (w) => w.style?.id === 'two-loops' && w.skin < 3 && w.skin > 0 && !!w.freckles && !w.scars?.length && w.build.wide > 1.05 && w.design.mouth.corner > 1.5) },
  { note: 'Kerait, sister of a khan, 41', face: found(h('sister', 9), { people: 'n:kerait', they: 'she', age: 41, wears: on('rank 3', 'cross'), bearing: { ...rest, habit: 'set-back' } }, (w) => w.cover?.kind === 'cap' && w.skin === 1 && !!w.furred && w.build.wide < 1.1) },
  { note: 'Merkit, smith, 48', face: found(h('smith', 11), { people: 'n:merkit', they: 'he', age: 48, wears: on('smith', 'rank 1'), bearing: { ...rest, pose: 'amused', habit: 'sleeves-up' } }, (w) => w.style?.id !== 'two-loops' && w.skin === 3 && (ask.has('first') ? !w.beard || w.beard.id === 'chin' : w.beard?.id === 'lip-and-chin') && !!w.squints && w.build.wide > 1.05, h('sn', 2)) },
  { note: 'Onggirat, daughter of a good house, 14', face: found(5, { people: 'n:onggirat', they: 'she', age: 14, wears: on('rank 2', 'bare', 'falcon'), bearing: { ...rest, pose: 'leaning-in' } }, (w) => w.style?.id === 'looped' && w.skin === 2 && !w.scars?.length) },
  { note: 'Jin, clerk of the border, 30', face: clerk(h('clerk', 9), h('cn', 0)) },
  { note: 'Tangut, sells horses, 35', face: found(h('seller', 13), { people: 'n:tangut', they: 'she', age: 35, wears: on('rank 2', 'horse bridle'), bearing: { ...rest, pose: 'nodding-fast', habit: 'sleeves-up' } }, (w) => w.skin === 3 && w.design.eye.lid === 1 && !!w.deel?.round && !w.squints && w.design.brow.arch < 5) },
  { note: 'Uyghur, trader, 38', face: found(h('trader', 2), { people: 'n:uyghur', they: 'he', age: 38, wears: on('rank 1'), bearing: { ...rest, habit: 'cup-in-hands' } }, (w) => w.cover?.kind === 'tall' && (w.beard?.thick ?? 0) > 2.5 && w.beard?.id !== 'no-lip' && !!w.deel?.figured && !w.squints && w.design.mouth.corner > 0, h('tn', 1)) },
];
/** The people of the camp in the first spring, each with a head of their own. The seeds go to whoever deals them, so that one name has one face everywhere. */
type Who = [name: string, they: 'he' | 'she', age: number, seed: number, words: string, bearing: Partial<Bearing>, people?: string];
const CAMP: Who[] = [
  ['mother', 'she', 47, 1676, 'rank 2,hat off', { habit: 'upright' }, 'onggirat'],
  ['Kadan', 'he', 24, 178, 'rank 1,hat off', { pose: 'amused', habit: 'feet-up' }],
  ['Yadir', 'he', 28, 4, 'rank 1,hat off', { pose: 'laughing', habit: 'good-seat' }],
  ['Olar', 'he', 34, 72, 'rank 0,hat off', { habit: 'set-back' }],
  ['Checheken', 'she', 6, 5, 'rank 0', { habit: 'square' }],
  ['Bolad', 'he', 36, 181, 'rank 2,bare', { pose: 'nodding-fast', habit: 'square' }],
  ['Dorbei', 'he', 52, 7235, 'smith,rank 1', { pose: 'amused', habit: 'sleeves-up' }, 'merkit'],
  ['Hugen', 'he', 57, 70, 'rank 1,hat off', { pose: 'leaning-in', habit: 'upright' }],
  ['Arslan', 'he', 45, 146, 'plates,rank 1,bare', { habit: 'square' }],
  ['Maral', 'she', 38, 246, 'rank 1', { pose: 'leaning-in' }],
  ['Chagan', 'he', 58, 152, 'rank 3', { habit: 'good-seat' }],
  ['Gurin', 'he', 55, 101, 'rank 2', {}],
  ['Esen', 'she', 63, 309, 'rank 0', { habit: 'sideways' }],
  ['Taki', 'he', 17, 45, 'rank 0,bare', { pose: 'looking-down' }],
  ['Sokatai', 'she', 49, 363, 'rank 1', { pose: 'laughing' }],
  ['Ilugai', 'he', 66, 172, 'rank 0', { pose: 'amused' }],
  ['Yusuf', 'he', 41, 30, 'rank 1', { pose: 'laughing', habit: 'good-seat' }, 'uyghur'],
  ['Ukuna', 'he', 61, 222, 'shaman', { habit: 'set-back' }],
  ['Jarchi', 'he', 44, 974, 'rank 1', { habit: 'sideways' }],
  ['Nekun', 'he', 50, 458, 'rank 2', {}],
  ['Borokchin', 'she', 33, 411, 'rank 0', { pose: 'jaw-set' }],
  ['Uruk', 'she', 29, 20, 'smith,rank 1', { pose: 'amused', habit: 'sleeves-up' }],
  ['Tumelun', 'she', 26, 429, 'rank 1', { pose: 'looking-at' }],
  ['Mulke', 'he', 22, 2087, 'plates,rank 1,bare', { habit: 'square' }],
  ['Degei', 'he', 19, 714, 'rank 0', {}],
  ['Guletu', 'he', 40, 17, 'rank 1', { pose: 'nodding-fast' }],
];
// Who could be this clerk: one of every head.
const clerk = (head: number, skip = 0): Face => found(head, { people: 'n:jin', they: 'he', age: 30, wears: on('office', 'rank 1'), bearing: { ...rest, habit: 'upright' } }, (w) => !w.beard && !w.scars?.length && !w.squints && w.design.mouth.corner > -0.6 && w.design.mouth.corner < 0.8, skip);
if (page === 'clerk') sheet(Array.from({ length: 14 }, (_, i) => ({ face: clerk(i, from), note: `${i}: ${clerk(i, from).seed}` })), 7);
if (page === 'camp') sheet(CAMP.slice(from, from + Number(ask.get('n') ?? 8)).map(([name, they, age, seed, words, bearing, people]) => ({ note: name === 'mother' ? 'Your mother, 47' : `${name}, ${age}`, look: bearing.pose === 'looking-at' ? 0.4 : null, face: face(seed, { they, age, people: `n:${people ?? 'mongol'}` as Face['people'], wears: on(...words.split(',')), bearing: { ...rest, ...bearing } }) })), Number(ask.get('cols') ?? 4));
// People at work: everybody in the camp who has a trade.
if (page === 'work') {
  const by = (name: string): Who => CAMP.find(([n]) => n === name)!, size = Number(ask.get('size') ?? 480), cast: [Craft, string][] = [['forge', 'Uruk'], ['charcoal', 'Ilugai'], ['beat', 'Sokatai'], ['roll', 'Borokchin'], ['feather', 'Taki'], ['string', 'Nekun'], ['wheels', 'Guletu'], ['milk', 'Degei'], ['idle', 'Jarchi']];
  const works = cast.filter(([d]) => !ask.has('only') || ask.get('only')!.split(',').includes(d)).map(([doing, name]) => { const [, they, age, seed, words, , people] = by(name); return working(face(seed, { they, age, people: `n:${people ?? 'mongol'}` as Face['people'], wears: on(...words.split(',')) }), { doing, size, way: ask.get('way') === '-1' ? -1 : 1, looks: doing === 'roll' || doing === 'idle' }); });
  const c = document.body.appendChild(document.createElement('canvas')), ratio = devicePixelRatio, g = c.getContext('2d')!, wrap = Number(ask.get('wrap') ?? 1700), rows: (typeof works)[] = [[]];
  for (const w of works) { if (rows.at(-1)!.reduce((a, q) => a + q.w, w.w) > wrap) rows.push([]); rows.at(-1)!.push(w); }
  const wide = Math.max(...rows.map((r) => r.reduce((a, q) => a + q.w, 0))), highs = rows.map((r) => Math.max(...r.map((q) => q.foot[1])) + 90 * (size / 480));
  c.width = wide * ratio; c.height = highs.reduce((a, b) => a + b, 0) * ratio; c.style.width = `${wide}px`; g.scale(ratio, ratio); g.fillStyle = palette.alder; g.fillRect(0, 0, wide, c.height);
  let y = 0; rows.forEach((r, i) => { let x = 0; for (const w of r) { g.save(); g.translate(x, y + highs[i]! - 90 * (size / 480) - w.foot[1]); for (const f of w.felt) felt(g, f.outline, f.colour); draw(g, w.stitches); g.restore(); x += w.w; } y += highs[i]!; });
  document.title = works.map((w) => w.stitches.length).join(' ');
}
// Small boxes beside a line of text, as Screens shows them. Above each row the same people as a portrait in the same box.
if (page === 'small') {
  const hs = (ask.get('hs') ?? '60,76,90').split(',').map(Number), n = Number(ask.get('n') ?? 13), gap = 14, c = document.body.appendChild(document.createElement('canvas')), ratio = devicePixelRatio, g = c.getContext('2d')!;
  const who = CAMP.slice(from, from + n).map(([, they, age, seed, words, bearing, people]) => face(seed, { they, age, people: `n:${people ?? 'mongol'}` as Face['people'], wears: on(...words.split(',')), bearing: { ...rest, ...bearing } }));
  const wide = n * (Math.max(...hs) * 0.84 + gap), high = hs.reduce((a, h) => a + 2 * (h + gap), 0);
  c.width = wide * ratio; c.height = high * ratio; c.style.width = `${wide}px`; g.scale(ratio, ratio); g.fillStyle = palette.oak; g.fillRect(0, 0, wide, high);
  let y = 4; for (const h of hs) for (const old of [true, false]) { const w = Math.round(h * 0.84); who.forEach((f, i) => { const q = old ? portrait(f, { w, h, venue: 'hall', look: null, loose: true }) : small(f, { w, h }); g.save(); g.translate(i * (w + gap) + 4, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = palette.alder; if (!old) g.fillRect(0, 0, w, h); for (const k of q.felt) felt(g, k.outline, k.colour); draw(g, q.stitches); g.restore(); }); y += h + gap; }
  document.title = `${who.length}`;
}
// Riders: two near, or a row of them from far away.
if (page === 'riders') {
  const who = [found(7, { people: 'n:naiman', they: 'she', age: 27, wears: on('rank 1'), bearing: { ...rest, pose: 'amused' } }, (w) => w.skin === 3 && w.cover?.kind === 'cap' && !w.scars?.length), found(0, { people: 'n:tatar', they: 'he', age: 33, wears: on('rank 1') }, (w) => w.skin === 2 && w.cover?.kind === 'brim')];
  const works = (ask.get('hs') ?? '560').split(',').map(Number).flatMap((h) => who.flatMap((face, i) => (ask.get('gait') ?? 'standing,gallop').split(',').filter((_, k) => h < 300 || k === i).map((gait) => rider(face, { h, gait: gait as 'standing' | 'gallop' }))));
  const c = document.body.appendChild(document.createElement('canvas')), ratio = devicePixelRatio, g = c.getContext('2d')!, wide = works.reduce((a, w) => a + w.w + 12, 0), high = Math.max(...works.map((w) => w.h));
  c.width = wide * ratio; c.height = high * ratio; c.style.width = `${wide}px`; g.scale(ratio, ratio); g.fillStyle = palette.oak; g.fillRect(0, 0, wide, high);
  for (const w of works) { g.save(); g.translate(0, high - w.h); for (const f of w.felt) felt(g, f.outline, f.colour); draw(g, w.stitches); g.restore(); g.translate(w.w + 12, 0); }
  document.title = works.map((w) => w.stitches.length).join(' ');
}
// A second person of each people that has only one on the sheet of eight, as unlike the first as can be. With `try` seven heads for one of them.
const SECOND: [string, number, Partial<Face>][] = [
  ['Jin, soldier at the ditch, 26', 11, { people: 'n:jin', they: 'he', age: 26, wears: on('plates', 'bare'), bearing: { ...rest, pose: 'laughing' } }],
  ['Uyghur, sells melons, 68', 9, { people: 'n:uyghur', they: 'she', age: 68, wears: on('rank 1'), bearing: { ...rest, pose: 'amused' } }],
  ['Tangut, 12', 5, { people: 'n:tangut', they: 'he', age: 12, wears: on('rank 0'), bearing: { ...rest, pose: 'looking-down' } }],
  ['Mongol, rides with Targutai, 39', 4, { people: 'n:mongol', they: 'he', age: 39, wears: on('rank 1'), bearing: { ...rest, pose: 'jaw-set' } }],
];
if (page === 'second') sheet(ask.has('try') ? Array.from({ length: 14 }, (_, i) => { const [, , who] = SECOND[Number(ask.get('try'))]!; return { face: face(from + i, who), note: `${from + i}`, venue: 'hall' as const }; }) : SECOND.map(([note, seed, who]) => ({ note, face: face(seed, who), venue: 'hall' as const })), ask.has('try') ? 7 : 4);
if (page === 'eight') sheet(EIGHT().map((c) => ({ ...c, ...(ask.get('hats') === 'off' && { face: { ...c.face, wears: on('hat off', 'rank 0') } }), venue: 'hall' as const, look: c.face.bearing.pose === 'looking-at' ? 0.6 : null })), 4);
// The peoples of the first map, seven of each.
const STEPPE = ['n:mongol', 'n:kerait', 'n:merkit', 'n:naiman', 'n:tatar', 'n:onggirat', 'n:jin', 'n:tangut', 'n:uyghur'] as const, words = (ask.get('wears') ?? '').split(',').filter(Boolean).map((what) => ({ what, from: null }));
if (page === 'steppe') sheet((ask.get('of') ?? '').split(',').filter(Boolean).concat(ask.has('of') ? [] : STEPPE.map((p) => p.slice(2))).flatMap((n, k) => Array.from({ length: 7 }, (_, i) => ({ face: face(from + i * 3 + k * 5, { people: `n:${n}` as Face['people'], wears: words, bearing: { ...rest, habit: HABITS[(i * 3) % 4]! } }), venue: ask.has('road') ? 'road' as const : 'hall' as const }))), 7);
if (page === 'folk') sheet(Array.from({ length: 24 }, (_, i) => ({ face: face(from + i) })), 8);
if (page === 'heads') sheet(Array.from({ length: 14 }, (_, i) => ({ face: face(from + i, { age: 30, they: ask.get('they') === 'she' ? 'she' : 'he' }) })), 7);
// Every head in the skins one asks for. Nobody may look like a mockery of anybody.
if (page === 'skins') {
  const want = (ask.get('skin') ?? '0,4,6').split(',').map(Number), age = Number(ask.get('age') ?? 34), they = ask.get('they') === 'she' ? 'she' : 'he';
  sheet(want.flatMap((k) => Array.from({ length: 14 }, (_, i) => { let seed = i; while (someone(face(seed, { age, they })).skin !== k) seed += 14; return { face: face(seed, { age, they }) }; }).filter((_, i) => !ask.has('only') || ask.get('only')!.split(',').includes(`${i + 1}`))), ask.has('only') ? 6 : 14, ask.has('only') ? 230 : 128);
}
if (page === 'ages') sheet([0, 1, 2].flatMap((k) => [8, 14, 22, 35, 47, 60, 78].map((age) => ({ face: face(from + k, { age }) }))), 7);
// One thing on every head: `page=wear&what=mourning thread`.
if (page === 'wear') sheet(Array.from({ length: 14 }, (_, i) => ({ face: face(from + i, { wears: [{ what: ask.get('what') ?? 'cloak', from: 'p:you' }], they: ask.get('they') === 'he' ? 'he' : 'she' }), venue: ask.has('road') ? 'road' as const : 'hall' as const })), 7);
if (page === 'wears') sheet(['cloak', 'keys', 'mourning thread', 'tally cord', 'shrine key', 'horse bridle', 'scale coat', 'scar', 'lamp', 'lamp'].map((what, i) => ({ face: face(from + i, { wears: [{ what, from: 'p:you' }] }) })), 5);
// Everything one can have on one's head, seen from the front and from the side: felt on the road, cloths in the hall.
if (page === 'covers') sheet([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [null, i % 2 ? 0.17 : 0.5].map((look) => ({ face: face(from + i * 5, { they: i % 3 ? 'she' : 'he', people: i < 4 ? 'n:river' : PEOPLES[i % 6]!, wears: i < 4 ? [] : [{ what: 'headcloth', from: null }], bearing: { ...rest, ...(look && { pose: 'looking-at', at: 'p:x' }) } }), look, venue: i < 4 ? 'road' as const : 'hall' as const }))), 8);
if (page === 'poses') sheet(POSES.map((pose) => ({ face: face(from + 6, { bearing: { ...rest, pose } }), look: pose === 'looking-at' ? 0.7 : null, venue: 'table' as const })), 8);
if (page === 'habits') sheet([from, from + 1].flatMap((s) => HABITS.map((habit, i) => ({ face: face(s, { bearing: { ...rest, habit } }), venue: i > 3 ? 'table' as const : 'hall' as const }))), 8);
if (page === 'close') sheet([0, 1, 2].map((i) => ({ face: face(from + i * Number(ask.get('step') ?? 1), { bearing: { ...rest, habit: ask.has('hall') ? 'square' : 'sleeves-up' } }), venue: ask.has('hall') ? 'hall' as const : 'table' as const })), 3, 420, 440);
if (page === 'hands') {
  // Every gesture there is: the seed is tried until it deals the one we want.
  const fns = (ask.get('fn') ?? 'F,S,E,R,I,T,P,L').split(',');
  sheet(fns.flatMap((f) => gestures(f).map((way, n) => {
    const bearing: Bearing = { ...rest, hands: `gesture.${f}`, at: null };
    let seed = from + n * 5 + fns.indexOf(f);
    for (let i = 0; i < 400 && hands({ ...bearing, pose: 'leaning-in' }, seed).things !== way.things; i++) seed += 14;
    return { face: face(seed, { bearing: { ...bearing, pose: 'leaning-in' } }), note: `${f}${n}` };
  })), Number(ask.get('cols') ?? 8));
}
// Three look at a fourth, the others at the player.
if (page === 'table') {
  const at = Number(ask.get('at') ?? 4), who = (ask.get('who') ?? '0,2,6').split(',').map(Number);
  sheet(row((i) => (who.includes(i) ? { look: (at - i) / 6, bearing: { ...rest, pose: 'looking-at', at: 'p:x' } } : { look: null, bearing: rest })), 7);
}
// The seven of docs/taste/look-test.md, for the picture that strangers judge.
if (page === 'cast') {
  const at5: Partial<Bearing> = { pose: 'looking-at', at: 'p:5' };
  const seat = (seed: number, they: Face['they'], age: number, people: Face['people'], bearing: Partial<Bearing>, look: number | null = null, wears: Face['wears'] = []): Cell => ({ face: face(seed, { they, age, people, wears: [...wears, { what: 'cuff 0', from: 'p:you' }], bearing: { ...rest, ...bearing } }), look });
  sheet([
    seat(158, 'she', 59, 'n:twice-housed', at5, 4 / 6), seat(155, 'he', 30, 'n:twice-housed', at5, 3 / 6, [{ what: 'keys', from: 'p:you' }]), seat(39655, 'she', 40, 'n:river', at5, 2 / 6),
    seat(180, 'he', 74, 'n:river', at5, 1 / 6), seat(182, 'he', 22, 'n:salt', {}), seat(3796, 'he', 50, 'n:salt', at5, -1 / 6), seat(19, 'she', 25, 'n:salt', { pose: 'looking-at-door' }, null, [{ what: 'cloak', from: 'p:4' }]),
  ], 7);
}
// Nobody has met them: the eight builds Screens deals to a crowd, alone and in rows.
if (page === 'crowd') {
  const one = (n: number): Cell => { const i = n % 8; return { face: face(101 + i * 17, { age: 18 + ((i * 13) % 45), they: i % 3 === 2 ? 'she' : 'he', people: 'n:walkers', bearing: { ...rest, pose: i % 5 === 3 ? 'looking-down' : 'still' } }), venue: ask.get('venue') === 'road' ? 'road' : 'hall', dark: n % 9 === 4 ? 'eyes' : true }; };
  if (!ask.has('rows')) sheet(Array.from({ length: 8 }, (_, i) => one(i)), 8, 170);
  const c = document.body.appendChild(document.createElement('canvas')), ratio = devicePixelRatio, g = c.getContext('2d')!, w = 90, h = 129;
  c.width = 1360 * ratio; c.height = 340 * ratio; c.style.width = '1360px'; g.scale(ratio, ratio);
  const t0 = performance.now();
  for (let r = 3; r >= 0; r--) for (let k = 0; k < 13; k++) {
    const x = one(r * 5 + k * 3), work = portrait(x.face, { w, h, venue: x.venue!, look: null, dark: r === 0 && k % 6 === 2 ? 'eyes' : true });
    g.save(); g.translate(30 + k * 98 + (r % 2) * 46, 200 - r * 52); for (const f of work.felt) felt(g, f.outline, f.colour); draw(g, work.stitches); g.restore();
  }
  document.title = `52 figures, ${Math.round((performance.now() - t0) / 52)} ms each`;
}
// For strangers. `to`: whom each of the seven looks at, 1 to 7, 0 for the player.
if (page === 'seats') {
  const to = (ask.get('to') ?? '0,0,0,0,0,0,0').split(',').map(Number), cast = (ask.get('cast') ?? '0,1,2,3,4,5,6').split(',').map(Number);
  sheet(to.map((t, i) => ({ face: known(cast[i]!, t ? { pose: 'looking-at', at: `p:${t}` } : {}), look: t ? (t - 1 - i) / 6 : null, note: `${i + 1}` })), 7);
}
// Twelve people and their names, and the same people again in another pose, dressed for the evening, in another order.
if (page === 'names') sheet(Array.from({ length: 12 }, (_, i) => ({ face: known(i), note: NAMES[i]! })), 6);
if (page === 'again') {
  const r = chance('again', from), order = Array.from({ length: 12 }, (_, i) => i).map((i) => [r(), i] as const).sort((a, b) => a[0] - b[0]).map(([, i]) => i), poses = ['amused', 'looking-at', 'jaw-set', 'leaning-in', 'looking-down', 'laughing'] as const;
  console.log(`answers: ${order.map((i, n) => `${n + 1} ${NAMES[i]}`).join(', ')}`);
  sheet(order.map((i, n) => ({ face: { ...known(i, { pose: poses[n % 6]! }), ...(ask.has('covered') && { wears: [{ what: 'headcloth', from: null }] }) }, venue: 'table' as const, look: poses[n % 6] === 'looking-at' ? (n % 4 < 2 ? 0.5 : -0.5) : null, note: `${n + 1}` })), 6);
}
if (page === 'stool') { const c = document.body.appendChild(document.createElement('canvas')), o = openFace(c); c.style.cssText = `width:${size}px;height:${(size * 248) / 170}px`; o.show(null, { w: size, h: (size * 248) / 170, venue: 'hall', look: null, still: true }); o.finish(); }
if (page === 'live') Array.from({ length: 7 }, (_, i) => {
  const c = document.body.appendChild(document.createElement('canvas')), open = openFace(c);
  c.style.cssText = `width:${size}px;height:${(size * 248) / 170}px`;
  const show = (pose: Bearing['pose']): void => open.show(face(from + i, { bearing: { ...rest, pose } }), { w: size, h: (size * 248) / 170, venue: 'hall', look: null, still: false, quiet: ask.has('quiet'), done: () => { c.dataset.ready = `${Math.round(performance.now())}`; } });
  show('still');
  c.onclick = () => show(POSES[Math.floor(performance.now()) % 9]!);
});
document.documentElement.dataset.done = '1';
