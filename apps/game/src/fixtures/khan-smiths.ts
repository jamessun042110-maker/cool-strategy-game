import { P, line, on, view as make } from './khan.ts';

const now = on(9, 30, 15), to = [P.altani.id];
export const view = make(now, 'l:blue-lake/smiths', {
  scene: { kind: 'meeting', venue: 'hall', who: to, leaving: false, said: [line(P.altani.id, "We have iron for nine more days. Two carts with new iron should have been here last week, and nobody knows where they are. And please send Temur away. He isn't one of our family, so he can't be a smith here.", now)] },
  signs: [{ mark: 'coal', says: line(null, 'The last charcoal', now) }, { mark: 'master', says: line(null, "Altani's son", now) }, { mark: 'out', says: line(null, 'This fire is out', now) }, { mark: 'newcomer', says: line(null, 'Temur. He came over to you from the Keraits', now) }, { mark: 'arrows', says: line(null, 'Finished arrowheads', now) }],
  plainly: {
    where: line(null, "The smiths' row in your camp", now), who: line(null, 'Head of the smiths in your camp. She is sixty, and her family makes all your arrowheads.', now), came: null,
    means: line(null, 'Each of your riders has 18 arrows. In one battle a rider shoots about 30.\nIf you do nothing, the fires go out in nine days, and Altani sends Temur away.', now),
  },
  choices: [
    ['Send riders to look for the two carts', 'they are back in about six days', { verb: 'order', to }], ['Give her iron from your own store', 'enough for a month. Then your store is empty', { verb: 'promise', to }], ['Say that Temur stays, as a smith', 'Altani is against it', { verb: 'refuse', to }], ['Let Altani show you how an arrowhead is made', 'takes all morning', { verb: 'see', to }],
    ['Why is one fire out?', null, { verb: 'ask', to }], ['Who does the best work here?', null, { verb: 'ask', to }], ['Leave', null, { verb: 'wait' }],
  ],
});
