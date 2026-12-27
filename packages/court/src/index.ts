import type { Make } from '@holds/contracts';
import { court } from './court.ts';

/** People, posts, news and vows. */
export const make: Make<'court'> = court;
