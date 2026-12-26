/** 22:20 on the cellar stair. The same man and the same offer, and nobody else hears it. He has moved closer, and he sounds like somebody else. */
import type { View } from '@holds/contracts';
import { moment, on, pose } from './parts/say.ts';
import { cellar, toOddoc } from './parts/cellar.ts';
import { HEARING, heard, names, oddoc } from './parts/eel-weir.ts';

const NOW = on(1, 22, 20);
const { line, saw } = moment(NOW);
const before = cellar(NOW);

export const view = {
  ...before,
  people: before.people.map((p) => (p.who.id === 'p:oddoc' ? { ...p, who: { ...oddoc, bearing: pose('moved-closer', { habit: 'cup-in-hands' }) } } : p)),
  scene: {
    kind: 'meeting', venue: 'table', who: ['p:oddoc'], leaving: false,
    said: [
      line('p:oddoc', 'They carried him. You tell them to wait.', 'answer.refuses.settle', { fact: 'f:cellar', at: on(1, 22, 10), act: 1 }),
      line('p:oddoc', 'Could he stay under our roof till then? And nobody of yours talks to him?', 'answer.own-way.settle', {
        fact: 'f:hearing', act: 3,
        because: line('p:oddoc', 'If he is gone by the 4th, five men will ask me where.', 'because.fear.R8', { fact: 'f:cellar' }),
      }),
    ],
  },
  strip: [
    ...before.strip,
    { at: HEARING, label: line('p:oddoc', 'He is heard before everybody.', 'strip.vow', { fact: 'f:hearing' }), sure: 'told' },
  ],
  vows: [
    {
      vow: {
        id: 'v:hearing', kind: 'promise', by: 'p:you', to: ['p:oddoc'], heard: [], due: HEARING, state: 'open',
        words: {
          by: 'p:you', verb: 'offer', to: ['p:oddoc'], venue: 'table', at: 'l:eel-weir/cellar', before: [], about: 'f:cellar', say: null,
          give: [heard], want: [{ that: 'dies', who: 'p:caught', what: null, not: true }], until: null,
        },
      },
      state: saw('open'),
      text: 'The man they caught is heard before everybody on the 4th. Till then nobody touches him.',
    },
  ],
  names: { ...names, 'f:hearing': 'the hearing on the 4th', 'v:hearing': 'your word to Oddoc' },
  can: toOddoc(NOW, true),
} satisfies View;
