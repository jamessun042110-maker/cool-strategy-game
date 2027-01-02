/** The first night at 22:00. It is black, and somebody hammers on the door. You know nobody and nothing yet: the voice has no name. */
import type { Face, View } from '@holds/contracts';
import { empty, form, moment, pose } from './parts/say.ts';
import { TEN, you } from './parts/eel-weir.ts';

const { line, saw } = moment(TEN);
const voice: Face = { id: 'p:nessit', name: 'a voice', they: 'she', seed: 1207, age: 34, people: 'n:river', bearing: pose('still'), wears: [] };

export const view = {
  ...empty(TEN, { ...you, name: 'you' }, 'l:eel-weir'),
  scene: { kind: 'meeting', venue: 'hall', who: ['p:nessit'], leaving: false, said: [] },
  door: [{ who: voice, since: TEN }],
  places: [
    {
      id: 'l:eel-weir', name: 'Eel Weir', kind: 'town', people: 'n:river', x: 420, y: 510, whose: saw(null), proven: false, garrisoned: saw(false),
      households: null, wall: null, works: null, holder: null, voice: null,
    },
  ],
  names: { 'p:you': 'you', 'p:nessit': 'a voice', 'l:eel-weir': 'Eel Weir', 'n:river': 'the river people', 'f:knock': 'the knocking on your door' },
  can: [
    // Somebody came to you, so nobody pays for this meeting: every breath takes its five minutes and no more.
    form('see', 'l:eel-weir', 'hall', ['p:nessit'], 5),
    form('ask', 'l:eel-weir', 'hall', ['p:nessit'], 5, { about: ['p:nessit'], parts: ['about'] }),
  ],
  woken: { by: null, news: line('p:nessit', "Wake up, please! You are the warden now, and three things can't wait until morning.", 'night.door', { fact: 'f:knock' }), came: TEN },
} satisfies View;
