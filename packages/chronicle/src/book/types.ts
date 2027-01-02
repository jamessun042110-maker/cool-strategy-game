/** What the book keeps beyond the contract, until Keel has it there. Then this file goes. */
import type { Came as Plain, Entry as Bare, FactId, Minute, Note, PersonId, Traces } from '@holds/contracts';

/**
 * `from`: who told it, if it was somebody else than whoever did it. `told`: it was told otherwise than it was. `why`: somebody did it because of this
 * decision, and said so, or kept the reason back. Kept back, it is shown only after the reign.
 */
export interface Came extends Plain { from?: PersonId; told?: Pick<Note, 'key' | 'slots'>; why?: 'aloud' | 'silent' }
/** `is`: the decision in one sentence, fixed on that day, because lands and people belong to somebody else ten years later. */
export interface Entry extends Omit<Bare, 'knew' | 'by' | 'came'> { is: Pick<Note, 'key' | 'slots'>; knew: Came[]; by: Came | null; came: Came[] }
/** `asks`: questions to the leader that have no answer yet. */
export interface Kept { book?: Entry[]; traces?: Traces; asks?: Record<string, Minute> }
/** The number of a fact, without the `f:`, or the kernel would keep that fact for ever. */
export const bare = (id: FactId): string => id.slice(2);
