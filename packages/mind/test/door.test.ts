/** The doorkeeper and the calendar: docs/plan/time-and-trouble.md, sections 8 and 5. */
import { describe, expect, it } from 'vitest';
import type { Code, Fact, Heard, Standing } from '@holds/contracts';
import { wake, when } from '../src/person/hold.ts';
import { DAY, goal, World, YOU } from './world.ts';

const HOUR = 60, NOON = 40 * DAY + 12 * HOUR, NIGHT = 40 * DAY + 23 * HOUR;
/** Somebody of `code` keeps the door, and a messenger brings the news at `at`. */
function door(code: Code, at: number, life: Parameters<World['person']>[3] = {}): { w: World; tells: (f: Fact, standing?: Standing[]) => ReturnType<ReturnType<typeof wake>> } {
  const w = new World();
  w.now = at;
  w.person('p:door', code, { home: 'l:ferry/house' }, life);
  w.person('p:boy', 'SEI-HNCD');
  w.place('l:ferry', { holder: YOU });
  w.place('l:far', { holder: 'p:lord', answersTo: 'w:lord' });
  w.s.slices.court.doorkeeper = 'p:door';
  return {
    w,
    tells: (f, standing = []) => {
      const h: Heard = { fact: f.id, as: f.data, from: 'p:boy', at: w.now, how: 'told' };
      (w.s.slices.court.heard['p:door'] ??= []).push(h);
      return wake(w.kit)('p:door', h, standing, w.s);
    },
  };
}

describe('would they stop the clock for that', () => {
  it('their own child counts most, a stranger far away not at all', () => {
    const { w, tells } = door('ESE-DCNH', NOON, { caresFor: ['p:child'] });
    expect(tells(w.fact('person.taken', { by: 'w:lord' }, { by: null, who: ['p:child'], where: 'l:far' })).wake).toBe(true);
    expect(tells(w.fact('person.taken', { by: 'w:lord' }, { by: null, who: ['p:stranger'], where: 'l:far' })).wake).toBe(false);
  });
  it('the first letter decides about a thing that is only yours', () => {
    const said = (code: Code): boolean => { const { w, tells } = door(code, NOON); return tells(w.fact('store.short', { sacks: 40 }, { by: null })).wake; };
    expect(['D', 'C', 'N', 'H'].map((l) => said(`LSI-${l}${'DCNH'.replace(l, '')}`))).toEqual([false, true, false, false]);
  });
  it('asleep it takes five points', () => {
    const { w, tells } = door('ESE-DCNH', NIGHT, { caresFor: ['p:child'] });
    expect(tells(w.fact('person.taken', { by: 'w:lord' }, { by: null, who: ['p:child'], where: 'l:far' })).wake).toBe(false);
  });
  it('a word left with them is obeyed, and a word to hold it takes three away', () => {
    const { w, tells } = door('ESE-DCNH', NIGHT, { caresFor: ['p:child'] }), about = { about: 'p:child', kind: null } as const;
    const f = (): Fact => w.fact('person.taken', { by: 'w:lord' }, { by: null, who: ['p:child'], where: 'l:far' });
    expect(tells(f(), [{ does: 'wake', ...about }])).toMatchObject({ wake: true, because: [{ kind: 'order' }] });
    w.now = NOON;
    expect(tells(f(), [{ does: 'hold', ...about }]).wake).toBe(false);
  });
  it('scolded twice they stop coming, thanked twice they come', () => {
    const run = (thanked: boolean): boolean => {
      const { w, tells } = door('ESE-DCNH', NOON - 20 * DAY);
      for (let i = 0; i < 2; i++) {
        const f = w.fact('wake', null, { by: 'p:door', who: [YOU] });
        if (thanked) w.does('name', ['p:door'], { about: f.id });
        else w.fact('said', { claims: null }, { who: ['p:door'], charges: [{ fn: 'R', size: 2, sign: -1, mode: 'pressed', on: ['p:door'], harm: true }] });
        w.now += 5 * DAY;
      }
      return tells(w.fact('store.short', { sacks: 40 }, { by: null })).wake;
    };
    expect([run(true), run(false)]).toEqual([true, false]);
  });
  it('what is held is told after a week, on the first, after ten days or three weeks', () => {
    const days = (code: Code): number => { const { w, tells } = door(code, 45 * DAY); return (tells(w.fact('fire', null, { by: null, where: 'l:far' })).tellBy - w.now) / DAY; };
    expect(['D', 'C', 'N', 'H'].map((l) => days(`LSI-${l}${'DCNH'.replace(l, '')}`))).toEqual([7, 21, 15, 10]);
  });
  it('gives a reason that rests on the news', () => {
    const { w, tells } = door('LII-NHDC', NOON, { fear: goal('loses', 'l:ferry', 's:grain') }), f = w.fact('store.short', { sacks: 40 }, { by: null });
    expect(tells(f).because[0].fact).toBe(f.id);
  });
});

describe('the date somebody gives', () => {
  /** Days from now that somebody of this type names for a thing due in 60 days, and in 20. */
  const says = (type: string, skill = 0): number[] => [60, 20].map((n) => {
    const w = new World();
    w.now = 3 * DAY;
    w.person('p:one', `${type}-DCNH`, { skill: { count: skill } });
    return (when('p:one', w.now + n * DAY, w.s).says - w.now) / DAY;
  });
  it('follows the place of T', () => {
    expect(says('IEI')).toEqual([60, 20]);
    expect(says('LII')).toEqual([60, 20]);
    expect(says('SEI')).toEqual([57, 17]);
    expect(says('LSI')).toEqual([45, 20]);
    expect(says('EIE')).toEqual([54, 18]);
    expect(says('ESE')).toEqual([40, 13]);
    expect([[45, 15], [75, 25]]).toContainEqual(says('ILE'));
  });
  it('errs less the better they count, and not at all at five', () => {
    expect(says('ESE', 3)[0]).toBe(52);
    for (const type of ['ILE', 'SEI', 'ESE', 'LSI', 'EIE']) expect(says(type, 5)).toEqual([60, 20]);
  });
  it('repeats whoever told them last, where T is the sixth', () => {
    const w = new World(), due = 60 * DAY;
    w.person('p:one', 'SEE-DCNH');
    w.person('p:cook', 'ESE-DCNH');
    w.s.slices.court.heard['p:one'] = [{ fact: 'f:0', as: null, from: 'p:cook', at: 0, how: 'told' }];
    expect(when('p:one', due, w.s).says).toBe(when('p:cook', due, w.s).says);
  });
});
