/** Ten customs for a country, each with the people who keep it. Nobody has two of one set, and nobody has all of them. */
import type { Int, PeopleId, State, Usage } from '@holds/contracts';
import type { Country } from '../region/realms.ts';

/** No package plays these yet. Dealt all the same, they would be told and never happen. Whoever writes the rule for one takes it out here, or tells Land. */
const LATER: ReadonlySet<string> = new Set([
  'first-hay', 'asked-in-person', 'shares-first', 'no-two-quarrels', 'market-news', 'death-walks', 'smoke-line', 'bread-oath', 'cord', 'until-when', 'young-witness', 'carried-fire',
]);

type Dealt = State['slices']['land']['usages'];
export function customs(usages: readonly Usage[], country: Pick<Country, 'settled' | 'moving'>, many: Int, roll: (low: Int, high: Int, ...key: string[]) => Int): Dealt {
  const moving = country.moving.map((m) => m.people), all: PeopleId[] = [...country.settled, ...moving], left = usages.map((u) => u.id).filter((id) => !LATER.has(id)), got: Dealt = [], most = Math.ceil(many / Math.max(1, all.length)) + 1;
  while (left.length > 0 && got.length < many) {
    const u = usages.find((x) => x.id === left[roll(0, left.length - 1, 'custom', String(left.length))])!;
    left.splice(left.indexOf(u.id), 1);
    if (u.of === 'all') { got.push({ people: null, id: u.id }); continue; }
    const sets = (p: PeopleId): boolean => u.set !== undefined && got.some((g) => g.people === p && usages.find((x) => x.id === g.id)?.set === u.set);
    const open = (u.of === 'settled' ? country.settled : u.of === 'moving' ? moving : all).filter((p) => !sets(p) && got.filter((g) => g.people === p).length < most);
    if (open.length > 0) got.push({ people: open[roll(0, open.length - 1, 'keeps', u.id)]!, id: u.id });
  }
  return got;
}
