import type { Make } from '@holds/contracts';

/** Mind's part of the game. Null until the real one exists: packages/whole then takes the stub. */
export const make: Make<'mind'> | null = null;
