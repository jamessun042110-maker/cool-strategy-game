import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** The neighbour raids every ninety days. */
export const rivals: Make<'rivals'> = () => notYet('rivals');
