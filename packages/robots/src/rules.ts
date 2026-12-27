/** Rule lists for the breeder: "in winter, feed the nearest town", one under the other, and the first that applies is played. A recipe, if there is one, can be written like this. */
import { readFileSync } from 'node:fs';
import type { Dice, Int, KnownPlace } from '@holds/contracts';
import type { Habit } from './habit.ts';
import type { Look } from './look.ts';
import { Acquaintance } from './people.ts';
import type { Player } from './player.ts';
import { able, BY, type Tie } from './skills.ts';

export interface Rule { when: string; does: string; where: string }
/** What a list may ask about. Everything is on the screen. */
const WHEN: Record<string, (l: Look) => boolean> = {
  always: () => true,
  winter: (l) => l.v.date.season === 'winter',
  harvest: (l) => l.v.date.season === 'harvest',
  'summer half': (l) => l.v.date.month >= 3 && l.v.date.month <= 9,
  'the store is full': (l) => l.stock('grain') > 4 * l.month,
  'the store is low': (l) => l.stock('grain') < 2 * l.month,
  'the first three years': (l) => l.v.date.year <= 3,
  'after the third year': (l) => l.v.date.year > 3,
  'after the tenth year': (l) => l.v.date.year > 10,
  'few places': (l) => l.places.length < 6,
  'many places': (l) => l.places.length >= 6,
  'more men than they have': (l) => l.others[0] !== undefined && l.men() > l.strength(l.others[0]),
  'somebody waits': (l) => l.v.matters.length > 0,
  'nobody waits': (l) => l.v.matters.length === 0,
  'an enemy is near': (l) => l.v.bands.some((b) => b.whose !== l.power && l.seat !== null && l.days(l.seat, b.at.value) <= 3),
};
const WHERE: Record<string, (l: Look) => KnownPlace[]> = {
  nearest: (l) => l.others.slice(0, 1),
  'near ones': (l) => l.others.slice(0, 4),
  weakest: (l) => [...l.others.slice(0, 10)].sort((a, b) => l.strength(a) - l.strength(b)).slice(0, 1),
  'without a ruler': (l) => l.others.filter((p) => p.whose.value === null).slice(0, 2),
  'of my people': (l) => l.others.filter((p) => p.people === l.v.me.people).slice(0, 2),
  mine: (l) => l.places.filter((p) => p.id !== l.seat),
};
const TIES = Object.keys(BY) as Tie[];

export const random = (dice: Dice, ...key: string[]): Rule => ({ when: dice.pick(Object.keys(WHEN), ...key, 'when'), does: dice.pick(TIES, ...key, 'does'), where: dice.pick(Object.keys(WHERE), ...key, 'where') });
/** A child has the head of one list and the tail of another, and one of its rules may be new, gone, doubled or in another place. */
export function child(a: readonly Rule[], b: readonly Rule[], dice: Dice, key: string, longest: Int = 8): Rule[] {
  const cut = dice.int(0, a.length, key, 'cut'), from = dice.int(0, b.length, key, 'from'), all = [...a.slice(0, cut), ...b.slice(from)], at = dice.int(0, Math.max(0, all.length - 1), key, 'at');
  const change = dice.pick(['new', 'gone', 'moved', 'part', 'none'] as const, key, 'change'), fresh = random(dice, key, 'fresh');
  if (change === 'new' || all.length === 0) all.splice(at, 0, fresh);
  else if (change === 'gone' && all.length > 1) all.splice(at, 1);
  else if (change === 'moved') all.splice(dice.int(0, all.length - 1, key, 'to'), 0, ...all.splice(at, 1));
  else if (change === 'part') { const part = dice.pick(['when', 'does', 'where'] as const, key, 'which'); all[at] = { ...all[at]!, [part]: fresh[part] }; }
  // The same rule twice does nothing the second time.
  return all.filter((r, i) => all.findIndex((x) => x.when === r.when && x.does === r.does && x.where === r.where) === i).slice(0, longest);
}
export const inWords = (all: readonly Rule[]): string => all.map((r) => `${r.when}: ${r.does}, ${r.where}`).join('; ');

/** Does its daily work like every good player and rises by the list alone. */
export const byRules = (id: string, get: () => readonly Rule[]): Player => able(id, 'follows a list of rules that was bred', (a: Acquaintance): Habit => (l) => {
  if (l.talk) return null;
  for (const r of get()) if (WHEN[r.when]!(l)) for (const p of WHERE[r.where]!(l)) { const act = BY[r.does as Tie](l, a, p); if (act) return act; }
  return null;
});
/** Where the night keeps the best list so far. */
export const bred = (): Rule[] | null => { const file = process.env['HOLDS_BRED']; return file ? (JSON.parse(readFileSync(file, 'utf8')) as Rule[]) : null; };
