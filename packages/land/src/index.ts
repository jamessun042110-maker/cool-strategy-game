import type { Make } from '@holds/contracts';

/** Land's part of the game. Null until the real one exists: packages/whole then takes the stub. */
export const make: Make<'land'> | null = null;
