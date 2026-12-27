/** What stands round the cloth and is drawn with thread: the door in the dark, the candle, the door of the hall and the laid table. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Face, PersonId, View } from '@holds/contracts';
import { drawn, sewn, type Size } from '../draw.ts';
import { noteError } from '../game/clicks.ts';
import { still } from '../game/motion.ts';
import { hold, letGo } from '../game/settled.ts';
import { useDesk, usePage } from '../game/store.ts';
import { face } from '../say.ts';
import { useLarge } from './regions.tsx';

/** Three blows, a pause, three more, and then now and again. In milliseconds after the page is there. */
const BLOWS = [500, 790, 1080, 3300, 3590, 3880, 9000, 9330, 17000, 17330, 29000, 29330], REST = 0.34, FADES_MS = 190;
/** The first thing anybody sees. A lamp stands behind the planks, and at every blow its light jumps in the cracks. */
export function NightDoor() {
  const canvas = useRef<HTMLCanvasElement>(null), { plain, motion } = useDesk().settings, size = useRoom(canvas);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !size) return undefined;
    let frame = 0;
    hold('night door');
    const start = setTimeout(() => {
      try {
        const door = sewn.drawNightDoor(c, size, { light: REST });
        letGo('night door');
        if (still()) { door.light(0.6); return; }
        const from = performance.now();
        let was = -1;
        const step = () => {
          const t = performance.now() - from, last = [...BLOWS].reverse().find((b) => b <= t);
          const now = last === undefined ? REST : REST + (1 - REST) * Math.exp((last - t) / FADES_MS);
          if (Math.abs(now - was) > 0.004) { door.light(now); was = now; }
          if (t < BLOWS[BLOWS.length - 1]! + 3000) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      } catch (e) { letGo('night door'); noteError(e, true); }
    }, 0);
    return () => { clearTimeout(start); cancelAnimationFrame(frame); letGo('night door'); };
  }, [size?.w, size?.h, plain, motion]);
  return plain ? null : <canvas ref={canvas} aria-hidden="true" />;
}
/** How much room the parent has. */
function useRoom(of: { current: HTMLElement | null }): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const p = of.current?.parentElement;
    if (!p) return undefined;
    const look = () => setSize((s) => (s && s.w === p.clientWidth && s.h === p.clientHeight ? s : { w: p.clientWidth, h: p.clientHeight }));
    look();
    const o = new ResizeObserver(look);
    o.observe(p);
    return () => o.disconnect();
  }, [of]);
  return size;
}

/** A drawing that needs nothing but its size, and is made again when `key` changes. */
export function Sewn({ w, h, k, draw, className }: { w: number; h: number; k: string; draw: (c: HTMLCanvasElement) => void; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), { plain } = useDesk().settings;
  useLayoutEffect(() => { if (canvas.current) try { draw(canvas.current); } catch (e) { noteError(e, true); } }, [w, h, k, plain]);
  return plain ? null : <canvas ref={canvas} className={className} style={{ width: w, height: h }} aria-hidden="true" />;
}

/** What somebody wears at the table they wear in the pictures and at the door as well. */
export const dressOf = (v: View) => (who: PersonId) => { const f = face(v, who); return f ? drawn.threads(f) : undefined; };

/** The door of the hall. Whoever has waited longest stands in it. Somebody you have not met is a dark shape against the night. */
export function Doorway({ who, met }: { who: Face | null; met: boolean }) {
  const large = useLarge(), [w, h] = large ? [116, 236] : [100, 176];
  return (
    <Sewn w={w} h={h} k={who ? `${who.id} ${met}` : 'shut'} draw={(c) => {
      const way = sewn.drawDoor(c, { w, h }, { open: who !== null }), g = c.getContext('2d');
      if (!who || !g) return;
      const dark = sewn.shade(sewn.palette.soot, 4), night = { head: 'hood', dress: 'cloak' as const, 'cloth-a': dark, 'cloth-b': dark, skin: dark, hair: dark, ink: sewn.palette.grey, bone: dark, clay: dark };
      sewn.draw(g, sewn.figure('stands', [way.x, way.y], Math.min(way.h * 0.86, way.w * 2.1), met ? { dress: 'cloak', ...drawn.threads(who) } : night, who.id, { yarn: (0.8 * way.w) / 70, mirrored: true }));
    }} />
  );
}

/** The laid table of an evening, as wide as the room. `seats`: how far from the middle somebody sits. */
export function Board({ seats }: { seats: readonly number[] }) {
  const ref = useRef<HTMLDivElement>(null), size = useRoom(ref), w = size?.w ?? 0;
  return <div className="laid" ref={ref}>{w > 0 && <Sewn w={w} h={90} k={seats.join()} draw={(c) => sewn.drawBoard(c, { w, h: 90 }, { places: seats.map((x) => 0.5 + x / w) })} />}</div>;
}

/** The candle burns only while time goes by. Whoever looks at it sees that thinking costs nothing. */
export function Candle({ left, now }: { left: number; now: number }) {
  const large = useLarge(), doing = usePage((p) => p.doing !== null), [passing, setPassing] = useState(false), was = useRef(now);
  useEffect(() => {
    if (was.current === now) return undefined;
    was.current = now;
    setPassing(true);
    const t = setTimeout(() => setPassing(false), 1400);
    return () => clearTimeout(t);
  }, [now]);
  // How high the flame stands above the lower edge follows from what is left, as in drawCandle.
  const [w, h] = large ? [70, 150] : [56, 108], unit = Math.min(h / 204, w / 76), wick = Math.round((17 + 143 * left + 5) * unit);
  const draw = (c: HTMLCanvasElement) => sewn.drawCandle(c, { w, h }, { left, burning: true });
  return (
    <div className={`flame${doing || passing ? ' burns' : ''}`} style={{ '--wick': `${wick}px`, width: w, height: h } as CSSProperties} aria-hidden="true">
      <Sewn className="wax" w={w} h={h} k={`${left}`} draw={draw} /><Sewn className="tongue" w={w} h={h} k={`${left}`} draw={draw} />
    </div>
  );
}
