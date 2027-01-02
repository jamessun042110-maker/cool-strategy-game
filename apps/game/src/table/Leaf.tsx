/** A sheet of birch over the right side of the map. One at a time. Opening it is free, and it never does a deed by itself. */
import { useEffect, useRef, type ReactNode } from 'react';
import { closeLeaf } from '../game/store.ts';
import { CLOSE } from '../words.ts';

export function LeafSheet({ heading, sub, children, footer, close = CLOSE, wide }: { heading: string; wide?: 'one' | 'two' | undefined; sub?: ReactNode; children?: ReactNode; footer?: ReactNode; close?: string | null }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus({ preventScroll: true }); }, [heading]);
  return (
    <section className={`leaf${wide ? ` wide ${wide}` : ''}`} aria-label={heading} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); closeLeaf(); } }}>
      <header><h2 ref={h} tabIndex={-1}>{heading}</h2>{sub && <p className="sub">{sub}</p>}</header>
      <div className="body">{children}</div>
      <footer>{footer}{close !== null && <button type="button" className="put" onClick={closeLeaf}>{close}</button>}</footer>
    </section>
  );
}
