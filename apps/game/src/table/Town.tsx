/** *Your town*: who you are, what you rule, what happened, and who is stronger than you. It opens before the first night, and from the foot of the page at any time after. */
import { useEffect, useRef, useState } from 'react';
import { drawCloth, draw, motif, palette, place, rows, sew, shade, stem, type Placement, type Point, type Roles, type Stitch } from '@holds/cloth';
import { harket, ulpet } from '@holds/contracts/canned/parts/eel-weir';
import { noteError } from '../game/clicks.ts';
import { closeLeaf, useDesk, useView } from '../game/store.ts';
import { plain } from '../plainly.ts';
import { face, typeset } from '../say.ts';
import { useFineness } from '../style/grow.ts';
import { CLOSE, TOWN } from '../words.ts';
import { Portrait } from './Face.tsx';

export function TownPage({ first }: { first: boolean }) {
  const v = useView(), b = plain(v).brief;
  if (!b) return null;
  return (
    <div className="room town">
      <TownPicture />
      <section className="brief" aria-labelledby="town">
        <h1 id="town" tabIndex={-1}>{b.title.text}</h1>
        {b.parts.map((p, i) => (
          <div key={p.head.text}>
            <h2>{p.head.text}</h2>
            {p.says.map((l) => <p key={l.text}>{typeset(l.text)}</p>)}
            {i === 0 && <ul className="figures">{b.figures.map((f) => <li key={f.of.text}><b>{f.n.toLocaleString('en-GB')}</b> <span>{f.of.text}</span></li>)}</ul>}
          </div>
        ))}
        <button type="button" className="commit" autoFocus={!first} onClick={closeLeaf}>{first ? TOWN.begin : CLOSE}</button>
      </section>
    </div>
  );
}

/** The picture is drawn on a sheet of this size, and the page shows it at whatever height it has. Taste's drawing. */
const WIDE = 890, HIGH = 1071;
const LABELS: readonly (readonly [x: number, y: number, name: string, what: string, wide: number])[] = TOWN.labels;
function TownPicture() {
  const v = useView(), box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [by, setBy] = useState(0.67), fine = useFineness(), words = useDesk().settings.plain;
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const fit = () => setBy(el.clientHeight / HIGH);
    fit();
    const o = new ResizeObserver(fit);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { if (canvas.current && !words) try { townOn(canvas.current, by); } catch (e) { noteError(e, true); } }, [by, fine, words]);
  const head = { w: 138, h: 145 };
  return (
    <div className="picture" ref={box} style={{ width: WIDE * by }}>
      {!words && <canvas ref={canvas} aria-hidden="true" />}<i className="dim" aria-hidden="true" />
      {!words && ([['p:ulpet', 18, 782], ['p:harket', 330, 782]] as const).map(([p, x, y]) => <span key={p} className="head" style={{ left: x * by, top: y * by }}><Portrait face={face(v, p) ?? TOWN_FACES[p] ?? null} w={Math.round(head.w * by)} h={Math.round(head.h * by)} venue="hall" look={0.3} loose quiet /></span>)}
      <ul>{LABELS.map(([x, y, name, what, wide]) => <li key={name} style={{ left: x * by, top: y * by, width: Math.max(wide * by, 84) }}><b>{name}</b>{what && <span>{what}</span>}</li>)}</ul>
    </div>
  );
}
/** Before the first knock nobody has been met, and the two families are known all the same. */
const TOWN_FACES: Record<string, typeof ulpet> = { 'p:ulpet': ulpet, 'p:harket': harket };

