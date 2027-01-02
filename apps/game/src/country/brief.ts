/** The words of Taste's picture, until the rules give them. */
import type { Plain } from '../plainly.ts';
import type { Line } from '@holds/contracts';

const l = (text: string): Line => ({ who: null, key: 'plain.brief', fact: null, text });
export const brief: NonNullable<Plain['brief']> = {
  title: l('You are the new khan of the Mongols'), sub: l('Khan means king. It is April 1190. In history the clans chose Temüjin, whom the world later called Genghis Khan. In this game they chose you.'),
  figures: [{ n: 13500, of: l('people in 2,700 tents') }, { n: 2700, of: l('riders, if everybody comes') }, { n: 38000, of: l('horses') }, { n: 400, of: l('tents in your own camp') }],
  parts: [
    { head: l('Your people'), says: [l('You rule herders who live in tents and move with their animals. They belong to many clans, each with a chief of its own. One tent is one family, and sends you one rider.')] },
    { head: l('Who decides'), says: [l('You lead in war, judge between the clans, and share out what is won. The chiefs swore to come when you call. If you lose, or treat them badly, they can go to another khan.')] },
    { head: l('What happened'), says: [l('The Tatars poisoned your father when you were nine, and his people left your family with nothing. You won it all back, one friend at a time. Three days ago the chiefs made you khan.')] },
    { head: l('What you can do'), says: [l('Keep your people fed and on your side. Win the peoples around you by war, marriage, bargains or fear. Most of them are stronger than you. Unite them all, and you are emperor of the steppe.')] },
  ],
};
