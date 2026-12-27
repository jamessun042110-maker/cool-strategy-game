/** A supper in the first winter. Five people are near enough to show the second letter, and nobody sits as they do in the hall. Twelve sacks are missing. */
import type { View } from '@holds/contracts';
import { as, empty, form, onDate, pose } from './parts/say.ts';
import { hem } from './parts/hem.ts';
import { bannet, tibbroc, hesk, ilvane, leader, names, nessit, oddoc, place, powers, realm, roads, teske } from './parts/realm.ts';

const NOW = onDate(1, 11, 22, 18) + 20, OATH = onDate(1, 8, 12, 19), SENT = onDate(1, 11, 9, 15), NIGHT = onDate(1, 11, 22, 22);
const HOME = 'l:eel-weir';
const { line, saw, told, counted, known } = realm(NOW);
const at = {
  nessit,
  teske: as(teske, pose('hands-busy', { habit: 'sleeves-up', hands: 'gesture.T' })),
  // Four breaths have gone by for everybody at the table, and Tibbroc has a road before him tonight.
  tibbroc: as(tibbroc, pose('looking-at-door', { habit: 'good-seat', tired: 1 })),
  ilvane: as(ilvane, pose('moved-closer', { habit: 'cup-in-hands' })),
  oddoc: as(oddoc, pose('looking-at', { at: 'p:teske', habit: 'cup-in-hands' })),
  bannet: as(bannet, pose('laughing', { habit: 'feet-up' })),
};
const round = ['p:teske', 'p:tibbroc', 'p:ilvane', 'p:oddoc', 'p:bannet'] as const;
const all = [...round];
const but = (who: string) => all.filter((p) => p !== who);

