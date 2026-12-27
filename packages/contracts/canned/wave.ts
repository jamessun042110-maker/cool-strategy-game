/**
 * The seventh day after the lost field at Grey Stairs (land-and-rivals.md, section 8). You went home. Nine Kilns has gone, and the news of it is on the
 * road to Sallow Weir and Oxwait. Whether they hold depends on who reaches their market first. The map still shows both of them as yours.
 */
import type { View } from '@holds/contracts';
import { as, empty, form, onDate, pose } from './parts/say.ts';
import { hem } from './parts/hem.ts';
import {
  anwe, bannet, dorrem, dorrim, tibbroc, kolmet, leader, names, nessit, older, oddoc, pell, place, powers, realm, roads, ruvane, sivra, teml, teske, tovrel,
} from './parts/realm.ts';

const LOST = onDate(6, 6, 3, 17), NOW = LOST + 7 * 1440 - 7 * 60, NOON = NOW + 240;
const HOME = 'l:eel-weir';
const { line, saw, told, counted, guessed, known } = realm(NOW);
const at = {
  nessit: older(nessit, 5, pose('leaning-in')), teske: older(teske, 5, pose('eyes-shut')), tibbroc: older(tibbroc, 5, pose('jaw-set')), kolmet: older(kolmet, 5, pose('looking-down')),
  oddoc: older(oddoc, 5, pose('still')), bannet: older(bannet, 5, pose('nodding-fast', { at: 'p:you' })),
};
const days = (n: number) => NOW - n * 1440;

