import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** One demand every thirty days, and everything stops the clock. */
export const affairs: Make<'affairs'> = () => notYet('affairs');