export const view = {
  ...empty(NOW, leader, HOME),
  gear: 'breath',
  scene: {
    kind: 'meeting', venue: 'table', who: all, leaving: true,
    said: [
      line('p:ilvane', 'There were nineteen children at the gate and I counted eleven bowls. Could somebody go up to Oslet before the thaw?', 'because.hurts-loved.R1', {
        fact: 'f:sacks', at: NOW - 15,
      }),
      line('p:teske', 'Twelve of the forty were seed. If they eat seed now, nobody there eats next year.', 'because.line.L1', {
        fact: 'f:sacks', at: NOW - 10, because: line('p:teske', 'The seed is counted in the autumn and it stays counted.', 'because.line.L1.more', { fact: 'f:seed' }),
      }),
      line('p:tibbroc', "The carts got through. The men with axes are still up there, and I'm going tonight.", 'because.want.F1', {
        fact: 'f:axes', at: NOW - 5, couldSay: ['p:hesk'],
      }),
    ],
  },
  myByNames: [],
  table: [at.nessit, at.teske, at.tibbroc, at.ilvane, null, at.oddoc, at.bannet],
  people: [
    known(at.nessit, saw(`${HOME}/gate`, NOW - 60), 'keeps the door'),
    known(at.teske, saw(HOME), 'keeps the stores'),
    known(at.tibbroc, saw(HOME), 'leads the guard'),
    known(at.ilvane, saw(HOME), 'heals'),
    known(at.oddoc, saw(HOME), 'keeps the boats'),
    known(at.bannet, saw(HOME), 'keeps the shrine'),
    known(hesk, told('p:oddoc', 'l:cold-kitchen', NOW - 2 * 1440), 'drives the ox carts', [
      line('p:oddoc', 'He dries wet sacks by his own fire and asks you to count them as whole.', 'heard.hesk', { at: NOW - 2 * 1440 }),
    ]),
  ],
  strip: [
    { at: onDate(1, 12, 9, 6), label: line('p:oddoc', 'The ice holds a cart from the ninth.', 'strip.ice'), sure: 'guessed' },
    { at: onDate(2, 1, 1, 6), label: line('p:ilvane', 'They sow at Cold Kitchen as soon as the ground gives.', 'strip.sowing'), sure: 'told' },
  ],
  matters: [
    {
      about: 'f:sacks', at: 'l:cold-kitchen',
      line: line('p:ilvane', 'Cold Kitchen had twenty-eight sacks of the forty.', 'matter.short-measure', { fact: 'f:sacks' }), due: null, nearest: 'p:hesk',
    },
  ],
  places: [
    place(HOME, saw('w:you'), { proven: true, garrisoned: saw(true), households: counted('p:teske', 423, onDate(1, 11, 16, 10)), holder: saw('p:you'), wall: saw(0) }),
    place('l:cold-kitchen', told('p:hesk', 'w:own:cold-kitchen', SENT), { holder: saw('p:oslet', OATH) }),
    place('l:thin-acre', told('p:oddoc', 'w:own:thin-acre', onDate(1, 10, 28, 9)), { holder: told('p:oddoc', 'p:vennick', onDate(1, 10, 28, 9)) }),
    place('l:long-table', told('p:nessit', 'w:long-table', onDate(1, 11, 2, 9)), { garrisoned: told('p:nessit', true, onDate(1, 11, 2, 9)) }),
  ],
  roads: roads.filter((r) => ['r:river-road', 'r:acre', 'r:kitchen'].includes(r.id)),
  powers,
  stocks: { grain: counted('p:teske', 1180, onDate(1, 11, 16, 10)), silver: counted('p:teske', 61, onDate(1, 11, 16, 10)), hands: told('p:nessit', 402, onDate(1, 11, 20, 9)) },
  riders: { free: 3, back: [onDate(1, 11, 26, 9)] },
  hem: hem(NOW),
  vows: [
    {
      vow: {
        id: 'v:forty', kind: 'oath', by: 'p:you', to: ['p:oslet'], heard: ['p:teske', 'p:ilvane'], due: onDate(1, 11, 30, 18), state: 'open',
        words: {
          by: 'p:you', verb: 'swear', to: ['p:oslet'], venue: 'table', at: 'l:cold-kitchen', before: ['p:teske', 'p:ilvane'], about: 'l:cold-kitchen', say: null,
          give: [{ that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 40 }], want: [], until: null,
        },
      },
      state: told('p:ilvane', 'open'),
      text: 'Cold Kitchen has forty sacks from you before the ice.',
    },
  ],
  names: {
    ...names, 'f:sacks': 'the short measure', 'f:seed': 'the seed', 'f:axes': 'the men with axes', 'v:forty': 'the oath of the forty sacks', 'f:oath': 'the oath of the forty sacks',
    'j:seat-2': 'the stool where Teske sits', 'j:seat-3': 'the stool where Tibbroc sits', 'j:seat-4': 'the stool where Ilvane sits', 'j:seat-5': 'the empty stool',
  },
  can: [
    form('ask', HOME, 'table', all, 5, { about: ['f:sacks', 'f:axes', 'f:seed', 'p:hesk', 'p:oslet'], parts: ['about'], seenBy: all }),
    form('tell', HOME, 'table', all, 5, {
      upTo: 5, seenBy: all, about: ['f:sacks'], parts: ['why'], full: 5, goals: { claim: [{ that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 12 }], why: ['f:oath'] },
    }),
    form('swear', HOME, 'table', ['p:ilvane'], 5, { seenBy: but('p:ilvane'), goals: { give: [{ that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 12 }] } }),
    form('order', HOME, 'table', ['p:teske'], 5, {
      seenBy: but('p:teske'), about: ['l:cold-kitchen', 'l:eel-weir/granary'], aims: ['feed', 'count', 'decide-yourself'],
      parts: ['aim', 'about', 'by', 'means', 'doNot', 'tellMe', 'why'], full: 5, nots: [{ aim: 'spend', about: 'f:seed' }],
      means: { stock: { grain: 1180, hands: 40 }, bands: [], people: ['p:hesk'] }, goals: { why: ['f:oath', { that: 'dies', who: 'p:oslet', what: null, not: true }] },
      also: [line(null, 'You swore forty, over supper, and twenty-eight have gone.', 'also.vow', { fact: 'f:sacks' })],
    }),
    form('order', HOME, 'table', ['p:tibbroc'], 5, {
      seenBy: but('p:tibbroc'), about: ['f:axes', 'l:cold-kitchen'], aims: ['escort', 'chase', 'guard', 'leave', 'decide-yourself'],
      parts: ['aim', 'about', 'by', 'doNot', 'ifThen', 'tellMe'], full: 5, nots: [{ aim: 'chase', about: 'f:axes' }],
      goals: { sign: [{ that: 'comes', who: 'p:hesk', what: HOME }] },
    }),
    form('see', HOME, 'table', all, 5, { about: ['f:sacks'], also: [line(null, 'The others see the two of you go out.', 'also.aside')] }),
    form('seat', HOME, 'table', all, 0, { about: ['j:seat-1', 'j:seat-2', 'j:seat-3', 'j:seat-4', 'j:seat-5', 'j:seat-6', 'j:seat-7'], seenBy: all }),
    form('name', HOME, 'table', all, 5, { about: ['f:sacks', 'f:axes'], seenBy: all }),
    form('judge', HOME, 'table', ['p:teske'], 5, { about: ['f:sacks'], seenBy: but('p:teske'), goals: { give: [{ that: 'pays', who: 'p:teske', what: 's:silver', n: 6 }] } }),
    form('wait', HOME, 'table', [], NIGHT - NOW, { untils: [NIGHT] }),
  ],
} satisfies View;
