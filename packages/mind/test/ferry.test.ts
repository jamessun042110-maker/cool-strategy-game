/** Section 18 of docs/plan/people.md, right to the number. Whoever changes a rule sees here what it does to four people. */
import type { MindApi, Decision, Goal } from '@holds/contracts';
import { describe, expect, it } from 'vitest';
import { charge } from '../src/person/charge.ts';
import { decide } from '../src/person/decide.ts';
import { temptation } from '../src/person/fill.ts';
import { own } from '../src/person/own.ts';
import { ferry } from './ferry.ts';
import { DAY, goal, on, say, write, YOU } from './world.ts';

const FOUR = ['p:bredo', 'p:radda', 'p:oshenne', 'p:corrow'] as const;

describe('one judgement at Low Ferry', () => {
  const { w, judgement } = ferry();
  it('is made of six charges', () => {
    expect(judgement.charges.map(write)).toEqual(['L+2 pressed', 'F-3 pressed!', 'S-2 gave', 'R-2 pressed!', 'E-2 shown', 'P-1 shown']);
    expect(on(judgement.charges, 'p:morl')).toEqual(['L+2 pressed', 'F-3 pressed!']);
    expect(on(judgement.charges, 'p:radda')).toEqual(['L+2 pressed', 'F-3 pressed!', 'R-2 pressed!']);
    expect(on(judgement.charges, 'p:corrow')).toEqual(['S-2 gave']);
    expect(on(judgement.charges, 'p:bredo')).toEqual([]);
  });
  const read = (who: (typeof FOUR)[number]): unknown => {
    const r = w.reads(who, judgement);
    return { as: r.as, sentence: r.stance.sentence.line, load: r.inner.load, wounded: r.stance.injuries.length > 0, because: r.because.map((x) => `${x.weight} ${x.kind}`) };
  };
  it('Bredo: the same measure for everyone', () => expect(read('p:bredo')).toEqual({ as: 'sign-of-you', sentence: 'sentence.L1.good', load: 0, wounded: false, because: ['3 manner'] }));
  it('Radda: he shames his own before strangers', () => expect(read('p:radda')).toEqual({ as: 'insult', sentence: 'sentence.F1.bad', load: 3, wounded: true, because: ['-3 injury', '-3 hurts-loved', '-1 manner'] }));
  it('Oshenne: the oath of her shrine is honoured', () => expect(read('p:oshenne')).toEqual({ as: 'sign-of-you', sentence: 'sentence.E1.good', load: 1, wounded: false, because: ['2 manner', '2 kept-word'] }));
  it('Corrow: what is hidden comes out', () => expect(read('p:corrow')).toEqual({ as: 'warning', sentence: 'sentence.none', load: 1, wounded: false, because: ['-2 fear'] }));
});

