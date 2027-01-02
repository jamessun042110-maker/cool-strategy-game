/** 06:00 in the yard. Drusk has forty riders behind him. Behind you stands what the night left you, by name. One verb is one breath. */
import type { Goal, View } from '@holds/contracts';
import { form, moment } from './parts/say.ts';
import { DAWN } from './parts/eel-weir.ts';
import { YARD, morning } from './parts/morning.ts';

const { line, saw } = moment(DAWN);
const byTens: Goal = { that: 'moves', who: 'p:drusk', what: 'l:eel-weir', n: 10 };
const forGood: Goal = { that: 'gets', who: 'p:drusk', what: 'l:eel-weir/far-bank' };
const before = ['p:ulpet', 'p:harket', 'p:nessit'] as const;
const say = (verb: 'offer' | 'promise' | 'ask' | 'tell' | 'refuse' | 'threaten' | 'yield', more: Parameters<typeof form>[5]) =>
  form(verb, YARD, 'hall', ['p:drusk'], 5, { seenBy: [...before], ...more });
const base = morning(DAWN, YARD);

export const view = {
  ...base,
  gear: 'breath',
  scene: {
    kind: 'meeting', venue: 'hall', who: ['p:drusk'], leaving: false,
    behind: [
      { of: 'p:drusk', who: null, men: saw(40) },
      { of: 'p:you', who: 'p:ulpet', men: saw(30) },
      { of: 'p:you', who: 'p:nessit', men: null },
    ],
    said: [line('p:drusk', "Our horses have eaten all the grass on our side of the river, and now they're starving. I want to bring them over to your side this morning, with my forty riders. I came ahead to ask you. Will you let us cross?", 'night.far-bank.drusk', { fact: 'f:far-bank' })],
  },
  matters: [
    { about: 'f:far-bank', at: YARD, line: line('p:nessit', 'Drusk, the leader of the riders, is standing in our yard. He wants to talk to you.', 'night.far-bank.here', { fact: 'f:far-bank' }), due: null, nearest: null },
  ],
  names: { ...base.names, 'b:drusk': "Drusk's riders" },
  can: [
    say('offer', {
      about: ['f:ford'], aims: ['settle'], parts: ['by', 'doNot', 'why'], full: 5, nots: [{ aim: 'cross', about: 'l:eel-weir' }],
      goals: { give: [byTens, forGood], want: [{ that: 'pays', who: 'p:drusk', what: 's:silver', n: 12 }], why: ['f:drowned'] },
    }),
    say('refuse', { about: ['f:ford'], parts: ['why'], full: 5, goals: { why: ['f:drowned', { that: 'holds', who: 'p:you', what: 'l:eel-weir' }] } }),
    say('promise', { goals: { give: [byTens, forGood] }, aims: ['promise'], parts: ['by'] }),
    say('ask', { about: ['f:far-bank', 'l:nearly-there', 'p:drusk'], parts: ['about'] }),
    say('tell', { goals: { claim: [{ that: 'comes', who: 'l:long-table', what: 'l:eel-weir' }, { that: 'holds', who: 'p:you', what: 'l:eel-weir' }] } }),
    say('threaten', { goals: { give: [{ that: 'loses', who: 'p:drusk', what: 'b:drusk' }], want: [{ ...byTens, not: true }] } }),
    say('yield', { goals: { give: [forGood] } }),
    form('order', YARD, 'hall', ['p:ulpet', 'p:nessit'], 5, {
      about: ['l:eel-weir/far-bank', 'l:eel-weir/gate'], aims: ['hold', 'guard', 'find-out', 'decide-yourself'], parts: ['aim', 'about', 'doNot', 'ifThen', 'tellMe'],
      full: 5, seenBy: ['p:drusk', 'p:harket'], nots: [{ aim: 'take', about: 'b:drusk' }], goals: { sign: [{ that: 'moves', who: 'b:drusk', what: 'l:eel-weir' }] },
    }),
    form('wait', YARD, 'hall', [], 5),
  ],
} satisfies View;
