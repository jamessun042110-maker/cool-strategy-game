/** Days in which everything came at once: people.md, section 10. */
import { describe, expect, it } from 'vitest';
import type { Demand, PersonId, PlaceId } from '@holds/contracts';
import { through } from '../../src/between/knots.ts';
import { Living } from '../life.ts';
import { DAY, say, YOU } from '../world.ts';

const ANN: PersonId = 'p:ann', BO: PersonId = 'p:bo';
/** So many demands that open on day 390 and close on day 392, and both have done something about one of them. Weeks begin on day 400, when it has been over for a while. */
function after(letters: readonly [string, string], { many = 4, works = [ANN, BO], on = 391, told = undefined as Demand['told'] | undefined, at = 'l:hill' as PlaceId } = {}): Living {
  const w = new Living();
  w.place('l:hill', {});
  w.body(YOU);
  for (const [who, code] of [[ANN, `ESE-${letters[0]}`], [BO, `LII-${letters[1]}`]] as const) { w.person(who, code); w.body(who); w.s.slices.mind.cards[who]!.ownDate = null; }
  w.s.slices.mind.pairs[`${ANN}|${BO}`] = { since: 0, hardship: null, flipsAt: 54, parts: 9 };
  w.now = on * DAY;
  for (let i = 0; i < many; i++) w.s.slices.affairs.demands.push({ id: `f:d${i}`, from: null, who: null, at: 'l:hill', about: 'l:hill', hurts: 'place', opens: 390 * DAY, closes: 392 * DAY + i, nearest: null, state: 'went', ...(told === undefined ? {} : { told }) });
  for (const who of works) w.fact('order.done', { aim: 'guard' }, { by: who, where: at, act: w.act('order', [who], { say: say('guard', at) }) });
  w.now = 400 * DAY;
  w.dues = [{ at: w.now, to: 'mind', what: 'week', data: null }];
  return w;
}
const pair = (w: Living) => w.s.slices.mind.pairs[`${ANN}|${BO}`]!.hardship, load = (w: Living, who: PersonId): number => w.s.slices.mind.inner[who]?.load ?? 0;

describe('days in which everything came at once', () => {
  it('bind two who both did something about it', () => {
    const w = after(['DCNH', 'HDNC']);
    w.pass(1);
    expect(pair(w)).toBe('f:d3');
    w.pass(30);
    expect(pair(w)).toBe('f:d3');
  });
  it('and nobody who did not, or only later, and not if it was no more than usual, or you never heard of it', () => {
    for (const other of [{ works: [ANN] }, { on: 398 }, { many: 3 }, { told: null }]) { const w = after(['DCNH', 'HDNC'], other); w.pass(30); expect(pair(w), JSON.stringify(other)).toBeNull(); }
  });
  it('once, in the week after it ended, and not for work that had nothing to do with it', () => {
    const w = after(['DCNH', 'HDNC']), found: number[] = [];
    for (let day = 388; day < 420; day++) { w.now = day * DAY; if (through(w.s)) found.push(day); }
    expect(found).toEqual([394, 395, 396, 397, 398, 399, 400]);
    const other = after(['DCNH', 'HDNC'], { at: 'l:mill' });
    other.pass(1);
    expect(pair(other)).toBeNull();
  });
  it('cost the two who are fast together something, and nobody else', () => {
    const quiet = after(['HDNC', 'NCHD'], { many: 0 }), fast = after(['HDNC', 'NCHD']), slow = after(['HDNC', 'NHCD']);
    for (const w of [quiet, fast, slow]) w.pass(1);
    for (const who of [ANN, BO]) { expect(load(fast, who)).toBe(load(quiet, who) + 1); expect(load(slow, who)).toBe(load(quiet, who)); }
  });
});
