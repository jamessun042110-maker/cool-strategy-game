/** The View decides the base. Pure, so that a test can hold every canned view against it. */
import type { View } from '@holds/contracts';
import type { Base } from './types.ts';

/** `read`: the midwinter whose accounts the player has put aside. The View goes on naming it until something is done. */
export function baseOf(v: View, read: number | null = null): Base {
  if (v.woken) return v.woken.by === null ? 'dark' : 'woken';
  if (v.pause === 'midwinter' && read !== v.now) return 'midwinter';
  const { scene } = v;
  switch (scene.kind) {
    case 'meeting': return isNaming(v) ? 'name' : ({ hall: 'hall', table: 'close', road: 'road', letter: 'letter' } as const)[scene.venue];
    case 'muster': return 'muster';
    case 'field': return ({ eve: 'eve', day: 'field', after: 'after' } as const)[scene.phase];
    case 'end': return scene.stage;
    case 'map': break;
  }
  if (v.captive) return 'tent';
  return isNaming(v) ? 'name' : 'map';
}
/** The one question of the first night that is about you: a `name` whose object is yourself. */
export const namingForm = (v: View) => v.can.find((f) => f.verb === 'name' && f.about.includes(v.me.id) && !f.blocked);
const isNaming = (v: View) => namingForm(v) !== undefined;

/** Over these the leaves of the game stay shut, because nothing can be decided there. */
export const onlyReport = (b: Base): boolean => b === 'run' || b === 'they-come' || b === 'years-after';
/** Bases that keep the whole table: seats, map or ground, strip, hem and foot. */
export const wholeTable = (b: Base): boolean => ['map', 'hall', 'letter', 'run', 'woken', 'muster', 'eve', 'field', 'after'].includes(b);
