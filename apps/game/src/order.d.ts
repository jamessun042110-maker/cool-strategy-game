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
  interface View {
    /** What the page itself says: who this is to you, how things stand and what happens if you do nothing, and what came of the last thing you did. */
    plainly?: { who: Line | null; means: Line | null; came: Line | null };
    /** Answers that would settle what you are asked, each a whole act. An empty `says` means that the act is read aloud. */
    answers?: { act: Act; says: Line; follows: Line | null }[];
    /** *Your town*: what anybody in your place knows, under its headings, as of today. */
    brief?: { title: Line; figures: { n: number; of: Line }[]; parts: { head: Line; says: Line[] }[] };
  }
}
