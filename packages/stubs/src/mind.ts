import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** Everybody is the same mild person. */
export const mind: Make<'mind'> = () => notYet('mind');
