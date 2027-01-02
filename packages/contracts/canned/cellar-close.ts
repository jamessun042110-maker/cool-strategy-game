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
      line('p:oddoc', "No. My men carried the old warden's body out of the river tonight. They want this man punished now, and I can't ask them for less.", 'answer.refuses.settle', { fact: 'f:cellar', at: on(1, 22, 10), act: 1 }),
      line('p:oddoc', "All right, I agree, but on two conditions. Until the hearing, the prisoner stays in the ferrymen's house, and none of your people talk to him. Is that all right with you?", 'answer.own-way.settle', {
        fact: 'f:hearing', act: 3,
        because: line('p:oddoc', 'If the prisoner disappears before then, my men will blame me for it.', 'because.fear.R8', { fact: 'f:cellar' }),
      }),
    ],
  },
  strip: [
    ...before.strip,
    { at: HEARING, label: line('p:oddoc', 'The prisoner gets his hearing, in front of the whole town.', 'strip.vow', { fact: 'f:hearing' }), sure: 'told' },
  ],
  vows: [
    {
      vow: {
        id: 'v:hearing', kind: 'promise', by: 'p:you', to: ['p:oddoc'], heard: [], due: HEARING,
        words: {
          by: 'p:you', verb: 'offer', to: ['p:oddoc'], venue: 'table', at: 'l:eel-weir/cellar', before: [], about: 'f:cellar', say: null,
          give: [heard], want: [{ that: 'dies', who: 'p:caught', what: null, not: true }], until: null,
        },
      },
      state: saw('open'),
      text: 'The prisoner gets a hearing in front of the whole town on the 4th. Until then, nobody may hurt him.',
    },
  ],
  names: { ...names, 'f:hearing': 'the hearing on the 4th', 'v:hearing': 'your promise to Oddoc' },
  can: toOddoc(NOW, true),
} satisfies View;
