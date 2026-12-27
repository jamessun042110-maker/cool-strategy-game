/** Finds room for birch tags beside what they speak of, and for the words beside the pegs of the strip. The same input always gives the same places. */
export interface Box { x: number; y: number; w: number; h: number }
interface At { x: number; y: number }
const over = (a: Box, b: Box, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const covers = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const holds = (b: Box, p: At, gap = 0) => p.x > b.x - gap && p.x < b.x + b.w + gap && p.y > b.y - gap && p.y < b.y + b.h + gap;
/** Where the thread leaves the tag: the nearest point of its edge. */
export const knot = (b: Box, to: At): At => ({ x: Math.max(b.x, Math.min(b.x + b.w, to.x)), y: Math.max(b.y, Math.min(b.y + b.h, to.y)) });

/** Where a tag lay, and how much it covered there. */
export interface Lay extends At { covers: number }
export const covering = (box: Box, anchor: At, taken: readonly Box[]): number => { const from = knot(box, anchor); return taken.reduce((n, t) => n + covers(box, t) * 2 + (through(from, anchor, t) ? 300 : 0), 0) + (holds(box, anchor, 6) ? 4000 : 0); };

const near = (p: At): Box => ({ x: p.x - 9, y: p.y - 9, w: 18, h: 18 });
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
 * does better to leave them free. `before` says where each tag lay the last time: it stays there while there is room,
 * because a hand that reaches for a tag should not find another one in its place.
 */
export function layOut(anchors: readonly At[], sizes: readonly { w: number; h: number }[], within: Box, taken: readonly Box[], lines: readonly Box[] = [], before: readonly (Lay | undefined)[] = []): Box[] {
  interface Try { box: Box; from: At; cost: number }
  const tries = anchors.map((a, i): Try[] => {
    const { w, h } = sizes[i]!, out: Try[] = [], seen = new Set<string>(), was = before[i];
    const under = (box: Box) => covering(box, a, taken);
    if (was) {
      const box = { x: Math.max(within.x, Math.min(within.x + within.w - w, was.x)), y: Math.max(within.y, Math.min(within.y + within.h - h, was.y)), w, h };
      // What it covered before is no reason to move. What it would cover now is.
      out.push({ box, from: knot(box, a), cost: Math.max(0, under(box) - was.covers - 200) - 400 });
    }
    for (let ring = 0; ring < 10; ring++) for (let k = 0; k < 16; k++) {
      const turn = (k / 16) * Math.PI * 2, far = 44 + ring * 36;
      const x = Math.round(Math.max(within.x, Math.min(within.x + within.w - w, a.x + Math.cos(turn) * (far + w / 2) - w / 2)));
      const y = Math.round(Math.max(within.y, Math.min(within.y + within.h - h, a.y + Math.sin(turn) * (far + h / 2) - h / 2)));
      if (seen.has(`${x} ${y}`)) continue;
      seen.add(`${x} ${y}`);
      const box = { x, y, w, h }, from = knot(box, a);
      out.push({ box, from, cost: Math.hypot(from.x - a.x, from.y - a.y) + under(box) + lines.reduce((n, t) => n + covers(box, t), 0) * 0.6 });
    }
    return out.sort((p, q) => p.cost - q.cost);
  });
  const between = (i: number, p: Try, j: number, q: Try): number =>
    (over(p.box, q.box, 10) ? 100_000 : 0) + (meet(p.from, anchors[i]!, q.from, anchors[j]!) ? 6000 : 0) + (through(p.from, anchors[i]!, q.box) || through(q.from, anchors[j]!, p.box) ? 4000 : 0)
    + (through(p.from, anchors[i]!, near(anchors[j]!)) || through(q.from, anchors[j]!, near(anchors[i]!)) ? 3000 : 0);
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
  // Two that lie on each other's side cannot get past each other one at a time, so one of them steps aside.
  const all = (of: readonly Try[]) => of.reduce((n, t, i) => n + t.cost + of.slice(i + 1).reduce((m, o, k) => m + between(i, t, i + 1 + k, o), 0), 0);
  for (let i = 0; i < anchors.length; i++) for (let j = 0; j < anchors.length; j++) {
    if (i === j) continue;
    const next: Try[] = [...laid];
    next[i] = best(i, laid.map((t, k) => (k === j ? undefined : t)));
    next[j] = best(j, next);
    if (all(next) < all(laid)) laid.splice(0, laid.length, ...next);
  }
  return laid.map((t) => t.box);
}

/**
 * A title beside its needle, as close as may be, where it touches nothing: no town, no name, no river, no road, no other title. Its thread runs
 * through none of `houses`. Where nothing is free it is left out. A title that has a place keeps it as long as that is free.
 */
export function beside(anchors: readonly At[], sizes: readonly { w: number; h: number }[], within: Box, taken: readonly Box[], houses: readonly Box[], before: readonly (At | undefined)[] = []): (Box | null)[] {
  const laid: (Box | null)[] = [], threads: (readonly [At, At])[] = [];
  anchors.forEach((a, i) => {
    const { w, h } = sizes[i]!, was = before[i], tries: Box[] = was ? [{ ...was, w, h }] : [];
    for (const far of [16, 34, 58, 86, 120, 160]) for (let k = 0; k < 16; k++) {
      const turn = (k / 16) * Math.PI * 2, dx = Math.cos(turn), dy = Math.sin(turn);
      tries.push({ x: Math.round(a.x + dx * far + (dx > 0.3 ? 0 : dx < -0.3 ? -w : -w / 2)), y: Math.round(a.y + dy * far + (dy > 0.3 ? 0 : dy < -0.3 ? -h : -h / 2)), w, h });
    }
    const box = tries.find((t) => {
      const from = knot(t, a);
      return t.x >= within.x && t.y >= within.y && t.x + t.w <= within.x + within.w && t.y + t.h <= within.y + within.h
        && !taken.some((o) => over(t, o, 0)) && !houses.some((o) => through(from, a, o)) && !anchors.some((o, k) => k !== i && (holds(t, o, 8) || through(from, a, near(o))))
        && !laid.some((o, k) => o && (over(t, o, 4) || through(from, a, o) || through(knot(o, anchors[k]!), anchors[k]!, t))) && !threads.some(([p, q]) => meet(from, a, p, q));
    }) ?? null;
    if (box) threads.push([knot(box, a), a]);
    laid.push(box);
  });
  return laid;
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
