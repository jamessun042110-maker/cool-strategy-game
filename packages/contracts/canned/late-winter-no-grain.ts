/** The last month of the first winter. The store is nearly empty, more things wait than anybody can be at, and no rider is at home. */
import type { View } from '@holds/contracts';
import { as, empty, form, onDate, pose } from './parts/say.ts';
import { hem } from './parts/hem.ts';
import { bannet, dorrem, tibbroc, hesk, ilvane, leader, luzeme, marroc, names, nessit, oddoc, oslet, place, powers, realm, roads, teske, ulpet, vennick } from './parts/realm.ts';

const NOW = onDate(1, 12, 20, 10), NOON = onDate(1, 12, 20, 14), COUNTED = onDate(1, 12, 18, 9), RIDER = onDate(1, 12, 22, 14);
const HOME = 'l:eel-weir';
const { line, saw, told, counted, known } = realm(NOW);
const tired = (who: typeof teske, p: Parameters<typeof pose>[0] = 'still') => as(who, pose(p, { tired: 1 }));
const at = {
  nessit: tired(nessit, 'nodding-fast'), teske: tired(teske, 'eyes-shut'), tibbroc: tired(tibbroc, 'jaw-set'), oddoc: tired(oddoc), bannet: tired(bannet, 'looking-down'),
};

