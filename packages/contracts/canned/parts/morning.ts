/** The yard at first light, after a night in which you won Ulpet and thirty of hers. */
import type { Minute, View } from '@holds/contracts';
import { as, empty, on, pose } from './say.ts';
import { HEARING, dorrem, drusk, harket, names, nessit, night, oddoc, powers, roads, ulpet, you } from './eel-weir.ts';
import { view as two } from '../night-two.ts';

export const YARD = 'l:eel-weir/yard';
const BEANS = on(30, 18);

export function morning(now: Minute, where: View['at']): View {
  const { line, saw, places, known, nessitSays } = night(now);
  const tired = pose('hands-busy', { tired: 2 });
  return {
    ...empty(now, as(you, pose('still', { tired: 2 })), where),
    table: [as(nessit, tired), null, null, null, null, null, null],
    people: [
      known(as(nessit, tired), saw(where === YARD ? YARD : 'l:eel-weir'), 'keeps the door'),
      known(as(ulpet, pose('looking-at', { at: 'p:drusk' })), saw(YARD), 'head of one family'),
      known(as(harket, pose('still')), saw(YARD), 'head of the other family'),
      known(drusk, saw(YARD), 'leads the riders'),
      known(dorrem, nessitSays('l:eel-weir/gate', two.now), 'keeps the gate'),
      known(oddoc, saw('l:eel-weir/cellar', on(1, 22, 25)), 'leads the ferrymen'),
    ],
    strip: [
      { at: HEARING, label: line('p:oddoc', 'The prisoner gets his hearing, in front of the whole town.', 'strip.vow', { fact: 'f:hearing' }), sure: 'told' },
      { at: BEANS, label: line('p:ulpet', 'You have to give Ulpet her beans back by then.', 'strip.vow'), sure: 'told' },
    ],
    places,
    roads,
    powers,
    bands: [{ id: 'b:drusk', whose: 'w:own:nearly-there', men: saw(40), at: saw(YARD) }],
    names: {
      ...names, ...two.names, 'v:beans': 'what you promised Ulpet', 'f:what-for': 'what you want to do as warden', 'f:ford': "the riders' crossing",
    },
    vows: [
      ...two.vows,
      {
        vow: {
          id: 'v:beans', kind: 'promise', by: 'p:you', to: ['p:ulpet'], heard: [], due: BEANS,
          words: {
            by: 'p:you', verb: 'promise', to: ['p:ulpet'], venue: 'table', at: 'l:eel-weir/barn', before: [], about: 'f:far-bank', say: null,
            give: [{ that: 'returns', who: 's:grain', what: 'p:ulpet' }], want: [{ that: 'comes', who: 'p:ulpet', what: YARD, n: 30 }], until: null,
          },
        },
        state: saw('open'),
        text: 'You give Ulpet her beans back within a month.',
      },
    ],
  };
}
