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
      line('p:marroc', 'From Marroc, who rules Oxwait, to the new warden of Eelford. Your town owes me a part of its harvest every year. So write to me how many grown people live there, and who counted them. I have not accepted you as warden yet.', 'letter.chief-counts', {
        fact: 'f:letter', at: on(5, 12),
      }),
    ],
  },
  woken: {
    by: 'p:nessit', came: CAME,
    news: line('p:nessit', "This letter came from Marroc of Oxwait ten days ago. You were asleep, and I didn't want to wake you. Should I have woken you?", 'late.H.letter', {
      fact: 'f:letter', act: 9,
      because: line('p:nessit', "You hadn't slept for two nights. And the letter didn't say that it was urgent.", 'because.presence.S', { fact: 'f:letter' }),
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
    { at: on(20, 18), label: line('p:marroc', 'Marroc of Oxwait wants your answer: how many grown people live in Eelford?', 'letter.chief-counts.by', { fact: 'f:letter', at: on(5, 12) }), sure: 'told' },
    { at: on(24, 6), label: line('p:ulpet', 'The ground is soft enough to sow the fields.', 'strip.sowing', { at: on(12, 10) }), sure: 'guessed' },
  ],
  matters: [
    {
      about: 'f:letter', at: null, line: line('p:nessit', 'Marroc rules Oxwait, the big town up the river. He wants to know how many grown people we have.', 'chief-counts.say', { fact: 'f:letter' }),
      due: told('p:marroc', on(20, 18), on(5, 12)), nearest: 'p:oddoc',
    },
  ],
  places,
  roads,
  powers: powers.map((p) => (p.id === 'w:long-table' ? { ...p, head: 'p:marroc' as const } : p)),
  stocks: { grain: counted('p:oddoc', 1370, on(14, 10)), silver: null, hands: null },
  riders: { free: 3, back: [on(19, 12)] },
  vows: [],
  names: { ...names, 'p:marroc': 'Marroc of Oxwait', 'f:letter': 'the letter from Oxwait', 'f:bowl': "the second bowl in Nessit's room", 'f:mud': 'the mud on the back stairs', 'j:doorkeeper@l:eel-weir': 'the job of doorkeeper' },
  // Two signs of what was held back, and one that means nothing. Nobody speaks them, and all three look alike.
  meanwhile: [
    line(null, "There are two used bowls in Nessit's room, but she lives there alone.", 'sign.second-bowl', { fact: 'f:bowl', at: on(8, 8) }),
    line(null, 'There is dried mud on the back stairs, and nobody in this house has boots that size.', 'sign.mud-on-stair', { fact: 'f:mud', at: on(9, 7) }),
    line(null, 'Your dog has always slept in front of your door. Now it sleeps out in the yard.', 'sign.dog-in-yard', { at: on(12, 21) }),
  ],
  can: [
    form('ask', 'l:eel-weir', 'hall', ['p:nessit'], 5, { about: ['f:letter', 'p:marroc', 'f:bowl', 'f:mud'], parts: ['about'] }),
    form('name', 'l:eel-weir', 'hall', ['p:nessit'], 5, { about: ['f:letter'] }),
    form('threaten', 'l:eel-weir', 'hall', ['p:nessit'], 5, {
      about: ['f:letter'], goals: { give: [{ that: 'loses', who: 'p:nessit', what: 'j:doorkeeper@l:eel-weir' }], want: [{ that: 'learns', who: 'p:you', what: 'f:letter' }] },
    }),
    form('order', 'l:eel-weir', 'hall', ['p:nessit'], 5, {
      about: ['f:letter', 'w:long-table'], aims: ['wake-me', 'keep-from-me', 'find-out'], parts: ['aim', 'about', 'by', 'tellMe', 'why'], full: 5,
      goals: { why: ['f:letter'] },
    }),
    form('tell', 'l:eel-weir', 'letter', ['p:marroc'], 0, {
      about: ['f:letter'], goals: { claim: [{ that: 'holds', who: 'l:eel-weir', what: 's:hands', n: 420 }, { that: 'holds', who: 'l:eel-weir', what: 's:hands', n: 300 }] },
      arrives: { 'p:marroc': told('p:nessit', NOW + 960) }, also: [line(null, 'This takes one of your three messengers. He is back on the 18th.', 'also.rider', { at: NOW + 1920 })],
    }),
    form('refuse', 'l:eel-weir', 'letter', ['p:marroc'], 0, { about: ['f:letter'], parts: ['why'], full: 0, goals: { why: ['f:drowned'] } }),
    // "Let me sleep." In quiet weeks it runs on until somebody needs you.
    form('wait', 'l:eel-weir', 'hall', [], 0, { untils: [on(20, 18), on(24, 6), { that: 'comes', who: 'p:marroc', what: 'l:eel-weir' }] }),
  ],
} satisfies View;
