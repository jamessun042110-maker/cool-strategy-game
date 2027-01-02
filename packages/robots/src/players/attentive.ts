import type { Int, KnownPlace } from '@holds/contracts';
import { DAY } from '../campaign.ts';
import type { Habit } from '../habit.ts';
import type { Look } from '../look.ts';
import type { Acquaintance } from '../people.ts';
import { able, BY, canAttack, type Tie } from '../skills.ts';

const TIES = Object.keys(BY) as Tie[];
/** How good a tie looks for this place, from what the screen says about it and from what has worked in this reign. */
function promising(l: Look, a: Acquaintance, p: KnownPlace, tie: Tie): Int {
  const { v } = l, heads = [p.holder?.value, p.voice?.value].flatMap((x) => (x ? [a.of(x)] : [])), fond = heads.reduce((n, k) => n + k.yes - 2 * k.no, 0), near = l.seat ? l.days(l.seat, p.id) : 9;
  const sworn = v.vows.some(({ vow, state }) => vow.by === l.me && state.value === 'open' && vow.to.some((x) => x === p.holder?.value || x === p.voice?.value)), free = p.whose.value === null;
  const signs: Record<Tie, Int> = {
    force: sworn || !canAttack(l) ? -20 : (l.men() >= Math.floor(1.6 * l.strength(p)) ? 6 : -6) - 2 * Math.max(0, near - 3) - (p.wall?.value ?? 1),
    safety: (p.garrisoned.value ? -3 : 2) + (near <= 2 ? 1 : -2),
    bread: l.stock('grain') > 4 * l.month ? (v.date.season === 'winter' || v.date.season === 'spring' ? 4 : 2) : -9,
    trade: near <= 2 ? 1 : 0,
    word: (free ? 4 : 1) + Math.max(-4, Math.min(3, fond)),
    office: free ? 0 : -3,
    verdict: heads.some((k) => k.sore !== null) ? 3 : -2,
    name: v.powers.length > 2 ? 0 : 1,
    settlers: (p.households?.value ?? 200) < 120 ? 4 : -4,
    talk: 2,
  };
  return signs[tie] + 3 * l.times(`won by ${tie}`) - 2 * l.times(`lost by ${tie}`);
}
/** One place at a time, by the tie that promises most. After ten weeks without a sign it tries another, and it remembers what has worked. */
const rise = (a: Acquaintance): Habit => (l) => {
  if (l.talk || !l.seat) return null;
  const mine = l.places.map((p) => p.id), notes = l.mem.notes, plan = notes.get('plan')?.split(' ') as [KnownPlace['id'], Tie, string] | undefined;
  const drop = (how: 'won' | 'lost'): void => { l.did(`${how} by ${plan![1]}`); notes.delete('plan'); };
  if (plan && mine.includes(plan[0])) drop('won');
  else if (plan && l.now - Number(plan[2]) > 70 * DAY) { drop('lost'); l.did(`tried ${plan[0]}`); }
  if (!notes.has('plan')) {
    const best = l.others.slice(0, 5).flatMap((p) => TIES.map((tie) => ({ p, tie, n: promising(l, a, p, tie) - 3 * l.times(`tried ${p.id}`) - (l.isDue(90, `no way ${tie} ${p.id}`) ? 0 : 12) - (l.seat ? l.days(l.seat, p.id) : 0) }))).sort((x, y) => y.n - x.n)[0];
    notes.delete('begun');
    if (best) notes.set('plan', `${best.p.id} ${best.tie} ${l.now}`);
  }
  const [at, tie] = (notes.get('plan')?.split(' ') ?? []) as [KnownPlace['id']?, Tie?], target = at && l.place(at);
  const act = target && tie ? BY[tie](l, a, target) : null;
  if (act) notes.set('begun', 'yes');
  // Two weeks at home in which it could not even begin. That says nothing about the tie, only that something else should be tried first.
  else if (plan && notes.has('plan') && !notes.has('begun') && l.home && l.now - Number(plan[2]) > 14 * DAY) { l.did(`no way ${tie} ${at}`); notes.delete('plan'); }
  // What it holds gets a second tie, so that no single death or lost field takes it away.
  return act ?? l.places.filter((p) => p.id !== l.seat).map((p) => BY.word(l, a, p) ?? BY.office(l, a, p)).find((x) => x !== null) ?? null;
};
export const player = able('attentive', 'watches how these people answer, and rises by whatever ties these places will take', rise);
