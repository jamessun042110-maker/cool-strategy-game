import { form } from '@holds/contracts/canned/parts/say';
import { CAMP, P, TENT, line, on, view as make } from './khan.ts';
import { brief } from '../country/brief.ts';

const now = on(26);
export const view = make(now, TENT, {
  gear: 'watch', brief,
  plainly: { who: null, came: line(null, 'You have promised Chagan to tell nobody that he bought stolen horses. The herder stays alive until dawn.', now), means: line(null, "It is two at night. At dawn Bolad comes with forty of Jamuka's riders. Your own riders live a day away from here, and your guards have to stay around the camp. You have time for one more talk. Some people could bring men who stand behind you at dawn.", now) },
  can: [form('wait', CAMP, 'hall', [], 240)],
  choices: [
    ['Talk to your mother', 'she knew Jamuka when he was a child', { verb: 'see', to: [P.mother.id], venue: 'table' }], ['Talk to your brother Kadan', 'he could bring thirty archers', { verb: 'see', to: [P.kadan.id], venue: 'table' }], ['Talk to your friend Yadir', 'he could bring ten men, and he knows Bolad', { verb: 'see', to: [P.bolod.id], venue: 'table' }],
    ['Talk to Chagan', 'he could bring a hundred riders', { verb: 'see', to: [P.chagan.id], venue: 'table' }], ['Sleep until dawn', 'you promise nothing to anybody, and nobody else will stand beside you', { verb: 'wait' }],
  ],
});
