/** The page of the Lab with a made-up mind: `npx vite apps/lab`, then /bench/index.html. */
import { open } from '../src/page/open.tsx';
import { fake } from './fake.ts';

open(() => fake, 'A made-up mind answers here. What it says means nothing.');
