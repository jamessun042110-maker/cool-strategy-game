/** Making one person: a name nobody else has, an age, kin on both sides, a code dealt from where they work, and what they can do. */
import type { Casting, Code, Int, Kin, Minute, PeopleId, Person, PersonId, PlaceId, Setting, Skill } from '@holds/contracts';
import { ageOf, type C, now, YEAR } from '../look.ts';

export const SKILLS: readonly Skill[] = ['command', 'count', 'build', 'heal', 'speak', 'judge', 'scout', 'trade', 'rite', 'ride', 'read'];
/** 5, 15, 30, 30, 15 and 5 of a hundred. The code has no say in it. */
const WEIGHTS = [5, 20, 50, 80, 95, 100] as const;
export function dealt(c: C, ...key: string[]): Int {
  const roll = c.dice.int(1, 100, ...key);
  return WEIGHTS.findIndex((x) => roll <= x);
}

export interface Wanted {
  id: PersonId; at: PlaceId; people: PeopleId; age: Int; setting: Setting;
  sex?: Person['sex']; kin?: Person['kin']; code?: Code | null;
  /** What they live by. It is dealt twice, and the better one stands, because people go where they are good. */
  work?: Skill;
}
/** What the other one is, seen from the other side. */
export const BACK: Record<Kin, Kin> = { parent: 'child', child: 'parent', sibling: 'sibling', spouse: 'spouse', foster: 'foster' };
/** Writes it down with both of them. `as`: what `b` is to `a`. */
export function related(a: PersonId, b: PersonId, as: Kin, c: C): void {
  const put = (x: PersonId, who: PersonId, is: Kin): void => { const p = c.mine.people[x]; if (p && x !== who && !p.kin.some((k) => k.who === who)) p.kin.push({ who, as: is }); };
  put(a, b, as);
  put(b, a, BACK[as]);
}

export function makes(w: Wanted, c: C): Person {
  const born = now(c.s) - w.age * YEAR - c.dice.int(0, 359, 'day', w.id) * 1440, skill: Person['skill'] = {};
  for (const x of SKILLS) {
    const first = dealt(c, 'skill', w.id, x);
    // Whoever has not learnt to heal does not heal. The other ten everybody picks up by living.
    skill[x] = w.work === x ? Math.max(first, dealt(c, 'skill', w.id, x, 'again')) : x === 'heal' ? Math.min(first, 2) : first;
  }
  const p: Person = {
    id: w.id, name: nameFor(w.id, w.people, c), sex: w.sex ?? (c.dice.chance(500, 'sex', w.id) ? 'f' : 'm'), people: w.people, born, dead: null, home: w.at, kin: [],
    code: w.code === undefined ? c.ask.mind.drawCode(w.id, w.setting, c.dice) : w.code, skill, honesty: dealt(c, 'honesty', w.id), courage: dealt(c, 'courage', w.id),
  };
  c.mine.people[w.id] = p;
  for (const k of w.kin ?? []) related(w.id, k.who, k.as, c);
  return p;
}
/** Nobody alive has it. If a people has run out of names, it is one that only children and in-laws elsewhere have. */
function nameFor(id: PersonId, of: PeopleId, c: C): string {
  const names = c.content.peoples.find((x) => x.id === of)?.names ?? c.content.peoples[0]?.names ?? [], taken = new Set<string>(), known = new Set<string>();
  if (names.length === 0) return id.slice(2);
  for (const x in c.mine.people) { const p = c.mine.people[x as PersonId]!; if (p.dead !== null) continue; taken.add(p.name); if (!/^p:(child|mate|born)-/.test(x)) known.add(p.name); }
  const free = names.filter((x) => !taken.has(x)), shared = names.filter((x) => !known.has(x));
  return c.dice.pick(free.length > 0 ? free : shared.length > 0 ? shared : names, 'name', id);
}

/** Where somebody's nature was made, by what they do and where. */
export function settingOf(at: PlaceId, as: Casting['as'] | null, c: C): Setting {
  if (as === 'head' || as === 'council' || as === 'heir') return 'court';
  if (as === 'captain') return 'camp';
  const p = c.s.slices.land.places[at];
  if (!p) return 'town';
  return p.kind === 'fort' ? 'camp' : p.kind === 'shrine' ? 'temple' : p.kind === 'harbour' ? 'market' : p.kind === 'town' && p.households < 200 ? 'farm' : 'town';
}
export const grown = (p: Person | undefined, at: Minute, years: Int = 18): boolean => p !== undefined && p.dead === null && ageOf(p, at) >= years;
export const spouseOf = (p: Person, c: { s: C['s'] }): PersonId | null => p.kin.find((k) => k.as === 'spouse' && c.s.slices.court.people[k.who]?.dead === null)?.who ?? null;
