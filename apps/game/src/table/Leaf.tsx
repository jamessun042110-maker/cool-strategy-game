/** A sheet of birch over the right side of the map. One at a time. Opening it is free, and it never does a deed by itself. */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { closeLeaf } from '../game/store.ts';
import { CLOSE } from '../words.ts';

export function LeafSheet({ heading, sub, children, footer, close = CLOSE, wide, above, style }: { style?: CSSProperties; heading: string; /** What was said to you last. With it the sheet is only as large as what you say. */ above?: ReactNode; wide?: 'one' | 'two' | undefined; sub?: ReactNode; children?: ReactNode; footer?: ReactNode; close?: string | null }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus({ preventScroll: true }); }, [heading]);
  return (
    <section className={`leaf${wide ? ` wide ${wide}` : ''}${above !== undefined ? ' says' : ''}`} aria-label={heading} style={style} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); closeLeaf(); } }}>
      {above}
      <div className="birch"><header><h2 ref={h} tabIndex={-1}>{heading}</h2>{sub && <p className="sub">{sub}</p>}</header>
        <div className="body">{children}</div></div>
      <footer>{footer}{close !== null && <button type="button" className="put" onClick={closeLeaf}>{close}</button>}</footer>
    </section>
  );
}
