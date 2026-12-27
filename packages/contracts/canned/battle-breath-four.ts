/**
 * Sarn Ford, before the fourth breath. All six parts have met twice and lost heart evenly. Your standard is in the middle with Kolmet, and a rider has come
 * from the left. If you ride there now, nobody has told the middle why. Nerve stands in war.md, section 14, and never here.
 */
import type { View } from '@holds/contracts';
import { form, sentence } from './parts/say.ts';
import { realm } from './parts/realm.ts';
import { FIELD, FORD, host } from './parts/sarn-ford.ts';

const NOW = FIELD + 3 * 30, BEFORE = NOW - 30;
const { line, guessed } = realm(NOW);
const base = host(NOW, FORD);
const hold = sentence({ aim: 'hold', about: FORD, left: ['by', 'ifThen', 'tellMe', 'why'] });
const near = ['p:kolmet'] as const;

export const view = {
  ...base,
  gear: 'breath',
  scene: {
    kind: 'field', phase: 'day', mine: 'middle', breath: 4,
    see: [
      { part: 'left', side: 'ours', stance: 'leaning', how: 'told', asOf: BEFORE },
      { part: 'middle', side: 'ours', stance: 'leaning', how: 'saw', asOf: NOW },
      { part: 'right', side: 'ours', stance: 'straight', how: 'told', asOf: BEFORE - 30 },
      { part: 'reserve', side: 'ours', stance: 'leaning', how: 'saw', asOf: FIELD },
      { part: 'middle', side: 'theirs', stance: 'bunching', how: 'saw', asOf: NOW },
    ],
    told: [
      { part: 'left', captain: 'p:daro', say: hold },
      { part: 'middle', captain: 'p:kolmet', say: { ...hold, doNot: { aim: 'chase', about: 'b:ormec' } } },
      { part: 'right', captain: 'p:sunnet', say: hold },
      { part: 'reserve', captain: 'p:yessa', say: sentence({ aim: 'hold', about: 'x:reserve', left: ['by', 'ifThen', 'tellMe', 'why'] }) },
    ],
    heard: line('p:daro', "They come on and stop and come on. Mine ask me where you are.", 'field.rider.leaning', { fact: 'f:left-bends', at: BEFORE }),
    ridersLeft: 3,
  },
  bands: base.bands.map((b) => (b.id === 'b:ormec' ? { ...b, men: guessed('p:kolmet', 1200, FIELD) } : b)),
  can: [
    form('stand', FORD, 'hall', [], 30, { about: ['x:middle'], seenBy: [...near] }),
    form('ride', FORD, 'hall', [], 30, { about: ['x:left', 'x:right', 'x:reserve'], seenBy: [...near] }),
    form('send-rider', FORD, 'letter', ['p:daro', 'p:sunnet', 'p:yessa'], 30, {
      about: ['x:left', 'x:middle', 'x:right', 'b:ormec'], aims: ['hold', 'take', 'come-back'], parts: ['aim', 'about', 'doNot', 'ifThen'], full: 30,
      nots: [{ aim: 'chase', about: 'b:ormec' }], goals: { sign: [{ that: 'moves', who: 'p:you', what: 'x:left' }], give: [{ that: 'comes', who: 'x:reserve', what: 'x:left' }] },
    }),
    form('loose', FORD, 'hall', ['p:yessa'], 30, { about: ['x:left', 'x:middle', 'x:right'], seenBy: [...near] }),
    form('shout', FORD, 'hall', ['p:kolmet'], 30, {
      about: ['x:middle', 'x:left'], aims: ['hold', 'take', 'come-back'], parts: ['aim', 'about', 'ifThen'], full: 30,
      goals: { sign: [{ that: 'moves', who: 'p:you', what: 'x:left' }], give: [{ that: 'returns', who: 'p:you', what: 'x:middle' }] },
    }),
    form('break-off', FORD, 'hall', ['p:kolmet'], 30, { about: ['l:ladder-ford'], seenBy: [...near] }),
  ],
} satisfies View;
