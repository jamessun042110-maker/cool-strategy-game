/** The left side of a page with words: the place you stand in, and whoever stands before you there. */
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Face, PersonId, View } from '@holds/contracts';
import { noteError } from '../game/clicks.ts';
import { useDesk } from '../game/store.ts';
import { plain } from '../plainly.ts';
import { face, nameOf, typeset } from '../say.ts';
import { useFineness } from '../style/grow.ts';
import { Portrait } from '../table/Face.tsx';
import { HIGH, WIDE, brush } from './paint.ts';
import { sceneryOf, type Scenery } from './pictures.ts';

/** How much room it has. */
export function useRoom(): [ref: (el: HTMLElement | null) => void, size: { w: number; h: number } | null] {
  const [el, ref] = useState<HTMLElement | null>(null), [size, set] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (!el) return undefined;
    const look = () => set((s) => (s && s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    look();
    const o = new ResizeObserver(look);
    o.observe(el);
    return () => o.disconnect();
  }, [el]);
  return [ref, size];
}

export function Scene({ v, who, children }: { v: View; who: readonly PersonId[]; children?: ReactNode }) {
  const [ref, size] = useRoom(), { plain: words } = useDesk().settings, signs = plain(v).signs ?? [];
  // The same place at the same hour with the same people behind somebody is the same picture.
  const key = JSON.stringify([v.at, Math.floor(v.now / 120), v.scene.kind === 'meeting' ? v.scene.behind : null]), picture = useMemo(() => sceneryOf(v), [key]);
  const k = size ? size.h / HIGH : 1, left = size ? (size.w - WIDE * k) / 2 : 0, faces = who.map((p) => face(v, p)).filter((f): f is Face => f !== null).slice(0, 3);
  // Whoever walks in somewhere sees the place, and not only a face.
  const aside = signs.length > 0 || (v.scene.kind === 'meeting' && !!v.scene.visit), h = Math.round((size?.h ?? 640) * (aside ? 0.5 : faces.length > 1 ? 0.56 : 0.64)), w = Math.round(h * 0.88);
  return (
    <div className={`scene ground-${picture.ground}`} ref={ref}>
      {size && !words && <Sheet key={key} picture={picture} size={size} />}
      {!words && picture.glow?.map(([x, y, s], i) => <i key={i} className="glow" aria-hidden="true" style={{ left: left + (x / 100) * WIDE * k, top: (y / 100) * HIGH * k, '--size': `${(s / 100) * HIGH * k}px` } as CSSProperties} />)}
      <i className="edge" aria-hidden="true" />
      {size && <div className={`before${aside ? ' corner' : ''}`}>{faces.map((f, i) => <figure key={f.id}><Portrait face={f} w={w} h={h} venue="hall" loose look={faces.length > 1 ? (i === 0 ? 0.35 : i === faces.length - 1 ? -0.35 : 0) : 0.25} />{faces.length > 1 && <figcaption>{nameOf(v, f.id)}</figcaption>}</figure>)}</div>}
      {size && signs.length > 0 && <ul className="signs">{signs.map((s) => { const at = picture.marks?.[s.mark]; return at ? <li key={s.mark} style={{ left: left + at[0] * k, top: at[1] * k, width: at[2] * k }}>{typeset(s.says.text)}</li> : null; })}</ul>}
      {children}
    </div>
  );
}
function Sheet({ picture, size }: { picture: Scenery; size: { w: number; h: number } }) {
  const canvas = useRef<HTMLCanvasElement>(null), fine = useFineness();
  useLayoutEffect(() => { if (canvas.current) try { picture.paint(brush(canvas.current, size, picture.ground)); } catch (e) { noteError(e, true); } }, [picture, size.w, size.h, fine]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
