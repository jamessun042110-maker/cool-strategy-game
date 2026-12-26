/**
 * Voice: a fact, a person, a room and a reason become a line that somebody says. Lines stand in content/lines, never here.
 */
import type { Make } from '@holds/contracts';

export { phraser } from './phrase.ts';
export const make: Make<'voice'> | null = null;
