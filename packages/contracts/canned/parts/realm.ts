/**
 * The same campaign in later years, for the canned views that need a table, a map and a past. The people come from the worked examples:
 * the twelve sacks (look-sound-words.md, section 9), the battle at Sarn Ford (war.md, section 14), the wave (land-and-rivals.md, section 8).
 */
import type { Claim, Face, KnownPlace, KnownPower, Minute, PeopleId, PersonId, PlaceId, PowerId, Road, View } from '@holds/contracts';
import { moment, pose } from './say.ts';
import { dorrem, names as first, nessit, oddoc, ulpet, you } from './eel-weir.ts';

const river = 'n:river', hills = 'n:hills', salt = 'n:salt';
const face = (id: PersonId, name: string, they: Face['they'], seed: number, age: number, people: PeopleId, wears: Face['wears'] = []): Face =>
  ({ id, name, they, seed, age, people, bearing: pose('still'), wears });

export const teske = face('p:teske', 'Teske', 'she', 1915, 44, river, [{ what: 'tally cord', from: null }]);
export const tibbroc = face('p:tibbroc', 'Tibbroc', 'he', 4086, 36, river, [{ what: 'cloak', from: 'p:you' }]);
export const ilvane = face('p:ilvane', 'Ilvane', 'she', 2650, 41, hills);
export const bannet = face('p:bannet', 'Bannet', 'she', 7302, 52, river, [{ what: 'shrine key', from: null }]);
export const luzeme = face('p:luzeme', 'Luzeme', 'she', 9120, 39, salt, [{ what: 'knotted belt', from: null }]);
export const marroc = face('p:marroc', 'Marroc', 'he', 6034, 58, river);
export const vennick = face('p:vennick', 'Vennick', 'he', 3388, 33, river);
export const hesk = face('p:hesk', 'Hesk', 'he', 8241, 47, river);
export const oslet = face('p:oslet', 'Oslet', 'she', 5563, 66, hills);

export const daro = face('p:daro', 'Daro', 'he', 1422, 30, river);
export const kolmet = face('p:kolmet', 'Kolmet', 'he', 9085, 45, river, [{ what: 'scale coat', from: null }]);
export const sunnet = face('p:sunnet', 'Sunnet', 'she', 6190, 38, river);
export const yessa = face('p:yessa', 'Yessa', 'she', 2804, 29, hills, [{ what: 'horse bridle', from: 'p:you' }]);
export const ormec = face('p:ormec', 'Ormec', 'he', 7713, 49, hills);

export const ruvane = face('p:ruvane', 'Ruvane', 'she', 4949, 43, hills);
export const pell = face('p:pell', 'Pell', 'he', 3127, 54, river);
export const sivra = face('p:sivra', 'Sivra', 'she', 8450, 35, river);
export const dorrim = face('p:dorrim', 'Dorrim', 'he', 5872, 40, river);
export const anwe = face('p:anwe', 'Anwe', 'she', 1066, 61, river);
export const teml = face('p:teml', 'Teml', 'he', 7120, 50, hills);
export const tovrel = face('p:tovrel', 'Tovrel', 'he', 2239, 34, river);

export const names: View['names'] = {
  ...first,
  'p:you': 'Sefke', 'p:hessa': 'Hessa', 'p:mip': 'Mip', 'p:timsel': 'Timsel',
  'p:teske': 'Teske', 'p:tibbroc': 'Tibbroc', 'p:ilvane': 'Ilvane', 'p:bannet': 'Bannet', 'p:luzeme': 'Luzeme', 'p:marroc': 'Marroc of Long Table', 'p:vennick': 'Vennick',
  'p:hesk': 'Hesk', 'p:oslet': 'Oslet of Cold Kitchen', 'p:daro': 'Daro', 'p:kolmet': 'Kolmet', 'p:sunnet': 'Sunnet', 'p:yessa': 'Yessa', 'p:ormec': 'Ormec',
  'p:ruvane': 'Ruvane', 'p:pell': 'Pell', 'p:sivra': 'Sivra', 'p:dorrim': 'Dorrim', 'p:anwe': 'Anwe', 'p:teml': 'Teml', 'p:tovrel': 'Tovrel',
  'l:thin-acre': 'Thin Acre', 'l:cold-kitchen': 'Cold Kitchen', 'l:ladder-ford': 'Ladder Ford', 'l:nine-kilns': 'Nine Kilns', 'l:sallow-weir': 'Sallow Weir',
  'l:oxwait': 'Oxwait', 'l:grey-stairs': 'Grey Stairs', 'l:red-weir': 'Red Weir', 'l:sarn-ford': 'Sarn Ford', 'l:iron-stair': 'Iron Stair', 'l:ash-landing': 'Ash Landing',
  'l:eel-weir/granary': 'the granary', 'l:eel-weir/lower-lane': 'the lower lane', 'l:eel-weir/bridge': 'a bridge at the weir', 'l:nine-kilns/market': 'the market at Nine Kilns',
  'w:ormec': 'Iron Stair', 'w:ruvane': 'Red Weir', 'w:own:thin-acre': 'Thin Acre', 'w:own:cold-kitchen': 'Cold Kitchen', 'w:own:ash-landing': 'Ash Landing',
  [hills]: 'the hill people', [salt]: 'the Salt Houses',
  'j:seat-1': 'the first seat', 'j:seat-2': 'the second seat', 'j:seat-3': 'the third seat', 'j:seat-4': 'the fourth seat', 'j:seat-5': 'the fifth seat',
  'j:seat-6': 'the sixth seat', 'j:seat-7': 'the seventh seat',
};

