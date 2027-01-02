/** A face on a canvas: drawn once, kept, and alive in small ways. */
import type { Face, Venue } from '@holds/contracts';
import type { Portrait } from './portrait.ts';
import { chance } from './sew.ts';
import type { Order } from './sheet.ts';
import { atOnce, order, ready, type Sheet } from './workshop.ts';

export interface How {
  /** CSS pixels. The table begins at `h`. */
  w: number;
  h: number;
  /** How far the canvas goes on below `h`, over the table, so that hands and sleeves lie on the wood. It is `h + over` high then. */
  over?: number;
  /** Nothing stands before them, neither a table nor the edge of a page: they end in loose threads. */
  loose?: boolean;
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
  /** Called instead when it cannot be sewn. Without it the page hears of it as of any error. Everybody after it is sewn all the same. */
  failed?: (error: unknown) => void;
}
export interface FaceCanvas {
  /** Null is an empty stool. The old picture stays until the new one is sewn. */
  show(face: Face | null, how: How): void;
  /** The picture is there when this returns. */
  finish(): void;
  close(): void;
}

export function openFace(canvas: HTMLCanvasElement): FaceCanvas {
  const g = canvas.getContext('2d')!;
  let now = '', timer = 0, beat = 0, open = true, quiet = false, wanted: (() => void) | null = null, done: (() => void) | undefined, failed: How['failed'], /** Sews the other picture of a face that blinks or nods, as soon as it may. */ stir: (() => void) | null = null;
  const put = (s: Sheet): void => {
    if (canvas.width !== s.width || canvas.height !== s.height) { canvas.width = s.width; canvas.height = s.height; } else g.clearRect(0, 0, s.width, s.height);
    g.drawImage(s, 0, 0);
  };
  const rest = (): void => { clearTimeout(timer); timer = 0; };

  return {
    show(face, how) {
      const ratio = globalThis.devicePixelRatio || 1, { w, h, over = 0, loose = false, venue, still, unknown = false } = how, look = how.look === null ? null : Math.round(how.look * 20) / 20;
      const { bearing: b, ...who } = face ?? { bearing: null }, key = JSON.stringify([who, b && [b.pose, b.tired, b.hands, b.habit], w, h, over, loose, venue, look, ratio, unknown]);
      quiet = still || (how.quiet ?? false);
      done = how.done;
      failed = how.failed;
      const wake = (): void => { if (!quiet) { stir?.(); stir = null; } };
      if (key === now) { if (!wanted) done?.(); wake(); return; }
      now = key;
      stir = null;
      rest();
      const picture = (more: Partial<Portrait>): [string, Order] => [`${key}${JSON.stringify(more)}`, { face, ratio, o: { w, h, over, loose, venue, look, ...(unknown && { dark: unknown }), ...more } }];
      const [first, make] = picture({}), mine = beat = beat + 1, current = (): boolean => open && mine === beat;
      const alive = (s: Sheet): void => {
        if (!face || !b || unknown || b.pose === 'eyes-shut' || b.pose === 'face-in-hands') return;
        const nods = b.pose === 'nodding-fast', [k, other] = picture(nods ? { nod: 1 } : { shut: true });
        stir = () => order({ key: k, order: other, soon: false, needed: current, failed: () => {}, done: (t) => {
          if (!current()) return;
          const roll = chance(face.seed, mine);
          const turn = (down: boolean): void => {
            timer = setTimeout(() => { if (!current()) return; if (down && quiet) { turn(true); return; } put(down ? t : s); turn(!down); }, nods ? 165 : down ? 3000 + 4000 * roll() : 110) as unknown as number;
          };
          turn(true);
        } });
        wake();
      };
      const arrive = (s: Sheet): void => { if (!current() || !wanted) return; wanted = null; put(s); alive(s); done?.(); };
      wanted = () => arrive(atOnce(first, make));
      const old = ready(first);
      if (old) arrive(old); else order({ key: first, order: make, done: arrive, soon: true, needed: current, failed: (e) => { if (!current()) return; wanted = null; now = ''; (failed ?? globalThis.reportError)?.(e); } });
    },
    finish() { wanted?.(); },
    close() { open = false; wanted = null; rest(); },
  };
}
