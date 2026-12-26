import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** Every line prints its key. */
export const voice: Make<'voice'> = () => notYet('voice');
