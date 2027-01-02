/** What War remembers of a field beyond its parts: who came, what was said in this breath, who is on the way, and what each rider said last. */
import type { Act, BandId, FactId, Field, Int, Minute, Part, PersonId, PlaceId, PowerId } from '@holds/contracts';
import type { Fight } from '../field/breath.ts';
import type { Front, Side } from '../field/shape.ts';

/** `how`: a host against a host, an assault on a place, or a raid. */
export interface Ground { at: PlaceId; how: 'field' | 'assault' | 'raid'; cause: FactId[]; act: Act | null }
export interface Word { part: Part; nerve: Int; gone: boolean; at: Minute }
export interface Between extends Omit<Fight, 'field'>, Ground {
  phase: 'eve' | 'day' | 'after';
  /** The leaders' acts, which end just before their breath. */
  acts: Act[];
  /** Everybody who came, in the order of the sides, and the hands of the place itself. */
  bands: [BandId[], BandId[]];
  hands: [Int, Int];
  /** Which side had somebody standing behind the line in the morning. */
  behind: [boolean, boolean];
  /** Men lost so far, in hundredths, by band. The hands of the place stand under "hands". */
  fell: [Partial<Record<string, Int>>, Partial<Record<string, Int>>];
  /** The last word from each part out of sight, and which of them came in this breath. */
  words: Word[];
  heard: Part | null;
  /** How each part of the player's side stood a breath ago. */
  before: Partial<Record<Part, { nerve: Int; gone: boolean }>>;
}
/** Until the contract has the line that was asked for. */
export type Fought = Field & { between?: Between };
export const betweenOf = (f: Field | null): Between | null => (f as Fought | null)?.between ?? null;
/** The field as the seven steps want it. Whatever they put into it is put back with `put`. */
export const fightOf = (field: Field, b: Between): Fight => ({ field, leads: b.leads, coming: b.coming, heart: b.heart, gone: b.gone, shaken: b.shaken });
export const put = (b: Between, f: Fight): void => { b.coming = f.coming; b.heart = f.heart; b.gone = f.gone; b.shaken = f.shaken; };

export interface Troop { bands: BandId[]; hands: Int; men: Int; captain: PersonId | null }
export interface Host { side: Side; power: PowerId; troops: Troop[]; leader: PersonId | null; comes: boolean }
export type { Front };
