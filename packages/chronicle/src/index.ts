import type { Make } from '@holds/contracts';

/** Chronicle's part of the game. Null until the real one exists: packages/whole then takes the stub. */
export const make: Make<'chronicle'> | null = null;
