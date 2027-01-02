import type { Act, Author } from '@holds/contracts';
import type { Duty, Habit } from './habit.ts';
import type { Never } from './look.ts';

/**
 * A player that is a program: one file in players/, which exports it as `player`. It is given a View and answers with an Act, like a person.
 * `make` begins a new life. What an author remembers between two acts, it remembers for one reign only.
 */
export interface Player {
  /** The name of its file. */
  id: string;
  /** What it does, in one line, for the table. */
  says: string;
  /** What it adds to the sensible person behind every fixed player. Missing for those who are not made that way. */
  habit?: Habit;
  /** Duties that it leaves undone, and acts that it never does, because they would undo the habit. */
  without?: readonly Duty[];
  never?: readonly Never[];
  /** What its habit needs besides, to come into its own. A lent habit comes without it. */
  alone?: Habit;
  /** What it does in the middle of a battle. Missing: it stands. */
  field?: Habit;
  make(): Robot;
}
/** `did`: the act as the game took it down. A screen knows it too, and whoever wants to go on with something that was interrupted sends in the same act again. */
export interface Robot extends Author { did?(act: Act): void }
