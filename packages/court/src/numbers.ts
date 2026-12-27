import type { Int, Kit } from '@holds/contracts';

/** Every first guess of Court stands in tuning/court.json as `court.<name>`. They are read once, when the parts are put together. */
const NAMES = ['talkRest', 'talkNear', 'talkAgain', 'talkTries', 'ridersOfHead', 'reportMost', 'keepHeard', 'birthsPerMille'] as const;
export type Numbers = Readonly<Record<(typeof NAMES)[number], Int>>;
export const numbers = (tune: Kit['tune']): Numbers => Object.fromEntries(NAMES.map((name) => [name, tune(`court.${name}`)])) as Numbers;
