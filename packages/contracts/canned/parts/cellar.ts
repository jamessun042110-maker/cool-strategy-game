/** The meeting in the cellar, first before Oddoc's men and then alone with him. The words change with the venue, the price does not. */
import type { Form, Minute, Venue, View } from '@holds/contracts';
import { empty, form } from './say.ts';
import { DAWN, HEARING, TWO, caught, dorrem, drusk, hangs, heard, names, nessit, night, oddoc, pays, powers, roads, sentAway, ulpet, untouched, you } from './eel-weir.ts';

const CELLAR = 'l:eel-weir/cellar';

/** Nessit has gone to the gate with one sentence and her lamp. You have gone to the cellar. */
export function cellar(now: Minute): View {
  const { line, saw, nessitSays, known, places, dawnMark } = night(now);
  return {
    ...empty(now, you, CELLAR),
    places,
    gear: 'breath',
    table: [nessit, null, null, null, null, null, null],
    people: [
      known(nessit, nessitSays('l:eel-weir/gate'), 'keeps the door'),
      known(dorrem, nessitSays('l:eel-weir/gate'), 'keeps the gate'),
      known(oddoc, saw(CELLAR), 'leads the ferrymen'),
      known(caught, saw(CELLAR), null),
      known(ulpet, nessitSays('l:eel-weir'), null),
      known(drusk, nessitSays('l:eel-weir/far-bank'), null),
    ],
    strip: [
      { at: TWO, label: line('p:nessit', 'Nessit comes back and tells you how it went.', 'night.nessit.back'), sure: 'told' },
      { at: DAWN, label: line('p:nessit', 'Drusk and his riders cross the river to our side.', 'night.far-bank.until', { fact: 'f:far-bank' }), sure: 'told' },
    ],
    // The gate is in Nessit's hands, and you are standing in the cellar. One mark is left.
    matters: [dawnMark],
    roads,
    powers,
    bands: [{ id: 'b:drusk', whose: 'w:own:nearly-there', men: nessitSays(40), at: nessitSays('l:eel-weir/far-bank') }],
    names,
  };
}

/** What can be said to him. `alone` puts it at the table, where nobody else hears it. */
export function toOddoc(now: Minute, alone: boolean): Form[] {
  const { line } = night(now);
  const venue: Venue = alone ? 'table' : 'hall';
  const seenBy = alone ? [] : (['p:ferrymen', 'p:caught'] as const).slice();
  const to = ['p:oddoc'] as const;
  const say = (verb: Form['verb'], more: Partial<Form>, costs = 5): Form => form(verb, CELLAR, venue, [...to], costs, { seenBy, ...more });
  const forms: Form[] = [
    say('ask', { about: ['f:drowned', 'p:caught', 'f:old-word', 'p:old-warden'], parts: ['about'] }),
    say('offer', {
      about: ['f:cellar'], aims: ['settle'], parts: ['by', 'doNot', 'why'], full: TWO - now, nots: [{ aim: 'take', about: 'p:caught' }],
      goals: { give: [heard, pays, sentAway], want: [untouched, { ...sentAway, not: true }], why: ['f:old-word'] },
      also: [line(null, 'The hearing would be on the 4th, in front of the whole town.', 'also.owe-by', { at: HEARING })],
    }),
    say('promise', { goals: { give: [heard, pays, hangs] }, aims: ['promise'], parts: ['by'] }),
    say('tell', { goals: { claim: [{ that: 'gets', who: 'p:you', what: 'l:eel-weir' }, { that: 'pays', who: 'p:old-warden', what: 's:silver', not: true }] } }),
    say('threaten', { goals: { give: [{ that: 'loses', who: 'p:oddoc', what: 's:silver', n: 20 }], want: [untouched] } }),
    say('refuse', { about: ['f:cellar'], parts: ['why'], full: 5, goals: { why: ['f:old-word'] } }),
    // An act of a watch in a meeting that you opened ends it, and the rest of the watch pays for it.
    say('judge', { about: ['p:caught'], goals: { give: [hangs, pays, sentAway] } }, alone ? 5 : TWO - now),
    say('wait', { to: [], untils: [TWO] }, TWO - now),
  ];
  if (!alone) forms.splice(1, 0, form('see', CELLAR, 'table', [...to], 5, { about: ['f:cellar'] }));
  return forms;
}
