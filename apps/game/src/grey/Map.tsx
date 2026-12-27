/** Plain shapes for the map, until Cloth sews it. Tight or loose, whose thread, and old news can be told apart, and no more. */
import type { KnownPlace, View } from '@holds/contracts';
import { rulers } from '@holds/cloth';
import type { Spot } from '../draw.ts';
import { OLD_NEWS } from '../numbers.ts';

type At = (x: number, y: number) => { x: number; y: number };
export function GreyMap({ v, toScreen, zoom, spotOf }: { v: View; toScreen: At; zoom: number; spotOf: (p: KnownPlace) => Spot }) {
  const thread = (p: KnownPlace) => { const w = v.powers.find((q) => q.id === p.whose.value); return w ? `var(--${rulers[w.thread % rulers.length]})` : 'transparent'; };
  return (
    <div className="grey-map" aria-hidden="true">
      {v.roads.map((r) => {
        const a = v.places.find((p) => p.id === r.a), b = v.places.find((p) => p.id === r.b);
        if (!a || !b) return null;
        const from = toScreen(a.x, a.y), to = toScreen(b.x, b.y), dx = to.x - from.x, dy = to.y - from.y;
        return <i key={r.id} className={`road ${r.kind}`} style={{ left: from.x, top: from.y, width: Math.hypot(dx, dy), transform: `rotate(${Math.atan2(dy, dx)}rad)` }} />;
      })}
      {v.places.map((p) => {
        const s = spotOf(p), at = toScreen(s.x, s.y), r = s.r * zoom * 0.8;
        return <i key={p.id} className={`patch${p.proven ? ' proven' : ''}${v.now - p.whose.asOf > OLD_NEWS ? ' old' : ''}`} style={{ left: at.x - r, top: at.y - r, width: r * 2, height: r * 2, background: thread(p) }} />;
      })}
    </div>
  );
}
