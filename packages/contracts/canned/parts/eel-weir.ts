/**
 * The people and places of the worked night in docs/plan/screens.md, section 5. Every canned view of the first night uses them,
 * so a player can click from one to the next and meet the same faces.
 */
import type { Face, Goal, KnownPlace, KnownPower, Minute, Road, View } from '@holds/contracts';
import { moment, on, pose } from './say.ts';

/** Two in the morning, and first light. Both belong to the second day of the calendar. */
export const TEN = on(1, 22), TWO = on(2, 2), DAWN = on(2, 6);
/** Oddoc's man is heard before everybody on the 4th. */
export const HEARING = on(4, 18);

const river = 'n:river', walkers = 'n:walkers';
export const you: Face = { id: 'p:you', name: 'the Warden', they: 'she', seed: 4401, age: 29, people: river, bearing: pose('still', { tired: 1 }), wears: [] };
export const nessit: Face = {
  id: 'p:nessit', name: 'Nessit', they: 'she', seed: 1207, age: 34, people: river, bearing: pose('leaning-in'), wears: [{ what: 'lamp', from: null }],
};
export const dorrem: Face = {
  id: 'p:dorrem', name: 'Dorrem', they: 'he', seed: 3310, age: 51, people: river, bearing: pose('jaw-set'), wears: [{ what: 'keys', from: 'l:eel-weir/gate' }],
};
export const oddoc: Face = { id: 'p:oddoc', name: 'Oddoc', they: 'he', seed: 2093, age: 46, people: river, bearing: pose('still'), wears: [] };
export const ulpet: Face = { id: 'p:ulpet', name: 'Ulpet', they: 'she', seed: 5120, age: 57, people: river, bearing: pose('eyes-shut'), wears: [] };
export const harket: Face = { id: 'p:harket', name: 'Harket', they: 'he', seed: 7743, age: 63, people: river, bearing: pose('still'), wears: [] };
export const drusk: Face = { id: 'p:drusk', name: 'Drusk', they: 'he', seed: 6608, age: 38, people: walkers, bearing: pose('still'), wears: [] };
export const caught: Face = { id: 'p:caught', name: 'the prisoner', they: 'he', seed: 8801, age: 24, people: river, bearing: pose('looking-down'), wears: [] };

export const names: View['names'] = {
  'p:you': 'the Warden',
  'p:nessit': 'Nessit',
  'p:dorrem': 'Dorrem',
  'p:oddoc': 'Oddoc',
  'p:ulpet': 'Ulpet',
  'p:harket': 'Harket',
  'p:drusk': 'Drusk of Tave',
  'p:caught': 'the prisoner',
  'p:cook': 'the cook',
  'p:second': "one of Dorrem's guards",
  'p:ferryman': 'the ferryman on watch',
  'p:ferrymen': "Oddoc's five men",
  'p:old-warden': 'the old warden',
  'l:eel-weir': 'Eel Weir',
  'l:eel-weir/gate': 'the gate',
  'l:eel-weir/cellar': 'the cellar',
  'l:eel-weir/yard': 'the yard',
  'l:eel-weir/barn': "Ulpet's barn",
  'l:eel-weir/far-bank': 'the far bank',
  'l:nearly-there': "the riders' camp",
  'l:long-table': 'Oxwait',
  'f:cellar': 'the prisoner in the cellar',
  'f:shut-gate': 'the people at the gate',
  'f:far-bank': 'the riders across the river',
  'f:drowned': 'how the old warden drowned',
  'f:old-word': "the old warden's promise of a hearing",
  'w:you': 'Eel Weir',
  'w:own:nearly-there': "the riders' camp",
  'w:long-table': 'Oxwait',
  [river]: 'the river people',
  [walkers]: 'the Walkers',
  's:grain': 'grain',
  's:silver': 'silver',
  's:hands': 'hands',
  't:freedom': "nobody's orders",
};

/** Nobody touches the man until he has been heard before everybody, and what Oddoc's men want instead. */
export const heard: Goal = { that: 'is-asked', who: 'p:caught', what: 'f:drowned' };
export const untouched: Goal = { that: 'dies', who: 'p:caught', what: null, not: true };
export const pays: Goal = { that: 'pays', who: 'p:caught', what: 's:silver', n: 30 };
export const hangs: Goal = { that: 'dies', who: 'p:caught', what: null };
export const sentAway: Goal = { that: 'is-away', who: 'p:caught', what: 'l:eel-weir' };
export const gateOpens: Goal = { that: 'comes', who: 'l:eel-weir/gate', what: 'l:eel-weir' };

export const roads: Road[] = [
  { id: 'r:ferry', a: 'l:eel-weir', b: 'l:nearly-there', kind: 'river', days: { summer: 1, winter: 1 } },
  { id: 'r:river-road', a: 'l:eel-weir', b: 'l:long-table', kind: 'road', days: { summer: 2, winter: 3 } },
];
export const powers: KnownPower[] = [
  { id: 'w:you', name: 'Eel Weir', head: 'p:you', thread: 0, mark: 'ring' },
  { id: 'w:own:nearly-there', name: "the riders' camp", head: 'p:drusk', thread: 1, mark: 'fork' },
  { id: 'w:long-table', name: 'Oxwait', head: null, thread: 2, mark: 'ladder' },
];

/** What Nessit has told by the time the first five minutes are over. The map is drawn only as far as she has described it. */
export function night(now: Minute) {
  const m = moment(now);
  const nessitSays = <T>(value: T, asOf = Math.min(now, on(1, 22, 5))) => m.told('p:nessit', value, asOf);
  const places: KnownPlace[] = [
    {
      id: 'l:eel-weir', name: 'Eel Weir', kind: 'town', people: river, x: 420, y: 510, whose: m.saw('w:you'), proven: false, garrisoned: m.saw(false),
      households: null, wall: m.saw(0), works: null, holder: m.saw('p:you'), voice: null,
    },
    {
      id: 'l:nearly-there', name: "the riders' camp", kind: 'camp', people: walkers, x: 540, y: 455, whose: nessitSays('w:own:nearly-there'), proven: false,
      garrisoned: nessitSays(false), households: null, wall: null, works: null, holder: nessitSays('p:drusk'), voice: null,
    },
    {
      id: 'l:long-table', name: 'Oxwait', kind: 'town', people: river, x: 300, y: 330, whose: nessitSays('w:long-table'), proven: false,
      garrisoned: nessitSays(true), households: null, wall: nessitSays(1), works: null, holder: null, voice: null,
    },
  ];
  const dawnMark: View['matters'][number] = {
    about: 'f:far-bank',
    at: 'l:eel-weir/far-bank',
    line: m.line('p:nessit', "Forty riders are camped across the river. Their leader, Drusk, wants to bring them over to our side at dawn. I don't know yet what they want here.", 'night.far-bank.say', { fact: 'f:far-bank', couldSay: ['p:ulpet'] }),
    due: nessitSays(DAWN),
    nearest: 'p:ferryman',
  };
  const known = (who: Face, at: View['people'][number]['at'], post: string | null) => ({ who, at, post, heard: [] });
  return { ...m, nessitSays, places, dawnMark, known };
}
