/** What Keel's next versions of the contracts hold, in the same shape. This file goes as soon as they are on main. */
import type { Act, Aim, Gap, Line, Minute, PersonId, PhrasePart, PlaceId, Sentence } from '@holds/contracts';
declare module '@holds/contracts' {
  interface Line { order?: { given: Act; at?: Minute; did: Act | null; silent: PhrasePart[] } }
  interface Form {
    /** Whole sentences that make sense today, each with the reason. */
    fits?: { say: Sentence; because: Line }[];
    /** What you know of how each of them does such things when it is left to them. */
    leaves?: Partial<Record<PersonId, Partial<Record<Gap, Line>>>>;
    /** For each aim the places somebody could mean by *where*, spots of a town included, each with what one knows of it. An aim that is not in it has no *where*. Missing altogether: all known places. */
    ats?: Partial<Record<Aim, { at: PlaceId; because?: Line }[]>>;
  }
}
