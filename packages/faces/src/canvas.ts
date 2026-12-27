/** A face on a canvas: drawn once, kept, and alive in small ways. */
import { draw, felt } from '@holds/cloth';
import type { Face, Venue } from '@holds/contracts';
import { portrait, type Portrait } from './portrait.ts';
import { chance } from './sew.ts';
import { stool } from './things.ts';

export interface How {
  /** CSS pixels. */
  w: number;
  h: number;
  venue: Venue;
  /** Where the person of `bearing.at` is, or whoever speaks: -1 far left, 0 or null straight at the player, 1 far right. */
  look: number | null;
  /** Reduced motion: nothing blinks or nods. */
  still: boolean;
  /** Nobody has met them yet: a dark shape with a few lines, or the same with eyes that are seen in the dark. */
  unknown?: boolean | 'eyes';
  /** Nobody blinks or nods while it is set, and it costs nothing to change. For everybody but the one who speaks. */
  quiet?: boolean;
  /** Called when this picture is on the canvas, at once if it is there already. */
  done?: () => void;
}
export interface FaceCanvas {
  /** Null is an empty stool. The old picture stays until the new one is sewn. */
  show(face: Face | null, how: How): void;
  /** The picture is there when this returns. */
  finish(): void;
  close(): void;
}

type Sheet = OffscreenCanvas;
/** Pictures that were sewn already, the last used at the end. */
const kept = new Map<string, Sheet>();
const KEEP = 90;
/** Work that waits: at most one picture is sewn between two frames, so a click is never far away. */
const waiting: { key: string; make: () => Sheet; done: (s: Sheet) => void; soon: boolean }[] = [];
let running = false;

function sheet(key: string, make: () => Sheet): Sheet {
  const old = kept.get(key), s = old ?? make();
  if (old) kept.delete(key);
  kept.set(key, s);
  if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
  return s;
}
function next(): void {
  const i = waiting.findIndex((w) => w.soon), job = waiting.splice(Math.max(0, i), 1)[0];
  if (!job) { running = false; return; }
  job.done(sheet(job.key, job.make));
  setTimeout(next, job.soon ? 0 : 60);
}
function later(key: string, make: () => Sheet, done: (s: Sheet) => void, soon: boolean): void {
  waiting.push({ key, make, done, soon });
  if (!running) { running = true; setTimeout(next, 0); }
}

function sewn(face: Face | null, o: Portrait, ratio: number, unknown: boolean | 'eyes'): Sheet {
  const s = new OffscreenCanvas(Math.max(1, Math.round(o.w * ratio)), Math.max(1, Math.round(o.h * ratio))), g = s.getContext('2d')!;
  g.scale(ratio, ratio);
  const work = face ? portrait(face, unknown ? { ...o, dark: unknown } : o) : stool(o.w, o.h);
  for (const f of work.felt) felt(g, f.outline, f.colour);
  draw(g, work.stitches);
  return s;
}

export function openFace(canvas: HTMLCanvasElement): FaceCanvas {
  const g = canvas.getContext('2d')!;
  let now = '', timer = 0, beat = 0, open = true, quiet = false, wanted: (() => void) | null = null, done: (() => void) | undefined;
  const put = (s: Sheet): void => {
    if (canvas.width !== s.width || canvas.height !== s.height) { canvas.width = s.width; canvas.height = s.height; } else g.clearRect(0, 0, s.width, s.height);
    g.drawImage(s, 0, 0);
  };
  const rest = (): void => { clearTimeout(timer); timer = 0; };

  return {
    show(face, how) {
      const ratio = globalThis.devicePixelRatio || 1, { w, h, venue, still, unknown = false } = how, look = how.look === null ? null : Math.round(how.look * 20) / 20;
      const { bearing: b, ...who } = face ?? { bearing: null }, key = JSON.stringify([who, b && [b.pose, b.tired, b.hands, b.habit], w, h, venue, look, ratio, unknown]);
      quiet = how.quiet ?? false;
      done = how.done;
      if (key === now) { if (!wanted) done?.(); return; }
      now = key;
      rest();
      const picture = (more: Partial<Portrait>): [string, () => Sheet] => [`${key}${JSON.stringify(more)}`, () => sewn(face, { w, h, venue, look, ...more }, ratio, unknown)];
      const [first, make] = picture({}), mine = beat = beat + 1, current = (): boolean => open && mine === beat;
      const alive = (s: Sheet): void => {
        if (!face || !b || still || unknown || b.pose === 'eyes-shut' || b.pose === 'face-in-hands') return;
        const nods = b.pose === 'nodding-fast', [k, other] = picture(nods ? { nod: 1 } : { shut: true });
        later(k, other, (t) => {
          if (!current()) return;
          const roll = chance(face.seed, mine);
          const turn = (down: boolean): void => {
            timer = setTimeout(() => { if (!current()) return; if (down && quiet) { turn(true); return; } put(down ? t : s); turn(!down); }, nods ? 165 : down ? 3000 + 4000 * roll() : 110) as unknown as number;
          };
          turn(true);
        }, false);
      };
      const arrive = (s: Sheet): void => { if (!current() || !wanted) return; wanted = null; put(s); alive(s); done?.(); };
      wanted = () => arrive(sheet(first, make));
      const old = kept.get(first);
      if (old) arrive(sheet(first, () => old)); else later(first, () => kept.get(first) ?? make(), arrive, true);
    },
    finish() { wanted?.(); },
    close() { open = false; wanted = null; rest(); },
  };
}
