/** 22:00, one word later: a lamp and a face. She tells how the old warden went and who chose you, and needs a name to shout. */
import type { View } from '@holds/contracts';
import { empty, form } from './parts/say.ts';
import { TEN, names, nessit, night, roads, you } from './parts/eel-weir.ts';

const { line, places, known, saw } = night(TEN);

export const view = {
  ...empty(TEN, { ...you, name: 'you' }, 'l:eel-weir'),
  scene: {
    kind: 'meeting', venue: 'table', who: ['p:nessit'], leaving: false,
    said: [
      line('p:nessit', "The old warden is dead, and you have to decide three things tonight. The ferrymen have locked a stranger in our cellar and want to hang him. Sixty farmers are freezing outside our gate. And forty riders are camped across the river.", 'night.frame.drowned', {
        fact: 'f:drowned', couldSay: ['p:oddoc'],
      }),
      line('p:nessit', 'But first tell me one thing. What shall we call you, now that you are the warden?', 'night.name', {}),
    ],
  },
  table: [nessit, null, null, null, null, null, null],
  people: [known(nessit, saw('l:eel-weir'), 'keeps the door')],
  places: places.slice(0, 1),
  roads: roads.slice(0, 0),
  names: { ...names, 'p:you': 'you' },
  // The words of this act are the name. Left empty, she shouts "the Warden".
  can: [form('name', 'l:eel-weir', 'table', ['p:nessit'], 5, { about: ['p:you'] })],
} satisfies View;
