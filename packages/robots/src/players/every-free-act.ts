import { fit } from '../hands.ts';
import { plays } from '../habit.ts';

/** Everything that costs nothing, one after the other, each time with somebody else and for something else. Then it lets ten days go by, or until somebody comes. */
export const player = plays('every-free-act', 'uses every act that costs nothing, every ten days', (l) => {
  if (l.talk) return null;
  for (const f of l.v.can) {
    if (f.costs > 0 || f.blocked || f.to.length === 0 || ['wait', 'go', 'seat', 'dismiss', 'threaten'].includes(f.verb)) continue;
    const kind = `${f.verb} ${f.venue}`, nth = l.times(kind), aim = f.aims[nth % Math.max(1, f.aims.length)];
    const act = l.every(9, kind, () => fit(f, { to: f.to[nth % f.to.length]!, ...(aim ? { aim } : {}) }, l.me, l.now));
    if (act) return act;
  }
  return l.home && !l.door[0] ? l.wait(l.now + 10 * 1440) : null;
});
