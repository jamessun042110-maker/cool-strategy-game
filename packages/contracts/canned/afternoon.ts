/** 14:00. You slept through what a worked night costs. Whoever you left waiting walks in and asks for nothing. After this, time can run. */
import type { View } from '@holds/contracts';
import { as, form, moment, on, pose } from './parts/say.ts';
import { dorrem } from './parts/eel-weir.ts';
import { YARD, morning } from './parts/morning.ts';

const NOW = on(2, 14);
const { line, saw, told } = moment(NOW);
const base = morning(NOW, 'l:eel-weir');
const stiff = as(dorrem, pose('jaw-set'));
const here = ['p:dorrem'] as const;

export const view = {
  ...base,
  gear: 'breath',
  scene: {
    kind: 'meeting', venue: 'hall', who: ['p:dorrem'], leaving: false,
    said: [line('p:dorrem', 'I opened the gate last night, as you ordered. All sixty farmers are inside, and the gate is shut again. One of them was too weak to walk, so we carried her.', 'night.shut-gate.after', { fact: 'f:gate-open' })],
  },
  door: [{ who: stiff, since: on(2, 11) }],
  people: base.people.map((p) =>
    p.who.id === 'p:dorrem' ? { ...p, who: stiff, at: saw('l:eel-weir') }
    : p.who.id === 'p:drusk' ? { ...p, at: told('p:ferryman', 'l:nearly-there', on(2, 12)) } : p),
  bands: [{ id: 'b:drusk', whose: 'w:own:nearly-there', men: saw(40, on(2, 6)), at: told('p:ferryman', 'l:nearly-there', on(2, 12)) }],
  strip: [
    ...base.strip,
    { at: on(5, 6), label: line('p:nessit', 'Three people want the job of toll keeper. They come to ask you for it.', 'strip.hall-day', { fact: 'f:toll-post' }), sure: 'told' },
  ],
  names: { ...base.names, 'f:toll-post': "the toll keeper's job", 'b:drusk': "Drusk's riders" },
  meanwhile: [
    line(null, 'You slept until after midday.', 'meanwhile.slept'),
    line('p:ferryman', "All of Drusk's riders and horses had crossed the river before noon. Nobody drowned.", 'done.cross', { fact: 'f:ford', at: on(2, 12) }),
  ],
  can: [
    form('tell', 'l:eel-weir', 'hall', [...here], 5, {
      about: ['f:shut-gate'], parts: ['why'], full: 5, goals: { claim: [{ that: 'is-away', who: 'p:you', what: YARD }], why: ['f:cellar', 'f:drowned'] },
    }),
    form('ask', 'l:eel-weir', 'hall', [...here], 5, { about: ['f:gate-open', 'l:eel-weir/gate', 'p:ulpet'], parts: ['about'] }),
    form('name', 'l:eel-weir', 'hall', [...here], 5, { about: ['f:gate-open'] }),
    form('order', 'l:eel-weir', 'hall', [...here], 5, {
      about: ['l:eel-weir/gate'], aims: ['hold', 'open', 'guard'], parts: ['aim', 'about', 'by', 'doNot', 'ifThen', 'tellMe', 'why'], full: 5,
      nots: [{ aim: 'open', about: 'l:eel-weir/gate' }], goals: { sign: [{ that: 'comes', who: 'b:drusk', what: 'l:eel-weir' }], why: ['f:drowned'] },
    }),
    form('see', 'l:eel-weir', 'table', [...here], 5, { about: ['f:shut-gate'] }),
    form('wait', 'l:eel-weir', 'hall', [], 0, { untils: [on(3, 6), on(4, 18), { that: 'comes', who: 'l:long-table', what: 'l:eel-weir' }] }),
  ],
} satisfies View;
