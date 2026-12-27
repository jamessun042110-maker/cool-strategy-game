/** The war of the fourth year, from docs/plan/war.md, section 14: you came for the toll house at Sarn Ford, and Ormec came to keep it. */
import type { KnownPlace, Minute, View } from '@holds/contracts';
import { as, empty, onDate, pose } from './say.ts';
import { hem } from './hem.ts';
import { daro, dorrem, kolmet, leader, names as all, nessit, oddoc, older, ormec, place, powers, realm, roads, sunnet, teske, yessa } from './realm.ts';

export const FORD = 'l:sarn-ford';
export const MUSTER = onDate(4, 6, 14, 10), FIELD = onDate(4, 6, 20, 6), HAY = onDate(4, 7, 1, 6);
const HOME = 'l:eel-weir';

export const names: View['names'] = {
  ...all,
  'p:hannet': 'Hannet', 'p:merrun': 'Merrun', 'p:tovik': 'Tovik', 'p:haddo': 'Haddo', 'p:bress': 'Bress',
  'b:daro': "Daro's men", 'b:kolmet': "Kolmet's men", 'b:sunnet': "Sunnet's men", 'b:yessa': "Yessa's riders", 'b:ormec': "Ormec's host",
  'x:left': 'the left', 'x:middle': 'the middle', 'x:right': 'the right', 'x:reserve': 'the reserve',
  'f:war': 'the war for the toll house', 'v:term': 'what you said the war was for', 'f:left-bends': 'the left giving ground', 'f:sallow': 'the empty place where Sallow Weir would stand',
};

export function host(now: Minute, where: View['at']): View {
  const { line, saw, told, known } = realm(now);
  const here = typeof where === 'string' ? where : FORD;
  const grown = { nessit: older(nessit, 3), teske: older(teske, 3), oddoc: older(oddoc, 3), dorrem: older(dorrem, 3) };
  const left = MUSTER - 8 * 1440;
  const mine = (id: KnownPlace['id'], days: number, proven: boolean, more: Partial<KnownPlace> = {}) =>
    place(id, told('p:nessit', 'w:you', now - days * 1440), { proven, ...more });
  return {
    ...empty(now, as(older(leader, 3), pose('still')), where),
    myByNames: [line('p:hesk', 'Short Loaf', 'byname.short-loaf', { at: onDate(1, 12, 11, 9) }), line('p:yessa', 'Came at Night', 'byname.came-at-night', { at: onDate(3, 3, 2, 9) })],
    look: { ground: 'ox-red', scale: 0, root: 110 },
    table: [grown.nessit, grown.teske, kolmet, daro, sunnet, yessa, null],
    people: [
      known(kolmet, saw(here), 'leads the men of Eel Weir'),
      known(daro, saw(here), 'set over the men of Thin Acre a week ago'),
      known(sunnet, saw(here), 'leads the men of Ladder Ford'),
      known(yessa, saw(here), 'leads the riders'),
      known(grown.nessit, saw(HOME, left), 'keeps the door'),
      known(grown.teske, saw(HOME, left), 'keeps the stores'),
      known(grown.oddoc, saw(HOME, left), 'keeps the boats'),
      known(ormec, told('p:yessa', FORD, now - 1440), 'rules Iron Stair'),
    ],
    strip: [
      { at: HAY, label: line('p:kolmet', 'The cut. They go home that morning, whoever is winning.', 'strip.home-by'), sure: 'told' },
      { at: onDate(4, 8, 10, 6), label: line('p:kolmet', 'You said the war ends here.', 'strip.term', { fact: 'f:war' }), sure: 'told' },
    ],
    places: [
      mine(HOME, 5, true, { garrisoned: told('p:nessit', true, now - 5 * 1440), holder: saw('p:you', left), wall: saw(1, left) }),
      mine('l:thin-acre', 9, true, { holder: saw('p:vennick', left) }),
      mine('l:ladder-ford', 3, true, { garrisoned: saw(true, now - 2 * 1440) }),
      mine('l:cold-kitchen', 41, false),
      mine('l:sallow-weir', 33, false, { holder: told('p:nessit', 'p:dorrim', now - 33 * 1440) }),
      place(FORD, saw('w:ormec'), { garrisoned: saw(true) }),
      place('l:iron-stair', told('p:yessa', 'w:ormec', now - 20 * 1440), { garrisoned: told('p:yessa', false, now - 20 * 1440), wall: told('p:yessa', 2, now - 20 * 1440) }),
      place('l:long-table', told('p:nessit', 'w:long-table', now - 28 * 1440)),
    ],
    roads: roads.filter((r) => ['r:river-road', 'r:acre', 'r:kitchen', 'r:ladder', 'r:sarn', 'r:stair', 'r:sallow-table'].includes(r.id)),
    powers,
    bands: [
      { id: 'b:kolmet', whose: 'w:you', men: saw(340), at: saw(here) }, { id: 'b:daro', whose: 'w:you', men: saw(280), at: saw(here) },
      { id: 'b:sunnet', whose: 'w:you', men: saw(220), at: saw(here) }, { id: 'b:yessa', whose: 'w:you', men: saw(200), at: saw(here) },
      { id: 'b:ormec', whose: 'w:ormec', men: told('p:yessa', 1200, now - 1440), at: told('p:yessa', FORD, now - 1440) },
    ],
    stocks: { grain: told('p:teske', 2140, left), silver: told('p:teske', 118, left), hands: told('p:nessit', 316, left) },
    riders: { free: 3, back: [now + 2 * 1440] },
    hem: hem(now),
    vows: [
      {
        vow: {
          id: 'v:term', kind: 'promise', by: 'p:you', to: ['p:kolmet', 'p:sunnet'], heard: ['p:daro', 'p:yessa'], due: onDate(4, 8, 10, 6), state: 'open',
          words: {
            by: 'p:you', verb: 'call', to: ['p:kolmet', 'p:sunnet'], venue: 'hall', at: HOME, before: ['p:daro', 'p:yessa'], about: FORD, say: null,
            give: [], want: [{ that: 'gets', who: 'w:you', what: FORD }], until: onDate(4, 8, 10, 6),
          },
        },
        state: saw('open', left),
        text: 'The war is for the toll house at Sarn Ford, and for nothing after it.',
      },
    ],
    names,
  };
}
