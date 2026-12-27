import { able, by } from '../skills.ts';

/** What a reader of history would try, always in this order: allies by oath, then war beside them, then settlers and posts in what was won. */
export const player = able('as-if-rome', 'treats this world as Rome: allies, legions, colonies, offices', by('word', 'force', 'settlers', 'office'));
