/** Finds room for birch tags beside what they speak of, and for the words beside the pegs of the strip. The same input always gives the same places. */
export interface Box { x: number; y: number; w: number; h: number }
interface At { x: number; y: number }
const over = (a: Box, b: Box, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const covers = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const holds = (b: Box, p: At, gap = 0) => p.x > b.x - gap && p.x < b.x + b.w + gap && p.y > b.y - gap && p.y < b.y + b.h + gap;
/** Where the thread leaves the tag: the nearest point of its edge. */
export const knot = (b: Box, to: At): At => ({ x: Math.max(b.x, Math.min(b.x + b.w, to.x)), y: Math.max(b.y, Math.min(b.y + b.h, to.y)) });

/** Whether a thread runs through a box in which it does not begin or end. */
function through(a: At, b: At, t: Box): boolean {
  if (holds(t, a) || holds(t, b)) return false;
  for (let k = 1; k < 12; k++) if (holds(t, { x: a.x + ((b.x - a.x) * k) / 12, y: a.y + ((b.y - a.y) * k) / 12 })) return true;
  return false;
}
const side = (a: At, b: At, c: At) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const meet = (a: At, b: At, c: At, d: At) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);

/**
 * `taken` is what a tag must not cover: places, names, rivers. If there is no bare cloth nearby the tag lies further off and its thread is
 * longer. Threads do not cross, and none runs under another tag. `lines` are roads and rivers in short pieces: a thread may cross them, a tag
 * does better to leave them free.
 */
export function layOut(anchors: readonly At[], sizes: readonly { w: number; h: number }[], within: Box, taken: readonly Box[], lines: readonly Box[] = []): Box[] {
  interface Try { box: Box; from: At; cost: number }
  const tries = anchors.map((a, i): Try[] => {
    const { w, h } = sizes[i]!, out: Try[] = [], seen = new Set<string>();
    for (let ring = 0; ring < 10; ring++) for (let k = 0; k < 16; k++) {
      const turn = (k / 16) * Math.PI * 2, far = 44 + ring * 36;
      const x = Math.round(Math.max(within.x, Math.min(within.x + within.w - w, a.x + Math.cos(turn) * (far + w / 2) - w / 2)));
      const y = Math.round(Math.max(within.y, Math.min(within.y + within.h - h, a.y + Math.sin(turn) * (far + h / 2) - h / 2)));
      if (seen.has(`${x} ${y}`)) continue;
      seen.add(`${x} ${y}`);
      const box = { x, y, w, h }, from = knot(box, a);
      out.push({ box, from, cost: Math.hypot(from.x - a.x, from.y - a.y) + taken.reduce((n, t) => n + covers(box, t) * 2 + (through(from, a, t) ? 60 : 0), 0) + lines.reduce((n, t) => n + covers(box, t), 0) * 0.6 + (holds(box, a, 6) ? 4000 : 0) });
    }
    return out.sort((p, q) => p.cost - q.cost);
  });
  const between = (i: number, p: Try, j: number, q: Try): number =>
    (over(p.box, q.box, 10) ? 100_000 : 0) + (meet(p.from, anchors[i]!, q.from, anchors[j]!) ? 6000 : 0) + (through(p.from, anchors[i]!, q.box) || through(q.from, anchors[j]!, p.box) ? 4000 : 0);
  const laid: Try[] = [];
  const best = (i: number, with_: readonly (Try | undefined)[]): Try => {
    let found = tries[i]![0]!, least = Infinity;
    for (const t of tries[i]!) {
      if (t.cost >= least) break;
      const cost = t.cost + with_.reduce((n, o, j) => (o && j !== i ? n + between(i, t, j, o) : n), 0);
      if (cost < least) { least = cost; found = t; }
    }
    return found;
  };
  for (let i = 0; i < anchors.length; i++) laid.push(best(i, laid));
  for (let sweep = 0; sweep < 4; sweep++) for (let i = 0; i < anchors.length; i++) laid[i] = best(i, laid);
  return laid.map((t) => t.box);
}

export interface Peg { x: number; says: readonly { text: string; w: number }[] }
export interface Said { text: string; left: boolean; w: number }
/** Beside each peg its words, whole, on the side where there is room for them. If there is none, shorter words, and at last none. Nothing is ever cut. */
export function besidePegs(pegs: readonly Peg[], wide: number): Said[] {
  interface Way { cost: number; end: number; said: Said[] }
  let ways: Way[] = [{ cost: 0, end: 0, said: [] }];
  pegs.forEach((p, i) => {
    const next = pegs[i + 1]?.x ?? wide, tried: Way[] = [];
    for (const way of ways) {
      if (way.end > p.x) continue;
      p.says.forEach(({ text, w }, n) => {
        if (p.x + w <= next - 4) tried.push({ cost: way.cost + n * 10, end: p.x + w, said: [...way.said, { text, left: false, w }] });
        if (p.x - w >= way.end) tried.push({ cost: way.cost + n * 10 + 1, end: p.x, said: [...way.said, { text, left: true, w }] });
      });
      tried.push({ cost: way.cost + 100, end: p.x, said: [...way.said, { text: '', left: false, w: 0 }] });
    }
    tried.sort((a, b) => a.cost - b.cost || a.end - b.end);
    ways = tried.filter((t, k) => !tried.slice(0, k).some((o) => o.end <= t.end));
  });
  return ways[0]!.said;
}
