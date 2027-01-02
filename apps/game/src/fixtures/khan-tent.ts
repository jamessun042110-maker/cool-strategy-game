import { P, line, on, view as make } from './khan.ts';

const now = on(22, 5), to = [P.mother.id];
export const view = make(now, 'l:blue-lake/tent', {
  scene: { kind: 'meeting', venue: 'table', who: to, leaving: false, said: [line(P.mother.id, 'Everybody will tell you tonight what you must do. Listen to who says it, and ask yourself what he loses if you do the other thing.', now)] },
  plainly: { where: line(null, 'In your tent, late at night', now), who: line(null, 'She kept you and your brother alive when the clans left you with nothing.', now), came: null, means: null },
  choices: [['Will you stand behind me in the morning?', 'people still listen to her', { verb: 'ask', to }], ['What do you know about Jamuka?', null, { verb: 'ask', to }], ['Go to sleep until dawn', 'nobody wakes you before the riders are here', { verb: 'wait' }]],
});
