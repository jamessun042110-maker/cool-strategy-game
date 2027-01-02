import { form } from '@holds/contracts/canned/parts/say';
import { CAMP, P, line, on } from './khan.ts';
import { view as home } from './khan-home.ts';

const now = on(18, 30, 20), names = { ...home.names, 'p:togrul': 'Togrul' };
export const view = { ...home, names, scene: { kind: 'meeting' as const, venue: 'letter' as const, who: [P.esen.id], leaving: false, said: [line('p:togrul', 'I greet my son. The Merkits have taken two hundred of my people, and I ride against them in June. Will you come with your riders, as you did before?', on(8, 0, 17))] },
  plainly: { who: line(null, 'He is khan of the Keraits. His envoy learned the words by heart and rode three days with them.', now), came: null, means: line(null, 'If you come, half of your riders are away in June. If you say nothing, Togrul takes it as a no.', now) },
  can: [form('tell', CAMP, 'letter', [P.esen.id], 5), form('wait', CAMP, 'hall', [], 5)],
  answers: ([['I will come with a thousand riders', 'nobody guards the eastern pastures in June', 'commit'], ['I come if you help me against Jamuka', 'he may take offence at the condition', 'counter'], ['I need my riders here this summer', 'he will remember it', 'refuse']] as const).map(([says, follows, verb]) => ({ act: { by: 'p:you' as const, verb, to: [P.esen.id], at: CAMP, parts: {}, venue: 'letter' as const } as never, says: line(null, says, now), follows: line(null, follows, now) })) };
