import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** The harvest is constant, and every tie weighs the same. */
export const land: Make<'land'> = () => notYet('land');
