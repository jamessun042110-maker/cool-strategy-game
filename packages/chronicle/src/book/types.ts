/** What the book adds to the contract, until Keel has it there. Then this file goes. */
import type { Act, FactId, Int, LineKey, Minute, PersonId, PlaceId, Ref, Vow } from '@holds/contracts';

/** A key and its slots, never a finished sentence, so that better words reach old books too. What stands in a slot is an id, or one of the signs of notes.ts. */
export interface Note { at: Minute; who: PersonId | null; key: LineKey; slots: Record<string, string> }
/**
 * What came of a decision. `heard`: when the leader learned of it. Null: never, and then it is shown only after the reign. `from`: who told it.
 * `times`, `last`: the same person did the same again. `told`: it was told otherwise than it was. `why`: somebody did it because of this decision.
 */
export interface Came extends Note { heard: Minute | null; from?: PersonId; times?: Int; last?: Minute; told?: Pick<Note, 'key' | 'slots'>; why?: 'aloud' | 'silent' }
/** `is`: the decision in one sentence, as a key and its slots. `of`: the number of its fact. */
export interface Entry {
  n: Int; at: Minute; where: PlaceId | null; how: 'did' | 'left'; act: Partial<Act>; is: Pick<Note, 'key' | 'slots'>; of: string;
  asked: Note | null; knew: Came[]; by: Came | null; came: Came[];
  roles?: Partial<Record<PersonId, LineKey>>;
}
/** Where a fact stands: the entries it came of, by how many links, and its line in each. The key is the number of the fact without `f:`, or the kernel would keep it. */
export type Traces = Record<string, { to: [entry: Int, links: Int][]; row?: [entry: Int, row: Int][] }>;
/** `asks`: questions to the leader that have no answer yet. */
export interface Kept { book?: Entry[]; traces?: Traces; asks?: Record<string, Minute> }

export type Sort = 'war' | 'camp' | 'people' | 'promise' | 'judgement' | 'left';
/** One sentence with its day. `late`: the leader never knew, and it stands there only since the reign is over. `until`: it went on so long. */
export interface Told { at: Minute; text: string; who: PersonId | null; from: PersonId | null; heard: Minute | null; late?: true; until?: Minute }
export interface Written {
  n: Int; at: Minute; where: PlaceId | null; how: Entry['how']; sorts: Sort[]; text: string; words: string | null; open: string | null;
  asked: Told | null; knew: Told[]; by: Told | null; came: Told[]; about: Ref[]; vow: { state: Vow['state']; due: Minute | null } | null;
}
export interface BookPage { entries: Written[]; more: boolean }
export interface BookAsk { before?: Int; about?: Ref; sort?: Sort; open?: true }
export type Num = string;
export const bare = (id: FactId): Num => id.slice(2);
