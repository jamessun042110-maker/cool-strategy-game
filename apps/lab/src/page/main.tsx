import { ready } from '../scenes.ts';
import { mind } from '../stage.ts';
import { open } from './open.tsx';

open(mind, ready('mind') ? null : 'The mind of the game is not finished yet. One and the same mild person answers for every code.');
