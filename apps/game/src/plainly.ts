/** What the page itself says. Keel's next version of the contracts holds these in `View`, in the same shape, and then this file goes. */
import type { CampKind } from '@holds/cloth';
import type { Act, Claim, Line, Part, PersonId, PlaceId, PowerId, View } from '@holds/contracts';

/** How a land is held. `own`: its chief is yours to name. `sworn`: it has its own chief, who accepted the ruler. `force`: nobody there has accepted anybody yet. */
export type Held = 'own' | 'sworn' | 'force';
/** A land of the real map, as far as you know it. `id` is the id of the place, without "l:", as in World's list of lands. */
export interface KnownLand { id: string; whose: PowerId | null; held: Held; runs: string | null; tents: Claim<number> | null; riders: Claim<number> | null; claimed?: PowerId[] }
/** Something that can be seen where you stand. `mark` says which thing in the picture it belongs to. */
export interface Sign { mark: string; says: Line }

/** A quarter or a row of workshops in your camp. `id` is where you go if you press it, `now` what goes on there at this moment. */
export interface CampSight { id: PlaceId; kind: CampKind; tents: number; busy?: 0 | 1 | 2 | 3; stock?: 0 | 1 | 2 | 3; name: string; now: string | null }

/** A band in a battle. Yours stand at the left and look to the right. `part` is where it stood in the line, `does` what it does in this hour, and `says` the same in words with who leads it. */
export interface FightBand { part: Part; mine: boolean; name: string; men: number | null; does: 'holds' | 'shoots' | 'draws' | 'waits' | 'strikes' | 'chases' | 'runs' | 'gone'; says: string; /** Your own banner, or that of the other leader. */ banner?: true }
/** One hour of a battle, as you know it. `else`: what happens if you say nothing. */
export interface Fight { title: string; sub: string; says: string; knows: string | null; ask: string | null; else: string | null; them: PowerId; slope?: Part; hill?: true; bands: FightBand[]; men: { name: string; has: string; how: string; low?: true }[] }

/** A job somebody can have under you. `line`: who wants it or has it. `who`: everybody you could give it to, with the best that is said for and against them. */
export interface Job { id: string; name: string; line: string; ask: string; means: string; given: string | null; who: { id: PersonId; is: string; pro: string; con: string }[]; answers: NonNullable<Plain['answers']> }

export interface Plain {
  /** Where you are and when, who this is to you, how things stand and what happens if you do nothing, and what came of the last thing you did. */
  plainly?: { where?: Line | null; who: Line | null; means: Line | null; came: Line | null };
  /** Answers that would settle what you are asked, each a whole act. An empty `says` means that the act is read aloud. */
  answers?: { act: Act; says: Line; follows: Line | null }[];
  /** *Your people*: what anybody in your place knows, under its headings, as of today. */
  brief?: { title: Line; sub?: Line; figures: { n: number; of: Line }[]; parts: { head: Line; says: Line[] }[] };
  /** What each place is to you: a few words for under its name, and a whole sentence for when it is pressed. */
  isTo?: Partial<Record<PlaceId, { short: Line; long: Line }>>;
  /** Who rules which land, and who stands at the head of each people. `is`: one line on who that is to you. */
  lands?: KnownLand[];
  rulers?: { id: PowerId; name: string; head: PersonId | null; ruler: string; title: string; is: Line | null; true?: Line | null }[];
  /** What you can count on, for the home page. `low`: too little of it. */
  counts?: { n: string; of: string; low?: true }[];
  /** Your camp as it is today: who lives and works where, what you have, and who counted it. `says`: what the number means. */
  campPage?: { title: string; sub: string; places: CampSight[]; others?: CampSight[]; have: { n: string; of: string; says: string | null; low?: true }[]; counted: string | null };
  fight?: Fight;
  /** The jobs you can give out. `title`, `sub`: what this is and when. */
  jobs?: { title: string; sub: string; note: string | null; all: Job[] };
  /** What a place shows when you walk into it. */
  signs?: Sign[];
}
export const plain = (v: View | null): Plain => (v ?? {}) as Plain;
