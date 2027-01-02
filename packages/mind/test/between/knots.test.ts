/** Days in which everything came at once: people.md, section 10. */
import { describe, expect, it } from 'vitest';
import type { Demand, PersonId, PlaceId, Ref } from '@holds/contracts';
import { through } from '../../src/between/knots.ts';
import { Living } from '../life.ts';
import { DAY, say, YOU } from '../world.ts';

const ANN: PersonId = 'p:ann', BO: PersonId = 'p:bo';
/** So many demands that open on day 390 and close on day 392, and both have done something about one of them. Weeks begin on day 400, when it has been over for a while. */
function after(letters: readonly [string, string], { many = 4, works = [ANN, BO], on = 391, told = undefined as Demand['told'] | undefined, at = 'l:hill' as PlaceId, about = at as Ref | null, along = false, serve = true, load = 0 } = {}): Living {
  const w = new Living();
  w.place('l:hill', {});
  w.body(YOU);
  for (const [who, code] of [[ANN, `ESE-${letters[0]}`], [BO, `LII-${letters[1]}`]] as const) { w.person(who, code); w.body(who); w.s.slices.mind.cards[who]!.ownDate = null; w.s.slices.court.seats[who === ANN ? 0 : 1] = who; w.s.slices.mind.inner[who] = { load, started: 0, fuel: 0, sore: 0, eased: 4, mood: null }; }
  if (!serve) w.s.slices.court.seats[1] = null;
  w.s.slices.mind.pairs[`${ANN}|${BO}`] = { since: 0, hardship: null, flipsAt: 54, parts: 9 };
  w.now = on * DAY;
  for (let i = 0; i < many; i++) w.s.slices.affairs.demands.push({ id: `f:d${i}`, from: null, who: null, at: 'l:hill', about: 'l:hill', hurts: 'place', opens: 390 * DAY, closes: 392 * DAY + i, nearest: null, state: 'went', ...(told === undefined ? {} : { told }) });
  for (const who of works) w.fact('order.done', { aim: 'guard' }, { by: who, where: at, act: w.act('order', [who], { say: say('guard', about, along ? { means: { stock: {}, bands: [], people: [BO] } } : {}) }) });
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
    for (let day = 388; day < 420; day++) { w.now = day * DAY; if (through(w.s).length > 0) found.push(day); }
    expect(found).toEqual([394, 395, 396, 397, 398, 399, 400]);
    const other = after(['DCNH', 'HDNC'], { at: 'l:mill' });
    other.pass(1);
    expect(pair(other)).toBeNull();
  });
  it('cost everybody something who worked through them, and those more who were fast together on one job', () => {
    const play = (letters: [string, string], more: Parameters<typeof after>[1] = {}): number[] => { const w = after(letters, more); w.pass(1); return [load(w, ANN), load(w, BO)]; };
    expect(play(['HDNC', 'NCHD'], { many: 0 })).toEqual([0, 0]);
    expect(play(['HDNC', 'NCHD'])).toEqual([1, 1]);
    expect(play(['HDNC', 'NCHD'], { works: [ANN], along: true })).toEqual([2, 2]);
    expect(play(['HDNC', 'NHCD'], { works: [ANN], along: true })).toEqual([1, 1]);
  });
  it('bind whoever went along on the job of somebody else, and nobody who serves another lord', () => {
    const bound = (more: Parameters<typeof after>[1]): string | null => { const w = after(['DCNH', 'HDNC'], more); w.pass(1); return pair(w); };
    expect([bound({ works: [ANN], along: true }), bound({ serve: false })]).toEqual(['f:d3', null]);
  });
  it('and work that names nothing, somewhere else, is for none of them', () => {
    const w = after(['DCNH', 'HDNC'], { at: 'l:mill', about: null });
    w.pass(1);
    expect(pair(w)).toBeNull();
  });
  it('are counted one by one if they follow close on one another', () => {
    const w = after(['DCNH', 'HDNC']);
    for (let i = 0; i < 4; i++) w.s.slices.affairs.demands.push({ ...w.s.slices.affairs.demands[0]!, id: `f:e${i}`, opens: 397 * DAY, closes: 399 * DAY + i });
    w.now = 398 * DAY;
    expect(through(w.s).map((x) => x.fact)).toEqual(['f:d3']);
  });
  it('can be too much for somebody, and then everybody sees it', () => {
    const w = after(['HDNC', 'NCHD'], { load: 9, works: [ANN], along: true });
    w.pass(1);
    expect(w.made.some((f) => f.kind === 'broke-down')).toBe(true);
  });
});
