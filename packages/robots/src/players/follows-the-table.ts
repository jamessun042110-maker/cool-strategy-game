import type { Aim, Bearing, Ref } from '@holds/contracts';
import { next, plays } from '../habit.ts';

const YES: readonly Bearing['pose'][] = ['nodding-fast', 'leaning-in', 'amused', 'moved-closer', 'laughing'];
const NO: readonly Bearing['pose'][] = ['jaw-set', 'looking-down', 'looking-at-door', 'eyes-shut', 'turned-away', 'face-in-hands'];

/** Shows every plan to the table and does what most of the faces say. It does not ask why anybody nods. */
export const player = plays('follows-the-table', 'does what most faces at the table say', (l) => {
  if (!l.home || l.talk) return null;
  const plan = l.mem.notes.get('plan'), f = l.form('show');
  if (plan) {
    l.mem.notes.delete('plan');
    const faces = l.v.table.flatMap((x) => (x ? [x.bearing.pose] : [])), votes = faces.filter((p) => YES.includes(p)).length - faces.filter((p) => NO.includes(p)).length;
    const [aim, about] = plan.split(' ') as [Aim, Ref];
    if (votes > 0) return l.do('order', { aim, about });
  }
  const near = [...l.others.slice(0, 3).map((p): Ref => p.id), ...(l.seat ? [l.seat] : [])];
  const task = next(l, 'show', (f?.about ?? []).filter((x) => near.includes(x)).flatMap((about) => f!.aims.map((aim) => ({ aim, about }))));
  return f && task ? l.every(15, 'show', () => {
    const act = l.do('show', { to: f.to.slice(0, f.upTo ?? 1), ...task });
    if (act) l.mem.notes.set('plan', `${task.aim} ${task.about}`);
    return act;
  }) : null;
});
