/** What the page keeps for itself. Rules never read any of it. */
import type { Act, Aim, FactId, Goal, Minute, Part, PersonId, PlaceId, Ref, Sentence, Gap } from '@holds/contracts';

/** Everything a base can be. Two are not in the View: `title` before a reign is open, and `run` while time runs. */
export type Base =
  | 'title' | 'dark' | 'name' | 'map' | 'hall' | 'close' | 'road' | 'letter' | 'run' | 'woken' | 'midwinter' | 'muster'
  | 'eve' | 'field' | 'after' | 'tent' | 'last-words' | 'they-come' | 'years-after' | 'the-back';

/** One sheet of birch, opened to read or to draft. Opening one is free and never an act. */
export type Leaf =
  | { kind: 'place'; id: PlaceId }
  | { kind: 'matter'; id: FactId }
  | { kind: 'person'; id: PersonId }
  /** `forms` are keys from `keyOf`. More than one if the same words can be said at different prices or in different places. */
  | { kind: 'sentence'; form: string; draft: string; with?: Partial<Draft> }
  | { kind: 'send'; matter: FactId }
  | { kind: 'wait' }
  | { kind: 'day'; at: Minute }
  | { kind: 'begun' }
  | { kind: 'begin'; about?: PlaceId }
  | { kind: 'places' }
  | { kind: 'people' }
  | { kind: 'corner'; at: Minute; shows: string }
  /** One part of a field, and what its captain was told. */
  | { kind: 'part'; part: Part; side: 'ours' | 'theirs' }
  | { kind: 'notebook'; id?: PersonId }
  | { kind: 'said'; only?: SaidFilter }
  | { kind: 'settings' }
  /** Opens one that was kept, and shows the words of this one. */
  | { kind: 'copy' }
  | { kind: 'keep' }
  | { kind: 'keys' }
  /** `first`: before the first night. */
  | { kind: 'town'; first?: true }
  /** The jobs under you, a page of its own. */
  | { kind: 'jobs'; id?: string }
  /** The book of the reign, a page of its own. `n`: the entry that is open, `about`: only what names this person, land or matter. */
  | { kind: 'book'; n?: number; about?: Ref }
  | { kind: 'report' };
export type LeafKind = Leaf['kind'];
export type SaidFilter = 'all' | 'promised' | 'threatened' | 'dated' | 'meanwhile' | 'left-alone';

/** What the player has picked so far. A part that is missing was left open. */
export interface Draft {
  to?: PersonId[];
  aim?: Aim;
  about?: Ref;
  parts: Partial<Pick<Sentence, Exclude<Gap, 'about'>>>;
  give?: Goal[];
  want?: Goal[];
  claims?: Goal;
  until?: Act['until'];
  /** Seen by the table before it was said. */
  shown?: true;
}

export type NoteLine = 'wakes' | 'feeds' | 'wears' | 'told';
export interface Note { text: string; at: Minute }
/** A sealed guess about how somebody will take an act, laid beside the answer. `act` counts the acts of the reign from the first. */
export interface Guess { act: number; about: PersonId | null; text: string; at: Minute }

export interface Settings {
  text: 0 | 1 | 2;
  /** `system` follows the computer. */
  motion: 'system' | 'less' | 'full';
  music: 0 | 1 | 2 | 3;
  sounds: 0 | 1 | 2 | 3;
  plain: boolean;
}
/** Drafts, notes, guesses, settings, and which regions have entered. Saved with the reign, outside its hash. */
export interface Desk {
  drafts: Record<string, Draft>;
  notes: Partial<Record<PersonId, Partial<Record<NoteLine, Note[]>>>>;
  guesses: Guess[];
  settings: Settings;
  /** Regions and seats that have held something once. They stay. */
  entered: string[];
  /** Matters the player folded without sending word. */
  folded: FactId[];
  /** Where thread was pulled out of the map. The cloth keeps the holes, and the reign keeps them for the cloth. */
  holes: Partial<Record<PlaceId, string[]>>;
  /** Who brings which sound along. Only the sound reads it. */
  sound?: unknown;
  /** This reign is the rehearsal of the first night, which the rules could not play again. */
  rehearsed?: true;
}
export const emptyDesk = (): Desk => ({
  drafts: {}, notes: {}, guesses: [], settings: { text: 0, motion: 'system', music: 2, sounds: 2, plain: false }, entered: [], folded: [], holes: {},
});
