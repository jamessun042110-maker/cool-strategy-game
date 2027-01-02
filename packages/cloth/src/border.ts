/**
 * A border moves. The old seam is pulled out stitch by stitch and leaves its holes, the dye of whoever won the land is sewn across it from their side, and the new
 * seam runs round it behind its needle. Nothing else on the map moves.
 */
import { about, hand } from './chance.ts';
import { cord, draw, punch, type Canvas2D } from './draw.ts';
import { stand } from './items.ts';
import { motif } from './motifs.ts';
import { far, type Point } from './path.ts';
import { inOrder, moved, seam, wall, type Part, type Scene, type Sign } from './realm.ts';
import type { Roles, Stitch } from './sew.ts';
import { surface } from './weave.ts';

export type Sheet = ReturnType<typeof surface>;
/** One state of the map: what it shows, the cloth without any border on it, and the whole picture. */
export interface Drawn { scene: Scene; signs: Sign[]; base: Sheet; whole: Sheet }
/** Seconds: the old seam goes, the dye comes, the new seam runs. */
const OUT = [0, 1.15], DYE = [0.75, 2.2], IN = [1.75, 3.3], FADE = 0.45;
export const LASTS = 3.5;
/** A piece of ground as large as a few stitches, and when it is laid: from 0 to 1. */
interface Block { at: Point; long: number; when: number }
const LONG = 22, HIGH = 4.2;

const share = (t: number, [from, to]: readonly number[]): number => Math.min(1, Math.max(0, (t - from!) / (to! - from!)));
/** Starts and ends gently. */
const ease = (t: number): number => t * t * (3 - 2 * t);

/** The pieces of a closed line that are not there in the other scene. Fewer than four stitches are not worth a needle. */
function pieces(line: readonly Stitch[], other: (t: Stitch) => boolean): { stay: Stitch[]; go: Stitch[][] } {
  const first = line.findIndex((t) => !other(t));
  if (first < 0) return { stay: [], go: line.length ? [[...line]] : [] };
  const stay: Stitch[] = [], go: Stitch[][] = [];
  let run: Stitch[] = [];
  const shut = (): void => { if (run.length > 3) go.push(run); else stay.push(...run); run = []; };
  for (const t of [...line.slice(first), ...line.slice(0, first)]) if (other(t)) run.push(t); else { shut(); stay.push(t); }
  shut();
  return { stay, go };
}

/** Whatever has another ruler now, or is held in another way, on the piece of the page that is seen: one point for every few px, and whose each is. */
export function turned(a: Scene, b: Scene): { at: Point; whose: string | null }[] {
  const { grid, view: { size } } = b, changed = b.lands.map((l, i) => l.held.whose !== a.lands[i]!.held.whose || (l.held.kind ?? 'own') !== (a.lands[i]!.held.kind ?? 'own')), all: { at: Point; whose: string | null }[] = [];
  for (let j = 0; j < grid.h; j += 3) for (let i = 0; i < grid.w; i += 3) {
    const l = b.label[j * grid.w + i]!, at: Point = [grid.left + i * grid.cell, grid.top + j * grid.cell];
    if (l >= 0 && changed[l] && at[0] >= 0 && at[1] >= 0 && at[0] <= size.w && at[1] <= size.h) all.push({ at, whose: b.lands[l]!.held.whose });
  }
  return all;
}

