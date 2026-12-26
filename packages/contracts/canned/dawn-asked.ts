/** 06:05. The riders are crossing by tens. The heads of both families ask, before everybody, what you came for. The answer stays open until the reign ends. */
import type { View } from '@holds/contracts';
import { form, moment } from './parts/say.ts';
import { DAWN } from './parts/eel-weir.ts';
import { YARD, morning } from './parts/morning.ts';

const NOW = DAWN + 5;
const { line, saw } = moment(NOW);
const base = morning(NOW, YARD);

export const view = {
  ...base,
  gear: 'breath',
  scene: {
    kind: 'meeting', venue: 'hall', who: ['p:ulpet', 'p:harket'], leaving: false,
    behind: [{ of: 'p:ulpet', who: null, men: saw(30) }, { of: 'p:you', who: 'p:nessit', men: null }],
    said: [
      line('p:drusk', 'First ten now. The last are over by noon.', 'answer.own-way.settle', { fact: 'f:ford', at: DAWN }),
      line('p:harket', 'We carried your name into this yard. What do we tell them you came for?', 'night.what-for', { fact: 'f:what-for' }),
    ],
  },
  can: [
    form('promise', YARD, 'hall', ['p:ulpet', 'p:harket'], 5, {
      upTo: 2, about: ['f:what-for'], aims: ['promise'], seenBy: ['p:nessit', 'p:drusk'],
      goals: {
        give: [
          { that: 'gets', who: 'w:long-table', what: 'l:eel-weir', not: true },
          { that: 'holds', who: 'l:eel-weir', what: 's:grain' },
          { that: 'holds', who: 'w:you', what: 'n:river' },
          { that: 'is-asked', who: 'n:river', what: 'l:eel-weir/yard' },
          { that: 'holds', who: 'p:you', what: 'l:eel-weir' },
        ],
      },
    }),
    // "I will say when I know."
    form('tell', YARD, 'hall', ['p:ulpet', 'p:harket'], 5, {
      upTo: 2, about: ['f:what-for'], seenBy: ['p:nessit', 'p:drusk'], goals: { claim: [{ that: 'learns', who: 'l:eel-weir', what: 'f:what-for' }] },
    }),
  ],
} satisfies View;
