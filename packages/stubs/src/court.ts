import type { Make } from '@holds/contracts';
import { notYet } from './not-yet.ts';

/** Nobody is born, hired or promoted. News travels at foot pace. */
export const court: Make<'court'> = () => notYet('court');
