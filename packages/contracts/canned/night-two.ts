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
    known(oddoc, saw('l:eel-weir/cellar', cellar.now), 'speaks for the ferrymen'),
    known(caught, saw('l:eel-weir/cellar', cellar.now), null),
    known(ulpet, nessitSays('l:eel-weir', TWO), null),
    known(drusk, nessitSays('l:eel-weir/far-bank'), null),
  ],
  strip: [
    { at: DAWN, label: line('p:nessit', 'He brings them over at first light.', 'night.far-bank.until', { fact: 'f:far-bank' }), sure: 'told' },
    { at: HEARING, label: line('p:oddoc', 'He is heard before everybody.', 'strip.vow', { fact: 'f:hearing' }), sure: 'told' },
  ],
  matters: [dawnMark],
  places,
  roads,
  powers,
  bands: [{ id: 'b:drusk', whose: 'w:own:nearly-there', men: nessitSays(40), at: nessitSays('l:eel-weir/far-bank') }],
  names: { ...names, ...cellar.names, 'v:barn': 'what Nessit promised Ulpet', 'f:gate-open': 'the open gate' },
  vows: [
    ...cellar.vows,
    {
      vow: {
        id: 'v:barn', kind: 'promise', by: 'p:you', to: ['p:ulpet'], heard: ['p:nessit'], due: null, state: 'open',
        words: {
          by: 'p:nessit', verb: 'promise', to: ['p:ulpet'], venue: 'table', at: 'l:eel-weir/barn', before: [], about: 'l:eel-weir/barn', say: null,
          give: [{ that: 'gets', who: 'p:ulpet', what: 's:grain', n: 4 }], want: [], until: null,
        },
      },
      state: told('p:nessit', 'open'),
      text: "You make good what the farm people eat and spoil in Ulpet's barn. Nessit said it in your name.",
    },
  ],
  meanwhile: [
    line('p:nessit', "They're in. Ulpet's barn, and her beans. I said you would make it good. Was that right?", 'done.open', {
      fact: 'f:gate-open',
      because: line('p:nessit', 'I asked at her door and her son had the key. You had not said what I could use.', 'because.order.S3', { fact: 'f:gate-open' }),
    }),
  ],
  can: [
    form('see', 'l:eel-weir', 'hall', ['p:ferryman'], NIGHT, {
      about: ['f:far-bank'], also: [line('p:nessit', 'He trades with them. He knows what they came for.', 'night.offer.knows')],
    }),
    form('see', 'l:eel-weir/barn', 'hall', ['p:ulpet'], NIGHT, {
      about: ['f:far-bank', 'v:barn'], also: [line('p:nessit', "She isn't asleep. Not tonight.", 'night.offer.family')],
    }),
    form('see', 'l:eel-weir', 'hall', ['p:harket'], NIGHT, { about: ['f:far-bank'] }),
    form('wait', 'l:eel-weir', 'table', [], 0, {
      untils: [DAWN], also: [line('p:nessit', 'Sleep, then. I wake you when they come.', 'night.offer.sleep')],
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