export const view = {
  ...empty(NOW, as(leader, pose('still', { tired: 1 })), HOME),
  myByNames: [line('p:hesk', 'Short Loaf', 'byname.short-loaf', { fact: 'f:sacks', at: onDate(1, 12, 11, 9) })],
  table: [at.nessit, at.teske, at.tibbroc, null, null, at.oddoc, at.bannet],
  door: [
    { who: as(ulpet, pose('still')), since: NOW - 180 },
    { who: { ...hesk, name: 'a carter' }, since: NOW - 40 },
  ],
  people: [
    known(at.nessit, saw(HOME), 'keeps the door'),
    known(at.teske, saw(`${HOME}/granary`, COUNTED), 'keeps the stores', [line('p:nessit', 'She sleeps in the granary now.', 'heard.teske', { at: NOW - 1440 })]),
    known(at.tibbroc, saw(HOME), 'leads the guard'),
    known(at.oddoc, saw(HOME), 'keeps the boats'),
    known(at.bannet, saw(HOME), 'keeps the shrine'),
    known(ilvane, told('p:hesk', 'l:cold-kitchen', NOW - 3 * 1440), 'heals'),
    known(dorrem, saw(`${HOME}/gate`), 'keeps the gate'),
    known(ulpet, saw(HOME), 'head of one family'),
    known(hesk, saw(HOME), 'drives the ox carts'),
    known(oslet, told('p:hesk', 'l:cold-kitchen', NOW - 3 * 1440), 'holds Cold Kitchen'),
    known(luzeme, told('p:oddoc', 'l:ash-landing', NOW - 6 * 1440), 'trades'),
    known(vennick, told('p:oddoc', 'l:thin-acre', NOW - 9 * 1440), 'holds Thin Acre'),
    known(marroc, told('p:nessit', 'l:long-table', NOW - 12 * 1440), 'rules Long Table'),
  ],
  strip: [
    { at: onDate(1, 12, 21, 18), label: line('p:tibbroc', 'Two months without silver. On the 21st they stand in the yard and ask.', 'strip.unpaid'), sure: 'told' },
    { at: RIDER, label: line('p:nessit', 'The first of the four is back, if the ford is open.', 'strip.rider'), sure: 'guessed' },
    { at: onDate(1, 12, 23, 6), label: line('p:oddoc', "She'll hold the ninety sacks for you till the 23rd.", 'strip.corner'), sure: 'told' },
    { at: onDate(1, 12, 28, 18), label: line('p:nessit', "Marroc's carts come for his tenth.", 'strip.tenth'), sure: 'told' },
    { at: onDate(2, 1, 1, 6), label: line('p:ulpet', 'Whoever has no seed on the first eats grass on the ninetieth.', 'strip.sowing'), sure: 'told' },
  ],
  matters: [
    {
      about: 'f:unpaid', at: `${HOME}/gate`,
      line: line('p:tibbroc', 'Eleven of mine have a cousin in the guard at Long Table. They get paid there.', 'matter.unpaid', { fact: 'f:unpaid' }),
      due: told('p:tibbroc', onDate(1, 12, 21, 18)), nearest: 'p:dorrem',
    },
    {
      about: 'f:corner', at: 'l:ash-landing',
      line: line('p:oddoc', 'Luzeme has ninety sacks at Ash Landing. After the 23rd they go to whoever has silver.', 'matter.corner', { fact: 'f:corner', couldSay: ['p:luzeme'] }),
      due: told('p:oddoc', onDate(1, 12, 23, 6)), nearest: 'p:oddoc',
    },
    {
      about: 'f:pot', at: 'l:cold-kitchen',
      line: line('p:hesk', "They'd set the big pot in the yard, and they had to carry it in again. Two houses are shut up.", 'matter.starving', {
        fact: 'f:pot', because: line('p:hesk', 'You swore forty. They got twenty-eight.', 'because.broken-word.R', { fact: 'f:sacks' }),
      }),
      due: told('p:hesk', onDate(1, 12, 25, 6)), nearest: 'p:ilvane',
    },
    {
      about: 'f:lane', at: `${HOME}/lower-lane`,
      line: line('p:nessit', 'Four houses in the lower lane have packed. They say Thin Acre still bakes.', 'matter.leaving', { fact: 'f:lane' }),
      due: told('p:nessit', onDate(1, 12, 21, 6)), nearest: 'p:bannet',
    },
    {
      about: 'f:tenth', at: HOME,
      line: line('p:nessit', "Marroc's carts are on the road, and they are empty.", 'matter.tenth', { fact: 'f:tenth' }),
      due: told('p:nessit', onDate(1, 12, 28, 18)), nearest: 'p:teske',
    },
    {
      about: 'f:sureties', at: 'l:thin-acre',
      line: line('p:oddoc', 'Vennick asks when his sister comes home.', 'matter.surety', { fact: 'f:sureties' }), due: null, nearest: null,
    },
  ],
  begun: [
    {
      about: 'a:bridge', wish: { that: 'holds', who: `${HOME}/bridge`, what: null }, said: line('p:you', 'I want a bridge at the weir.', 'begun.said', { at: onDate(1, 9, 2, 19) }),
      before: ['p:oddoc', 'p:teske'], inCharge: 'p:oddoc', needs: [{ that: 'gets', who: 'p:oddoc', what: 's:hands', n: 60 }, { that: 'gets', who: 'p:oddoc', what: 's:silver', n: 40 }],
      last: line('p:oddoc', 'The posts are cut. Nobody drives posts through ice.', 'begun.last', { at: onDate(1, 12, 2, 10) }),
    },
  ],
  places: [
    place(HOME, saw('w:you'), {
      proven: true, garrisoned: saw(true), households: counted('p:teske', 415, COUNTED), holder: saw('p:you'), wall: saw(0), works: saw(['bridge']), voice: saw('p:ulpet'),
    }),
    place('l:cold-kitchen', told('p:hesk', 'w:own:cold-kitchen', NOW - 3 * 1440), { households: told('p:hesk', 150, NOW - 3 * 1440), holder: told('p:hesk', 'p:oslet', NOW - 3 * 1440) }),
    place('l:thin-acre', told('p:oddoc', 'w:own:thin-acre', NOW - 9 * 1440), { holder: told('p:oddoc', 'p:vennick', NOW - 9 * 1440) }),
    place('l:nearly-there', told('p:oddoc', 'w:own:nearly-there', NOW - 40 * 1440), { holder: told('p:oddoc', 'p:drusk', NOW - 40 * 1440) }),
    place('l:long-table', told('p:nessit', 'w:long-table', NOW - 12 * 1440), { garrisoned: told('p:nessit', true, NOW - 12 * 1440), holder: told('p:nessit', 'p:marroc', NOW - 12 * 1440) }),
    place('l:ladder-ford', told('p:oddoc', 'w:own:thin-acre', NOW - 34 * 1440)),
    place('l:ash-landing', told('p:oddoc', 'w:own:ash-landing', NOW - 6 * 1440)),
  ],
  roads: roads.filter((r) => ['r:river-road', 'r:acre', 'r:kitchen', 'r:ferry', 'r:ladder', 'r:lower-river'].includes(r.id)),
  powers,
  stocks: { grain: counted('p:teske', 22, COUNTED), silver: counted('p:teske', 9, COUNTED), hands: told('p:nessit', 389, NOW - 1440) },
  riders: { free: 0, back: [RIDER, onDate(1, 12, 24, 9), onDate(1, 12, 24, 9), onDate(1, 12, 27, 18)] },
  hem: hem(NOW),
  vows: [
    {
      vow: {
        id: 'v:forty', kind: 'oath', by: 'p:you', to: ['p:oslet'], heard: ['p:teske', 'p:ilvane'], due: onDate(1, 11, 30, 18), state: 'broken',
        words: {
          by: 'p:you', verb: 'swear', to: ['p:oslet'], venue: 'table', at: 'l:cold-kitchen', before: ['p:teske', 'p:ilvane'], about: 'l:cold-kitchen', say: null,
          give: [{ that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 40 }], want: [], until: null,
        },
      },
      state: told('p:hesk', 'broken', NOW - 3 * 1440),
      text: 'Cold Kitchen has forty sacks from you before the ice.',
    },
  ],
  names: {
    ...names, 'f:sacks': 'the short measure', 'f:unpaid': 'the unpaid guard', 'f:corner': "Luzeme's ninety sacks", 'f:pot': 'the empty pot at Cold Kitchen',
    'f:lane': 'the houses that have packed', 'f:tenth': "Marroc's tenth", 'f:sureties': "Vennick's sister", 'a:bridge': 'the bridge at the weir', 'v:forty': 'the oath of the forty sacks',
    'b:guard': 'the guard',
  },
  standing: [line('p:you', 'Wake me for anything from Cold Kitchen.', 'standing.wake', { at: onDate(1, 11, 23, 8) })],
  meanwhile: [
    line('p:teske', 'Twenty-two sacks, and one of them is sweepings. I have not told the lane.', 'done.count', { fact: 'f:store', at: COUNTED }),
    line(null, 'There was a light in the granary long after the lamps were out.', 'sign.granary-light', { at: NOW - 2 * 1440 }),
    line('p:hesk', 'Two sacks got wet at the ford and I am drying them by my own fire. Would you count those as whole?', 'heard.hesk.sacks', { at: NOW - 40 }),
  ],
  can: [
    form('see', HOME, 'hall', ['p:ulpet', 'p:hesk'], NOON - NOW, { about: ['f:lane', 'f:pot'], upTo: 2 }),
    form('see', HOME, 'table', ['p:nessit', 'p:teske', 'p:tibbroc', 'p:oddoc', 'p:bannet'], NOON - NOW, { upTo: 5 }),
    form('see', `${HOME}/lower-lane`, 'hall', ['p:bannet'], NOON - NOW, { about: ['f:lane'] }),
    form('go', 'l:cold-kitchen', 'road', [], 1440, { about: ['f:pot'], also: [line('p:tibbroc', 'Then you are not here on the 21st when they stand in the yard.', 'also.away')] }),
    form('go', 'l:ash-landing', 'road', [], 1440, { about: ['f:corner'] }),
    form('share', HOME, 'hall', ['p:ulpet', 'p:tibbroc', 'p:bannet'], NOON - NOW, {
      upTo: 3, about: ['l:eel-weir/lower-lane', 'b:guard'], means: { stock: { grain: 22, silver: 9 }, bands: [], people: [] },
      goals: { give: [{ that: 'gets', who: 'l:eel-weir/lower-lane', what: 's:grain', n: 22 }, { that: 'gets', who: 'b:guard', what: 's:silver', n: 9 }] },
    }),
    form('order', HOME, 'table', ['p:oddoc', 'p:teske', 'p:tibbroc', 'p:nessit'], 0, {
      about: ['l:ash-landing', 'l:thin-acre', 'l:cold-kitchen', 'f:tenth', 's:grain'], aims: ['bring', 'collect', 'feed', 'win-over', 'find-out', 'raid', 'decide-yourself'],
      parts: ['aim', 'about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'], full: NOON - NOW,
      nots: [{ aim: 'promise', about: null }, { aim: 'spend', about: 's:silver' }], means: { stock: { grain: 22, silver: 9, hands: 40 }, bands: ['b:guard'], people: ['p:hesk'] },
      goals: { sign: [{ that: 'gets', who: 'w:long-table', what: 's:grain' }], why: ['f:pot', 'f:sacks', { that: 'holds', who: HOME, what: 's:grain' }] },
    }),
    form('order', HOME, 'table', ['p:nessit'], 0, { about: ['l:cold-kitchen', 'w:long-table', 'f:unpaid'], aims: ['wake-me', 'keep-from-me'], parts: ['aim', 'about'] }),
    form('offer', HOME, 'letter', ['p:luzeme', 'p:vennick', 'p:marroc'], 0, {
      goals: { give: [{ that: 'gets', who: 'p:luzeme', what: 's:silver', n: 9 }], want: [{ that: 'gets', who: HOME, what: 's:grain', n: 90 }] },
      blocked: line('p:nessit', 'All four riders are out. One is back on the 22nd.', 'blocked.no-rider', { at: RIDER }),
    }),
    form('show', HOME, 'hall', ['p:nessit', 'p:teske', 'p:tibbroc', 'p:oddoc', 'p:bannet'], 5, {
      upTo: 5, about: ['p:oddoc', 'p:tibbroc'], aims: ['bring', 'collect', 'raid'], parts: ['aim', 'about', 'means', 'doNot'], full: 5, nots: [{ aim: 'promise', about: null }],
      means: { stock: { silver: 9 }, bands: ['b:guard'], people: [] },
    }),
    form('call', HOME, 'hall', [], NOON - NOW, { blocked: line('p:dorrem', 'Nobody marches before the first hay. You could ask, and hear it from forty people.', 'blocked.first-hay') }),
    form('wait', HOME, 'hall', [], 0, { untils: [NOON, onDate(1, 12, 21, 6), RIDER, { that: 'comes', who: 'p:oslet', what: HOME }] }),
  ],
} satisfies View;
