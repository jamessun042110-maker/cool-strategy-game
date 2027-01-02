/**
 * The first night at 22:05, five minutes after the hammering on the door: the worked night of docs/plan/screens.md, section 5.
 * Nessit has said what she knows. Three things wait. Nothing moves until you do.
 * Every other canned view is a file like this one, and ends in `satisfies View` too.
 */
import type { View } from '@holds/contracts';
import { empty, form, on } from './parts/say.ts';
import { DAWN, TWO, dorrem, drusk, gateOpens, names, nessit, night, oddoc, powers, roads, ulpet, you } from './parts/eel-weir.ts';

const NOW = on(1, 22, 5);
const { line, saw, nessitSays, places, dawnMark, known } = night(NOW);

export const view = {
  ...empty(NOW, you, 'l:eel-weir'),
  table: [nessit, null, null, null, null, null, null],
  people: [
    known(nessit, saw('l:eel-weir'), 'keeps the door'),
    known(dorrem, nessitSays('l:eel-weir/gate'), 'keeps the gate'),
    known(oddoc, nessitSays('l:eel-weir/cellar'), 'leads the ferrymen'),
    known(ulpet, nessitSays('l:eel-weir'), null),
    known(drusk, nessitSays('l:eel-weir/far-bank'), null),
  ],
  strip: [
    { at: TWO, label: line('p:nessit', 'The ferrymen kill their prisoner, unless you stop them.', 'night.cellar.until', { fact: 'f:cellar' }), sure: 'told' },
    { at: DAWN, label: line('p:nessit', 'Drusk and his riders cross the river to our side.', 'night.far-bank.until', { fact: 'f:far-bank' }), sure: 'told' },
  ],
  matters: [
    {
      about: 'f:cellar',
      at: 'l:eel-weir/cellar',
      line: line('p:nessit', 'The ferrymen have caught a stranger and locked him in our cellar. They say he killed the old warden, and they want to hang him tonight.', 'night.cellar.say', {
        fact: 'f:cellar',
        because: line(
          'p:nessit', "When they caught him, he was holding the dead warden's cloak. But the old warden promised that nobody here is punished without a hearing.",
          'night.cellar.why', { fact: 'f:old-word' },
        ),
      }),
      due: nessitSays(TWO),
      nearest: 'p:cook',
    },
    {
      about: 'f:shut-gate',
      at: 'l:eel-weir/gate',
      line: line('p:nessit', 'The river has flooded the farms below the town. Sixty farmers are standing outside our gate in the cold and want to come in. But Gorvin, who guards the gate, keeps it shut.', 'night.shut-gate.say', {
        fact: 'f:shut-gate',
        because: line('p:nessit', 'Gorvin only opens the gate at night if the warden orders it. That is you now.', 'night.shut-gate.why', { fact: 'f:shut-gate' }),
      }),
      due: nessitSays(TWO),
      nearest: 'p:second',
    },
    dawnMark,
  ],
  places,
  roads,
  powers,
  bands: [{ id: 'b:drusk', whose: 'w:own:nearly-there', men: nessitSays(40), at: nessitSays('l:eel-weir/far-bank') }],
  names,
  can: [
    // Going to a mark in your own town is `see` at that spot. It takes the watch, however short the talk.
    form('see', 'l:eel-weir/cellar', 'hall', ['p:oddoc'], TWO - NOW, { about: ['f:cellar'] }),
    form('see', 'l:eel-weir/gate', 'hall', ['p:dorrem'], TWO - NOW, { about: ['f:shut-gate'] }),
    form('order', 'l:eel-weir', 'table', ['p:nessit'], 0, {
      about: ['l:eel-weir/gate', 'l:eel-weir/cellar', 'l:eel-weir/far-bank'], aims: ['open', 'find-out', 'decide-yourself'],
      parts: ['aim', 'about', 'means', 'doNot', 'tellMe'], full: TWO - NOW,
      nots: [{ aim: 'promise', about: null }, { aim: 'open', about: 'l:eel-weir/gate' }], means: { stock: {}, bands: [], people: [] },
      also: [line('p:nessit', "I'll be gone until two in the morning. You'll be alone here until then.", 'night.nessit.away')],
    }),
    form('ask', 'l:eel-weir', 'table', ['p:nessit'], 5, { about: ['p:dorrem', 'p:oddoc', 'p:drusk', 'l:long-table'], parts: ['about'] }),
    form('tell', 'l:eel-weir', 'table', ['p:nessit'], 0, { goals: { claim: [gateOpens, { ...gateOpens, not: true }] } }),
    form('wait', 'l:eel-weir', 'table', [], 0, { untils: [TWO, DAWN] }),
    form('go', 'l:nearly-there', 'road', [], 480, {
      about: ['f:far-bank'], blocked: line('p:nessit', "You can't cross the river now. The ferry doesn't run at night.", 'blocked.ferry-at-night'),
    }),
  ],
} satisfies View;
