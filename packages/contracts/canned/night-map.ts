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
    known(oddoc, nessitSays('l:eel-weir/cellar'), 'speaks for the ferrymen'),
    known(ulpet, nessitSays('l:eel-weir'), null),
    known(drusk, nessitSays('l:eel-weir/far-bank'), null),
  ],
  strip: [
    { at: TWO, label: line('p:nessit', 'The ferrymen will not wait much longer.', 'night.cellar.until', { fact: 'f:cellar' }), sure: 'told' },
    { at: DAWN, label: line('p:nessit', 'He brings them over at first light.', 'night.far-bank.until', { fact: 'f:far-bank' }), sure: 'told' },
  ],
  matters: [
    {
      about: 'f:cellar',
      at: 'l:eel-weir/cellar',
      line: line('p:nessit', 'The ferrymen caught a man. They have him in the cellar.', 'night.cellar.say', {
        fact: 'f:cellar',
        because: line(
          'p:nessit', 'The old warden drowned tonight, and this one had his cloak. But he gave us his word that nobody is punished unheard.',
          'night.cellar.why', { fact: 'f:old-word' },
        ),
      }),
      due: nessitSays(TWO),
      nearest: 'p:cook',
    },
    {
      about: 'f:shut-gate',
      at: 'l:eel-weir/gate',
      line: line('p:nessit', 'Sixty farm people outside in the frost. Dorrem keeps the gate shut.', 'night.shut-gate.say', {
        fact: 'f:shut-gate',
        because: line('p:nessit', 'He wants an order from whoever may give one. That is you now.', 'night.shut-gate.why', { fact: 'f:shut-gate' }),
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
      also: [line('p:nessit', 'Then you sit here without a lamp until I am back.', 'night.nessit.away')],
    }),
    form('ask', 'l:eel-weir', 'table', ['p:nessit'], 5, { about: ['p:dorrem', 'p:oddoc', 'p:drusk', 'l:long-table'], parts: ['about'] }),
    form('tell', 'l:eel-weir', 'table', ['p:nessit'], 0, { goals: { claim: [gateOpens, { ...gateOpens, not: true }] } }),
    form('wait', 'l:eel-weir', 'table', [], 0, { untils: [TWO, DAWN] }),
    form('go', 'l:nearly-there', 'road', [], 480, {
      about: ['f:far-bank'], blocked: line('p:nessit', 'The ferry is tied up until it is light.', 'blocked.ferry-at-night'),
    }),
  ],
} satisfies View;
