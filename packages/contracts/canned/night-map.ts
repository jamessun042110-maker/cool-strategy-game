/**
 * The first night at 22:05, five minutes after the hammering on the door: the worked night of docs/plan/screens.md, section 5.
 * Nessit has said what she knows. Three things wait. Nothing moves until you do.
 * Every other canned view is a file like this one, and ends in `satisfies View` too.
 */
import type { Bearing, Claim, Face, FactId, Goal, Line, PersonId, View } from '@holds/contracts';

/** Midnight before the campaign's first day is minute 0. */
const NOW = 1325, TWO = 1560, DAWN = 1800;

const saw = <T>(value: T): Claim<T> => ({ value, saidBy: null, asOf: NOW, how: 'saw' });
const nessitSays = <T>(value: T): Claim<T> => ({ value, saidBy: 'p:nessit', asOf: NOW, how: 'told' });
const says = (who: PersonId, text: string, key: string, fact: FactId | null = null): Line => ({ who, text, key, fact, at: NOW });
const at = (pose: Bearing['pose'], tired: Bearing['tired'] = 0): Bearing => ({ pose, at: null, tired, hands: null });

const you: Face = { id: 'p:you', name: 'the Warden', they: 'she', seed: 4401, age: 29, people: 'n:river', bearing: at('still', 1), wears: [] };
const nessit: Face = {
  id: 'p:nessit', name: 'Nessit', they: 'she', seed: 1207, age: 34, people: 'n:river', bearing: at('leaning-in'), wears: [{ what: 'lamp', from: null }],
};
const dorrem: Face = {
  id: 'p:dorrem', name: 'Dorrem', they: 'he', seed: 3310, age: 51, people: 'n:river', bearing: at('jaw-set'), wears: [{ what: 'keys', from: 'l:eel-weir/gate' }],
};
const oddoc: Face = { id: 'p:oddoc', name: 'Oddoc', they: 'he', seed: 2093, age: 46, people: 'n:river', bearing: at('still'), wears: [] };
const ulpet: Face = { id: 'p:ulpet', name: 'Ulpet', they: 'she', seed: 5120, age: 57, people: 'n:river', bearing: at('eyes-shut'), wears: [] };
const drusk: Face = { id: 'p:drusk', name: 'Drusk', they: 'he', seed: 6618, age: 38, people: 'n:walkers', bearing: at('still'), wears: [] };

const gateOpens: Goal = { that: 'comes', who: 'l:eel-weir/gate', what: 'l:eel-weir' };