/** Gives back what paints the map as it is so many seconds after the border began to move. Ask it for later and later moments only. */
export function crossing(was: Drawn, now: Drawn, part: Part, ground: ReturnType<typeof turned>, ratio: number): (g: Canvas2D, seconds: number) => void {
  const a = was.scene, b = now.scene, { you, rulers } = b.view, w = was.base.width, h = was.base.height;
  const blank = (): [Sheet, Canvas2D] => { const c = surface(w, h), g = c.getContext('2d') as Canvas2D; g.setTransform(ratio, 0, 0, ratio, 0, 0); return [c, g]; };
  const lay = (g: Canvas2D, from: Sheet): void => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(from, 0, 0); g.restore(); };
  const [earth, e] = blank(), [calm, c] = blank(), [fresh, f] = blank(), [gone, o] = blank();
  lay(e, was.base);

  const out: Stitch[][] = [], into: { run: Stitch[]; done: number }[] = [];
  for (const r of rulers) if (r.wall) draw(c, wall(b, r.id, r.wall));
  for (const { id } of inOrder([...rulers, ...a.view.rulers.filter((r) => !rulers.some((q) => q.id === r.id))], you)) {
    if (a.of.get(id) === b.of.get(id)) { for (const line of seam(b, id)) draw(c, line); continue; }
    for (const line of seam(a, id)) { const p = pieces(line, (t) => moved(a, b, id, t)); draw(c, p.stay); out.push(...p.go); }
    for (const line of seam(b, id)) for (const run of pieces(line, (t) => moved(b, a, id, t)).go) into.push({ run, done: 0 });
  }
  // A name that stays lies under the needle, one that goes lies above it until the end.
  const stays = new Set(now.signs.map((s) => s.key));
  for (const s of was.signs) s.paint(stays.has(s.key) ? c : o);

  // Whoever won the most ground sews. From their side the dye goes over the land, block by block like the stitches of a field.
  const cells = ground.map((p) => p.at), winners = new Map<string | null, number>();
  for (const { whose } of ground) winners.set(whose, (winners.get(whose) ?? 0) + 1);
  const winner = [...winners].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null, middle = (ps: readonly Point[]): Point => [ps.reduce((s, p) => s + p[0], 0) / (ps.length || 1), ps.reduce((s, p) => s + p[1], 0) / (ps.length || 1)];
  const goal = middle(cells), before = a.lands.filter((l) => l.held.whose === winner), from = winner && before.length ? before.reduce((p, q) => (far(q.at, goal) < far(p.at, goal) ? q : p)).at : ([goal[0], part.bottom] as Point), way = Math.atan2(goal[1] - from[1], goal[0] - from[0]);
  const along = (p: Point): number => p[0] * Math.cos(way) + p[1] * Math.sin(way), reach = cells.map(along), near = Math.min(...reach) - 20, last = Math.max(...reach) + 20;
  const luck = hand('dye'), lean = (-24 * Math.PI) / 180, [cos, sin] = [Math.cos(lean), Math.sin(lean)], wide = Math.hypot(part.right - part.left, part.bottom - part.top) / 2 + LONG, mid: Point = [(part.left + part.right) / 2, (part.top + part.bottom) / 2];
  // The cloth right under the new seam is only laid when the needle comes there, or a dark ditch would run ahead of it.
  const trail = into.flatMap(({ run }) => run.filter((_, i) => i % 3 === 0).map((t, i): [number, number, number] => [t.x1, t.y1, (i * 3) / run.length]));
  const field: Block[] = [], under: Block[] = [];
  for (let v = -wide, odd = false; v < wide; v += HIGH, odd = !odd) for (let u = -wide + (odd ? LONG / 2 : 0); u < wide; u += LONG) {
    const at: Point = [mid[0] + u * cos - v * sin, mid[1] + u * sin + v * cos];
    if (at[0] < part.left - LONG || at[0] > part.right + LONG || at[1] < part.top - LONG || at[1] > part.bottom + LONG) continue;
    const pieces = [-1, 0, 1].map((q): Point => [at[0] + (q * LONG * cos) / 3, at[1] + (q * LONG * sin) / 3]), met = pieces.map((p) => trail.reduce((best, t) => { const d = Math.hypot(t[0] - p[0], t[1] - p[1]); return d < best[0] ? [d, t[2]] as const : best; }, [15, -1] as readonly [number, number])[1]), when = Math.min(1, Math.max(0, (along(at) + about(luck, 26) - near) / (last - near)));
    if (met.every((m) => m < 0)) field.push({ at, long: LONG, when }); else pieces.forEach((p, i) => void (met[i]! < 0 ? field : under).push({ at: p, long: LONG / 3, when: met[i]! < 0 ? when : met[i]! }));
  }
  for (const list of [field, under]) list.sort((p, q) => p.when - q.when);
  /** Lays the new ground, in the pieces of this list whose time has come. */
  const dyed = new Map<Block[], number>(), dye = (list: Block[], much: number): void => {
    const from = dyed.get(list) ?? 0;
    let to = from;
    while (to < list.length && list[to]!.when <= much) to++;
    if (to === from) return;
    dyed.set(list, to);
    e.save();
    e.beginPath();
    for (const { at, long } of list.slice(from, to)) for (const [i, [u, v]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
      const x = (u * long) / 2 + u, y = v * (HIGH / 2 + 0.7), p = [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos] as const;
      if (i === 0) { e.closePath(); e.moveTo(...p); } else e.lineTo(...p);
    }
    e.closePath();
    e.clip();
    lay(e, now.base);
    e.restore();
  };

  const best = into.reduce<typeof into[number] | null>((p, q) => (!p || q.run.length * (q.run[0]!.w) > p.run.length * p.run[0]!.w ? q : p), null), needle = motif('map.needle');
  const left = out.map(() => 0);
  return (g, seconds) => {
    const pulled = share(seconds, OUT) ** 1.4, done = ease(share(seconds, IN));
    for (const [i, run] of out.entries()) {
      const to = Math.round(run.length * pulled);
      if (to > left[i]!) punch(e, run.slice(left[i], to).map((t): Point => [t.x1, t.y1]), a.dye);
      left[i] = to;
    }
    if (seconds > DYE[0]!) dye(field, share(seconds, DYE));
    if (done > 0) dye(under, done + 0.02);
    lay(g, earth);
    lay(g, calm);
    for (const [i, run] of out.entries()) {
      draw(g, run, left[i]);
      const t = run[left[i]!];
      // The loose end hangs over the cloth for as long as there is something to pull.
      if (t && left[i]! > 0 && t.w > 3.5) { const q = Math.min(1, left[i]! / 14), s = 30 * q, sway = Math.sin(seconds * 9 + i) * 5; cord(g, [[t.x1, t.y1], [t.x1 + s * 0.35, t.y1 - s * 0.7 + sway * 0.3], [t.x1 + s * 0.8, t.y1 - s * 0.75 + sway], [t.x1 + s * 1.2, t.y1 - s * 0.3 + sway]], t.w * 0.55, t.thread); }
    }
    for (const r of into) { const to = Math.round(r.run.length * done); if (to > r.done) { draw(f, r.run, r.done, to); r.done = to; } }
    lay(g, fresh);
    lay(g, gone);
    const tip = best && best.done > 0 && best.done < best.run.length ? best.run[best.done]! : null;
    if (tip) draw(g, stand(needle, [tip.x2, tip.y2], 44, { saffron: tip.thread } as Roles, 'needle', { yarn: 0.85 }));
    // At the end the finished picture comes through softly: the new names, and every stitch where it will lie from now on.
    const much = share(seconds, [LASTS - FADE, LASTS]);
    if (much > 0) { g.globalAlpha = much; lay(g, now.whole); g.globalAlpha = 1; }
  };
}
