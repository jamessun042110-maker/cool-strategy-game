import type { Act, Author } from '@holds/contracts';
import type { Habit } from './habit.ts';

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
  make(): Robot;
}
/** `did`: the act as the game took it down. A screen knows it too, and whoever wants to go on with something that was interrupted sends in the same act again. */
export interface Robot extends Author { did?(act: Act): void }
