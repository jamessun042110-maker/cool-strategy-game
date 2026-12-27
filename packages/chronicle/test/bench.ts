/** A real state of the whole kernel, copied, with deeds and hearsay put into it by hand. */
import type { Act, Ctx, Dice, Fact, FactData, FactId, FactKind, Goal, Heard, Kernel, Minute, PersonId, PlaceId, State, Vow, VowId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf, PARTS, whole } from '@holds/whole';
import type { Told } from '../src/look.ts';

export { content };
export const DAY = 1440, YOU: PersonId = 'p:you', HOME: PlaceId = 'l:two-ovens';
export const AWAY: PersonId[] = ['p:holder-cold-kitchen', 'p:holder-long-marsh', 'p:holder-red-ford', 'p:holder-thin-acre', 'p:head-grey-stairs'];
export const tune = (id: string): number => { const k = content.knobs.find((x) => x.id === id); if (!k) throw new Error(`No knob "${id}".`); return k.value; };
/** Whatever is not chosen by chance here is the first there is. */
const first: Dice = { chance: () => true, pick: (from) => from[0]!, int: (low) => low };

type C = Ctx<'chronicle'>;
let dealt: State | null = null;
/** Everybody is a stub, so whoever hears what is told in a test is up to the test. */
export function bench(dice: Dice | number = first) {
  const k: Kernel = whole(content, PARTS);
  const s = structuredClone(dealt ??= k.begin(4, { first: true, lastNight: [], rivals: 0 })) as State;
  const mine = s.slices.chronicle, court = s.slices.court;
  let made = 0;
  mine.sewer = 'p:priest';
  mine.child = 'p:doorkeeper';
  mine.talk = [];
  for (const who of Object.keys(court.people) as PersonId[]) court.heard[who] = [];
  const c = { s, mine, dice: typeof dice === 'number' ? diceOf(dice) : dice, content, tune, ask: null, view: null } as unknown as C;
  /** Strangers of the hills, if a test needs more ears than there are. */
  const strangers = (n: number, people: State['slices']['court']['people'][PersonId]['people'] = 'n:hill'): PersonId[] => Array.from({ length: n }, (_, i) => {
    const id: PersonId = `p:stranger-${people.slice(2)}-${i}`;
    court.people[id] ??= { ...court.people[AWAY[0]!]!, id, people, name: `Stranger ${i}`, kin: [] };
    court.heard[id] ??= [];
    return id;
  });
  const fact = <K extends FactKind>(kind: K, data: K extends keyof FactData ? FactData[K] : null, more: Partial<Omit<Fact, 'kind' | 'data'>> = {}): Fact => {
    const f = { id: `f:t${++made}` as FactId, at: s.slices.time.now, where: HOME, by: null, who: [], act: null, cause: [], charges: [], seenBy: [], ...more, kind, data } as unknown as Fact;
    s.facts[f.id] = f;
    for (const p of new Set([...(f.by ? [f.by] : []), ...f.who])) (s.about[p] ??= []).push(f.id);
    return f;
  };
  /** Puts it into their list, as Court does, and says what they have heard. */
  const hears = (who: PersonId, f: Fact, more: Partial<Heard> = {}): Heard => {
    const h: Heard = { fact: f.id, as: f.data, from: null, at: s.slices.time.now, how: 'saw', ...more };
    (court.heard[who] ??= []).push(h);
    return h;
  };
  const vow = (words: Act, more: Partial<Vow> = {}): Vow => {
    const v: Vow = { id: `v:t${++made}` as VowId, kind: 'promise', by: words.by, to: words.to, words, heard: [], due: null, state: 'open', ...more };
    return (court.vows[v.id] = v);
  };
  const later = (days: number): Minute => (s.slices.time.now += days * DAY);
  return { k, s, c, mine, fact, hears, vow, later, strangers, talk: (): Told[] => mine.talk ?? [] };
}
export type Bench = ReturnType<typeof bench>;

export const act = (verb: Act['verb'], by: PersonId, to: PersonId[], more: Partial<Act> = {}): Act =>
  ({ by, verb, to, venue: 'hall', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null, ...more });
export const grain = (n: number, who: PersonId): Goal => ({ that: 'gets', who, what: 's:grain', n });
export const comes = (who: PersonId, at: PlaceId): Goal => ({ that: 'comes', who, what: at });
