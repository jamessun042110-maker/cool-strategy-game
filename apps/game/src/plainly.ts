/** What the page itself says. Keel's next version of the contracts holds these in `View`, in the same shape, and then this file goes. */
import type { Act, Line, PlaceId, View } from '@holds/contracts';

export interface Plain {
  /** Who this is to you, how things stand and what happens if you do nothing, and what came of the last thing you did. */
  plainly?: { who: Line | null; means: Line | null; came: Line | null };
  /** Answers that would settle what you are asked, each a whole act. An empty `says` means that the act is read aloud. */
  answers?: { act: Act; says: Line; follows: Line | null }[];
  /** *Your town*: what anybody in your place knows, under its headings, as of today. */
  brief?: { title: Line; figures: { n: number; of: Line }[]; parts: { head: Line; says: Line[] }[] };
  /** What each place is to you: a few words for under its name, and a whole sentence for when it is pressed. */
  isTo?: Partial<Record<PlaceId, { short: Line; long: Line }>>;
}
export const plain = (v: View | null): Plain => (v ?? {}) as Plain;
