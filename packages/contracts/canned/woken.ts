/** The 17th, at 06:00. You let time run, and your doorkeeper stops it for a letter that came on the 7th. She decided that, and says so. */
import type { View } from '@holds/contracts';
import { as, empty, form, on, pose } from './parts/say.ts';
import { dorrem, drusk, names, nessit, night, oddoc, powers, roads, ulpet, you } from './parts/eel-weir.ts';

const NOW = on(17, 6), CAME = on(7, 16);
const { line, saw, told, counted, places, known } = night(NOW);
const guilty = as(nessit, pose('nodding-fast', { at: 'p:you' }));

export const view = {
  ...empty(NOW, as(you, pose('still')), 'l:eel-weir'),
  scene: {
    kind: 'meeting', venue: 'hall', who: ['p:nessit'], leaving: false,
    said: [
      line('p:marroc', 'Send me the number of grown hands at the weir, and the name of whoever counted them. I have not heard that the warden there is mine.', 'letter.chief-counts', {
        fact: 'f:letter', at: on(5, 12),
      }),
    ],
  },
  woken: {
    by: 'p:nessit', came: CAME,
    news: line('p:nessit', 'It came on the 7th. You were asleep for once. Should I have?', 'late.H.letter', {
      fact: 'f:letter', act: 9,
      because: line('p:nessit', 'The boy who brought it was grey in the face, and you had been up two nights. It said nothing of today.', 'because.presence.S', { fact: 'f:letter' }),
    }),
  },
  door: [{ who: guilty, since: NOW }],
  table: [guilty, as(dorrem, pose('still')), oddoc, null, null, null, null],
  people: [
    known(guilty, saw('l:eel-weir'), 'keeps the door'),
    known(dorrem, saw('l:eel-weir/gate', on(16, 18)), 'keeps the gate'),
    known(oddoc, saw('l:eel-weir', on(15, 18)), 'keeps the boats'),
    known(ulpet, told('p:nessit', 'l:eel-weir', on(15, 10)), 'head of one family'),
    known(drusk, told('p:ferryman', 'l:nearly-there', on(9, 9)), 'leads the riders'),
  ],
  strip: [
    { at: on(20, 18), label: line('p:marroc', 'I want the number by the twentieth.', 'letter.chief-counts.by', { fact: 'f:letter', at: on(5, 12) }), sure: 'told' },
    { at: on(24, 6), label: line('p:ulpet', 'Then the ground is soft enough to sow.', 'strip.sowing', { at: on(12, 10) }), sure: 'guessed' },
  ],
  matters: [
    {
      about: 'f:letter', at: null, line: line('p:nessit', 'Marroc upriver wants our hands counted.', 'chief-counts.say', { fact: 'f:letter' }),
      due: told('p:marroc', on(20, 18), on(5, 12)), nearest: 'p:oddoc',
    },
  ],
  places,
  roads,
  powers: powers.map((p) => (p.id === 'w:long-table' ? { ...p, head: 'p:marroc' as const } : p)),
  stocks: { grain: counted('p:oddoc', 1370, on(14, 10)), silver: null, hands: null },
  riders: { free: 3, back: [on(19, 12)] },
  vows: [],
  names: { ...names, 'p:marroc': 'Marroc of Long Table', 'f:letter': 'the letter from Long Table', 'f:bowl': 'the second bowl', 'f:mud': 'mud on the stair', 'j:doorkeeper@l:eel-weir': 'the door' },
  // Two signs of what was held back, and one that means nothing. Nobody speaks them, and all three look alike.
  meanwhile: [
    line(null, "A second bowl stands in the porter's room.", 'sign.second-bowl', { fact: 'f:bowl', at: on(8, 8) }),
    line(null, 'There is dried mud on the back stair, from boots nobody here wears.', 'sign.mud-on-stair', { fact: 'f:mud', at: on(9, 7) }),
    line(null, 'The dog sleeps in the yard, and not at the door.', 'sign.dog-in-yard', { at: on(12, 21) }),
  ],
  can: [
    form('ask', 'l:eel-weir', 'hall', ['p:nessit'], 5, { about: ['f:letter', 'p:marroc', 'f:bowl', 'f:mud'], parts: ['about'] }),
    form('name', 'l:eel-weir', 'hall', ['p:nessit'], 5, { about: ['f:letter'] }),
    form('threaten', 'l:eel-weir', 'hall', ['p:nessit'], 5, {
      about: ['f:letter'], goals: { give: [{ that: 'loses', who: 'p:nessit', what: 'j:doorkeeper@l:eel-weir' }], want: [{ that: 'learns', who: 'p:you', what: 'f:letter' }] },
    }),
    form('order', 'l:eel-weir', 'hall', ['p:nessit'], 5, {
      about: ['f:letter', 'w:long-table'], aims: ['wake-me', 'keep-from-me', 'count', 'decide-yourself'], parts: ['aim', 'about', 'by', 'tellMe', 'why'], full: 5,
      goals: { why: ['f:letter'] },
    }),
    form('tell', 'l:eel-weir', 'letter', ['p:marroc'], 0, {
      about: ['f:letter'], goals: { claim: [{ that: 'holds', who: 'l:eel-weir', what: 's:hands', n: 420 }, { that: 'holds', who: 'l:eel-weir', what: 's:hands', n: 300 }] },
      arrives: { 'p:marroc': told('p:nessit', NOW + 960) }, also: [line(null, 'One rider, back on the 18th. Two would be left.', 'also.rider', { at: NOW + 1920 })],
    }),
    form('refuse', 'l:eel-weir', 'letter', ['p:marroc'], 0, { about: ['f:letter'], parts: ['why'], full: 0, goals: { why: ['f:drowned'] } }),
    // "Let me sleep." In quiet weeks it runs on until somebody needs you.
    form('wait', 'l:eel-weir', 'hall', [], 0, { untils: [on(20, 18), on(24, 6), { that: 'comes', who: 'p:marroc', what: 'l:eel-weir' }] }),
  ],
} satisfies View;
