/** What Keel's next versions of the contracts hold, in the same shape. This file goes as soon as they are on main. */
import type { Act, Gap, Line, Minute, PersonId, PhrasePart, Sentence } from '@holds/contracts';
declare module '@holds/contracts' {
  interface Line { order?: { given: Act; at?: Minute; did: Act | null; silent: PhrasePart[] } }
  interface Form {
    /** Whole sentences that make sense today, each with the reason. */
    fits?: { say: Sentence; because: Line }[];
    /** What you know of how each of them does such things when it is left to them. */
    leaves?: Partial<Record<PersonId, Partial<Record<Gap, Line>>>>;
  }
}
