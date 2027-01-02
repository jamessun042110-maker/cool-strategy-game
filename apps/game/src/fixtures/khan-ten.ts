import type { PlaceId } from '@holds/contracts';
import { form, moment } from '@holds/contracts/canned/parts/say';
import { CAMP, P, line, on, view as make } from './khan.ts';
import { brief } from '../country/brief.ts';

const now = on(22, 10), m = moment(now), two = on(26), dawn = on(30), at = (spot: string) => `${CAMP}/${spot}` as PlaceId, maral = P.saran.id;
export const view = make(now, CAMP, {
  gear: 'watch', brief,
  plainly: { who: null, came: null, means: line(null, 'You are the khan, and three things can\'t wait until morning. You can go to the herder or to the families yourself, and that takes until two. You can also send Maral to one of the three.', now) },
  matters: [
    { about: 'f:1/1', at: at('chief'), line: line(maral, 'Three nights ago one of our herders killed a horse thief with an arrow. The thief was the brother of Jamuka, who wants to be khan instead of you. Chagan, the chief of your proudest clan, has tied up the herder. Tonight he wants to give him to Jamuka\'s riders, and they will kill him.', now), due: m.saw(two), nearest: P.chagan.id },
    { about: 'f:1/2', at: at('edge'), line: line(maral, 'Forty families are standing in the snow outside our camp. They have run away from one of Jamuka\'s chiefs, and they want to live with us. Arslan, the captain of your guard, won\'t let them in.', now), due: m.saw(two), nearest: P.arslan.id },
    { about: 'f:1/3', at: at('ford'), line: line(maral, 'Forty of Jamuka\'s riders have camped across the river. Their leader is Bolad, Jamuka\'s cousin. At dawn he will come over and ask you for the herder who shot Jamuka\'s brother.', now), due: m.saw(dawn), nearest: P.bolod.id },
  ],
  strip: [
    { at: two, label: line(null, 'Chagan decides about the herder.', now, { fact: 'f:1/1' }) }, { at: two, label: line(null, 'Arslan decides about the families.', now, { fact: 'f:1/2' }) }, { at: dawn, label: line(null, 'Bolad comes at dawn in any case.', now, { fact: 'f:1/3' }) },
  ] as never,
  can: [form('wait', CAMP, 'hall', [], 240)],
  choices: [
    ['Go to the herder yourself', 'takes until two. You can\'t go to the families tonight', { verb: 'go', at: at('chief') }], ['Go to the families yourself', 'takes until two. You can\'t go to the herder tonight', { verb: 'go', at: at('edge') }],
    ['Send Maral to the herder', 'she decides there in your name, and tells you about it at two', { verb: 'order', to: [maral], about: 'f:1/1' }], ['Send Maral to the families', 'she decides there in your name, and tells you about it at two', { verb: 'order', to: [maral], about: 'f:1/2' }],
    ['Send Maral to the riders across the river', 'she looks and listens there, and is back at two', { verb: 'order', to: [maral], about: 'f:1/3' }], ['Stay in your tent until two', 'Chagan and Arslan decide without you, unless you send Maral', { verb: 'wait' }],
  ],
});
Object.assign(view.names, { 'f:1/1': "the herder who shot Jamuka's brother", 'f:1/2': 'the forty families in the snow', 'f:1/3': 'the forty riders at the river' });
