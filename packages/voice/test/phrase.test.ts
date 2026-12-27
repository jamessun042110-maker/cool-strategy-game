import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { content } from '@holds/contracts/content';
import { view } from '@holds/contracts/canned/night-two';
import { phraser } from '@holds/voice';
import { index } from '../src/lines.ts';
import { fill, number, words } from '../src/words.ts';
import type { Bearing, Goal, Ref, Sentence, View } from '@holds/contracts';

const phrase = phraser(content.lines);
const night = view as View;
const say = (part: Parameters<typeof phrase>[1], value: Parameters<typeof phrase>[2]) => phrase(night, part, value);
const goal = (that: Goal['that'], who: Ref, what: Ref | null, more: Partial<Goal> = {}) => say('give', { that, who, what, ...more });

describe('the parts of a sentence', () => {
  it('names people, things and places as they stand in a sentence', () => {
    expect([say('to', 'p:dorrem'), say('to', 'p:you'), say('about', 'f:drowned'), say('at', 'l:eel-weir'), say('at', 'l:eel-weir/cellar'), say('at', 'l:eel-weir/far-bank')])
      .toEqual(['Dorrem', 'me', 'how the old warden drowned', 'at Eel Weir', 'in the cellar', 'on the far bank']);
  });
  it('says days as people do, and never an hour', () => {
    const on = (day: number, hour: number) => (day - 1) * 1440 + hour * 60;
    expect([say('until', on(2, 6)), say('until', on(2, 18)), say('by', on(4, 18)), say('day', on(2, 18)), say('until', on(3, 2) - 1)])
      .toEqual(['until first light', 'until dusk', 'by the 4th', 'the 2nd', 'until the middle of the night']);
    expect(say('by', on(42, 6))).toMatch(/^by the 12th/);
    expect(say('day', on(-80, 6))).toMatch(/^the 10th.*(?:year|months) ago|last year$/);
  });
  it('speaks as the leader', () => {
    expect(goal('holds', 'p:you', 'l:eel-weir')).toBe('Eel Weir is mine');
    expect(goal('learns', 'l:eel-weir', 'v:barn')).toBe('Eel Weir learns what Nessit promised Ulpet');
    expect(phrase({ ...night, names: { ...night.names, 'f:what-for': 'what you came for' } }, 'claim', { that: 'learns', who: 'l:eel-weir', what: 'f:what-for' }))
      .toBe('Eel Weir learns what I came for');
    expect(goal('returns', 's:grain', 'p:you', { n: 40 })).toBe('I get forty sacks back');
  });
  it('blames people as people do, and lets a verb follow its word', () => {
    expect([goal('breaks', 'p:you', 'b:drusk'), goal('breaks', 'p:drusk', 'b:drusk'), goal('breaks', 'p:drusk', null), goal('breaks', 'v:barn', null)])
      .toEqual(['it was my fault', 'Drusk let some men down', 'it was the fault of Drusk', 'what Nessit promised Ulpet is broken']);
    const e = { now: 0, i: null, you: null, name: () => 'you', they: () => undefined };
    expect(words(index(content.lines)).goal({ that: 'holds', who: 'p:who', what: null, not: true }, e)).toBe('you give way');
  });
  it('says what somebody would give or get', () => {
    expect([
      goal('pays', 'p:caught', 's:silver', { n: 30 }), goal('dies', 'p:caught', null, { not: true }), goal('comes', 'l:eel-weir/gate', 'l:eel-weir'),
      goal('comes', 'l:eel-weir/gate', 'l:eel-weir', { not: true }), goal('is-asked', 'n:river', 'l:eel-weir/yard'), goal('is-away', 'p:caught', 'l:eel-weir'),
      goal('moves', 'p:drusk', 'l:eel-weir', { n: 10 }), goal('returns', 's:grain', 'p:ulpet'), goal('gets', 'p:you', 'b:drusk', { n: 2 }), goal('gets', 'p:nessit', 't:rest'),
    ].map(x => x.replace('the man in the cellar', 'the man they caught'))).toEqual([
      'the man they caught pays thirty weights of silver', 'the man they caught stays alive', 'the gate is open', 'the gate stays shut',
      'the river people have a say in the yard', 'the man they caught is gone from Eel Weir', 'Drusk comes over, ten at a time', 'Ulpet gets grain back',
      'I get two of some men', 'Nessit gets some rest',
    ]);
  });
  it('makes whole sentences of what must not happen, of a sign, a report and a reason', () => {
    const means: Sentence['means'] = { stock: { hands: 40, grain: 1 }, bands: [], people: ['p:dorrem'] };
    expect([
      say('doNot', { aim: 'open', about: 'l:eel-weir/gate' }), say('doNot', { aim: 'promise', about: null }), say('ifThen', { sign: { that: 'comes', who: 'p:drusk', what: null }, then: 'come-back' }),
      say('tellMe', 'when-changed'), say('why', 'f:shut-gate'), say('why', { that: 'holds', who: 'l:eel-weir', what: 's:grain' }), say('means', means),
      say('means', { stock: {}, bands: [], people: [] }), say('aim', 'find-out'),
    ]).toEqual([
      'And don\'t open the gate.', 'And don\'t promise anything.', 'If Drusk comes, come back.', 'Tell me when it changes.', 'Because of the people at the gate.',
      'So that nobody at Eel Weir goes hungry.', 'with Dorrem, forty hands and one sack', 'with whatever is there', 'find out about',
    ]);
  });
  it('tells what a body shows, the strongest thing first', () => {
    const b = (more: Partial<Bearing>): Bearing => ({ pose: 'still', at: null, tired: 0, hands: null, ...more });
    expect([b({}), b({ tired: 3, habit: 'square' }), b({ habit: 'square' }), b({ pose: 'looking-at', at: 'p:ulpet' }), b({ pose: 'looking-at' }), b({ pose: 'leaning-in', tired: 3 })].map((x) => say('pose', x)))
      .toEqual(['sits quite still', 'is falling asleep', 'stands square to you', 'looks at Ulpet', 'looks from one to the other', 'leans in']);
  });
  it('leaves no gap, whatever kind of thing is put in', () => {
    const those: Goal['that'][] = ['holds', 'gets', 'loses', 'dies', 'returns', 'learns', 'marries', 'stays', 'pays', 'is-shamed', 'is-asked', 'is-away', 'comes', 'moves', 'breaks'];
    const things: Ref[] = [
      'p:x', 'p:you', 'l:x', 'l:x/gate', 'l:x/cellar', 'r:x', 'w:x', 'n:x', 'b:x', 'f:x', 'v:x', 'a:x', 'j:x@l:x', 'x:left', 't:rest', 't:freedom', 't:health', 't:seat', 's:grain', 's:silver', 's:hands',
    ];
    const bad: string[] = [];
    for (const that of those) for (const who of things) for (const what of [null, ...things]) for (const not of [true, false]) for (const n of [undefined, 1, 40]) {
      const text = goal(that, who, what, { ...(not && { not }), ...(n && { n }) });
      if (!/^[\w'][\w', -]+$/.test(text) || /\bI (?:is|are|has|\w+s)\b(?<!always)/.test(text)) bad.push(`${that} ${who} ${what} ${not} ${n}: ${text}`);
    }
    expect(bad.slice(0, 10)).toEqual([]);
  });
});

