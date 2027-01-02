/** What the people of the first night say while the rules cannot speak yet. Key: who, how near you are, and what you asked about. */
import type { PersonId, Ref, Venue } from '@holds/contracts';

export const SAID: Record<string, string> = {
  'nessit table p:dorrem': "Gorvin guards our gate. He's loyal, but he won't open it without an order from you.",
  'nessit table p:oddoc': "Oddoc leads the ferrymen. He's quiet, but they all do what he says.",
  'nessit table p:drusk': "Drusk leads the riders who are camped across the river. I think he's honest. He once found my aunt's goat, and he brought it back.",
  'nessit table l:long-table': 'Oxwait is a bigger town, two days up the river. Its ruler, Marroc, thinks that our town belongs to him. The old warden had to go there every autumn.',
  'nessit late f:gate-open': 'Gorvin opened the gate and counted the farmers as they came in. Nobody made any trouble.',
  'nessit late p:ulpet': "Ulpet is the head of one of our two big families. She'll help you, but she always wants something back for it.",
  'nessit late p:harket': "Harket is the head of our other big family. He's old, and he pretends to be deaf when he doesn't like a question.",
  'nessit late p:drusk': 'Drusk leads the riders across the river. He asked twice who the new warden is. I think he wants to know how strong you are.',
  'nessit late p:dorrem': "Gorvin has walked round the whole fence twice tonight. He's worried about the riders.",
  'nessit hall f:letter': 'A boy brought the letter from Oxwait. He wanted to wait for your answer, but I gave him some soup and sent him home.',
  'nessit hall p:marroc': 'Marroc rules Oxwait, the big town up the river. He thinks that our town has to obey him too.',
  'nessit hall f:bowl': "A second bowl in my room? I don't know anything about that.",
  'nessit hall f:mud': "Mud on the back stairs? I don't know whose boots that was. I'll clean it up.",
  'nessit hall p:dorrem': 'Gorvin says that one hinge of the gate is breaking. He has asked for oil four times now.',
  'nessit hall p:ulpet': 'Ulpet is annoyed that the farmers eat her beans. She counts the sacks every evening, out loud, so that they hear it.',
  'nessit hall l:eel-weir/far-bank': "Drusk's horses graze down by the river. He checks every day that they don't get into our fields.",

  'oddoc hall f:drowned': "We pulled the old warden out of the river, and he was dead. That's all I'm going to say in front of my men.",
  'oddoc hall p:caught': "He's a stranger. He was soaking wet when we caught him, and he won't tell us where he comes from.",
  'oddoc hall f:old-word': "The old warden promised everybody a hearing. But he's dead, and this man was there when it happened.",
  'oddoc hall p:old-warden': "He was a good warden. But he didn't know much about boats.",
  'oddoc table f:drowned': "The old warden drowned because his boat leaked. It was my boat. I knew about the leak, and I lent it to him without telling him. Do I have to say that in front of everybody?",
  'oddoc table p:caught': "When we found them, the prisoner was holding the old warden in his arms. I think he tried to save him. I haven't told my men that.",
  'oddoc table f:old-word': 'The old warden would have given this man a hearing too. He listened to everybody, even when it took days.',
  'oddoc table p:old-warden': 'He owed me the ferry money for two winters. I never asked him for it, because I liked him.',

  'caught hall f:drowned': "I didn't kill him! The ferrymen threw me to the ground before I could explain anything.",
  'caught hall p:old-warden': "I had never seen him before tonight. I didn't even know that he was the warden.",
  'caught table f:drowned': "The old warden's boat was sinking. I jumped into the river to save him, but all I got hold of was his cloak.",
  'caught table p:old-warden': "I didn't know him. I only know that he was too heavy for me, and I couldn't hold him.",
  'caught table f:shut-gate': 'My mother is out there with the farmers at your gate. I climbed over the fence to ask for bread for her. Then I heard a man shouting in the river, and I ran there to help him. It was the old warden.',

  'dorrem hall f:shut-gate': "There are sixty of them, farmers with their families. I counted them from the fence, and I didn't see any weapons.",
  'dorrem hall p:ulpet': "Ulpet has a big, dry barn. The farmers could sleep there. She'll tell you that it's full, but it isn't.",
  'dorrem hall l:nearly-there': "The riders came over to our side last year too. There were only twenty of them then, and they paid us for the grass.",
  'dorrem hall f:gate-open': 'I let in sixty people. I cut the number into the gatepost, so that nobody can lie about it later.',
  'dorrem hall l:eel-weir/gate': "The lower hinge of the gate is rusting through. If we don't repair it, it will break before next winter.",
  'dorrem table f:shut-gate': "I wanted to let them in an hour ago, because they're freezing. But it isn't my decision. It's yours.",
  'dorrem table p:ulpet': "Ulpet isn't sure about you yet. She asked me whether I trust you.",
  'dorrem table l:nearly-there': "If the riders attack us tonight, I can't stop them. Only eleven guards are on duty. The others are asleep on their farms.",
  'dorrem table f:gate-open': "One of the women kissed my hand when I let her in. Please don't tell my men about that.",
  'dorrem table l:eel-weir/gate': 'I need two more guards for the gate. I hardly get any sleep.',

  'drusk hall f:far-bank': "There's no grass left for our horses on the other side of the river. Your meadows are still green. We only want to graze there.",
  'drusk hall l:nearly-there': 'Our camp is across the river. There are forty tents, and women and children live in them too.',
  'drusk hall p:drusk': 'I always do what I say. You can ask anybody on this river.',

  'ulpet hall l:eel-weir/far-bank': "The riders came here for grass in my mother's time too. She let them use the low meadow, and nothing bad happened.",
  'ulpet hall v:barn': 'My beans will feed those sixty farmers for nine days. After that, you have to feed them yourself.',
  'ferryman hall f:far-bank': "The riders' horses are starving, because they've eaten all the grass over there. So Drusk needs you more than he will admit.",
  'harket hall f:far-bank': 'The riders came six years ago as well. The old warden let them graze here for one day, and after one day they left again.',
};
SAID['ulpet hall f:far-bank'] = SAID['ulpet hall l:eel-weir/far-bank']!;

