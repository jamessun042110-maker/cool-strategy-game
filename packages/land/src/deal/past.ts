/** The past of the country, put together one deed after another. Each rests on the others themselves, because numbers would be wrong as soon as one is added. */
import type { Act, FactKind, Goal, Int, Minute, NewFact, Ref } from '@holds/contracts';
import { DAY } from '../calendar.ts';

type Rest<K extends FactKind> = Partial<Omit<NewFact<K>, 'kind' | 'cause' | 'data' | 'at'>> & (NewFact<K>['data'] extends null ? { data?: null } : { data: NewFact<K>['data'] });
export interface Old { at: Minute; fact: NewFact; after: Old[] }
export interface Past {
  add<K extends FactKind>(at: Minute, kind: K, rest: Rest<K>, ...after: Old[]): Old;
  /** The oldest first, because whoever looks something up stops at the first fact that is too old. */
  facts(): NewFact[];
}

export function pastOf(): Past {
  const all: Old[] = [];
  return {
    add(at, kind, rest, ...after) {
      const fact = { where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...rest, at, kind } as unknown as NewFact, old = { at, fact, after };
      all.push(old);
      return old;
    },
    facts() {
      const row = all.map((old, i) => ({ old, i })).sort((a, b) => a.old.at - b.old.at || a.i - b.i).map((x) => x.old), index = new Map(row.map((old, i) => [old, i]));
      return row.map((old) => ({ ...old.fact, cause: old.after.map((x) => index.get(x)!) }) as NewFact);
    },
  };
}

/** So many days before the game began, at some hour. */
export const ago = (days: Int, hour: Int = 9): Minute => -days * DAY + hour * 60;
export const goal = (that: Goal['that'], who: Ref, what: Ref | null = null, n?: Int): Goal => ({ that, who, what, ...(n === undefined ? {} : { n }) });
export const act = (a: Pick<Act, 'by' | 'verb' | 'at'> & Partial<Act>): Act => ({ to: [], venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...a });
export const once = <T>(...lists: readonly (T | null | undefined)[][]): T[] => [...new Set(lists.flat().filter((x): x is T => x !== null && x !== undefined))];