describe('every canned view', () => {
  const folder = new URL('../../contracts/canned/', import.meta.url);
  it.each(readdirSync(folder).filter((n) => n.endsWith('.ts')).map((n) => n.slice(0, -3)))('%s can be said in full', async (file) => {
    const { view: v } = (await import(`../../contracts/canned/${file}.ts`)) as { view: View };
    const all: string[] = [];
    for (const f of v.can) {
      for (const to of f.to) all.push(phrase(v, 'to', to));
      for (const about of f.about) all.push(phrase(v, 'about', about));
      for (const aim of f.aims) all.push(phrase(v, 'aim', aim));
      for (const x of f.nots ?? []) all.push(phrase(v, 'doNot', x));
      for (const x of f.untils ?? []) all.push(phrase(v, 'until', x));
      for (const part of ['give', 'want', 'claim'] as const) for (const x of f.goals?.[part] ?? []) all.push(phrase(v, part, x));
      for (const x of f.goals?.why ?? []) all.push(phrase(v, 'why', x));
      for (const x of f.goals?.sign ?? []) all.push(phrase(v, 'ifThen', { sign: x, then: 'send-word' }));
    }
    for (const face of [v.me, ...v.people.map((p) => p.who)]) all.push(phrase(v, 'pose', face.bearing));
    expect(all.filter((t) => t === '' || /[{}[\]<>|_]|undefined/.test(t))).toEqual([]);
  });
});

describe('small words', () => {
  it('counts in words', () => {
    expect([0, 7, 21, 40, 100, 312, 1250, 2000, 2450, 12007, 1007].map(number)).toEqual([
      'no', 'seven', 'twenty-one', 'forty', 'one hundred', 'three hundred and twelve', 'twelve hundred and fifty', 'two thousand', 'two thousand four hundred and fifty',
      'twelve thousand and seven', 'one thousand and seven',
    ]);
  });
  it('lets the verb agree', () => {
    expect([0, 1, 2].map((form) => fill('{who} [is|are|am] here', { who: 'X' }, form))).toEqual(['X is here', 'X are here', 'X am here']);
    expect(fill('{who} [holds|hold]', { who: 'I' }, 2)).toBe('I hold');
  });
});
