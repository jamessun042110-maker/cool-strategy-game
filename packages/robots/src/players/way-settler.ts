import { able, by } from '../skills.ts';

export const player = able('way-settler', 'fills empty land and gives posts there', by('settlers', 'office', 'bread'));
