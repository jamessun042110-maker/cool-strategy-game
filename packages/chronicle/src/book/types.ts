/** What the book keeps beyond the contract, until Keel has it there. Then this file goes. */
import type { Came as Plain, Entry as Bare, FactId, Minute, Note, PersonId, ReasonKind, Traces } from '@holds/contracts';

/**
 * `from`: who told it, if it was somebody else than whoever did it. `told`: it was told otherwise than it was. `why`: somebody did it because of this
 * decision, and it shows, or they kept the reason back. Kept back, it is shown only after the reign. `reason`: what kind of reason that is.
 */
export interface Came extends Plain { from?: PersonId; told?: Pick<Note, 'key' | 'slots'>; why?: 'aloud' | 'silent'; reason?: ReasonKind }
/**
 * `is`: the decision in one sentence, fixed on that day, because lands and people belong to somebody else ten years later.
 * `how` is 'came' for something heavy that came over the leader, and that came of no decision in this book.
 */
export interface Entry extends Omit<Bare, 'how' | 'knew' | 'by' | 'came'> { how: 'did' | 'left' | 'came'; is: Pick<Note, 'key' | 'slots'>; knew: Came[]; by: Came | null; came: Came[] }
/** `asks`: questions to the leader that have no answer yet. */
export interface Kept { book?: Entry[]; traces?: Traces; asks?: Record<string, Minute> }
/** The number of a fact, without the `f:`, or the kernel would keep that fact for ever. */
export const bare = (id: FactId): string => id.slice(2);
/** The same line once more, on another day. */
export const twins = (x: Came, y: Came): boolean => x.key === y.key && x.who === y.who && x.why === y.why && JSON.stringify([x.slots, x.told ?? null]) === JSON.stringify([y.slots, y.told ?? null]);