describe('two weeks later: hold the ford', () => {
  function later(): ReturnType<typeof ferry> & { order(more?: Parameters<typeof say>[2]): { does: Decision['does']; asksFor: Goal | null; load: number; charges: string[]; because: string[] } } {
    const all = ferry(), { w, judgement } = all;
    Object.assign(w.kit.ask.mind, { charge, hold: () => ({ margin: 0 }) } as unknown as Partial<MindApi>);
    for (const who of FOUR) w.reads(who, judgement);
    w.now += 14 * DAY;
    w.s.slices.mind.inner['p:radda']!.load -= 1;
    return {
      ...all,
      order(more = {}) {
        const told = say('hold', 'l:ford', { doNot: { aim: 'cross', about: 'l:ford' }, means: { stock: {}, bands: ['b:morl'], people: [] }, left: ['ifThen', 'why'], ...more });
        const f = w.does('order', ['p:radda'], { before: ['p:bredo', 'p:corrow'], say: told }, 'order.given'), r = w.reads('p:radda', f), d = decide(w.kit, 'p:radda', f.act!, w.s);
        w.fact('answered', { does: d.does, asksFor: d.asksFor }, { by: 'p:radda', who: [YOU], act: f.act, seenBy: [YOU, 'p:radda'] });
        return { does: d.does, asksFor: d.asksFor, load: r.inner.load, charges: f.charges.map(write), because: d.because.map((x) => `${x.weight} ${x.kind}`) };
      },
    };
  }
  const camp = (w: ReturnType<typeof ferry>['w']) => w.act('go', [], { by: 'p:radda', at: 'l:ford', say: say('cross', 'l:ford') });
  const job = (does: Decision['does'], more: Parameters<typeof say>[2] = {}) => ({ say: say('hold', 'l:ford', { doNot: { aim: 'cross', about: 'l:ford' }, ...more }), by: YOU, does });

  it('she refuses to your face, names a price, and flares', () => {
    expect(later().order()).toEqual({
      does: 'refuses', asksFor: goal('gets', 'p:morl', 'b:morl'), load: 5, charges: ['F+2 asked', 'T+1 asked', 'L+1 pressed'], because: ['2 want', '-2 injury', '-1 sentence-bad'],
    });
  });
  it('Morl given back before all', () => {
    const { w, theft, order } = later();
    order();
    w.now += DAY;
    const back = w.does('judge', ['p:morl'], { before: [...FOUR, 'p:widow'], about: theft.id, give: [goal('gets', 'p:morl', 'b:morl')] }, 'judged');
    for (const who of ['p:bredo', 'p:radda', 'p:corrow'] as const) w.reads(who, back);
    const stance = (who: 'p:bredo' | 'p:radda') => w.s.slices.mind.stances[who]!.find((x) => x.about === YOU)!;
    expect(stance('p:bredo').sentence.line).toBe('sentence.L1.bad');
    expect(stance('p:radda').injuries[0]!.repairedBy).toBeNull();
    expect(order()).toMatchObject({ does: 'usual', because: ['2 want', '-2 injury', '-1 sentence-bad'] });
    const t = temptation('p:radda', camp(w), job('usual'), w.s);
    expect(t.sum).toBe(3);
  });
  it('or have her to supper: she does it her way', () => {
    const { w, order } = later();
    w.reads('p:radda', w.does('see', ['p:radda'], { venue: 'table' }, 'met'));
    expect(w.s.slices.mind.stances['p:radda']![0]!.injuries[0]!.repairedBy).not.toBeNull();
    expect(order()).toMatchObject({ does: 'own-way', because: ['2 want', '-1 sentence-bad'] });
    expect(temptation('p:radda', camp(w), job('own-way'), w.s).sum).toBe(2);
  });
  it('on the ninth day the ban and the reason still count', () => {
    const goes = (full: boolean, homeAgain = false): boolean => {
      const { w, judgement } = later(), told = say('hold', 'l:ford', { at: 'l:ford', doNot: { aim: 'cross', about: 'l:ford' }, ...(full ? { why: judgement.id, ifThen: { sign: goal('is-away', 'w:them', 'l:ford'), then: 'send-word' as const } } : {}) });
      w.reads('p:radda', w.does('see', ['p:radda'], { venue: 'table' }, 'met'));
      const order = w.does('order', ['p:radda'], { say: told }, 'order.given'), act = w.act('go', [], { by: 'p:radda', at: 'l:ford', say: told });
      w.fact('answered', { does: 'as-you-would', asksFor: null }, { by: 'p:radda', who: [YOU], act: order.act });
      w.fact('order.done', { aim: 'hold' }, { by: 'p:radda', act, cause: [order.id] });
      w.now += 9 * DAY;
      w.s.slices.time.bodies['p:radda'] = { at: homeAgain ? w.s.slices.court.people['p:radda']!.home : 'l:ford', doing: null, paused: null, then: [] };
      return own(w.kit, 'p:radda', w.s, [camp(w)]) !== null;
    };
    expect([goes(false), goes(true), goes(true, true)]).toEqual([true, false, true]);
  });
  it('a meal does nothing for Bredo', () => {
    const { w, judgement } = later(), x = w.s.slices.mind.stances['p:bredo']!.find((y) => y.about === YOU)!;
    x.injuries.push({ fact: judgement.id, repairedBy: null });
    w.reads('p:bredo', w.does('see', ['p:bredo'], { venue: 'table' }, 'met'));
    expect(w.s.slices.mind.stances['p:bredo']!.find((y) => y.about === YOU)!.injuries[0]!.repairedBy).toBeNull();
  });
  it('a reason and an if, and then somebody else', () => {
    const { w, judgement } = later();
    w.reads('p:radda', w.does('see', ['p:radda'], { venue: 'table' }, 'met'));
    const full = job('as-you-would', { why: judgement.id, ifThen: { sign: goal('is-away', 'w:them', 'l:ford'), then: 'send-word' } });
    expect(temptation('p:radda', camp(w), full, w.s).sum).toBe(-1);
    expect(temptation('p:bredo', camp(w), { say: say('hold', 'l:ford'), by: YOU, does: 'usual' }, w.s).sum).toBeLessThan(1);
  });
});
