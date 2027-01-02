/** The map: Cloth sews the country, and whatever can be pressed or read lies over it. A picture takes most of a second, so the last ones are kept. */
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { openCountry, type Country as Map, type CountryView } from '@holds/cloth';
import type { View } from '@holds/contracts';
import { noteError } from '../game/clicks.ts';
import { hold, letGo } from '../game/settled.ts';
import { useDesk } from '../game/store.ts';
import { grown, useFineness } from '../style/grow.ts';
import { asView, landOf, WORLD } from './world.ts';

interface Sewn { canvas: HTMLCanvasElement; map: Map }
const shelf = new globalThis.Map<string, Sewn>(), KEPT = 4;
const sewing = new globalThis.Map<string, Promise<Sewn>>();
/** One picture at a time, after the words of the page are there. */
function sew(key: string, view: CountryView, ratio: number): Promise<Sewn> {
  const before = sewing.get(key);
  if (before) return before;
  const work = (async () => {
    await Promise.all([document.fonts.load('600 20px Vollkorn'), document.fonts.load('italic 600 14px Vollkorn'), document.fonts.load('500 16px "Alegreya Sans"')]);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    const canvas = document.createElement('canvas'), map = openCountry(canvas, WORLD, ratio);
    map.show(view);
    shelf.set(key, { canvas, map });
    for (const old of shelf.keys()) if (shelf.size > KEPT && old !== key) shelf.delete(old);
    return { canvas, map };
  })().finally(() => sewing.delete(key));
  sewing.set(key, work);
  return work;
}

const Seen = createContext<{ map: Map; size: { w: number; h: number } } | null>(null);
export const useMap = () => useContext(Seen);

export function Country({ v, frame, mute = false, pressed = null, onPress, children }: {
  v: View; frame: (size: { w: number; h: number }) => CountryView['frame']; mute?: boolean; pressed?: string | null; onPress?: (land: string) => void; children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), slot = useRef<HTMLDivElement>(null), [size, setSize] = useState<{ w: number; h: number } | null>(null), [is, setIs] = useState<(Sewn & { key: string }) | null>(null), [over, setOver] = useState<string | null>(null);
  const fine = useFineness(), words = useDesk().settings.plain;
  useLayoutEffect(() => {
    const el = box.current!, look = () => setSize((s) => (s && s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight })), o = new ResizeObserver(look);
    look();
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const view = size && size.w > 0 && size.h > 0 ? asView(v, { size, frame: frame(size), ...(mute ? { mute } : {}) }) : null, key = view ? `${JSON.stringify(view)}${fine}` : '';
  useLayoutEffect(() => {
    if (!view || words) return undefined;
    const ready = shelf.get(key);
    if (ready) { setIs({ ...ready, key }); return undefined; }
    let gone = false;
    hold(`map ${key.length}`);
    sew(key, view, devicePixelRatio).then((s) => { if (!gone) setIs({ ...s, key }); }).catch((e: unknown) => noteError(e, true)).finally(() => letGo(`map ${key.length}`));
    return () => { gone = true; };
  }, [key, words]);
  // While a new picture is sewn, the old one stays.
  useLayoutEffect(() => { if (is && slot.current && is.canvas.parentElement !== slot.current) slot.current.replaceChildren(is.canvas); }, [is]);
  useEffect(() => { is?.map.mark(over ?? pressed); }, [is, over, pressed]);
  // The page is zoomed, and the pointer is told in px of the window.
  const under = (e: PointerEvent): string | null => { const r = box.current!.getBoundingClientRect(), by = grown(); return is?.map.landAt((e.clientX - r.left) / by, (e.clientY - r.top) / by) ?? null; };
  const known = is && is.key === key && size ? { map: is.map, size } : null;
  return (
    <div ref={box} className={`country${over && onPress ? ' can' : ''}`} onPointerMove={(e) => { if (onPress) setOver((e.target as Element).closest('button, .over') ? null : under(e)); }} onPointerLeave={() => setOver(null)} onClick={(e) => { const at = (e.target as Element).closest('button, .over') ? null : under(e as unknown as PointerEvent); if (at) onPress?.(at); }}>
      <div className="sewn" ref={slot} aria-hidden="true" />
      <i className="edge" aria-hidden="true" />
      <Seen.Provider value={known}>{known && over && <Named land={over} />}{known && children}</Seen.Provider>
    </div>
  );
}
/** The name of a land, where there is room for it in that land. */
export function Named({ land }: { land: string }) {
  const on = useMap(), l = landOf(land);
  if (!on || !l) return null;
  const wide = l.name.length * 9 + 8, at = on.map.room(land, wide, 20) ?? on.map.place(land);
  return at ? <span className="land-name" style={{ left: at[0], top: at[1] }}>{l.name}</span> : null;
}
/** Something that stands at a point of the globe, or at the main place of a land, and a little beside it. */
export function At({ at, by = [0, 0], className, style, children }: { at: readonly [number, number] | string; by?: readonly [number, number]; className?: string; style?: CSSProperties; children: ReactNode }) {
  const on = useMap(), p = on && (typeof at === 'string' ? on.map.place(at) : on.map.at(at[0], at[1]));
  if (!on || !p || p[0] < 0 || p[1] < 0 || p[0] > on.size.w || p[1] > on.size.h) return null;
  return <div className={`stands-at ${className ?? ''}`} style={{ left: p[0] + by[0], top: p[1] + by[1], ...style }}>{children}</div>;
}
