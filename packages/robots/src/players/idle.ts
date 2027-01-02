import { plays } from '../habit.ts';

/** What every other player is measured against. */
export const player = plays('idle', 'does nothing at all', (l) => l.wait(), { field: (l) => l.wait() });
