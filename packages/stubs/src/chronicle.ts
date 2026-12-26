import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** No deed is sewn, and nobody gets a by-name. */
export const chronicle: Make<'chronicle'> = () => notYet('chronicle');
