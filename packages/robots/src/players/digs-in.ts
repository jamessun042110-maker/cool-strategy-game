import { call, march, plays } from '../habit.ts';

/** In the field it stands until the enemy has nothing left behind the line, and then sends its own reserve round the side. */
export const player = plays('digs-in', 'digs in, waits until their reserve is spent, and then strikes from the side; alone, it seeks battle for that', (l) => {
  const { scene } = l.v;
  if (scene.kind !== 'field') return null;
  const theirs = scene.see.filter((x) => x.side === 'theirs' && x.part === 'reserve'), spent = scene.phase === 'day' && theirs.length > 0 && theirs.every((x) => x.stance === 'gone' || x.stance === 'running');
  return (spent ? l.do('loose', { about: 'x:left' }) ?? l.do('loose', { about: 'x:right' }) ?? l.do('loose') : null) ?? l.do('stand');
}, { alone(l) {
  if (!l.home || l.talk) return null;
  for (const p of l.others.slice(0, 4)) { const act = march(l, p.id, 'take', Math.floor(l.strength(p) / 2)) ?? call(l, p.id, 'take'); if (act) return act; }
  return null;
} });
