/** What the people of the first night say while the rules cannot speak yet. Key: who, how near you are, and what you asked about. */
import type { PersonId, Ref, Venue } from '@holds/contracts';

export const SAID: Record<string, string> = {
  'nessit table p:dorrem': 'He does what he is told. He has not been told.',
  'nessit table p:oddoc': 'The ferrymen listen to him. Mostly he does not have to say anything.',
  'nessit table p:drusk': 'He leads the riders. My aunt sold him a goat once, and he brought it back.',
  'nessit table l:long-table': 'Two days upriver. The old warden went there every harvest, and came home quiet.',
  'nessit late f:gate-open': 'It sticks. Dorrem had to put his shoulder to it, and then he counted them under his breath.',
  'nessit late p:ulpet': 'She is head of one of the two families. She gives half of what she has, and she remembers all of it.',
  'nessit late p:harket': 'Head of the other family. He is deaf on whichever side you sit, if he wants to be.',
  'nessit late p:drusk': 'He asked twice who is warden now. The second time he wrote it on his hand.',
  'nessit late p:dorrem': 'He has been round the fence twice. He does that when he is pleased as well.',
  'nessit hall f:letter': 'The boy had been told to wait for an answer. I gave him soup and sent him home.',
  'nessit hall p:marroc': 'He holds Long Table. He writes his letters himself. You can see it, they lean.',
  'nessit hall f:bowl': 'Which bowl?',
  'nessit hall f:mud': 'I will wash the stair.',
  'nessit hall p:dorrem': 'He has asked for oil for the lower hinge. He has asked four times.',
  'nessit hall p:ulpet': 'She counts the beans every evening. Aloud, so that they hear it.',
  'nessit hall l:eel-weir/far-bank': 'They graze as far as the old stones and no further. He rides along there himself.',

  'oddoc hall f:drowned': 'Ask the men who carried him.',
  'oddoc hall p:caught': 'He will not say where he is from. He is wet to the neck.',
  'oddoc hall f:old-word': 'The old warden gave his word to everybody. Look where he is.',
  'oddoc hall p:old-warden': 'He liked boats. He did not know them.',
  'oddoc table f:drowned': 'The small boat leaks. I knew, and I lent it to him. Will that have to be said aloud?',
  'oddoc table p:caught': 'When we came he had his arms round him. I have not told the others that.',
  'oddoc table f:old-word': 'He would have heard this one too. He heard everybody. It took days.',
  'oddoc table p:old-warden': 'He owed me for two winters of ferry. I never asked him for it.',

  'caught hall f:drowned': 'Ask them. They had me down before I had breath.',
  'caught hall p:old-warden': 'I never saw him before tonight.',
  'caught table f:drowned': 'His boat filled under him. I went in after him, and the cloak is what I got hold of.',
  'caught table p:old-warden': 'He was heavier than my father. That is all I know about him.',
  'caught table f:shut-gate': 'My mother is out there with the others. I came over the fence to ask for bread, and then I heard the water.',

  'dorrem hall f:shut-gate': 'Sixty. I counted them from the fence. No spears that I could see.',
  'dorrem hall p:ulpet': 'Her barn is dry. She will say that it is full.',
  'dorrem hall l:nearly-there': 'They came over last year as well. That time it was twenty, and they paid.',
  'dorrem hall f:gate-open': 'I cut it into the post, so that nobody can say it was fewer.',
  'dorrem hall l:eel-weir/gate': 'The lower hinge goes before the winter does. I can hear it.',
  'dorrem table f:shut-gate': 'I would have opened it an hour ago. But then it is my gate, and it is not my gate.',
  'dorrem table p:ulpet': 'She asked me the same thing about you.',
  'dorrem table l:nearly-there': 'If they come over I cannot hold this with eleven men. I say that here, and not up there.',
  'dorrem table f:gate-open': 'One of them kissed my hand. I would like that not to be told.',
  'dorrem table l:eel-weir/gate': 'Give me two more men and I sleep one night in three.',

  'drusk hall f:far-bank': 'My mother is buried on that side. I know where the grass is.',
  'drusk hall l:nearly-there': 'Forty tents. We count tents. People move.',
  'drusk hall p:drusk': 'Ask anybody over there what I said I would do, and then ask them whether I did it.',

  'ulpet hall l:eel-weir/far-bank': 'They came for grass in my mother\u2019s time too. She let them have the low meadow, and nobody died of it.',
  'ulpet hall v:barn': 'My beans last sixty people nine days. After that they eat what is yours.',
  'ferryman hall f:far-bank': 'Their grass is finished. He will not say that first, because it shames him. Ask him about it and he will talk.',
  'harket hall f:far-bank': 'I stood beside the old warden when they came six years ago. He gave them one day to graze, and they took one day.',
};
SAID['ulpet hall f:far-bank'] = SAID['ulpet hall l:eel-weir/far-bank']!;

/** Asked a second time, and asked something they have no word for. */
const AGAIN: Record<string, readonly [again: string, other: string]> = {
  nessit: ['I have told you what I know about that.', 'I keep a door. Ask somebody who goes out of it.'], oddoc: ['You have asked me that.', 'I bring people over. That is what I know about.'],
  caught: ['I can only say it once more in the same words.', 'I do not know anybody here.'], dorrem: ['It has not changed since you asked.', 'That is not my post.'],
  drusk: ['I said that. Ask me something else.', 'That is on your side of the water.'], ulpet: ['You heard me the first time.', 'Say it to them in the morning, so that my people hear it too.'],
  ferryman: ['Same as before.', 'I only know the river.'], harket: ['I may be deaf, but I remember what I said.', 'Ten men, at first light. I said it, so they will be there.'],
};
const short = (who: PersonId) => who.slice(2);
export function answerOf(who: PersonId, venue: Venue | 'late', about: Ref | null, before: boolean): string {
  const [again, other] = AGAIN[short(who)] ?? ['I have said that.', 'I do not know.'];
  return before ? again : SAID[`${short(who)} ${venue} ${about}`] ?? other;
}

/** What comes of a judgement in the cellar, and at the hearing on the 4th. */
export type Verdict = 'dies' | 'pays' | 'is-away' | 'free';
export const JUDGED: Record<Verdict, string> = {
  dies: 'Then it is done before it gets light. You will not have to look.', pays: 'Thirty silver from a man with one shoe. We will be old.',
  'is-away': 'Over the river with him, then. Drusk can have him.', free: 'Free. Then you tell the five who carried the warden up. I shall not.',
};
export const HEARD: Record<Verdict, readonly [told: string, kept: string]> = {
  dies: ['For my boat.', 'It is what they wanted. I do not know what I wanted.'], pays: ['I pay it. It was my boat.', 'Then he works for us until it is paid.'],
  'is-away': ['He could have stayed. I would have taken him on.', 'I take him over myself. Tonight.'], free: ['He can have the boat, if he mends it.', 'Then nobody did it. I will tell them that.'],
};
/** What the two families say to what you came for, by the goal that stands behind it. */
export const CAME_FOR: Record<string, readonly [who: PersonId, text: string]> = {
  'w:long-table': ['p:harket', 'Then somebody will have to tell Long Table. I am too old for the road.'], 'l:eel-weir': ['p:ulpet', 'That is sixty more than yesterday. I will come and look into the store.'],
  'w:you': ['p:harket', 'All of them? There are some I would not keep.'], 'n:river': ['p:ulpet', 'Then it is going to be loud in this yard.'], 'p:you': ['p:harket', 'That is plainly said, at least.'],
  '': ['p:ulpet', 'He never knew either. He only never said so.'],
};
