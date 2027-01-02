import { form } from '@holds/contracts/canned/parts/say';
import { CAMP, P, on, view as make } from './khan.ts';
import { brief } from '../country/brief.ts';

const now = on(9, 0, 12);
export const view = make(now, CAMP, {
  gear: 'breath' as never, brief,
  scene: { kind: 'field', phase: 'day', mine: 'right', breath: 3, see: [], told: [], heard: null, ridersLeft: 3 } as never,
  can: [form('order', CAMP, 'road', [P.kadan.id], 0, { aims: ['hold'] as never }), form('wait', CAMP, 'road', [], 0)],
  fight: {
    title: 'The first fight, third hour', sub: "Your 400 against Jamuka's 600. More are on the way.", says: 'Dogshin has fallen for it. He rides after Mulke, and your brother Kadan waits for him behind the hill.', knows: "Dogshin's men are far apart now. They don't know that Kadan is there, and his horses are fresh.",
    ask: 'Where do you send Kadan?', else: 'If you say nothing, Kadan decides for himself. He has wanted to ride since sunrise.', them: 'w:jadaran', slope: 'left', hill: true,
    bands: [
      { part: 'left', mine: true, name: 'Arslan', men: 100, does: 'shoots', says: 'the captain of your guard holds the slope' }, { part: 'left', mine: false, name: 'Bolad', men: 120, does: 'shoots', says: "Jamuka's cousin, shooting at Arslan" },
      { part: 'middle', mine: true, name: 'Mulke', men: 100, does: 'draws', says: 'your young guards ride away, as you told them' }, { part: 'middle', mine: false, name: 'Dogshin', men: 180, does: 'chases', says: "Jamuka's best captain rides after Mulke" },
      { part: 'right', mine: true, name: 'You and your friend Yadir', men: 80, does: 'shoots', says: 'losing men to their arrows', banner: true }, { part: 'right', mine: false, name: 'Targutai', men: 180, does: 'shoots', says: 'khan of your cousins, shooting at you' },
      { part: 'reserve', mine: true, name: 'Your brother Kadan', men: 120, does: 'waits', says: 'behind the hill, not seen yet' }, { part: 'reserve', mine: false, name: 'Jamuka', men: null, does: 'waits', says: 'waiting, with 120', banner: true },
    ],
    men: [{ name: 'Arslan', has: '7 arrows left', how: 'steady' }, { name: 'Mulke', has: '15 arrows left', how: 'steady' }, { name: 'You and Yadir', has: '3 arrows left', how: 'shaken, 9 dead', low: true }, { name: 'Kadan', has: '18 arrows left', how: 'fresh' }],
  },
  choices: [["Into Dogshin's men", 'then nobody helps you and Yadir', { verb: 'order', to: [P.kadan.id], venue: 'road' }], ['To you and Yadir', 'then Dogshin gets away', { verb: 'order', to: [P.kadan.id], venue: 'road' }], ['Nowhere yet', 'then Dogshin may see the trap', { verb: 'order', to: [P.kadan.id], venue: 'road' }]],
});
