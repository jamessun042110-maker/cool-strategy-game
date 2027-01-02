import { form } from '@holds/contracts/canned/parts/say';
import { TENT, on, view as make } from './khan.ts';
import { brief } from '../country/brief.ts';

export const view = make(on(22, 30), TENT, { gear: 'breath', brief, can: [form('name', TENT, 'hall', [], 0, { about: ['p:you'] })] });
