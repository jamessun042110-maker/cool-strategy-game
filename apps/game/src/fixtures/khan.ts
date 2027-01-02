/** Made-up Views of the new country, only for building and looking at pages: `?canned=khan-dawn`. The text is not the game's. */
import type { Act, Face, Line, PersonId, View } from '@holds/contracts';
import { empty, form, moment, pose, act as acts } from '@holds/contracts/canned/parts/say';
import type { Plain } from '../plainly.ts';

export const TENT = 'l:blue-lake/tent' as const, CAMP = 'l:blue-lake' as const;
/** 12 April 1190. Month 1 is March. */
export const on = (hour: number, minute = 0, day = 12): number => (30 + day - 1) * 1440 + hour * 60 + minute;
const who = (id: string, name: string, they: 'he' | 'she', seed: number, age: number, more: Partial<Face> = {}): Face => ({ id: `p:${id}`, name, they, seed, age, people: 'n:mongol', bearing: pose('still'), wears: [], ...more });
export const you = who('you', 'Aldar', 'he', 4401, 29);
export const P = {
  saran: who('saran', 'Saran', 'she', 1207, 34, { bearing: pose('leaning-in'), wears: [{ what: 'lamp', from: null }] }), kadan: who('kadan', 'Kadan', 'he', 2093, 26), bolod: who('bolod', 'Bolod', 'he', 7743, 31), arslan: who('arslan', 'Arslan', 'he', 3310, 44, { bearing: pose('jaw-set') }),
  chagan: who('chagan', 'Chagan', 'he', 6608, 52), nogai: who('nogai', 'Nogai', 'he', 8801, 38, { bearing: pose('looking-down', { tired: 2 }) }), tegus: who('tegus', 'Tegus', 'he', 914, 41), esen: who('esen', 'Esen', 'she', 5120, 66), mother: who('mother', 'your mother', 'she', 4127, 55), altani: who('altani', 'Altani', 'she', 5134, 60),
};
export const line = (id: PersonId | null, text: string, at: number, more: Partial<Line> = {}): Line => moment(at).line(id, text, 'fixture', more);
const IS: Record<string, string> = { 'p:kadan': 'your brother', 'p:chagan': 'your uncle', 'p:esen': 'the envoy', 'p:arslan': 'your captain' };
type Choice = readonly [says: string, follows: string | null, act: Partial<Act> & Pick<Act, 'verb'>];
export function view(now: number, at: View['at'], more: Partial<View> & Plain & { choices?: readonly Choice[] }): View & Plain {
  const { choices = [], ...rest } = more, here = typeof at === 'string' ? at : CAMP, base = empty(now, you, at);
  const answers = choices.map(([says, follows, a]) => ({ act: acts({ by: 'p:you', to: [], at: here, ...a }), says: line(null, says, now), follows: follows === null ? null : line(null, follows, now) }));
  return {
    ...base, people: Object.values(P).map((f) => ({ who: f, at: null, post: IS[f.id] ?? null, heard: [] })), table: [P.saran, P.kadan, P.bolod, null, null, null, null], look: { ground: 'alder', scale: 1, root: 110 },
    names: { ...Object.fromEntries(Object.values(P).map((f) => [f.id, f.name])), 'p:you': 'Aldar', [CAMP]: 'your great camp', [TENT]: 'your tent', 'l:blue-lake/chief': "Chagan's camp", 'l:blue-lake/outside': 'the hill above your camp', 'l:blue-lake/ford': 'the ford', 'l:blue-lake/smiths': "the smiths' row" },
    can: [form('wait', here, 'hall', [], 5)], answers, ...rest,
  };
}
