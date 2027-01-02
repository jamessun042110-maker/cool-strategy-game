/** What a small chief has done to the one his own people would rather follow. One of six is dealt, and each hangs on something that really happened. */
import type { Charge, Int, PersonId } from '@holds/contracts';
import { act, ago, goal, once } from './past.ts';
import type { Ruler, Table } from './rulers.ts';

export const WRONGS = ['lambs', 'spoils', 'nephew', 'grass', 'word', 'wounded'] as const;
/** It took something from them, and nobody has made it good. */
const hurt = (who: PersonId, fn: Charge['fn'], size: Charge['size']): Charge => ({ fn, size, sign: -1, mode: 'pressed', on: [who], harm: true });

export function wrongs(t: Table, x: Ruler): void {
  const { head, seat } = x, who = seat.voice, which = WRONGS[t.roll(0, WRONGS.length - 1, 'wrong', x.r.id)]!;
  if (!who || who === head) return;
  const days = (low: Int, high: Int, key: string): Int => t.roll(low, high, 'wrong', x.r.id, key), seenBy = once([head, who], x.folk([seat])), over = t.country.realms.find((r) => r.id === x.r.under), foe = x.neighbours(20)[0];
  const common = { where: seat.id, by: head, who: [head, who], seenBy };
  switch (which) {
    // Half the lambs went to the ruler above him, and forty tents had thin soup in February.
    case 'lambs': {
      const gone = days(260, 300, 'when'), drawn = t.past.add(ago(gone), 'stock.drawn', { ...common, who: [head], data: { from: seat.id, stock: 'sheep', n: seat.households * 6, to: over?.seat ?? null } });
      t.past.add(ago(days(40, 70, 'hungry')), 'camp.hungry', { ...common, by: null, data: { about: seat.id, n: Math.min(40, seat.households) }, charges: [hurt(who, 'S', 3)] }, drawn);
      return;
    }
    // Three families lost a son on his raid, and he kept what it brought.
    case 'spoils':
      t.past.add(ago(days(180, 420, 'when')), 'raid.done', { ...common, where: foe?.seat ?? seat.id, data: { of: x.r.id, took: { horses: days(40, 90, 'took') } }, charges: [hurt(who, 'R', 3)] });
      return;
    // His nephew killed a herder, and was let go without a price.
    case 'nephew':
      t.past.add(ago(days(90, 400, 'when')), 'judged', { ...common, act: act({ by: head, verb: 'judge', at: seat.id, to: [who] }), charges: [hurt(who, 'L', 3)] });
      return;
    // He took the best winter grass for his own herd.
    case 'grass':
      t.past.add(ago(days(130, 170, 'when')), 'camp.grass-given', { ...common, data: { about: seat.id, n: days(20, 45, 'tents'), word: 'own' }, charges: [hurt(who, 'S', 2)] });
      return;
    case 'word': {
      const words = act({ by: head, verb: 'promise', at: seat.id, to: [who], give: [goal('gets', who, 's:horses', days(8, 20, 'horses'))] }), data = { vow: `v:broken-${seat.id.slice(2)}` } as const;
      const made = t.past.add(ago(days(330, 420, 'promised')), 'vow.made', { ...common, act: words, data });
      t.past.add(ago(days(100, 300, 'broke')), 'vow.broken', { ...common, act: words, data, charges: [hurt(who, 'L', 2)] }, made);
      return;
    }
    // He rode out of a fight and left the wounded lying there.
    case 'wounded': {
      const men: Int = Math.floor(seat.households / 3);
      t.past.add(ago(days(150, 500, 'when'), 15), 'field.lost', { ...common, where: foe?.seat ?? seat.id, data: { of: x.r.id, to: foe?.id ?? null, men: [men, men * 2], lost: days(12, 30, 'lost') }, charges: [hurt(who, 'F', 3)] });
    }
  }
}