export const view = {
  now: NOW,
  at: 'l:eel-weir',
  date: { year: 1, season: 'spring', month: 1, day: 1 },
  gear: 'watch',
  scene: { kind: 'map' },
  me: you,
  myByNames: [],
  look: { ground: 'ox-red', scale: 0, root: 110 },
  table: [nessit, null, null, null, null, null, null],
  door: [],
  people: [
    { who: nessit, at: saw('l:eel-weir'), post: 'keeps the door', heard: [] },
    { who: dorrem, at: nessitSays('l:eel-weir/gate'), post: 'keeps the gate', heard: [] },
    { who: oddoc, at: nessitSays('l:eel-weir/cellar'), post: 'speaks for the ferrymen', heard: [] },
    { who: ulpet, at: nessitSays('l:eel-weir'), post: null, heard: [] },
    { who: drusk, at: nessitSays('l:eel-weir/far-bank'), post: null, heard: [] },
  ],
  strip: [
    { at: TWO, label: says('p:nessit', 'The ferrymen will not wait much longer.', 'night.cellar.until', 'f:cellar'), sure: 'told' },
    { at: DAWN, label: says('p:nessit', 'He brings them over at first light.', 'night.far-bank.until', 'f:far-bank'), sure: 'told' },
  ],
  matters: [
    {
      about: 'f:cellar',
      at: 'l:eel-weir/cellar',
      line: {
        ...says('p:nessit', 'The ferrymen caught a man. They have him in the cellar.', 'night.cellar.say', 'f:cellar'),
        because: says(
          'p:nessit', 'The old warden drowned tonight, and this one had his cloak. But he gave us his word that nobody is punished unheard.',
          'night.cellar.why', 'f:old-word',
        ),
      },
      due: nessitSays(TWO),
      nearest: 'p:cook',
    },
    {
      about: 'f:shut-gate',
      at: 'l:eel-weir/gate',
      line: {
        ...says('p:nessit', 'Sixty farm people outside in the frost. Dorrem keeps the gate shut.', 'night.shut-gate.say', 'f:shut-gate'),
        because: says('p:nessit', 'He wants an order from whoever may give one. That is you now.', 'night.shut-gate.why', 'f:shut-gate'),
      },
      due: nessitSays(TWO),
      nearest: 'p:second',
    },
    {
      about: 'f:far-bank',
      at: 'l:eel-weir/far-bank',
      line: {
        ...says('p:nessit', "Forty horses across the river. Why aren't they drinking?", 'night.far-bank.say', 'f:far-bank'),
        couldSay: ['p:ulpet'],
      },
      due: nessitSays(DAWN),
      nearest: 'p:ferryman',
    },
  ],
  begun: [],
  // The map is drawn only as far as she has described it.
  places: [
    {
      id: 'l:eel-weir', name: 'Eel Weir', kind: 'town', people: 'n:river', x: 420, y: 510, whose: saw('w:you'), proven: false, garrisoned: saw(false),
      households: null, wall: saw(0), works: null, holder: saw('p:you'), voice: null,
    },
    {
      id: 'l:nearly-there', name: 'Nearly There', kind: 'camp', people: 'n:walkers', x: 540, y: 455, whose: nessitSays('w:own:nearly-there'), proven: false, garrisoned: nessitSays(false),
      households: null, wall: null, works: null, holder: nessitSays('p:drusk'), voice: null,
    },
    {
      id: 'l:long-table', name: 'Long Table', kind: 'town', people: 'n:river', x: 300, y: 330, whose: nessitSays('w:long-table'), proven: false,
      garrisoned: nessitSays(true), households: null, wall: nessitSays(1), works: null, holder: null, voice: null,
    },
  ],
  roads: [
    { id: 'r:ferry', a: 'l:eel-weir', b: 'l:nearly-there', kind: 'river', days: { summer: 1, winter: 1 } },
    { id: 'r:river-road', a: 'l:eel-weir', b: 'l:long-table', kind: 'road', days: { summer: 2, winter: 3 } },
  ],
  powers: [
    { id: 'w:you', name: 'Eel Weir', head: 'p:you', thread: 0, mark: 'ring' },
    { id: 'w:own:nearly-there', name: 'Nearly There', head: 'p:drusk', thread: 1, mark: 'fork' },
    { id: 'w:long-table', name: 'Long Table', head: null, thread: 2, mark: 'ladder' },
  ],
  bands: [{ id: 'b:drusk', whose: 'w:own:nearly-there', men: nessitSays(40), at: nessitSays('l:eel-weir/far-bank') }],
  stocks: { grain: null, silver: null, hands: null },
  riders: { free: 4, back: [] },
  hem: [],
  vows: [],
  names: {
    'p:you': 'the Warden',
    'p:nessit': 'Nessit',
    'p:dorrem': 'Dorrem',
    'p:oddoc': 'Oddoc',
    'p:ulpet': 'Ulpet',
    'p:drusk': 'Drusk of Tave',
    'p:cook': 'the cook',
    'p:second': "Dorrem's second",
    'p:ferryman': 'the ferryman on watch',
    'l:eel-weir': 'Eel Weir',
    'l:eel-weir/gate': 'the gate',
    'l:eel-weir/cellar': 'the cellar',
    'l:eel-weir/far-bank': 'the far bank',
    'l:nearly-there': 'Nearly There',
    'l:long-table': 'Long Table',
    'f:cellar': 'the man in the cellar',
    'f:shut-gate': 'the people at the gate',
    'f:far-bank': 'the horses on the far bank',
    'w:you': 'Eel Weir',
    'w:own:nearly-there': 'Nearly There',
    'w:long-table': 'Long Table',
    'n:river': 'the river people',
    'n:walkers': 'the Walkers',
  },
  standing: [],
  meanwhile: [],
  can: [
    // Going to a mark in your own town is `see` at that spot. It takes the watch, however short the talk.
    { verb: 'see', at: 'l:eel-weir/cellar', venue: 'hall', to: ['p:oddoc'], about: ['f:cellar'], aims: [], parts: [], costs: TWO - NOW, full: null, seenBy: [] },
    { verb: 'see', at: 'l:eel-weir/gate', venue: 'hall', to: ['p:dorrem'], about: ['f:shut-gate'], aims: [], parts: [], costs: TWO - NOW, full: null, seenBy: [] },
    {
      verb: 'order', at: 'l:eel-weir', venue: 'table', to: ['p:nessit'], about: ['l:eel-weir/gate', 'l:eel-weir/cellar', 'l:eel-weir/far-bank'],
      aims: ['open', 'find-out', 'decide-yourself'], parts: ['aim', 'about', 'means', 'doNot', 'tellMe'], costs: 0, full: TWO - NOW, seenBy: [],
      nots: [{ aim: 'promise', about: null }, { aim: 'open', about: 'l:eel-weir/gate' }], means: { stock: {}, bands: [], people: [] },
      also: [says('p:nessit', 'Then you sit here without a lamp until I am back.', 'night.nessit.away')],
    },
    {
      verb: 'ask', at: 'l:eel-weir', venue: 'table', to: ['p:nessit'], about: ['p:dorrem', 'p:oddoc', 'p:drusk', 'l:long-table'], aims: [], parts: ['about'],
      costs: 5, full: null, seenBy: [],
    },
    {
      verb: 'tell', at: 'l:eel-weir', venue: 'table', to: ['p:nessit'], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [],
      goals: { claim: [gateOpens, { ...gateOpens, not: true }] },
    },
    { verb: 'wait', at: 'l:eel-weir', venue: 'table', to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], untils: [TWO, DAWN] },
    {
      verb: 'go', at: 'l:nearly-there', venue: 'road', to: [], about: ['f:far-bank'], aims: [], parts: [], costs: 480, full: null, seenBy: [],
      blocked: says('p:nessit', 'The ferry is tied up until it is light.', 'blocked.ferry-at-night'),
    },
  ],
  woken: null,
  captive: null,
  pause: null,
} satisfies View;
