/** Section 18 of docs/plan/people.md, right to the number. Whoever changes a rule sees here what it does to four people. */
import { describe, expect, it } from 'vitest';
import { ferry } from './ferry.ts';
import { on, write } from './world.ts';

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