export const powers: KnownPower[] = [
  { id: 'w:you', name: 'Eel Weir', head: 'p:you', thread: 0, mark: 'ring' },
  { id: 'w:long-table', name: 'Long Table', head: 'p:marroc', thread: 2, mark: 'ladder' },
  { id: 'w:ormec', name: 'Iron Stair', head: 'p:ormec', thread: 3, mark: 'comb' },
  { id: 'w:ruvane', name: 'Red Weir', head: 'p:ruvane', thread: 4, mark: 'hook' },
  { id: 'w:own:nearly-there', name: 'Nearly There', head: 'p:drusk', thread: 1, mark: 'fork' },
  { id: 'w:own:thin-acre', name: 'Thin Acre', head: 'p:vennick', thread: 5, mark: 'bar' },
  { id: 'w:own:cold-kitchen', name: 'Cold Kitchen', head: 'p:oslet', thread: 6, mark: 'two dots' },
  { id: 'w:own:ash-landing', name: 'Ash Landing', head: null, thread: 7, mark: 'arrowhead' },
];

export const roads: Road[] = [
  { id: 'r:ferry', a: 'l:eel-weir', b: 'l:nearly-there', kind: 'river', days: { summer: 1, winter: 1 } },
  { id: 'r:river-road', a: 'l:long-table', b: 'l:eel-weir', kind: 'road', days: { summer: 2, winter: 3 } },
  { id: 'r:acre', a: 'l:eel-weir', b: 'l:thin-acre', kind: 'road', days: { summer: 1, winter: 1 } },
  { id: 'r:kitchen', a: 'l:eel-weir', b: 'l:cold-kitchen', kind: 'track', days: { summer: 2, winter: 3 } },
  { id: 'r:lower-river', a: 'l:thin-acre', b: 'l:ash-landing', kind: 'river', days: { summer: 2, winter: 2 } },
  { id: 'r:ladder', a: 'l:thin-acre', b: 'l:ladder-ford', kind: 'road', days: { summer: 1, winter: 1 } },
  { id: 'r:sarn', a: 'l:ladder-ford', b: 'l:sarn-ford', kind: 'road', days: { summer: 1, winter: 1 } },
  { id: 'r:stair', a: 'l:sarn-ford', b: 'l:iron-stair', kind: 'track', days: { summer: 3, winter: 4 } },
  { id: 'r:kilns', a: 'l:nearly-there', b: 'l:nine-kilns', kind: 'road', days: { summer: 1, winter: 1 } },
  { id: 'r:sallow', a: 'l:nine-kilns', b: 'l:sallow-weir', kind: 'road', days: { summer: 2, winter: 3 } },
  { id: 'r:sallow-table', a: 'l:sallow-weir', b: 'l:long-table', kind: 'road', days: { summer: 2, winter: 3 } },
  { id: 'r:oxwait', a: 'l:sallow-weir', b: 'l:oxwait', kind: 'road', days: { summer: 2, winter: 3 } },
  { id: 'r:grey', a: 'l:nine-kilns', b: 'l:grey-stairs', kind: 'road', days: { summer: 3, winter: 4 } },
  { id: 'r:red', a: 'l:grey-stairs', b: 'l:red-weir', kind: 'pass', days: { summer: 4, winter: null } },
  { id: 'r:red-ox', a: 'l:red-weir', b: 'l:oxwait', kind: 'road', days: { summer: 3, winter: 4 } },
];

const spots: Record<string, [string, KnownPlace['kind'], PeopleId, number, number]> = {
  'l:eel-weir': ['Eel Weir', 'town', river, 420, 510],
  'l:nearly-there': ['Nearly There', 'camp', 'n:walkers', 540, 455],
  'l:long-table': ['Long Table', 'town', river, 300, 330],
  'l:thin-acre': ['Thin Acre', 'town', river, 510, 590],
  'l:cold-kitchen': ['Cold Kitchen', 'town', hills, 250, 590],
  'l:ladder-ford': ['Ladder Ford', 'town', river, 620, 610],
  'l:ash-landing': ['Ash Landing', 'harbour', salt, 560, 800],
  'l:sarn-ford': ['Sarn Ford', 'fort', hills, 740, 590],
  'l:iron-stair': ['Iron Stair', 'town', hills, 990, 520],
  'l:nine-kilns': ['Nine Kilns', 'town', river, 620, 380],
  'l:sallow-weir': ['Sallow Weir', 'town', river, 440, 260],
  'l:oxwait': ['Oxwait', 'town', hills, 330, 130],
  'l:grey-stairs': ['Grey Stairs', 'town', hills, 860, 250],
  'l:red-weir': ['Red Weir', 'town', hills, 640, 120],
};

/** One place as the leader knows it: whose it is, who says so and when. Everything else is unknown unless it is given. */
export function place(id: PlaceId, whose: Claim<PowerId | null>, more: Partial<KnownPlace> = {}): KnownPlace {
  const [name, kind, people, x, y] = spots[id]!;
  return {
    id, name, kind, people, x, y, whose, proven: false, garrisoned: { ...whose, value: false }, households: null, wall: null, works: null, holder: null, voice: null, ...more,
  };
}

export { dorrem, nessit, oddoc, ulpet };
/** The ages above are those of the first year. */
export const older = (who: Face, years: number, bearing = who.bearing): Face => ({ ...who, age: who.age + years, bearing });
export const leader: Face = { ...you, name: 'Sefke', bearing: pose('still'), wears: [{ what: 'cloak', from: 'p:ulpet' }] };
export const realm = (now: Minute) => ({ ...moment(now), known: (who: Face, at: View['people'][number]['at'], post: string | null, heard: View['people'][number]['heard'] = []) => ({ who, at, post, heard }) });
