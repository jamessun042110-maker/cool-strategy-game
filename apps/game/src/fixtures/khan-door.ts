import { CAMP, P, TENT, line, on, view as make } from './khan.ts';
import { brief } from '../country/brief.ts';

const now = on(22);
export const view = make(now, TENT, { gear: 'watch', brief, woken: { by: null, came: now, news: line(P.saran.id, 'Are you awake? It is Saran. Three things have happened, and none of them can wait until morning.', now) } as never,
  choices: [['Come in, and bring the lamp', null, { verb: 'see', to: [P.saran.id], venue: 'table', at: CAMP }], ['Tell me from there', 'the guards hear it too', { verb: 'ask', to: [P.saran.id], venue: 'hall' }]] });
