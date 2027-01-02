/** The View decides the base. Pure, so that a test can hold every canned view against it. */
import type { View } from '@holds/contracts';
import type { Base } from './types.ts';

/** A line nobody has written yet stands there as its key. */
export const isKey = (text: string): boolean => /^\([\w.@:/-]+\)$/.test(text);
/** Somebody has come with news while nobody else is there. They are heard out first, and then the map is there again. */
export const broughtBy = (v: View): string | null => (v.woken && v.woken.by !== null && v.scene.kind === 'map' && !isKey(v.woken.news.text) ? `${v.woken.came}|${v.woken.news.text}` : null);

/**
 * `read`: the midwinter whose accounts the player has put aside, and `met`: whoever has been heard out. The View goes on naming both until
 * something is done.
 */
export function baseOf(v: View, read: number | null = null, met: string | null = null): Base {
  if (v.woken && (met === null || met !== broughtBy(v))) return v.woken.by === null ? 'dark' : v.scene.kind === 'meeting' && v.scene.venue === 'table' ? 'close' : 'woken';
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
export const wholeTable = (b: Base): boolean => ['map', 'letter', 'run', 'woken', 'muster', 'eve', 'field', 'after'].includes(b);
