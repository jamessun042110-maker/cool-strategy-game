/** Cold Kitchen and the twelve sacks, by hand: a State just large enough for Voice, and people who speak as their codes say. */
import type {
  Act, Code, Content, Ctx, Dice, Fact, FactId, Fn, Heard, Int, Kit, Letter, Manner, Minute, Person, PersonId, Reason, Services, State, Venue, VoiceLine,
} from '@holds/contracts';
import { hash } from '../src/lines.ts';

export const DAY = 1440, NOW = 300 * DAY + 600;
const ROW: Record<string, string> = {
  ILE: 'IPFELSRT', SEI: 'SRTLEIPF', ESE: 'EFPISLTR', LII: 'LTRSIEFP', EIE: 'EIPFTLSR', LSI: 'LSRTFEIP', SLE: 'FPIELTRS', IEI: 'TRSLEFPI',
  SEE: 'FEIPRTLS', ILI: 'TLSRPFEI', LIE: 'PIEFTRSL', ESI: 'RSLTFPIE', LSE: 'PFEISRTL', EII: 'RTLSIPFE', IEE: 'IEFPRSLT', SLI: 'SLTRPIEF',
};
const BOUNDS: Record<Letter, [[Int, Int], Int]> = { D: [[5, 16], 1], C: [[8, 28], 3], N: [[3, 18], 2], H: [[8, 22], 6] };

/** docs/plan/people.md, section 17, as far as a test needs it. */
export function manner(code: Code, venue: Venue, load: Int = 0): Manner {
  const [type = '', letters = '', strain] = code.split('-'), row = ROW[type] as string, state = load >= 10 ? 'broken' : load >= 7 ? 'bare' : load >= 4 ? 'flaring' : 'steady';
  const letter = (venue === 'letter' || load >= 7 ? null : letters[venue === 'hall' ? 0 : 1]) as Letter | null;
  const [words, asks] = state === 'bare' ? [[1, 8] as [Int, Int], 1] : letter ? BOUNDS[letter] : [[8, 28] as [Int, Int], 2];
  return {
    fn: (load >= 7 ? row[4] : strain ?? row[1]) as Fn, letter, pull: (strain ?? null) as Fn | null, state,
    speaks: { words, directness: 2, asks, reachesFor: [row[0], row[1]] as Fn[], never: row[6] as Fn },
  };
}
export const dice: Dice = {
  chance: (perMille, ...key) => hash(`c${key.join()}`) % 1000 < perMille,
  pick: (from, ...key) => from[hash(`p${key.join()}`) % from.length]!,
  int: (low, high, ...key) => low + (hash(`i${key.join()}`) % (high - low + 1)),
};

const PEOPLE: [PersonId, string, 'f' | 'm', Code | null][] = [
  ['p:you', 'Ansgard', 'f', null], ['p:teske', 'Teske', 'f', 'LSI-NCDH-T'], ['p:harl', 'Harl', 'm', 'SLE-DHNC'], ['p:luzeme', 'Luzeme', 'f', 'SEE-CNHD'],
  ['p:pettoc', 'Pettoc', 'm', 'ILE-CDNH'], ['p:ilvane', 'Ilvane', 'f', 'EII-HNDC'], ['p:ossimer', 'Ossimer', 'm', 'LII-NHCD'], ['p:hesk', 'Hesk', 'm', 'SLI-HNCD'],
  ['p:bannet', 'Bannet', 'f', 'EIE-DCHN'],
];
export const people = PEOPLE.slice(1).map(([id]) => id);
const person = ([id, name, sex, code]: (typeof PEOPLE)[number]): Person =>
  ({ id, name, sex, people: 'n:river', born: -30 * 518400, dead: null, home: 'l:eel-weir', kin: id === 'p:hesk' ? [{ who: 'p:teske', as: 'sibling' }] : [], code, skill: {}, honesty: 3, courage: 3 });

export function world(...facts: Fact[]): State {
  const s = {
    v: 1, seed: 7, about: {}, ext: {}, facts: Object.fromEntries(facts.map((f) => [f.id, f])),
    slices: {
      time: { now: NOW, bodies: Object.fromEntries(PEOPLE.map(([id]) => [id, { at: 'l:eel-weir', doing: null, paused: null, then: [] }])) },
      court: { leader: 'p:you', people: Object.fromEntries(PEOPLE.map((p) => [p[0], person(p)])), posts: { 'j:steward@l:eel-weir': { job: 'steward' } }, vows: {}, heard: {} },
      mind: { cards: {}, silences: {}, stances: {}, inner: {} },
      land: { places: { 'l:eel-weir': { name: 'Eel Weir' }, 'l:cold-kitchen': { name: 'Cold Kitchen' } }, roads: [] },
      rivals: { powers: { 'w:you': { name: 'Eel Weir' }, 'w:long-table': { name: 'Long Table' } } }, war: { bands: {} }, affairs: { meeting: null }, voice: { said: [] },
    },
  };
  return s as unknown as State;
}
export const act = (by: PersonId, verb: Act['verb'], more: Partial<Act> = {}): Act =>
  ({ by, verb, to: ['p:you'], at: 'l:eel-weir', venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...more });
export const fact = (id: FactId, kind: Fact['kind'], by: PersonId | null, more: Partial<Record<keyof Fact, unknown>> = {}): Fact =>
  ({ id, kind, by, at: NOW, where: 'l:eel-weir', who: by ? [by] : [], act: null, charges: [], cause: [], seenBy: ['p:you'], data: null, ...more }) as unknown as Fact;
export const reason = (kind: Reason['kind'], line: string, of: FactId | null = null): Reason => ({ kind, line, fact: of, weight: 2, fn: null });

export function kit(lines: VoiceLine[], load: Partial<Record<PersonId, Int>> = {}): Kit {
  const ask = {
    mind: { manner: (who: PersonId, venue: Venue, s: State) => manner(s.slices.court.people[who]?.code ?? 'LSI-NCDH', venue, load[who] ?? 0), room: (who: PersonId[]) => ({ heat: 0, closure: who.length > 5 ? 3 : 1, hearing: 0 }) },
    court: { knows: (who: PersonId, id: FactId, s: State): Heard | null => s.slices.court.heard[who]?.find((h) => h.fact === id) ?? null },
  } as unknown as Services;
  return { ask, content: { lines } as unknown as Content, tune: () => 0 };
}
export function ctx(k: Kit, s: State): Ctx<'voice'> {
  return { s, mine: s.slices.voice, ask: k.ask, dice, content: k.content, tune: k.tune, view: () => { throw new Error('nobody looks'); } };
}
export const heard = (id: FactId, from: PersonId | null = null, as: Fact['data'] = null, at: Minute = NOW): Heard => ({ fact: id, from, as, at, how: from ? 'told' : 'saw' });
export const line = (key: string, text: string, when: VoiceLine['when'] = {}): VoiceLine =>
  ({ key, text, when, slots: [...new Set([...text.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]!))] });