/** Asked a second time they say it again, and asked something they have no word for they say so. */
const AGAIN: Record<string, readonly [again: string, other: string]> = {
  nessit: ["I've already told you, but I'll say it again.", "I don't know. I'm only the doorkeeper. Ask somebody else."], oddoc: ["I've told you that.", "I don't know. I only know about boats and the river."],
  caught: ["I can only tell you the same thing again.", "I don't know. I'm a stranger here."], dorrem: ["Nothing has changed since you asked me.", "I don't know. I only look after the gate."],
  drusk: ["I've told you that.", "I don't know. That's on your side of the river."], ulpet: ["You've asked me that before.", "I don't know. Ask somebody else."],
  ferryman: ["It's the same as before.", "I don't know. I only know the river."], harket: ["I've told you that. I'm deaf, but I don't forget what I've said.", "I don't know anything about that."],
};
const short = (who: PersonId) => who.slice(2);
export function answerOf(who: PersonId, venue: Venue | 'late', about: Ref | null, before: boolean): string {
  const [again, other] = AGAIN[short(who)] ?? ["I've told you that.", "I don't know."], said = SAID[`${short(who)} ${venue} ${about}`];
  return said ? (before ? `${again} ${said}` : said) : other;
}

/** What comes of a judgement in the cellar, and at the hearing on the 4th. */
export type Verdict = 'dies' | 'pays' | 'is-away' | 'free';
export const JUDGED: Record<Verdict, string> = {
  dies: "Good. Then we'll hang him tonight. You don't have to watch.", pays: "Thirty silver? That man owns nothing. He'll need the rest of his life to pay that.",
  'is-away': "All right, we'll take him across the river tonight, and he is never to come back.", free: "You want to let him go? Then tell my men yourself. I won't do it.",
};
export const HEARD: Record<Verdict, readonly [told: string, kept: string]> = {
  dies: ['So he dies, although it was my boat that leaked.', "That's what my men wanted. I don't know if it was right."], pays: ["I'll pay it for him. It was my boat that leaked.", "Then he'll work for us until he has paid it."],
  'is-away': ["You didn't have to send him away. I would have given him work.", "I'll take him across the river myself, tonight."], free: ['Good. If he repairs my boat, he can keep it.', "So nobody is to blame for the old warden's death. I'll tell my men."],
};
/** What the two families say to what you came for, by the goal that stands behind it. */
export const CAME_FOR: Record<string, readonly [who: PersonId, text: string]> = {
  'w:long-table': ['p:harket', "So we won't obey Oxwait. Good! But somebody has to go there and tell them, and I'm too old for the journey."], 'l:eel-weir': ['p:ulpet', "Enough food for everybody? That's a big promise. I'll come and look at what we have in the store."],
  'w:you': ['p:harket', "You want all the river people to live under one warden? There are some I'd rather not have."], 'n:river': ['p:ulpet', 'You want to ask the people before you decide things? Then it will get very loud in this yard.'], 'p:you': ['p:harket', 'You want to stay in power. At least you say it openly.'],
  '': ['p:ulpet', "You don't know yet? The old warden didn't know either, but he never admitted it."],
};
