/** The small country of the lab, for tests that need people with a life of their own. */
import { content } from '@holds/contracts/content';
import { make } from '../src/index.ts';
import { type AuthorName, live } from '../lab/rhythm.ts';
import { Little } from '../lab/little.ts';

export { content };
export const country = (seed: number, knobs: Record<string, number> = {}): Little => {
  if (!make) throw new Error('No affairs.');
  return new Little(seed, make({} as never).system, { content, knobs });
};
export const afterYears = (seed: number, years: number, author: AuthorName = 'waits', knobs: Record<string, number> = {}): Little => live(seed, author, years, knobs).world;
