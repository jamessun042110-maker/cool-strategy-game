/**
 * Somebody comes back from an order. What does the leader want to know? What they did otherwise, or what they filled in because it was left open.
 * The sentence that was given is compared with the sentence that was carried out, and the one part that says most is told.
 */
import type { Fact, Int, Minute, Ref, Sentence, State, Stock } from '@holds/contracts';
import type { Eyes, Slots, Words } from './words.ts';

const DAY = 1440;
export interface Part {
  /** `bent.part.where`: it was said and came otherwise. `done.gap.where`: it was left open, and they decided. */
  key: string;
  slots: Slots;
}
const sort = (ref: Ref): string => (/^[pbn]:/.test(ref) ? 'who' : /^[lr]:/.test(ref) ? 'where' : 'what');
const town = (at: string): string => at.split('/')[0] as string;

export function differs(f: Fact, s: Readonly<State>, w: Words, e: Eyes): Part | null {
  const given = f.cause.map((id) => s.facts[id]).find((x) => x?.kind === 'order.given'), told = given?.act?.say, did = f.act?.say;
  if (!told || !did) return null;
  const part = (key: string, is: string, was: string | null): Part | null => (is && was !== '' ? { key, slots: { is, ...(was !== null && { was }) } } : null);
  const open = told.aim === 'decide-yourself', against = told.doNot && (told.doNot.aim === did.aim) && (!told.doNot.about || told.doNot.about === did.about);
  if (against) return part('bent.part.do-not', w.task(did.aim, did.about, e), null);
  if (told.aim !== did.aim) return part(open ? 'done.gap.aim' : 'bent.part.aim', w.task(did.aim, did.about, e), open ? null : w.task(told.aim, told.about, e));
  if (did.about && told.about !== did.about) return part(`${told.about ? 'bent.part' : 'done.gap'}.${sort(did.about)}`, w.name(did.about, e), told.about && w.name(told.about, e));
  const means = most(told, did, s, w);
  if (means) return means;
  if (told.at && did.at && told.at !== did.at) return part('bent.part.where', w.name(did.at, e), w.name(told.at, e));
  if (told.by && f.at > told.by + DAY / 2 && w.day(f.at, e.now) !== w.day(told.by, e.now)) return part('bent.part.day', w.day(f.at as Minute, e.now), w.day(told.by, e.now));
  if (!told.at && did.at && did.at !== did.about && town(did.at) !== town(given.where ?? did.at)) return part('done.gap.where', w.name(did.at, e), null);
  if (!told.doNot && did.doNot) return part('done.gap.do-not', w.task(did.doNot.aim, did.doNot.about, e), null);
  return null;
}
/** Of what they were given and what they took, whatever is furthest apart. */
function most(told: Sentence, did: Sentence, s: Readonly<State>, w: Words): Part | null {
  const men = (x: Sentence): Int => x.means.bands.reduce((n, id) => n + (s.slices.war.bands[id]?.men ?? 0), 0);
  const all = (Object.keys({ ...told.means.stock, ...did.means.stock }) as Stock[]).map((k): [Stock, Int, Int] => [k, told.means.stock[k] ?? 0, did.means.stock[k] ?? 0]);
  const [first] = [...all, ['hands', men(told), men(did)] as [Stock, Int, Int]].filter(([, was, is]) => is > 0 && was !== is).sort((a, b) => Math.abs(b[1] - b[2]) - Math.abs(a[1] - a[2]));
  if (!first) return null;
  const [stock, was, is] = first;
  return { key: was > 0 ? 'bent.part.means' : 'done.gap.means', slots: { is: w.amount(stock, is), ...(was > 0 && { was: w.amount(stock, was) }) } };
}
