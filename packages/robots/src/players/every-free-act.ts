import { plays } from '../habit.ts';

/** Everything that costs nothing, one after the other, each time with somebody else and for something else: every day for two years, and later every ten days, or one reign would take minutes. */
export const player = plays('every-free-act', 'uses every act that costs nothing, every day, and after two years every ten days', (l) => {
  if (l.talk) return null;
  const days = l.v.date.year <= 2 ? 1 : 10;
  for (const f of l.v.can) {
    if (f.costs > 0 || f.blocked || f.to.length === 0 || ['wait', 'go', 'seat', 'dismiss', 'threaten'].includes(f.verb)) continue;
    const kind = `${f.verb} ${f.venue}`, nth = l.times(kind), aim = f.aims[nth % Math.max(1, f.aims.length)];
    const act = l.every(days, kind, () => l.fit(f, { to: f.to[nth % f.to.length]!, ...(aim ? { aim } : {}) }));
    if (act) return act;
  }
  l.until = l.now + days * 1440;
  return null;
});
