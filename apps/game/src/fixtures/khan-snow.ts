import { P, line, on, view as make } from './khan.ts';

const now = on(23, 40);
export const view = make(now, 'l:blue-lake/outside', {
  scene: { kind: 'meeting', venue: 'hall', who: [P.esen.id, P.arslan.id], leaving: false, said: [line(P.esen.id, "We are forty families. We belonged to a clan of Jamuka's, and we don't want to go on paying for his wars. Our children have been in the snow since noon. Please let us come into your camp.", now)] },
  plainly: {
    where: line(null, 'On the hill above your camp, in the snow', now), who: line(null, 'Esen speaks for forty families, about two hundred people. Arslan is the captain of your guard.', now), came: null,
    means: line(null, "Their old lord's riders are looking for them.\nIf you do nothing, Arslan sends them away at two in the morning.", now),
  },
  choices: [
    ['Let them come in', 'you have forty tents more, and Jamuka has a second reason to be angry', { verb: 'order', to: [P.arslan.id] }], ['Let them in, and keep them under guard', 'twelve of your twenty guards are busy with them until morning', { verb: 'order', to: [P.arslan.id] }], ['Send them back over the hill', 'their old lord finds them before it is light', { verb: 'order', to: [P.arslan.id] }],
    ['Who among you has carried a bow?', null, { verb: 'ask', to: [P.esen.id] }], ['Why do you think there are spies?', null, { verb: 'ask', to: [P.arslan.id] }], ['Leave', 'Arslan keeps them outside', { verb: 'wait' }],
  ],
});
