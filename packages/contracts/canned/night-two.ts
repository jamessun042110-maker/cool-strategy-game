/** 02:00. What you sent Nessit to do is done, her way. The rest of the night can go three ways, and each of them takes all of it. */
import type { View } from '@holds/contracts';
import { as, empty, form, pose } from './parts/say.ts';
import { DAWN, HEARING, TWO, caught, dorrem, drusk, names, nessit, night, oddoc, powers, roads, ulpet, you } from './parts/eel-weir.ts';
import { view as cellar } from './cellar-close.ts';

const NIGHT = DAWN - TWO;
const { line, saw, told, nessitSays, places, dawnMark, known } = night(TWO);

export const view = {
  ...empty(TWO, you, 'l:eel-weir'),
  table: [as(nessit, pose('leaning-in', { tired: 1 })), null, null, null, null, null, null],
  people: [
    known(as(nessit, pose('leaning-in', { tired: 1 })), saw('l:eel-weir'), 'keeps the door'),
    known(dorrem, nessitSays('l:eel-weir/gate', TWO), 'keeps the gate'),
    known(oddoc, saw('l:eel-weir/cellar', cellar.now), 'leads the ferrymen'),
    known(caught, saw('l:eel-weir/cellar', cellar.now), null),
    known(ulpet, nessitSays('l:eel-weir', TWO), null),
    known(drusk, nessitSays('l:eel-weir/far-bank'), null),
  ],
  strip: [
    { at: DAWN, label: line('p:nessit', 'Drusk and his riders cross the river to our side.', 'night.far-bank.until', { fact: 'f:far-bank' }), sure: 'told' },
    { at: HEARING, label: line('p:oddoc', 'The prisoner gets his hearing, in front of the whole town.', 'strip.vow', { fact: 'f:hearing' }), sure: 'told' },
  ],
  matters: [dawnMark],
  places,
  roads,
  powers,
  bands: [{ id: 'b:drusk', whose: 'w:own:nearly-there', men: nessitSays(40), at: nessitSays('l:eel-weir/far-bank') }],
  names: { ...names, ...cellar.names, 'v:barn': 'what Nessit promised Ulpet', 'f:gate-open': 'the farmers who were let in' },
  vows: [
    ...cellar.vows,
    {
      vow: {
        id: 'v:barn', kind: 'promise', by: 'p:you', to: ['p:ulpet'], heard: ['p:nessit'], due: null,
        words: {
          by: 'p:nessit', verb: 'promise', to: ['p:ulpet'], venue: 'table', at: 'l:eel-weir/barn', before: [], about: 'l:eel-weir/barn', say: null,
          give: [{ that: 'gets', who: 'p:ulpet', what: 's:grain', n: 4 }], want: [], until: null,
        },
      },
      state: told('p:nessit', 'open'),
      text: 'You pay Ulpet back for what the farmers eat and break in her barn. Nessit promised it in your name.',
    },
  ],
  meanwhile: [
    line('p:nessit', "The sixty farmers are inside now. I put them in Ulpet's barn, and they're eating her beans. I promised Ulpet that you'd pay her back. Was that right?", 'done.open', {
      fact: 'f:gate-open',
      because: line('p:nessit', "You hadn't told me where they should sleep. Ulpet's barn was dry, and her son had the key.", 'because.order.S3', { fact: 'f:gate-open' }),
    }),
  ],
  can: [
    form('see', 'l:eel-weir', 'hall', ['p:ferryman'], NIGHT, {
      about: ['f:far-bank'], also: [line('p:nessit', 'The ferryman trades with the riders. He can tell you what they want from us.', 'night.offer.knows')],
    }),
    form('see', 'l:eel-weir/barn', 'hall', ['p:ulpet'], NIGHT, {
      about: ['f:far-bank', 'v:barn'], also: [line('p:nessit', 'Ulpet is still awake. She has a big family, and they could stand behind you when the riders come.', 'night.offer.family')],
    }),
    form('see', 'l:eel-weir', 'hall', ['p:harket'], NIGHT, { about: ['f:far-bank'] }),
    form('wait', 'l:eel-weir', 'table', [], 0, {
      untils: [DAWN], also: [line('p:nessit', "Then get some sleep. I'll wake you when the riders come.", 'night.offer.sleep')],
    }),
    form('ask', 'l:eel-weir', 'table', ['p:nessit'], 5, { about: ['f:gate-open', 'p:ulpet', 'p:harket', 'p:drusk', 'p:dorrem'], parts: ['about'] }),
    form('order', 'l:eel-weir', 'table', ['p:nessit'], 0, {
      about: ['l:eel-weir/far-bank', 'l:eel-weir/gate', 'l:eel-weir/barn'], aims: ['find-out', 'hold', 'decide-yourself'],
      parts: ['aim', 'about', 'doNot', 'tellMe'], full: NIGHT, nots: [{ aim: 'promise', about: null }],
    }),
    form('tell', 'l:eel-weir', 'table', ['p:dorrem'], 0, {
      about: ['f:shut-gate'], parts: ['why'], full: 0, goals: { claim: [{ that: 'is-away', who: 'p:you', what: 'l:eel-weir/cellar' }], why: ['f:cellar', 'f:drowned'] },
    }),
  ],
} satisfies View;
