/** What the camp page shows, from what the rules know: the workshops and quarters with their people, and the count. */
import type { CampKind } from '@holds/cloth';
import type { Claim, Counted, View } from '@holds/contracts';
import { plain, type CampSight, type Plain } from '../plainly.ts';
import { nameOf } from '../say.ts';
import { CAMP, COUNTED, theDay } from '../words.ts';

/** Which picture of the sewn camp stands for which workshop or quarter. What has no picture is named beside it. */
const SHOWS: Record<string, CampKind> = { 'q:house': 'khan', 'q:widows': 'felt', 'q:circle': 'families', 'c:smiths': 'smiths', 'c:bows': 'bows', 'q:newcomers': 'newcomers', 'q:guard': 'horses' };
/** What you look at first, in this order. */
const FIRST: readonly [Counted['what'], Counted['per']][] = [['riders', 'all'], ['horses', 'all'], ['bows', 'all'], ['arrows', 'rider'], ['armour', 'all'], ['lances', 'all'], ['iron', 'all'], ['felt', 'all'], ['food', 'days']];
const kindOf = (id: string): string => id.replace(/@.*$/, '');
const some = (c: Claim<number> | null): number | null => c?.value ?? null;

export function campOf(v: View): NonNullable<Plain['campPage']> | null {
  const written = plain(v).campPage;
  if (written || !v.camp) return written ?? null;
  const { crafts, quarters } = v.camp, tents = (kind: string) => some(quarters.find((q) => q.kind === kind)?.tents ?? null) ?? 0;
  const all = [
    ...quarters.map((q) => ({ key: kindOf(q.id), sight: { id: q.spot, tents: some(q.tents) ?? 0, busy: 1 as const, name: q.name, now: null } })),
    ...crafts.map((c) => ({ key: kindOf(c.id), sight: { id: c.spot, tents: c.kind === 'smiths' ? tents('smiths') : 8, busy: c.held ? 1 as const : 2 as const, stock: 1 as const, name: c.name, now: c.held?.text ?? null } })),
  ];
  const places = all.flatMap(({ key, sight }): CampSight[] => { const kind = SHOWS[key]; return kind ? [{ ...sight, kind }] : []; }), others = all.filter(({ key }) => !SHOWS[key] && key !== 'q:smiths').map(({ sight }): CampSight => ({ ...sight, kind: 'stores' }));
  const counted = v.count ?? [], have = FIRST.flatMap(([what, per]) => {
    const c = counted.find((x) => x.what === what && x.per === per);
    if (!c?.n) return [];
    const n = per === 'days' ? CAMP.days(c.n.value) : c.n.value.toLocaleString('en-GB');
    return [{ n, of: per === 'rider' ? CAMP.each(COUNTED[what] ?? what) : COUNTED[what] ?? what, says: c.note?.text ?? (c.was !== null && c.was !== c.n.value ? CAMP.more(c.n.value - c.was) : null), ...(c.low ? { low: true as const } : {}) }];
  });
  const by = counted.find((c) => c.n)?.n;
  return { title: CAMP.title(nameOf(v, v.camp.at)), sub: CAMP.sub(quarters.reduce((n, q) => n + (some(q.tents) ?? 0), 0)), places, others, have, counted: by ? CAMP.by(by.saidBy && nameOf(v, by.saidBy), theDay(by.asOf)) : null };
}
