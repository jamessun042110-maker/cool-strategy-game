/** *Your town* in the first night: what the warden of Eel Weir knows before anybody knocks, and what has changed since. The words are Direction's. */
import type { Line, View } from '@holds/contracts';
import { moment } from '@holds/contracts/canned/parts/say';
import type { Night } from './night.ts';

type Brief = NonNullable<View['brief']>;
const PARTS: readonly (readonly [head: string, says: string])[] = [
  ['The town', 'Eel Weir is a small town on a river, and most of its people are farmers. The town matters because of its crossing: for two days\' walk in either direction, this is the only place where carts, herds and armies can get across the river.'],
  ['Who decides', 'You command the guard, judge crimes, keep the town\'s grain and silver, and decide who may cross the river. Two families own most of the land, Ulpet\'s and Harket\'s. They choose the warden. If they lose faith in you, they can choose somebody else.'],
  ['What happened', 'The old warden drowned tonight. Each family wanted one of its own people to follow him, and neither would give in. So they chose you. You kept the old warden\'s accounts, and you belong to neither family. You have never led a town.'],
  ['Who is stronger than you', 'Marroc rules Oxwait, a big town two days\' ride up the river. He takes a part of your harvest every year, and he has not accepted you as warden yet. The leaders of the four smaller towns around you would all like to have your crossing.'],
  ['What you can do', 'Keep your people fed, and keep them on your side. Then you can win other towns, by war, marriage, bargains or fear. You do it by telling people what you want, and they do it in their own way. Time passes only when you do something.'],
];
export function brief(n: Night, v: View): Brief {
  const { line } = moment(v.now), says = (text: string): Line => line(null, text, 'rehearsal');
  return {
    title: says(n.step === 'door' ? 'You are the new warden of Eel Weir' : 'You are the warden of Eel Weir'),
    figures: [{ n: 2100, of: says('people') }, { n: 60, of: says('guards') }, { n: 180, of: says('pieces of silver') }, { n: 1400, of: says('sacks of grain') }],
    parts: PARTS.map(([head, text]) => ({ head: says(head), says: [says(n.step === 'door' || n.step === 'name' || v.now < 1800 ? text : text.replace('drowned tonight', 'drowned in the night before the 2nd'))] })),
  };
}
