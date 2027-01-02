import { P, line, on, view as make } from './khan.ts';

const now = on(23, 10), to = [P.chagan.id];
export const view = make(now, 'l:blue-lake/chief', {
  scene: { kind: 'meeting', venue: 'hall', who: [P.chagan.id, P.nogai.id], leaving: false, said: [line(P.chagan.id, 'This man shot the brother of Jamuka. I want to hand him over tonight, before Jamuka comes and takes it out on all of us. My men caught him, so I decide what happens to him.', now)] },
  plainly: {
    where: line(null, "In Chagan's camp beside yours, at night", now), who: line(null, 'Chagan leads the proudest of the clans that swore to you. Nogai is a poor herder of yours. He is the one who shot.', now), came: null,
    means: line(null, 'If you do nothing, Chagan takes him down to the ford at two in the morning and gives him to the riders.', now),
  },
  choices: [
    ['Nogai stays alive until dawn, and then I decide', 'Chagan has to keep him alive, in front of his own men', { verb: 'order', to }], ['Nogai goes home. He shot a thief', 'the riders still want him in the morning', { verb: 'order', to }], ["Yes, give him to Jamuka's men", "they will kill him, and the riders go home", { verb: 'tell', to }],
    ['Talk to Chagan alone', 'his men can no longer hear him', { verb: 'see', to, venue: 'table' }], ['Talk to Nogai alone', null, { verb: 'see', to: [P.nogai.id], venue: 'table' }], ['How did it happen?', null, { verb: 'ask', to: [P.nogai.id] }], ['Who saw it?', null, { verb: 'ask', to }], ['Leave', 'Chagan gives Nogai to the riders at two', { verb: 'wait' }],
  ],
});
