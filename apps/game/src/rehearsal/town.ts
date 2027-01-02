/** *Your town* in the first night: what the warden of Eelford knows before anybody knocks, and what has changed since. The words are Direction's. */
import type { Line, PlaceId, View } from '@holds/contracts';
import { moment } from '@holds/contracts/canned/parts/say';
import type { Plain } from '../plainly.ts';
import type { Night } from './night.ts';

type Brief = NonNullable<Plain['brief']>;
const PARTS: readonly (readonly [head: string, says: string])[] = [
  ['The town', "Eelford is a small town on a river, and most of its people are farmers. The town matters because of its crossing: for two days' walk in either direction, this is the only place where carts, herds and armies can get across the river."],
  ['Who decides', "You command the guard, judge crimes, keep the town's grain and silver, and decide who may cross the river. Two families own most of the land: Ulpet's family has the fields, and Harket's has the river bank. They choose the warden. If they lose faith in you, they can choose somebody else."],
  ['What happened', "The river has flooded the farms below the town. Tonight the old warden went out in a small boat to help there, and he drowned. Each family wanted one of its own people to become warden after him, and neither would give in. So they chose you. You kept the old warden's accounts, and you belong to neither family. You have never led a town."],
  ['Who is stronger than you', "Marroc rules Oxwait, a big town two days' walk up the river. Every year he takes one sack in twenty of your harvest. He has not accepted you as warden yet, and if he refuses, he may come with soldiers."],
  ['What you can do', 'Keep your people fed, and keep them on your side. Then you can win other towns, first the four small ones around you, by war, marriage, bargains or fear. You do it by telling people what you want. They do it in their own way, and that is not always what you meant. Time passes only when you do something.'],
];
const PLACES: Partial<Record<PlaceId, readonly [short: string, long: string]>> = {
  'l:eel-weir': ['your town', "Your town. 2,100 people live here, and it has the only crossing for two days' walk up or down the river."],
  'l:long-table': ['the big town upriver', "The big town two days' walk up the river. Its ruler, Marroc, is stronger than you and takes part of your harvest every year."],
  'l:nearly-there': ["the riders' camp", 'The camp of the riders, on the other side of the river. Their leader is Drusk. Every spring they want to bring their horses over to your side.'],
  'l:thin-acre': ['the farm town downriver', "A farm town one day's walk down the river, half as big as yours. Its leader is Vennick. It sells its grain across your crossing."],
  'l:cold-kitchen': ['the poor town in the hills', "A hill town two days' walk to the west. Little grows there, so its people buy their grain from you. Their leader is Oslet, an old woman."],
  'l:ash-landing': ['the harbour', "The harbour where the river meets the sea, three days' walk from you. Salt and foreign goods come from there. It has no leader: the boat owners decide together."],
};
export function isTo(v: View): NonNullable<Plain['isTo']> {
  const { line } = moment(v.now);
  return Object.fromEntries(Object.entries(PLACES).map(([id, [short, long] = ['', '']]) => [id, { short: line(null, short, 'rehearsal'), long: line(null, long, 'rehearsal') }]));
}
export function brief(n: Night, v: View): Brief {
  const { line } = moment(v.now), says = (text: string): Line => line(null, text, 'rehearsal');
  return {
    title: says(n.step === 'door' ? 'You are the new warden of Eelford' : 'You are the warden of Eelford'),
    figures: [{ n: 2100, of: says('people') }, { n: 60, of: says('guards') }, { n: 180, of: says('pieces of silver') }, { n: 1400, of: says('sacks of grain') }],
    parts: PARTS.map(([head, text]) => ({ head: says(head), says: [says(n.step === 'door' || n.step === 'name' || v.now < 1800 ? text : text.replace('Tonight the old warden went', 'In the night before the 2nd the old warden went'))] })),
  };
}