const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function townOn(c: HTMLCanvasElement, k: number): void {
  drawCloth(c, { w: WIDE * k, h: HIGH * k }, 'ox-red');
  const g = c.getContext('2d')!, q = c.width / WIDE, h = dice(77);
  g.setTransform(q, 0, 0, q, 0, 0);
  const put = (id: string, foot: Point, size: number, roles: Roles, key: string, more: Partial<Placement> = {}): Stitch[] => {
    const m = motif(id), at = m.anchors['foot'] as Point, [fx, fy] = place({ x: 0, y: 0, size, ...more })(at);
    return sew(m, { x: foot[0] - fx, y: foot[1] - fy, size, ...more }, roles, key);
  };
  // The river from the upper right down past the town to the sea.
  const way = (by: number): Point[] => Array.from({ length: 52 }, (_, i): Point => { const t = i / 51; return [700 - 92 * Math.sin(t * 3.1 + 0.25) + 40 * (1 - t) + by + 9 * Math.sin(t * 13), -24 + t * 1130]; });
  for (let i = -2; i <= 2; i++) draw(g, stem(way(i * 10), 11, shade(i % 2 ? palette.sky : palette.woad, i % 2 ? -50 : 0), `river ${i}`));
  const field = (x: number, y: number, w: number, d: number, dye: string, key: string): void => draw(g, rows([[x, y], [x + w, y + 6], [x + w - 12, y + d + 6], [x - 14, y + d]], Math.atan2(6, w) * 57.3, shade(dye, -30), key, 'field', 1.3, 1));
  field(52, 590, 190, 46, palette.leaf, 'f1'); field(40, 648, 190, 44, palette.willow, 'f2'); field(28, 704, 186, 42, palette.leaf, 'f3');
  const road = (pts: Point[], key: string): void => draw(g, stem(pts, 5, shade(palette.clay, -40), key));
  road([[356, 336], [372, 290], [360, 250], [404, 200], [450, 168]], 'road'); road([[146, 486], [90, 470], [40, 420], [66, 350], [92, 306]], 'road2');
  const roof: Roles = { 'cloth-a': palette.rose, 'cloth-b': palette.bone }, all: { y: number; s: () => Stitch[] }[] = [];
  const add = (y: number, id: string, foot: Point, size: number, roles: Roles, key: string, yarn: number): void => { all.push({ y, s: () => put(id, foot, size, roles, key, { yarn }) }); };
  const town = (key: string, at: Point, dye: string, homes: [number, number, string][], size: number): void => homes.forEach(([dx, dy, m], i) => add(at[1] + dy, `map.${m}`, [at[0] + dx, at[1] + dy], size, { 'cloth-a': dye, 'cloth-b': palette.bone }, `${key} ${i}`, size / 62));
  town('oxwait', [500, 130], palette.mallow, [[-50, -12, 'gable'], [-12, -18, 'longhouse'], [28, -14, 'house'], [-34, 8, 'house'], [6, 8, 'gable'], [46, 8, 'house']], 40);
  add(100, 'map.standard', [510, 96], 62, { owner: palette.mallow }, 'far standard', 0.7);
  ([[56, 236, 78], [118, 222, 92], [176, 240, 72]] as const).forEach(([x, y, z], i) => add(y - 60, 'map.hill', [x, y], z, {}, `hill ${i}`, 0.8));
  town('brenska', [112, 284], palette.shell, [[-30, 0, 'hut'], [4, -10, 'house'], [36, 2, 'hut']], 36);
  town('tave', [784, 420], palette.clay, [[-34, 4, 'tent'], [6, -10, 'tent'], [42, 6, 'tent'], [4, 22, 'wagon']], 44);
  town('larkacre', [486, 948], palette.willow, [[-34, 0, 'house'], [2, -12, 'gable'], [38, 2, 'house'], [4, 14, 'house']], 36);
  town('ashmouth', [800, 972], palette.verdigris, [[-24, 0, 'house'], [14, -8, 'longhouse']], 36);
  add(990, 'map.boat', [744, 1000], 46, { ...roof, owner: palette.bone }, 'sea boat', 0.7);
  const ring: Point[] = [[470, 372], [408, 352], [344, 346], [280, 352], [220, 368], [486, 424], [428, 410], [216, 418], [490, 476], [446, 470], [216, 470], [470, 528], [416, 536], [358, 544], [296, 540], [238, 526], [400, 484], [264, 480], [272, 412]];
  ring.map(([x, y], i) => ({ x: x + (h() - 0.5) * 12, y: y + (h() - 0.5) * 8, m: ['house', 'gable', 'house', 'longhouse', 'hut'][i % 5]! })).forEach(({ x, y, m }, i) => all.push({ y, s: () => put(`map.${m}`, [x, y], 58 + h() * 8, roof, `h ${i}`, { mirrored: h() < 0.5, yarn: 0.85 }) }));
  add(470, 'map.hall', [338, 470], 118, { owner: palette.saffron, 'cloth-a': palette.saffron, 'cloth-b': palette.bone }, 'hall', 1);
  add(380, 'map.standard', [338, 392], 92, { owner: palette.saffron }, 'mine', 0.95);
  add(505, 'map.gatehouse', [158, 500], 92, roof, 'gate', 0.95);
  ([[560, 466], [586, 540], [540, 570]] as Point[]).forEach((at, i) => add(at[1], 'map.boat', at, 58, { ...roof, owner: palette.bone }, `boat ${i}`, 0.9));
  add(682, 'map.granary', [306, 682], 88, roof, 'granary', 0.95);
  [360, 386, 412].forEach((x, i) => add(683 + (i % 2), 'thing.sack', [x, 683 + (i % 2) * 6], 32, { 'cloth-a': palette.bone }, `sack ${i}`, 0.7));
  const trees: Point[] = [[250, 110], [30, 90], [180, 60], [250, 250], [600, 330], [846, 250], [790, 180], [840, 640], [760, 720], [560, 660], [846, 830], [34, 980], [250, 1010], [620, 190], [330, 180], [180, 1030], [800, 560]];
  trees.forEach((at, i) => all.push({ y: at[1], s: () => put(i % 3 ? 'map.tree' : 'map.fir', at, 44 + h() * 14, {}, `t ${i}`, { yarn: 0.8 }) }));
  for (const t of all.sort((a, b) => a.y - b.y)) draw(g, t.s());
}
