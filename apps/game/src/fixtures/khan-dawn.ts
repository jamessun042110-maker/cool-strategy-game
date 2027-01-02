import { P, line, on, view as make } from './khan.ts';
import { moment } from '@holds/contracts/canned/parts/say';

const now = on(6, 0, 13), m = moment(now), to = [P.tegus.id];
export const view = make(now, 'l:blue-lake/outside', {
  gear: 'breath',
  scene: { kind: 'meeting', venue: 'hall', who: to, leaving: false, behind: [{ of: P.tegus.id, who: null, men: m.saw(40) }, { of: 'p:you', who: P.kadan.id, men: m.saw(38) }, { of: 'p:you', who: P.mother.id, men: null }, { of: 'p:you', who: P.arslan.id, men: m.saw(20) }], said: [line(P.tegus.id, "Your herder Nogai shot Jamuka's brother last night. Give me Nogai, and we ride home. If you keep him, Jamuka will come for him with his whole army.", now)] },
  plainly: {
    where: line(null, 'Outside your tent, at sunrise', now), who: line(null, "Jamuka's cousin. Jamuka leads the other half of the Mongols, and he can call three times as many riders as you.", now), came: null,
    means: line(null, "He has 40 riders with him. 58 of yours stand behind you.\nIf you don't answer, he rides home at noon and tells Jamuka that you said no.", now),
  },
  choices: [
    ['Give him Nogai', "Jamuka's people will kill him", { verb: 'yield', to }], ['Say no. Nogai stays here', 'he tells Jamuka, and Jamuka may come in the autumn', { verb: 'refuse', to }], ['Offer nine horses for the dead man', 'the usual price. Jamuka has to agree', { verb: 'offer', to }],
    ['Offer a trial before both peoples', 'you name the day. Jamuka has to agree', { verb: 'promise', to }], ["Why didn't Jamuka come himself?", null, { verb: 'ask', to }], ['What was his brother doing among our horses?', null, { verb: 'ask', to }], ['What would you do in my place?', null, { verb: 'ask', to }],
  ],
});
