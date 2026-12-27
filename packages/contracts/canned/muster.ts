/** A field outside Ladder Ford in the sixth month of the fourth year. Those who came stand in the order in which they came. One gap has a name. */
import type { View } from '@holds/contracts';
import { form, onDate } from './parts/say.ts';
import { realm } from './parts/realm.ts';
import { HAY, MUSTER, FORD, host } from './parts/sarn-ford.ts';

const NOW = MUSTER, NOON = onDate(4, 6, 14, 14), FIELDS = 'l:ladder-ford';
const { line, counted, guessed } = realm(NOW);

export const view = {
  ...host(NOW, FIELDS),
  scene: {
    kind: 'muster',
    came: [
      { standard: 'p:sunnet', men: counted('p:sunnet', 220) },
      { standard: 'p:yessa', men: guessed('p:kolmet', 200) },
      { standard: 'p:kolmet', men: counted('p:kolmet', 340) },
      { standard: 'p:daro', men: guessed('p:kolmet', 300) },
    ],
    missing: ['p:dorrim'],
  },
  matters: [
    {
      about: 'f:sallow', at: 'l:sallow-weir',
      line: line('p:kolmet', 'The men of Sallow Weir have not come. Everybody on this field can count to five standards.', 'matter.missing', { fact: 'f:sallow', couldSay: ['p:anwe'] }),
      due: null, nearest: 'p:sunnet',
    },
  ],
  meanwhile: [
    line('p:nessit', 'Dorrim writes that the river took his road. The sky here has been dry for nine days.', 'answer.says-yes-does-little.call', { fact: 'f:sallow', at: NOW - 3 * 1440 }),
  ],
  can: [
    form('see', FIELDS, 'road', ['p:kolmet', 'p:daro', 'p:sunnet', 'p:yessa'], NOON - NOW, { about: ['f:war'], upTo: 4 }),
    form('order', FIELDS, 'hall', ['p:kolmet', 'p:sunnet', 'p:yessa', 'p:daro'], 0, {
      seenBy: ['p:kolmet', 'p:sunnet', 'p:yessa', 'p:daro'], about: [FORD, 'l:sallow-weir', 'b:ormec'], aims: ['count', 'take', 'find-out', 'guard', 'leave', 'decide-yourself'],
      parts: ['aim', 'about', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'], full: NOON - NOW,
      nots: [{ aim: 'burn', about: FORD }, { aim: 'cross', about: FORD }], means: { stock: {}, bands: ['b:kolmet', 'b:sunnet', 'b:yessa', 'b:daro'], people: [] },
      goals: { sign: [{ that: 'comes', who: 'b:ormec', what: FIELDS }], why: ['f:war'] },
    }),
    form('name', FIELDS, 'hall', ['p:kolmet', 'p:sunnet', 'p:yessa', 'p:daro'], 5, { upTo: 4, about: ['f:sallow', 'f:war'] }),
    form('go', FORD, 'road', [], 1440, {
      about: [FORD], means: { stock: {}, bands: ['b:kolmet', 'b:sunnet', 'b:yessa', 'b:daro'], people: [] },
      also: [line('p:kolmet', 'Food for eleven days, and the cut is in sixteen.', 'also.food')],
    }),
    form('tell', FIELDS, 'letter', ['p:dorrim'], 0, {
      about: ['f:sallow'], goals: { claim: [{ that: 'comes', who: 'w:you', what: 'l:sallow-weir' }] }, arrives: { 'p:dorrim': counted('p:kolmet', NOW + 3 * 1440) },
    }),
    form('wait', FIELDS, 'hall', [], 0, { untils: [NOON, NOW + 1440, HAY, { that: 'comes', who: 'p:dorrim', what: FIELDS }] }),
  ],
} satisfies View;
