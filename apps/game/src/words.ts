/**
 * Every word that is the interface's own: headings, what can be pressed, dates, prices. Taste reads this file.
 * Whatever somebody says, and the words for a goal, a thing or a posture, come from Voice.
 * Rules for this file: docs/plan/screens.md, section 15, and docs/taste/banned.json.
 */
import type { Aim, Gap, Minute, PhrasePart, Season, Stock, Verb, View } from '@holds/contracts';
import type { Piece } from './game/draft.ts';
import type { NoteLine, SaidFilter } from './game/types.ts';
import { dayOf, dayOfMonth, isNight, monthOf, partOfDay, watchEnd, watchFresh, type PartOfDay } from './game/time.ts';
import { BREATH, DAY, FIELD_BREATH, WATCH, WEEK } from './numbers.ts';

// ------------------------------------------------------------------ small tools

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const and = (list: readonly string[], word = 'and'): string =>
  list.length < 2 ? list[0] ?? '' : `${list.slice(0, -1).join(', ')} ${word} ${list[list.length - 1]}`;
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (n: number): string => SMALL[n] ?? String(n);
export const some = (n: number, one: string, many = `${one}s`): string => `${count(n)} ${n === 1 ? one : many}`;
export const ordinal = (n: number): string => {
  const last = n % 10, teen = Math.floor((n % 100) / 10) === 1;
  return `${n}${!teen && last === 1 ? 'st' : !teen && last === 2 ? 'nd' : !teen && last === 3 ? 'rd' : 'th'}`;
};
export const stop = (s: string): string => (/[.?!]["']?$/.test(s) ? s : `${s}.`);

// ------------------------------------------------------------------ dates

const PART: Record<PartOfDay, string> = {
  morning: 'morning', midday: 'midday', afternoon: 'afternoon', evening: 'evening', night: 'night', late: 'late in the night',
};
const SEASON: Record<Season, string> = { spring: 'spring', summer: 'summer', harvest: 'harvest', winter: 'winter' };
export const season = (s: Season): string => SEASON[s];
export const theDay = (at: Minute): string => `the ${ordinal(dayOfMonth(at))}`;
/** "today", "tomorrow", "the 14th", "the 14th of the fourth month". People name the month only when it is not this one. */
export function when(now: Minute, at: Minute): string {
  const days = dayOf(at) - dayOf(now);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  // Before first light the evening still belongs to the same night.
  if (days === -1) return now - at < 600 && now % 1440 < 360 ? 'earlier tonight' : 'yesterday';
  return monthOf(at) === monthOf(now) && Math.abs(days) < 30 ? theDay(at) : `${theDay(at)}${far(now, at)}`;
}
const MONTHS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const far = (now: Minute, at: Minute) => (Math.abs(dayOf(at) - dayOf(now)) < 25 ? '' : ` of the ${MONTHS[monthOf(at) - 1]} month`);
/** A point in the nearest days, in the words people have for it. */
export function moment(now: Minute, at: Minute): string {
  const part = partOfDay(at), fresh = watchFresh(at);
  const time = part === 'morning' && fresh ? 'first light' : part === 'midday' ? (fresh ? 'mid-morning' : 'noon') : part === 'afternoon' ? 'the afternoon'
    : part === 'evening' ? 'dusk' : part === 'night' ? 'nightfall' : 'the middle of the night';
  const sameNight = isNight(now) && at - now < 600;
  if (sameNight || dayOf(at) === dayOf(now)) return time;
  return dayOf(at) - dayOf(now) === 1 ? `${time} tomorrow` : when(now, at);
}
export const ago = (now: Minute, at: Minute): string => {
  const days = dayOf(now) - dayOf(at);
  if (now - at < WATCH) return 'just now';
  if (days <= 0) return 'earlier today';
  if (days === 1) return 'yesterday';
  if (days < 60) return `${cap(some(days, 'day'))} ago`.replace(/^./, (c) => c.toLowerCase());
  return `${some(Math.floor(days / 30), 'month')} ago`;
};
export const dayNumber = (at: Minute): string => `Day ${dayOf(at) + 1}`;
export const YEAR = (n: number): string => `year ${n}`;

// ------------------------------------------------------------------ the lamp

/** What is left of the day. In a quiet week it says whether the evening is still yours. */
export function lamp(v: View, evening: 'free' | 'spent', spentWord?: string): string {
  if (v.gear === 'run') return evening === 'free' ? 'A quiet week. One evening is free.' : `A quiet week. ${spentWord ?? 'Its evening is spent.'}`;
  const part = partOfDay(v.now), goes = goesHere(v);
  // Whoever sits down with somebody has given them this part of the day, however short the talk.
  if (goes) return `${cap(goes)} goes here.`;
  if (part === 'night' && v.now - (watchEnd(v.now) - WATCH) >= 60) return 'Most of the night.';
  return { morning: 'Morning. The whole day.', midday: 'Midday. Half the day.', afternoon: 'The afternoon.', evening: 'The evening.', night: 'The whole night.', late: 'Half the night.' }[part];
}

/** What you give to a meeting when you leave it at once: the rest of a watch, or nothing. */
export function goesHere(v: View): string | null {
  const leave = v.scene.kind === 'meeting' && v.gear !== 'run' ? v.can.find((f) => f.verb === 'wait' && !f.blocked) : undefined;
  return leave && leave.costs >= 60 && leave.costs <= WATCH ? HALF[partOfDay(v.now)] : null;
}

// ------------------------------------------------------------------ what an act costs

const HALF: Record<PartOfDay, string> = {
  morning: 'the morning', midday: 'the middle of the day', afternoon: 'the afternoon', evening: 'the evening', night: 'half the night', late: 'the rest of the night',
};
/** "the afternoon", "half the night", "two days". Never a figure for less than a day. */
export function span(now: Minute, minutes: Minute): string {
  const end = now + minutes;
  if (minutes < WATCH * 2 && end <= watchEnd(now) + 5) return minutes < 110 ? 'a little while' : watchFresh(now) || isNight(now) ? HALF[partOfDay(now)] : `the rest of ${HALF[partOfDay(now)]}`;
  if (minutes < DAY - 60) {
    const parts = Math.round(minutes / WATCH);
    const night = isNight(now) && end <= now + 3 * WATCH;
    return parts <= 1 ? `${HALF[partOfDay(end - 1)]}` : night ? 'the whole night' : parts === 2 ? 'half a day' : 'the whole day';
  }
  return some(Math.max(1, Math.round(minutes / DAY)), 'day');
}
export function price(v: View, minutes: Minute, how: { explained: boolean; visit: boolean; field: boolean; whose?: string | undefined; company?: string | undefined }): string {
  if (minutes <= 0) return how.explained ? 'Explained properly. Takes no time.' : 'Said in passing. Takes no time.';
  if (how.field || (minutes === FIELD_BREATH && v.scene.kind === 'field')) return 'Then everybody moves.';
  if (minutes <= BREATH) return 'Takes a moment.';
  // In a quiet week a visit is the one evening of that week, and it belongs to the person you named first.
  if (minutes === WEEK) return how.visit ? `Takes this week's evening${how.whose ? `, and it is ${how.whose}'s` : ''}. ${how.company ? `${cap(how.company)}. ` : ''}Then seven days go by.` : `${how.explained ? 'Explained properly. ' : ''}Done at once, and then seven days go by.`;
  const takes = `takes ${span(v.now, minutes)}`;
  if (how.visit) return `${cap(takes)}, however short the talk.`;
  return how.explained ? `Explained properly. ${cap(takes)}.` : `${cap(takes)}.`;
}
/** Beside a part that would make a proper briefing of it. */
export const makesDearer = (v: View, minutes: Minute): string => (minutes <= BREATH ? 'Then you explain it, and that takes a moment.' : minutes === WEEK ? 'Then you explain it, and seven days go by.' : `Then you explain it properly, and that takes ${span(v.now, minutes)}.`);
export const PRICE = {
  there: (name: string, day: string) => `By the road you know, ${name} ${day}.`,
  thereOn: (day: string) => `there on ${day}`,
  rider: (back: string | null, left: number) => `One rider${back ? `, back on ${back}` : ''}. ${left === 0 ? 'None' : cap(count(left))} would be left.`,
  along: 'Goes with the same rider.',
  also: (names: string, n: number) => `${cap(names)} ${n === 1 ? 'hears' : 'hear'} it too.`,
  nobodyElse: 'Nobody else hears it.', noTime: 'Takes no time.',
  company: (names: string, n: number) => `${names} ${n === 1 ? 'is' : 'are'} company`,
  spared: 'Nothing is taken.', unheard: (whom: string) => `You have not heard ${whom}.`,
  reign: 'Your reign ends here.',
  seen: 'They have seen this.',
  went: (what: string) => `${cap(what)} is open again. It can no longer be had.`,
  kept: (name: string) => `A sentence for ${name}, not said yet.`,
  keptPlain: 'A sentence, not said yet.',
};

// ------------------------------------------------------------------ the sentence

/** The question at the head of the list, what stands beside an open part, and what the part is called. */
export const PIECE: Record<Piece, { ask: string; open: string; name: string }> = {
  to: { ask: 'Who?', open: 'who', name: 'Who' },
  aim: { ask: 'To do what?', open: 'to do what', name: 'What to do' },
  about: { ask: 'What?', open: 'what', name: 'What it is about' },
  claim: { ask: 'What do you say is so?', open: 'what is so', name: 'What you say is so' },
  give: { ask: 'I give', open: 'what I give', name: 'What I give' },
  want: { ask: 'I want', open: 'what I want', name: 'What I want' },
  at: { ask: 'Where?', open: 'where', name: 'Where' },
  by: { ask: 'By when?', open: 'by when', name: 'By when' },
  means: { ask: 'With what?', open: 'with what', name: 'With what' },
  doNot: { ask: 'One thing not to do', open: 'one thing not to do', name: 'One thing not to do' },
  ifThen: { ask: 'One "if"', open: 'one "if"', name: 'One if' },
  tellMe: { ask: 'When will you hear?', open: 'when I hear', name: 'When you hear' },
  why: { ask: 'What is it for?', open: 'what it is for', name: 'What it is for' },
  until: { ask: 'Until when?', open: 'until when', name: 'Until when' },
};
/** With some verbs the two lists mean something of their own. */
const PIECE_WITH: Partial<Record<Verb, Partial<typeof PIECE>>> = {
  judge: { give: { ask: 'What do the wronged get?', open: 'what the wronged get', name: 'What the wronged get' }, want: { ask: 'What is taken?', open: 'what is taken', name: 'What is taken' } },
  threaten: { give: { ask: 'What happens otherwise?', open: 'what happens otherwise', name: 'What happens otherwise' } },
  promise: { give: { ask: 'What do you promise?', open: 'what I promise', name: 'What I promise' } },
  swear: { give: { ask: 'What do you swear?', open: 'what I swear', name: 'What I swear' } },
  share: { give: { ask: 'What is shared out?', open: 'what I share out', name: 'What I share out' } },
  order: { want: { ask: 'What is it that you want?', open: 'what I want', name: 'What I want' } },
  call: { until: { ask: 'For how long?', open: 'for how long', name: 'For how long' } },
};
export const pieceOf = (verb: Verb, p: Piece): (typeof PIECE)[Piece] => PIECE_WITH[verb]?.[p] ?? PIECE[p];
/**
 * What stands under *Left to Daro*, for each thing that somebody can be told to do: the decisions that are theirs now, as they read after "Daro decides".
 * At most three, the weightiest first. A list never gets longer again, so whoever says more is asked less. Taste keeps the table (build/taste/hand/left.md).
 */
export const LEFT: Partial<Record<Aim | 'store', [Gap, string][]>> = {
  take: [['at', 'which way HE goes'], ['means', 'how many go with HIM'], ['ifThen', 'what HE does if they open the gate']],
  hold: [['by', 'how long HE stays'], ['means', 'who stands there with HIM'], ['ifThen', 'what HE does if too many come']],
  guard: [['means', 'who stays awake with HIM'], ['ifThen', 'what HE does if somebody comes'], ['by', 'how long']],
  open: [['at', 'where they sleep'], ['means', 'what they eat'], ['by', 'when it is shut again']],
  store: [['about', 'who comes first'], ['means', 'how much goes out'], ['by', 'how long']],
  bring: [['at', 'where HE gets it'], ['means', 'who goes with HIM'], ['by', 'when it is here']],
  'find-out': [['at', 'where HE looks first'], ['means', 'what HE pays for it'], ['tellMe', 'when you hear of it']],
  'win-over': [['means', 'what HE offers'], ['ifThen', 'what HE does if they say no'], ['by', 'how long HE tries']],
  feed: [['about', 'who eats first'], ['means', 'which store it comes from'], ['by', 'how long']],
  build: [['at', 'where it stands'], ['means', 'who has to work on it'], ['by', 'when it is done']],
  count: [['why', 'what HE says it is for'], ['at', 'where HE begins'], ['tellMe', 'when you hear of it']],
  chase: [['ifThen', 'what HE does when HE has them'], ['by', 'how far HE goes'], ['means', 'who rides with HIM']],
  escort: [['at', 'which way they go'], ['means', 'who goes along'], ['ifThen', 'what HE does if somebody stops them']],
  collect: [['ifThen', "what HE does if they can't pay"], ['by', 'how long HE waits'], ['means', 'who goes with HIM']],
  settle: [['ifThen', 'what HE does if neither gives way'], ['means', 'what HE gives them for it'], ['by', 'how long HE lets them talk']],
  govern: [['means', 'what HE may spend'], ['tellMe', 'when you hear of it'], ['why', 'what HE tells them it is for']],
  marry: [['means', 'what goes with it'], ['ifThen', 'what HE does if they say no'], ['by', 'when the feast is']],
  raid: [['at', 'which way HE goes'], ['ifThen', 'when HE turns back'], ['means', 'who rides with HIM']],
  burn: [['ifThen', 'what happens to the people in it'], ['by', 'when'], ['means', 'who goes with HIM']],
  cross: [['at', 'where HE crosses'], ['ifThen', 'what HE does if somebody stands on the other side'], ['by', 'when']],
  leave: [['means', 'what HE takes along'], ['at', 'where HE goes'], ['by', 'when HE is gone']],
  spend: [['about', 'what it goes on'], ['means', 'how much'], ['tellMe', 'when you hear of it']],
  promise: [['means', 'what HE promises'], ['by', 'how long it holds'], ['tellMe', 'when you hear of it']],
  'come-back': [['at', 'which way HE comes'], ['means', 'who stays there'], ['by', 'when']],
  'send-word': [['means', 'whom HE sends'], ['by', 'when']],
  'decide-yourself': [['tellMe', 'when you hear of it']],
};
export const leftWords = (say: string, they: 'he' | 'she'): string => say.replace(/\bHE\b/g, they).replace(/\bHIM\b/g, they === 'he' ? 'him' : 'her');
/** The thread of whoever is told, in a word: "what stands there in green". */
export const DYED = { pale: 'grey', plum: 'purple', red: 'red', brown: 'brown', yellow: 'yellow', green: 'green', blue: 'blue' } as const;
export const SAY = {
  mustChoose: (what: string) => `First choose: ${what}.`,
  thenDo: 'Then',
  amount: (what: string, most: number) => `${what}, at most ${most}`,
  bands: 'Who goes along',
  away: 'Not yet',
  show: 'Show this to the table',
  back: 'Back',
  nobodyTold: 'Nobody has said so. You would be the first.',
  toldBy: (who: string, day: string) => `${who} says so, ${day}.`,
  seenBy: (day: string) => `You saw it, ${day}.`,
  pickedAll: 'Three are enough.',
  heading: (name: string) => `What you say to ${name}`, nobodyHears: 'Nobody else hears it', hear: (names: string, n: number) => `${cap(names)} ${n === 1 ? 'hears' : 'hear'} it`,
  left: (name: string) => `Left to ${name}`, all: (name: string) => `Everything is left to ${name}.`, leave: (whom: string) => `Leave it to ${whom}`, out: 'Leave it out', never: (whom: string) => `You have never left ${whom} that.`,
  forbid: (whom: string) => `Forbid ${whom} something`, more: 'Say more', add: 'You could add', else: 'Something else', point: 'Something else, or point at the map', open: 'not said yet', leftTo: (what: string, name: string) => `${cap(what)}, left to ${name}`,
  askFirst: (whom: string) => `Ask ${whom} something first`, alone: (whom: string) => `Say it to ${whom} alone`, sleep: (where: string) => `They sleep ${where}.`,
  then: (they: 'he' | 'she', left: number, dyed: string) => (left === 0 ? '' : `If you say it now, ${they} decides what stands there in ${dyed}.`),
  gone: 'It can no longer be said', goneWhy: 'What it was about has changed since you began.',
};

/** What stands on the thing you press to open a sentence. The dots say that there is something to choose. */
export const OPENS: Record<Verb, (who: string, about: string | null) => string> = {
  go: (_, a) => `Go to ${a ?? 'another place'}`, wait: () => 'Let time run', see: (w, a) => (w ? `See ${w}` : a ? `Go to ${a}` : 'Keep the morning open for whoever comes'),
  ask: (w, a) => `Ask ${w}${a ? ` about ${a}` : ' about something'}`, tell: (w) => `Tell ${w} something`, show: () => 'Show a plan to the table',
  order: (w) => `Give ${w} an order`, offer: (w) => `Offer ${w} something`, promise: (w) => `Promise ${w} something`, swear: (w) => `Swear to ${w}`,
  threaten: (w) => `Threaten ${w}`, refuse: (w, a) => `Refuse ${w}${a ? ` ${a}` : ''}`, appoint: (w, a) => `Give ${w} ${a ?? 'a post'}`, dismiss: (w, a) => `Take ${a ?? 'the post'} from ${w}`,
  seat: (w, a) => `Give ${w} ${a ?? 'another seat'}`, judge: (w, a) => `Judge ${a ?? w}`, share: () => 'Share something out', name: (_, a) => `Say what ${a ?? 'it'} means`,
  call: () => 'Call them to the field', yield: (w) => `Yield to ${w}`,
  stand: () => 'Stand here', ride: (_, a) => `Ride to ${a ?? 'another part'}`, 'send-rider': (_, a) => `Send a rider${a ? ` to ${a}` : ''}`, loose: (_, a) => `Loose the reserve${a ? ` to ${a}` : ''}`,
  shout: (w) => `Shout to ${w || 'whoever is near'}`, 'break-off': () => 'Break off',
};
/** The deed, on the thing that does it. */
export const COMMITS: Record<Verb, (before: number) => string> = {
  go: () => 'Go', wait: () => 'Let time run', see: () => 'Go', ask: () => 'Ask it', tell: () => 'Say it', show: () => 'Show it', order: () => 'Say it',
  offer: () => 'Offer it', promise: (n) => (n > 0 ? `Promise it before ${n === 1 ? 'one other' : `these ${count(n)}`}` : 'Promise it'),
  swear: (n) => (n > 0 ? `Swear it before ${n === 1 ? 'one other' : `these ${count(n)}`}` : 'Swear it'), threaten: () => 'Say it', refuse: () => 'Refuse',
  appoint: () => 'Give it', dismiss: () => 'Take it', seat: () => 'Move them', judge: () => 'Judge', share: () => 'Share it out', name: () => 'Say it', call: () => 'Call them',
  yield: () => 'Yield', stand: () => 'Stand', ride: () => 'Ride', 'send-rider': () => 'Send him', loose: () => 'Loose them', shout: () => 'Shout', 'break-off': () => 'Break off',
};
export const SEND_IT = 'Send it';
/** In a talk it is plain whom you speak to, so the words are shorter. `whom` is "him", "her" or "them". */
export const SHORT: Record<Verb, (whom: string) => string> = {
  go: () => 'Go somewhere', wait: () => 'Let time run', see: (w) => `Take ${w} aside`, ask: (w) => `Ask ${w} something`, tell: (w) => `Tell ${w} something`, show: (w) => `Show ${w} a plan`, order: (w) => `Give ${w} an order`,
  offer: (w) => `Offer ${w} something`, promise: (w) => `Promise ${w} something`, swear: (w) => `Swear to ${w}`, threaten: (w) => `Threaten ${w}`, refuse: (w) => `Refuse ${w}`,
  appoint: (w) => `Give ${w} a post`, dismiss: (w) => `Take a post from ${w}`, seat: () => 'Change the seats', judge: () => 'Judge', share: () => 'Share something out', name: () => 'Say what it means',
  call: () => 'Call them to the field', yield: (w) => `Yield to ${w}`,
  stand: () => 'Stand here', ride: () => 'Ride somewhere', 'send-rider': () => 'Send a rider', loose: () => 'Loose the reserve', shout: (w) => `Shout to ${w}`, 'break-off': () => 'Break off',
};
/** Beside the words in which a thing was spoken of. */
export const OF_THIS = { name: 'Say what this means', judge: 'Judge this' } as const;
export const COMPANY = {
  supper: (day: string) => `Supper, ${day}`, table: (day: string) => `At the table, ${day}`, all: 'All of them', more: 'Something else', less: 'Less',
  turn: (name: string) => `Turn to ${name}`, know: (name: string) => `What you know of ${name}`,
};
export const WHOM = { he: 'him', she: 'her', them: 'them', one: 'one of them', any: 'somebody' } as const;

// ------------------------------------------------------------------ regions, headings and what can be pressed

export const REGION = {
  table: 'Table', lamp: 'Lamp', tallies: 'Tallies', map: 'Map', meanwhile: 'Meanwhile', door: 'Door', strip: 'Days ahead', hem: 'Hem', foot: 'More', talk: 'Talk', leaf: 'Leaf',
};
export const FOOT = {
  places: 'Places', people: 'People', said: 'What was said', begun: 'What you began', notebook: 'Your tablet', settings: 'Settings', keys: 'Keys', report: 'Report',
};
export const STOCK: Record<Stock, { name: string; of: (n: number) => string }> = {
  grain: { name: 'Grain', of: (n) => `${n} ${n === 1 ? 'sack' : 'sacks'}` },
  silver: { name: 'Silver', of: (n) => `${n} by weight` },
  hands: { name: 'Hands', of: (n) => `${n} ${n === 1 ? 'hand' : 'hands'}` },
};
export const CLAIM = {
  counted: (who: string, day: string) => `Counted by ${who}, ${day}.`,
  countedYou: (day: string) => `You counted it, ${day}.`,
  told: (who: string, day: string) => `Says ${who}, ${day}.`,
  saw: (day: string) => `You saw it, ${day}.`,
  guessed: (who: string, day: string) => `${cap(who)} thinks so, ${day}.`,
  guessedYou: (day: string) => `As far as you know, ${day}.`,
  uncounted: 'Nobody has counted it.',
};
export const TABLE = {
  empty: 'Nobody sits here.', emptySeat: (n: number) => `Seat ${n}, empty`,
  open: (name: string) => name,
};
export const DOOR = {
  waits: (who: string, since: string) => `${who} waits, since ${since}`,
  stranger: 'Somebody you have not met',
  empty: 'Nobody waits.',
  away: (who: string, far: string) => `${who} keeps it, ${far} from here.`,
  riders: (free: number, back: string[]) => {
    const out = back.length;
    if (out === 0) return free === 1 ? 'One rider is at home.' : `${cap(count(free))} riders are at home.`;
    return `${cap(count(out))} ${out === 1 ? 'is' : 'are'} out. ${out === 1 ? 'Back' : 'One is back'} on ${back[0]}.`;
  },
  more: (n: number) => `And ${count(n)} more.`,
};
export const MAP = {
  place: (name: string) => name,
  whose: (who: string) => `Answers to ${who}.`, nobody: 'Answers to nobody.', itself: 'Answers only to itself.', yours: 'Yours.',
  nearer: 'Nearer', farther: 'Farther',
  more: (n: number) => (n === 1 ? 'One more thing waits.' : `${cap(count(n))} more things wait.`),
  you: 'You are here',
  days: (n: number) => `${some(n, 'day')} on foot`,
  old: (days: number) => (days < 60 ? `${days} days ago` : days < 360 ? `${count(Math.floor(days / 30))} months ago` : days < 720 ? 'a year ago' : `${count(Math.floor(days / 360))} years ago`),
  shut: 'shut in winter', closed: 'shut until the thaw',
  soldiers: 'Soldiers stand there.', noSoldiers: 'No soldiers stand there.',
  wall: ['No wall.', 'An earth bank and a palisade.', 'A stone wall.'],
  houses: (n: number) => `${n} households.`,
  holder: 'Holds it', voice: 'They listen to', works: 'Being built', roads: 'Ways from here', bands: 'Men seen there', men: (n: number) => `${n} men`,
  waits: 'What waits here',
};
export const MATTER = {
  until: (until: string) => `It can wait ${until}.`, noDate: 'Nobody has said how long it can wait.',
  nearest: (who: string) => `${cap(who)} is nearest.`,
  go: (where: string) => `Go to ${where}`, send: 'Send somebody', sendWho: (who: string) => `Send ${who}`, leaveTo: (who: string) => `Leave it to ${who}`, leave: 'Leave it',
  left: (who: string) => `${cap(who)} is nearest. Nobody has told ${who.startsWith('the ') ? 'them' : who} anything.`, leftNobody: 'Nobody has been told anything.',
  takeUp: 'Take it up again', noneToSend: 'Nobody is here whom you could send.', whom: 'Whom do you send?',
};
export const TALK = {
  you: 'You',
  aside: (who: string) => `Take ${who} aside`,
  door: (who: string) => `${who} is looking at the door.`,
  enough: (night: boolean) => `That is all for ${night ? 'tonight' : 'now'}`, leave: 'Leave', leaveTable: 'Leave the table', nobodyBehind: 'Nobody stands behind you.',
  alsoHere: 'Also here', stage: 'Who stands here', men: (n: number) => some(n, 'person', 'people'), with: (who: string, men: string) => `${who} with ${men}`,
  stand: (who: string, list: string, n: number) => `Behind ${who} ${n === 1 ? 'stands' : 'stand'} ${list}.`, words: 'What was said', verbs: 'What you can do',
};
/** What you say to somebody who has asked you something. */
export const REPLY = { yes: (who: string) => `${cap(who)}, yes. You have my word.`, free: (who: string | null) => (who ? `${cap(who)} goes free` : 'You go free'), heading: 'What you answer', why: 'Say why.', whyNot: 'No, and say why', word: (gets: string) => `${gets}, and has my word for it.` };
/** An order that comes back. `kept` is what they have said nothing about, and it is there to make you ask. */
export const HANDS = {
  heading: (they: 'he' | 'she') => `What you said, and what ${they} did with it`, said: (day: string) => `Said ${day}`, theirs: (they: 'he' | 'she') => `${they === 'he' ? 'His' : 'Her'} part:`,
  silent: (what: string, they: 'he' | 'she') => `${what}, ${they} has not told you.`, ask: (what: string) => `Ask ${what.charAt(0).toLowerCase()}${what.slice(1)}`, nothing: 'Nothing of this has been done.', early: (day: string) => `already ${day}`, more: (what: string) => `and ${what}`, unsaid: (they: 'he' | 'she') => `About this ${they} has not said a word.`,
  kept: { aim: 'How it ended', about: 'What it was about', at: 'Where that was', by: 'When it was done', means: 'What it cost', doNot: 'What was done all the same', ifThen: 'What happened then', tellMe: 'What else there was to see', give: 'What was promised in your name', want: 'What came back for it', why: 'What for' } as Partial<Record<PhrasePart, string>>,
};
export const LETTER = { heading: (who: string) => `A letter from ${who}`, from: (who: string) => `From ${who}`, written: (day: string) => `Written ${day}.`, came: (day: string) => `Came ${day}.`, answer: 'Answer', down: 'Put it down' };
export const STRIP = {
  run: 'Let time run', what: 'Until when?', nobody: 'Until somebody needs me', keepOpen: 'Keep the morning open for whoever comes',
  some: (n: number) => cap(some(n, 'thing')),
  things: (n: number, day: string) => `${cap(some(n, 'thing'))} ${/^(the \d|\d)/.test(day) ? 'on ' : /^(the|noon|dusk|first|nightfall|mid)/.test(day) ? 'by ' : ''}${day}`, from: (n: number, day: string) => `${cap(some(n, 'thing'))} from ${day} on`, one: (what: string, day: string) => `${cap(day)}: ${what}`,
  untilDawn: 'The night, until first light', ahead: (n: number) => `${n} days ahead`, away: 'On the way to',
  resume: 'Go on with it',
};
export const RUN = { heading: 'Time runs', stop: 'Stop', day: dayNumber };
export const DARK = { open: 'Open the door', ask: 'Ask who it is', outside: 'Somebody hammers at the door.' };
/** The one line the game says about itself. PLAN.md, 2.12. */
export const FIRST_LINE = 'The world moves when you do.';
export const NAMING = { label: 'What they call you', plain: 'the Warden', say: 'Tell her', saysTo: (who: string) => `Tell ${who}` };
export const WOKEN = { goOn: 'Go on', sleep: 'Let me sleep', up: 'Get up', came: (day: string) => `It came ${day}.` };
export const MIDWINTER = {
  heading: 'Midwinter', counted: 'What was counted', promises: 'Promises still open', noPromises: 'No promise is open.', people: 'At your table', goOn: 'Go on', lamp: 'Put out the lamp',
};
export const MUSTER = { heading: 'Who came to the field', came: 'Who came', missing: 'Who is not here', nobodyMissing: 'Everybody you called is here.', men: (n: number) => `${n} men`, gap: (who: string) => `The men of ${who} have not come.`, noMen: 'Nobody has counted them.' };
export const PARTS_OF_FIELD = { left: 'the left', middle: 'the middle', right: 'the right', reserve: 'the reserve' } as const;
export const FIELD = {
  eve: 'The eve', heading: 'The field', after: 'After', ours: 'Ours', theirs: 'Theirs', here: 'You stand here.', riding: 'You are riding.',
  unseen: (part: string) => `${cap(part)} cannot be seen from here.`, before: (stance: string) => `A moment ago: ${stance}.`, earlier: (stance: string) => `When you last heard: ${stance}.`, never: 'Nothing has been heard from there.',
  told: 'What they were told', nothingTold: 'Nobody was told anything.', captain: (who: string) => `Under ${who}`, noCaptain: 'Nobody leads it.', plan: 'What each was told', leftOpen: (what: string) => `Left open: ${what}.`,
  riders: (n: number) => (n === 0 ? 'No rider is left with you.' : `${cap(some(n, 'rider'))} ${n === 1 ? 'is' : 'are'} with you.`), theirPart: (part: string) => `Their ${part.replace('the ', '')}`, ourPart: (part: string) => `Our ${part.replace('the ', '')}`,
  waits: 'Where you could be', nobodySays: 'No rider has come.',
};
export const STANCE = { straight: 'standing straight', leaning: 'leaning', bunching: 'bunching round the standard', leaking: 'leaking from the back', running: 'running', gone: 'gone' } as const;
export const TENT = { heading: (who: string) => `Held by ${who}`, map: 'Your cloth, as it was that day', since: (day: string) => `Since ${day}.` };
export const END = {
  words: 'The last words', what: 'What is sewn at the end', did0: 'Who has been', nobodyYet: 'Nobody has been here yet.', sew: 'Sew this', leave: 'Leave it to her', left: (n: number) => `${n} letters left`, letters: 'Only capitals can be sewn, with . , \' - ? & and figures.',
  tooLong: 'It must fit on three lines of eighteen letters.', come: 'They come', next: 'Let the next one in', did: { sewed: 'sewed a stitch', mended: 'mended a hole', cut: 'cut a town out of the cloth', unpicked: 'unpicked a caption', stood: 'stood there for a while' }, where: (place: string) => `at ${place}`, cutOut: (place: string) => `cut ${place} out of the cloth`,
  years: 'The years after', goOn: 'Go on', back: 'The back of the cloth', codes: 'Who they were', nearest: 'You came nearest to', yourCode: 'You', again: 'New reign', put: 'Turn it over',
  didNot: 'has not touched the cloth yet', write: 'What shall be sewn?', fits: (lines: number) => (lines === 0 ? 'Three lines of eighteen letters.' : lines === 1 ? 'It fits on one line.' : `It fits on ${count(lines)} lines.`), asSewn: 'As it will be sewn', stop: 'Stop',
};
export const PERSON = {
  last: (where: string) => `At ${where}.`, unknown: 'Nobody has said where they are.', others: 'What others say', saidLately: 'What they said', nothing: 'They have said nothing to you yet.',
  promises: 'Between you', noPromises: 'Nothing has been promised between you.', notes: 'Your notes', verbs: 'What you can do', none: 'There is nothing you can do with them from here.',
  door: 'Standing words for the door', noDoor: 'You have left no word about the door.', has: (things: string, whom: string) => `Has ${things} with ${whom}.`, age: (n: number) => `About ${n}`,
};
export const NOTE: Record<NoteLine, string> = { wakes: 'What wakes them', feeds: 'What feeds them', wears: 'What wears them out', told: 'What they cannot bear to be told' };
export const NOTES = {
  empty: (they: 'he' | 'she') => `You have written nothing about ${they === 'he' ? 'him' : 'her'}.`, add: (line: string) => `Write under "${line}"`, keep: 'Keep this', keepAs: 'Where does it belong?',
  strike: (text: string) => `Strike out "${text}"`, write: 'Write it', nobody: 'You have written nothing about anybody.', full: 'Three to a line. Strike one out first.',
};
export const GUESS = { ask: 'How will they take it?', open: 'Write down how they will take it', seal: 'Seal it', sealed: 'Your guess is sealed.', yours: 'What you guessed', theirs: 'What came', why: 'Why', shut: 'Do not guess' };
export const SAID: Record<SaidFilter, string> = {
  all: 'Everything', promised: 'Promised', threatened: 'Threatened', dated: 'With a date', meanwhile: 'Meanwhile', 'left-alone': 'Left alone',
};
/** Said once under a list when it is so of everything in it. */
export const EACH = (what: string) => (what.startsWith('Then ') ? `After any of these ${what.slice(5)}` : what.startsWith('Takes ') ? `Each of these takes ${what.slice(6)}` : what);
export const LEDGER = { find: 'Find', which: 'Which of it', none: 'Nobody said that.', nothingYet: 'Nothing has been said yet.', noPromise: 'Nothing has been promised yet.', due: (day: string) => `Due ${day}.`, open: 'Still open', kept: 'Kept', broken: 'Broken', released: 'Let go' };
export const BEGUN = {
  none: 'You have begun nothing.', begin: 'Begin something', beginHere: 'Begin something here', before: (who: string) => `Said before ${who}.`, charge: (who: string) => `In charge: ${who}.`, nobody: 'Nobody is in charge, so it stands still.',
  needs: 'Still missing', last: 'The last word', give: 'Give it up', what: 'What do you want?', cannot: 'There is nobody here whom you could put in charge.',
};
export const LISTS = { noPlaces: 'You have been told of no place.', noPeople: 'You have met nobody.', nearest: 'Nearest first', lastSeen: 'Last seen first' };
export const CORNER = {
  wordsGone: 'The words are gone.',
  heading: 'A piece of the hem', sewnBy: (who: string) => `Sewn by ${who}.`, lift: 'Lift the corner', turnBack: 'Lay it down', notYet: 'It is not finished. Whoever sews it is still at it.', behind: 'Behind it', end: 'This is what has come out.',
  earlier: 'Earlier', later: 'Later', seam: (day: string) => `An unpicked seam, ${day}`, hearsay: 'Sewn from hearsay.', asSeen: 'Sewn by somebody who knew.', none: 'Nothing has been sewn yet.',
};
/** What the foot says at its right end. */
export const HAND = { build: `Build ${import.meta.env.VITE_BUILD ?? '0.0.0'}` };
export const MEAN = { earlier: 'Earlier lines', none: 'Nothing has reached you.' };
export const WHY = 'Why?';
/** Whoever could know has a name, and it says who that is: you may not have met them yet. */
export const WHY_NAMES = (who: readonly string[], teller: string | null) => `${teller ? `${teller} does not know.` : 'Nobody here knows.'} ${cap(and(who, 'or'))} might.`;
export const SETTINGS = {
  text: 'Size of the words', texts: ['As it is', 'Larger', 'Largest'], motion: 'Movement', motions: { system: 'As your computer is set', less: 'Hold still', full: 'Let it move' },
  music: 'Music', sounds: 'Sounds', loud: ['Off', 'Low', 'Middle', 'Full'], plain: 'Words only, without pictures', copy: 'Keep a copy', open: 'Open a copy',
  set: (what: string, to: string) => `${what}: ${to}`,
};
export const COPY = {
  heading: 'Open a copy', file: 'A copy you kept', text: 'Or its words', open: 'Open it', here: 'Here it is, as words. Keep them somewhere safe.', words: 'The copy as words', save: 'Save it',
  older: 'Your reign goes on from this day, and the cloth will show it.', sure: 'Open it all the same', bad: 'This is no copy of a reign. Choose the file you kept, or put in all of its words.',
  other: 'Another reign is running. Opening this copy ends it.', wrote: 'It has been saved.',
};
export const REPORT = {
  heading: 'Report', ask: 'What happened? What did you expect?', make: 'Make the report', text: 'The report as text', save: 'Save the report', nothingSent: 'Nothing is sent anywhere. Give the file, or the words below, to whoever asked for them.',
};
export const TITLE = {
  name: 'What Holds', goOn: 'Go on', start: 'New reign', kept: 'It is kept in this browser as you go. There is nothing you have to save.', open: 'Open a copy', copyIs: 'A reign that somebody sent you, or one of your own that you put away.', settings: 'Settings', build: (b: string) => `Build ${b}`, over: 'Another reign is running. A new one ends it.', startOver: 'End it and begin anew',
  advised: 'How well are your neighbours advised?', advice: ['As in your first reign', 'Better', 'Very well'], begin: 'Begin', noStore: 'This browser will not keep your reign. Keep a copy of it.', where: (place: string, day: string, name: string) => `${place}, ${day}. ${name}.`,
  elsewhere: 'This reign goes on in another window.', bring: 'Bring it back here',
  rehearsal: 'This first night is a rehearsal.',
};
export const BROKEN = {
  rules: 'Something broke in the game. It was not the story.', back: 'Take back the last thing', midwinter: 'Go back to midwinter', picture: 'The picture could not be drawn. The words are all here.',
  long: 'This is taking too long.', wait: 'Keep waiting', page: 'This part of the game could not be drawn.', again: 'Draw it again', report: 'Report what happened',
};
export const KEYS = {
  heading: 'Keys', list: [
    ['1 to 7', 'whoever sits there', ''], ['M', 'places', 'map'], ['D', 'the door', 'door'], ['T', 'let time run', 'map'], ['N', 'your tablet', 'notebook'], ['L', 'what was said', 'said'], ['B', 'what you began', 'begun'], ['F6', 'the next part of the table', ''], ['Esc', 'put a leaf away', ''],
  ] as const, note: 'No key does a deed. That always takes a press on its own words.',
};
export const CLOSE = 'Put it away';
export const PLAN = { heading: 'They have seen it', none: 'Nobody shows anything.' };
/** Two things on one page never carry the same name. This is put behind the second. */
export const APART = { letter: 'by letter', hall: 'before the others', table: 'alone', road: 'on the road', at: (where: string) => `at ${where}`, again: (n: number) => `(${n})` };