export const view = {
  ...empty(NOW, older(as(leader, pose('still')), 5, pose('still', { tired: 1 })), HOME),
  myByNames: [line('p:hesk', 'Short Loaf', 'byname.short-loaf', { at: onDate(1, 12, 11, 9) }), line('p:yessa', 'Rode Left', 'byname.rode-left', { at: onDate(4, 8, 2, 9) })],
  look: { ground: 'ox-red', scale: 0, root: 110 },
  table: [at.nessit, at.teske, at.tibbroc, at.kolmet, null, at.oddoc, at.bannet],
  door: [{ who: { ...sivra, id: 'p:rider', name: 'a rider', they: 'he', seed: 6001, age: 19, bearing: pose('still', { tired: 3 }) }, since: NOW - 20 }],
  people: [
    known(at.nessit, saw(HOME), 'keeps the door'),
    known(at.teske, saw(HOME), 'keeps the stores'),
    known(at.tibbroc, saw(HOME), 'leads the guard'),
    known(at.kolmet, saw(HOME), 'leads the men of Eel Weir'),
    known(at.oddoc, saw(HOME), 'keeps the boats'),
    known(at.bannet, saw(HOME), 'keeps the shrine'),
    known(older(dorrem, 5), saw(`${HOME}/gate`), 'keeps the gate'),
    known(older(tovrel, 5), told('p:kolmet', 'l:grey-stairs', LOST), 'led the men of Nine Kilns'),
    known(older(pell, 5), told('p:rider', 'l:nine-kilns', days(3)), 'held Nine Kilns for you', [
      line('p:pell', 'I hear the stair was steep. Are you well? Write to me that you are well.', 'letter.pell', { at: days(2) }),
    ]),
    known(older(sivra, 5), told('p:rider', 'l:nine-kilns', days(3)), 'has the mill at Nine Kilns', [
      line('p:rider', 'She walked a stranger round the mill. He had boots from Red Weir.', 'heard.sivra', { at: days(3) }),
    ]),
    known(older(dorrim, 5), told('p:nessit', 'l:sallow-weir', days(19)), 'holds Sallow Weir', [
      line('p:kolmet', 'He counts what you take and says the number aloud at supper.', 'heard.dorrim', { at: days(30) }),
    ]),
    known(older(anwe, 5), saw('l:sallow-weir', days(61)), 'keeps the shrine at Sallow Weir'),
    known(older(teml, 5), told('p:nessit', 'l:oxwait', days(26)), 'judges at Oxwait for you'),
    known(older(ruvane, 5), told('p:kolmet', 'l:grey-stairs', LOST), 'rules Red Weir'),
  ],
  strip: [
    { at: NOW + 2 * 1440, label: line('p:rider', 'By then they talk of it in the market at Oxwait.', 'strip.news'), sure: 'guessed' },
    { at: onDate(6, 7, 1, 6), label: line('p:kolmet', 'The cut.', 'strip.cut'), sure: 'told' },
    { at: onDate(6, 8, 1, 12), label: line('p:anwe', 'The winter grain you swore the shrine.', 'strip.vow', { fact: 'f:shrine' }), sure: 'told' },
  ],
  matters: [
    {
      about: 'f:kilns-left', at: 'l:nine-kilns',
      line: line('p:rider', 'They shut the gate at Nine Kilns and hung her cloth on it. The miller did it, before Pell had his boots on.', 'place.left', {
        fact: 'f:kilns-left', because: line('p:rider', 'They said you went down that stair faster than anybody.', 'because.sentence-bad.F', { fact: 'f:stairs' }),
      }),
      due: null, nearest: 'p:kolmet',
    },
    {
      about: 'f:sallow-hears', at: 'l:sallow-weir',
      line: line('p:nessit', 'Whoever was in that market is on the road to Sallow Weir now. A horse is quicker than a cart.', 'matter.wave', { fact: 'f:kilns-left', couldSay: ['p:anwe'] }),
      due: guessed('p:nessit', NOW + 1440), nearest: 'p:tibbroc',
    },
    {
      about: 'f:prisoners', at: 'l:grey-stairs',
      line: line('p:kolmet', 'She holds sixty of ours. Some of them are from Thin Acre.', 'matter.captives', { fact: 'f:prisoners' }), due: null, nearest: 'p:oddoc',
    },
  ],
  places: [
    place(HOME, saw('w:you'), { proven: true, garrisoned: saw(true), households: counted('p:teske', 760, onDate(5, 11, 16, 9)), holder: saw('p:you'), wall: saw(1) }),
    place('l:thin-acre', told('p:nessit', 'w:you', days(8)), { proven: true, holder: told('p:nessit', 'p:vennick', days(8)) }),
    place('l:ladder-ford', told('p:nessit', 'w:you', days(12)), { proven: true, garrisoned: told('p:nessit', true, days(12)) }),
    place('l:cold-kitchen', told('p:hesk', 'w:own:cold-kitchen', days(70))),
    place('l:sarn-ford', told('p:nessit', 'w:you', days(22)), { proven: true, garrisoned: told('p:nessit', true, days(22)) }),
    place('l:nine-kilns', told('p:rider', 'w:ruvane', days(3)), { holder: told('p:rider', 'p:pell', days(3)), voice: told('p:rider', 'p:sivra', days(3)) }),
    place('l:sallow-weir', told('p:nessit', 'w:you', days(19)), { proven: true, holder: told('p:nessit', 'p:dorrim', days(19)), voice: saw('p:anwe', days(61)) }),
    place('l:oxwait', told('p:nessit', 'w:you', days(26)), { proven: true, holder: saw('p:teml', days(95)), voice: saw('p:teml', days(95)) }),
    place('l:grey-stairs', saw('w:ruvane', LOST), { garrisoned: saw(true, LOST), wall: saw(2, LOST) }),
    place('l:red-weir', told('p:kolmet', 'w:ruvane', days(140)), { holder: told('p:kolmet', 'p:ruvane', days(140)) }),
    place('l:nearly-there', told('p:oddoc', 'w:own:nearly-there', days(33))),
    place('l:long-table', told('p:nessit', 'w:long-table', days(15)), { garrisoned: told('p:nessit', true, days(15)) }),
  ],
  roads: roads.filter((r) => !['r:lower-river', 'r:stair'].includes(r.id)),
  powers,
  bands: [
    { id: 'b:tibbroc', whose: 'w:you', men: counted('p:tibbroc', 140), at: saw(HOME) },
    { id: 'b:ruvane', whose: 'w:ruvane', men: told('p:kolmet', 900, LOST), at: told('p:kolmet', 'l:grey-stairs', LOST) },
  ],
  stocks: { grain: counted('p:teske', 1310, days(6)), silver: counted('p:teske', 204, days(6)), hands: told('p:nessit', 590, days(9)) },
  riders: { free: 2, back: [NOW + 1440, NOW + 4 * 1440] },
  hem: hem(NOW),
  vows: [
    {
      vow: {
        id: 'v:shrine', kind: 'oath', by: 'p:you', to: ['p:anwe'], heard: ['p:dorrim'], due: onDate(6, 8, 1, 12), state: 'open',
        words: {
          by: 'p:you', verb: 'swear', to: ['p:anwe'], venue: 'hall', at: 'l:sallow-weir', before: ['p:dorrim'], about: 'l:sallow-weir', say: null,
          give: [{ that: 'gets', who: 'p:anwe', what: 's:grain', n: 20 }], want: [{ that: 'holds', who: 'w:you', what: 'l:sallow-weir' }], until: null,
        },
      },
      state: saw('open', days(61)),
      text: 'The shrine at Sallow Weir has its winter grain from you.',
    },
  ],
  names: {
    ...names, 'p:rider': 'the rider', 'f:kilns-left': 'the shut gate at Nine Kilns', 'f:sallow-hears': 'the news on the road to Sallow Weir', 'f:stairs': 'the lost field at Grey Stairs',
    'f:prisoners': 'the sixty at Grey Stairs', 'f:shrine': 'the grain for the shrine', 'v:shrine': 'the oath at Sallow Weir', 'b:tibbroc': 'the guard', 'b:ruvane': "Ruvane's host",
    'j:judge@l:oxwait': 'the judge at Oxwait', 'l:sallow-weir/market': 'the market at Sallow Weir', 'l:oxwait/market': 'the market at Oxwait',
  },
  meanwhile: [
    line('p:rider', 'They shut the gate at Nine Kilns and hung her cloth on it.', 'place.left', { fact: 'f:kilns-left' }),
    line(null, 'Two of the stools in the yard have been turned to face the road.', 'sign.stools', { at: days(2) }),
    line('p:teske', 'Tovrel came back with eleven. He left with ninety.', 'heard.count', { fact: 'f:stairs', at: days(4) }),
  ],
  can: [
    // A visit that keeps a watch open in the market: whoever comes finds you there before the news does.
    form('go', 'l:sallow-weir', 'road', [], 1920, { about: ['f:sallow-hears'], also: [line('p:tibbroc', 'You would be there on the evening of the second day.', 'also.arrive')] }),
    form('go', 'l:oxwait', 'road', [], 2880, { about: ['f:sallow-hears'] }),
    form('go', 'l:nine-kilns', 'road', [], 960, { about: ['f:kilns-left'], also: [line('p:kolmet', "Ruvane's host is three days from there.", 'also.danger')] }),
    form('order', HOME, 'table', ['p:tibbroc', 'p:kolmet', 'p:oddoc', 'p:nessit'], 0, {
      about: ['l:sallow-weir', 'l:oxwait', 'l:nine-kilns', 'f:prisoners'], aims: ['hold', 'win-over', 'guard', 'take', 'bring', 'find-out', 'decide-yourself'],
      parts: ['aim', 'about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'], full: NOON - NOW,
      nots: [{ aim: 'burn', about: 'l:nine-kilns' }, { aim: 'promise', about: null }], means: { stock: { grain: 1310, silver: 204, hands: 40 }, bands: ['b:tibbroc'], people: ['p:bannet'] },
      goals: { sign: [{ that: 'comes', who: 'b:ruvane', what: 'l:sallow-weir' }], why: ['f:stairs', { that: 'holds', who: 'w:you', what: 'l:sallow-weir' }] },
    }),
    form('tell', HOME, 'letter', ['p:dorrim', 'p:anwe'], 0, {
      upTo: 2, goals: { claim: [{ that: 'comes', who: 'p:you', what: 'l:sallow-weir' }, { that: 'gets', who: 'w:ruvane', what: 'l:nine-kilns' }] },
      arrives: { 'p:dorrim': told('p:nessit', NOW + 1920), 'p:anwe': told('p:nessit', NOW + 1920) },
      also: [line(null, 'One rider, back in four days. One would be left.', 'also.rider')],
    }),
    form('tell', HOME, 'letter', ['p:teml'], 0, {
      goals: { claim: [{ that: 'stays', who: 'j:judge@l:oxwait', what: 'l:oxwait' }] }, arrives: { 'p:teml': told('p:nessit', NOW + 2880) },
    }),
    form('offer', HOME, 'letter', ['p:ruvane'], 0, {
      goals: { give: [{ that: 'gets', who: 'p:ruvane', what: 's:silver', n: 180 }], want: [{ that: 'returns', who: 'f:prisoners', what: HOME }] },
      arrives: { 'p:ruvane': guessed('p:nessit', NOW + 3 * 1440) },
    }),
    form('call', HOME, 'hall', [], NOON - NOW, {
      about: ['l:nine-kilns', 'p:ruvane'], also: [line('p:kolmet', 'You called in the spring. This would be the second time in a year.', 'also.second-call')], untils: [onDate(6, 7, 1, 6)],
    }),
    form('see', HOME, 'table', ['p:nessit', 'p:teske', 'p:tibbroc', 'p:kolmet', 'p:oddoc', 'p:bannet'], NOON - NOW, { upTo: 6 }),
    form('wait', HOME, 'hall', [], 0, { untils: [NOON, NOW + 1440, NOW + 2 * 1440, { that: 'comes', who: 'p:dorrim', what: HOME }] }),
  ],
} satisfies View;
