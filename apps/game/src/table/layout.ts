/** Finds room for birch tags beside what they speak of, clear of one another. The same input always gives the same places. */
export interface Box { x: number; y: number; w: number; h: number }
const over = (a: Box, b: Box, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const covers = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** How much of what is taken the thread from a tag to its place would run across. */
function crossed(a: { x: number; y: number }, b: { x: number; y: number }, taken: readonly Box[]): number {
  let n = 0;
  for (const t of taken) if (!(a.x > t.x && a.x < t.x + t.w && a.y > t.y && a.y < t.y + t.h)) for (let k = 1; k < 10; k++) {
    const x = a.x + ((b.x - a.x) * k) / 10, y = a.y + ((b.y - a.y) * k) / 10;
    if (x > t.x && x < t.x + t.w && y > t.y && y < t.y + t.h) { n++; break; }
  }
  return n;
}

export function layOut(anchors: readonly { x: number; y: number }[], sizes: readonly { w: number; h: number }[], within: Box, taken: readonly Box[], shut: readonly Box[] = []): Box[] {
  const laid: Box[] = [];
  anchors.forEach((a, i) => {
    const { w, h } = sizes[i]!;
    let best: Box | null = null, bestCost = Infinity;
    for (let ring = 0; ring < 7; ring++) for (let k = 0; k < 12; k++) {
      const turn = (k / 12) * Math.PI * 2, far = 52 + ring * 38;
      const cx = a.x + Math.cos(turn) * (far + w / 2), cy = a.y + Math.sin(turn) * (far + h / 2);
      const box = {
        x: Math.round(Math.max(within.x, Math.min(within.x + within.w - w, cx - w / 2))),
        y: Math.round(Math.max(within.y, Math.min(within.y + within.h - h, cy - h / 2))), w, h,
      };
      const cost = far + crossed(a, { x: Math.max(box.x, Math.min(box.x + w, a.x)), y: Math.max(box.y, Math.min(box.y + h, a.y)) }, taken) * 60 + (laid.some((b) => over(box, b, 8)) ? 100_000 : 0) + (shut.some((b) => over(box, b, 4)) ? 50_000 : 0) + taken.reduce((sum, t) => sum + covers(box, t), 0) + Math.hypot(box.x + w / 2 - cx, box.y + h / 2 - cy);
      if (cost < bestCost) { best = box; bestCost = cost; }
    }
    laid.push(best!);
  });
  return laid;
}
