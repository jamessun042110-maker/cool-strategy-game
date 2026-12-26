import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** A battle is a comparison of numbers. */
export const war: Make<'war'> = () => notYet('war');
