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
/** The first month is March. Every month has thirty days. */
const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'] as const;
export const monthName = (at: Minute): string => MONTHS[monthOf(at) - 1]!;
export const theDay = (at: Minute): string => `${dayOfMonth(at)} ${monthName(at)}`;
/** The first day of the game's count is the first of March 1190, and a year begins in January. */
export const yearOn = (at: Minute): number => 1190 + Math.floor((dayOf(at) + 60) / 360);
/** "today", "tomorrow", "14 April", "14 April 1192". People name the year only when it is not this one. */
export function when(now: Minute, at: Minute): string {
  const days = dayOf(at) - dayOf(now);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  // Before first light the evening still belongs to the same night.
  if (days === -1) return now - at < 600 && now % 1440 < 360 ? 'earlier tonight' : 'yesterday';
  return yearOn(at) === yearOn(now) || Math.abs(days) < 90 ? theDay(at) : `${theDay(at)} ${yearOn(at)}`;
}
/** The hour as people say it: "two at night", "dawn", "ten in the morning". */
export function hour(at: Minute): string {
  const h = Math.round((((at % DAY) + DAY) % DAY) / 30) / 2, twelve = Math.floor(h) % 12 || 12, half = h % 1 ? 'half past ' : '';
  if (h === 6) return 'dawn';
  if (h === 12) return 'noon';
  if (h === 0 || h === 24) return 'midnight';
  return `${half}${count(twelve)} ${h < 6 || h >= 21 ? 'at night' : h < 12 ? 'in the morning' : h < 18 ? 'in the afternoon' : 'in the evening'}`;
}
/** A point in the nearest days, in the words people have for it. */
export function moment(now: Minute, at: Minute): string {
  const same = (isNight(now) && at - now < 600 && at >= now) || dayOf(at) === dayOf(now);
  return same ? hour(at) : dayOf(at) - dayOf(now) === 1 ? `${hour(at)} tomorrow` : when(now, at);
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
/** The View counts the years from the first. */
export const YEAR = (n: number): string => String(n < 1000 ? 1189 + n : n);

// ------------------------------------------------------------------ the lamp

/** What is left of the day. In a quiet week it says whether the evening is still yours. */
export function lamp(v: View, evening: 'free' | 'spent', spentWord?: string): string {
  if (v.gear === 'run') return evening === 'free' ? 'A quiet week. You have one free evening.' : `A quiet week. ${spentWord ?? 'You have used your one free evening.'}`;
  const part = partOfDay(v.now), goes = goesHere(v);
  // Whoever sits down with somebody has given them this part of the day, however short the talk.
  if (goes) return `This talk takes ${goes}.`;
  if (part === 'night' && v.now - (watchEnd(v.now) - WATCH) >= 60) return 'Night. Most of it is left.';
  return { morning: 'Morning. You have the whole day.', midday: 'Midday. You have half the day left.', afternoon: 'Afternoon. The evening is still to come.', evening: 'Evening. The day is nearly over.', night: 'Night. It is long until morning.', late: 'Late at night. Half the night is left.' }[part];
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
  if (minutes <= 0) return how.explained ? 'You explain it in full. That takes no time.' : 'Takes no time.';
  if (how.field || (minutes === FIELD_BREATH && v.scene.kind === 'field')) return 'Then everybody in the battle moves.';
  if (minutes <= BREATH) return 'Takes a moment.';
  // In a quiet week a visit is the one evening of that week, and it belongs to the person you named first.
  if (minutes === WEEK) return how.visit ? `Takes your one free evening this week${how.whose ? `, for ${how.whose}` : ''}. ${how.company ? `${cap(how.company)}. ` : ''}Then seven days pass.` : `${how.explained ? 'You explain it in full. ' : ''}It is done at once, and then seven days pass.`;
  const takes = `takes ${span(v.now, minutes)}`;
  if (how.visit) return `${cap(takes)}, even if the talk is short.`;
  return how.explained ? `You explain it in full. ${cap(takes)}.` : `${cap(takes)}.`;
}
/** Beside a part that would make a proper briefing of it. */
export const makesDearer = (v: View, minutes: Minute): string => (minutes <= BREATH ? 'Explaining this takes a moment.' : minutes === WEEK ? 'You explain it, and then seven days pass.' : `Explaining this takes ${span(v.now, minutes)}.`);
export const PRICE = {
  there: (name: string, day: string) => `${name} ${day}, by the road you know.`,
  thereOn: (day: string) => `there on ${day}`,
  rider: (back: string | null, left: number) => `One rider${back ? `, back on ${back}` : ''}. ${left === 0 ? 'None' : cap(count(left))} would be left.`,
  along: 'Goes with the same rider.',
  also: (names: string, n: number) => `${cap(names)} ${n === 1 ? 'hears' : 'hear'} it too.`,
  nobodyElse: 'Nobody else hears it.', noTime: 'Takes no time.',
  company: (names: string, n: number) => `${names} ${n === 1 ? 'is' : 'are'} there as well`,
  spared: 'There is no punishment.', unheard: (whom: string) => `You have not heard ${whom}.`,
  reign: 'Then you are no longer the ruler, and the game ends.',
  seen: 'They have seen this.',
  went: (what: string) => `Choose again: ${what}. What you chose is no longer possible.`,
  kept: (name: string) => `You began to say something to ${name}.`,
  keptPlain: 'You began to say something.',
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
  judge: { give: { ask: 'What do the wronged get?', open: 'what the wronged get', name: 'What the wronged get' }, want: { ask: 'What is the punishment?', open: 'what the punishment is', name: 'The punishment' } },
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
  away: 'Not now',
  show: 'Show this to the table',
  back: 'Back',
  nobodyTold: 'Nobody has told you this.',
  toldBy: (who: string, day: string) => `${who} says so, ${day}.`,
  seenBy: (day: string) => `You saw it, ${day}.`,
  pickedAll: 'Three are enough.',
  heading: (name: string) => `What you say to ${name}`, nobodyHears: 'Nobody else hears it', hear: (names: string, n: number) => `${cap(names)} ${n === 1 ? 'hears' : 'hear'} it`,
  left: (name: string) => `${name} decides`, all: (name: string) => `${name} decides everything else.`, leave: (whom: string) => `Let ${whom} decide`, out: 'Leave it out', never: (whom: string) => `You have never let ${whom} decide that.`,
  forbid: (whom: string) => `Forbid ${whom} something`, more: 'Say more', add: 'You can also say', else: 'Something else', point: 'Something else, or point at the map', open: 'not said yet', leftTo: (what: string, name: string) => `${cap(what)}: ${name} decides`,
  askFirst: (whom: string) => `Ask ${whom} something first`, alone: (whom: string) => `Say it to ${whom} alone`, sleep: (where: string) => `They sleep ${where}.`,
  then: (they: 'he' | 'she', left: number, dyed: string) => (left === 0 ? '' : `If you say it now, ${they} decides what stands there in ${dyed}.`),
  gone: 'You can no longer say this', goneWhy: 'Something has changed since you began.',
};

/** What stands on the thing you press: what you do, in the words anybody would use for it. An example of what you could say stands beside it (preview.ts). */
export const OPENS: Record<Verb, (who: string, about: string | null) => string> = {
  go: (_, a) => `Travel to ${a ?? 'another place'}`, wait: () => 'Let time pass', see: (w, a) => (w ? `Talk to ${w}` : a ? `Go to ${a}` : 'Keep the morning free for visitors'),
  ask: (w, a) => `Ask ${w}${a ? ` about ${a}` : ' a question'}`, tell: (w) => `Tell ${w} something`, show: () => 'Show your plan to everybody here',
  order: (w) => `Give ${w} an order`, offer: (w) => `Offer ${w} a deal`, promise: (w) => `Promise ${w} something`, swear: (w) => `Swear ${w} an oath`,
  threaten: (w) => `Threaten ${w}`, refuse: (w) => `Say no to ${w}`, appoint: (w, a) => `Give ${w} ${a ?? 'a post'}`, dismiss: (w, a) => `Take ${a ?? 'the post'} away from ${w}`,
  seat: (w, a) => `Give ${w} ${a ?? 'another seat'}`, judge: (w, a) => `Decide what happens to ${a ?? w}`, share: () => 'Divide something among them', name: (_, a) => `Say what ${a ?? 'it'} means`,
  call: () => 'Call your men to fight', yield: (w) => `Give in to ${w}`,
  stand: () => 'Stay here', ride: (_, a) => `Ride to ${a ?? 'another part'}`, 'send-rider': (_, a) => `Send a rider${a ? ` to ${a}` : ''}`, loose: (_, a) => `Send in the reserve${a ? ` to ${a}` : ''}`,
  shout: (w) => `Shout an order to ${w || 'whoever is near'}`, 'break-off': () => 'Retreat',
};
/** The deed, on the thing that does it. */
export const COMMITS: Record<Verb, (before: number) => string> = {
  go: () => 'Go', wait: () => 'Let time run', see: () => 'Go', ask: () => 'Ask', tell: () => 'Say it', show: () => 'Show it', order: () => 'Say it',
  offer: () => 'Offer it', promise: (n) => (n > 0 ? `Promise it before ${n === 1 ? 'one other' : `these ${count(n)}`}` : 'Promise it'),
  swear: (n) => (n > 0 ? `Swear it before ${n === 1 ? 'one other' : `these ${count(n)}`}` : 'Swear it'), threaten: () => 'Say it', refuse: () => 'Say no',
  appoint: () => 'Give it', dismiss: () => 'Take it', seat: () => 'Move them', judge: () => 'Decide this', share: () => 'Divide it', name: () => 'Say it', call: () => 'Call them',
  yield: () => 'Give in', stand: () => 'Stay', ride: () => 'Ride', 'send-rider': () => 'Send him', loose: () => 'Send them in', shout: () => 'Shout it', 'break-off': () => 'Retreat',
};
export const SEND_IT = 'Send it';
/** In a talk it is plain whom you speak to, so the words are shorter. `whom` is "him", "her" or "them". */
export const SHORT: Record<Verb, (whom: string) => string> = {
  go: () => 'Travel somewhere', wait: () => 'Let time pass', see: (w) => `Talk to ${w} alone`, ask: (w) => `Ask ${w} a question`, tell: (w) => `Tell ${w} something`, show: (w) => `Show ${w} your plan`, order: (w) => `Give ${w} an order`,
  offer: (w) => `Offer ${w} a deal`, promise: (w) => `Promise ${w} something`, swear: (w) => `Swear ${w} an oath`, threaten: (w) => `Threaten ${w}`, refuse: (w) => `Say no to ${w}`,
  appoint: (w) => `Give ${w} a post`, dismiss: (w) => `Take a post away from ${w}`, seat: () => 'Change who sits where', judge: (w) => `Decide what happens to ${w}`, share: () => 'Divide something among them', name: () => 'Say what it means',
  call: () => 'Call your men to fight', yield: (w) => `Give in to ${w}`,
  stand: () => 'Stay here', ride: () => 'Ride somewhere', 'send-rider': () => 'Send a rider', loose: () => 'Send in the reserve', shout: (w) => `Shout an order to ${w}`, 'break-off': () => 'Retreat',
};
/** What is sure to follow, for the verbs whose example says too little by itself. */
export const FOLLOWS: Partial<Record<Verb, string>> = {
  show: 'everybody says what they think of it', call: 'they leave their work and come with weapons', seat: 'whoever sits nearer to you counts for more', yield: 'everybody sees you give in', appoint: 'from then on it is their work',
};
/** Beside the words in which a thing was spoken of. */
export const OF_THIS = { name: 'Say what this means', judge: 'Decide this' } as const;
export const COMPANY = {
  supper: (day: string) => `Supper, ${day}`, table: (day: string) => `At the table, ${day}`, all: 'All of them', more: 'Say something else', less: 'Show less',
  turn: (name: string) => `Talk to ${name}`, know: (name: string) => `What you know of ${name}`,
};
export const WHOM = { he: 'him', she: 'her', them: 'them', one: 'one of them', any: 'somebody' } as const;

// ------------------------------------------------------------------ regions, headings and what can be pressed

export const REGION = {
  table: 'Table', lamp: 'Lamp', tallies: 'Tallies', map: 'Map', meanwhile: 'Meanwhile', door: 'Door', strip: 'Days ahead', hem: 'Hem', foot: 'More', talk: 'Talk', leaf: 'Leaf',
};
/** Who stands on the map, in a few words. `big` is sewn when the whole country is shown. `says` with the name of whoever rules stands on the map of your own surroundings. */
export const RULER: Record<string, { big: string; small?: string; /** Nearer by: the name, the line under it, and where it stands as long as that land is theirs. */ name: string; line?: string; at?: readonly [number, number]; /** Called by the name of whoever rules it. */ ruler?: true }> = {
  'w:you': { big: 'You', name: 'YOU', at: [109.4, 47.62] },
  'w:kerait': { big: 'Togrul', small: 'khan of the Keraits', name: 'Togrul', line: 'protects you like a son', at: [105.78, 46.46], ruler: true }, 'w:jadaran': { big: 'Jamuka', small: 'Mongols too', name: 'Jamuka', line: 'your rival', at: [112.96, 48.32], ruler: true },
  'w:tayichiud': { big: 'Targutai', small: 'Mongols too', name: 'Targutai', line: 'khan of your cousins', at: [113.0, 51.08], ruler: true },
  'w:tatar': { big: 'Tatars', name: 'The Tatars', at: [115.5, 46.61] }, 'w:merkit': { big: 'Merkits', name: 'The Merkits', at: [106.36, 51.09] }, 'w:onggirat': { big: 'Onggirat', small: 'your mother\'s people', name: 'Your mother\'s people', at: [117.27, 49.73] },
  'w:naiman': { big: 'Naimans', small: 'the strongest of all', name: 'The Naimans' }, 'w:oirat': { big: 'Oirat', small: 'hunters of the forest', name: 'The Oirat' }, 'w:kyrgyz': { big: 'Kyrgyz', name: 'The Kyrgyz' }, 'w:jin': { big: 'Jin empire', small: 'northern China', name: 'The Jin empire' },
  'w:ongut': { big: 'Ongut', small: 'they guard the wall', name: 'The Ongut' }, 'w:xixia': { big: 'Tangut kingdom', name: 'The Tangut kingdom' }, 'w:uyghur': { big: 'Uyghurs', name: 'The Uyghurs' },
};
export const CAMP = {
  settle: (n: number) => (n === 1 ? 'One thing only you can settle' : `${cap(count(n))} things only you can settle`), have: 'What you have', map: 'Back to the map', quiet: 'Nobody here needs you now.', others: 'Who else works here',
  title: (place: string) => `Your camp at ${place}`, sub: (tents: number) => `${tents.toLocaleString('en-GB')} tents. The people here work without orders from you. Press a place to go there.`, days: (n: number) => some(n, 'day'), each: (what: string) => `${what} for each rider`,
  more: (n: number) => `${Math.abs(n).toLocaleString('en-GB')} ${n > 0 ? 'more' : 'fewer'} than last time`, by: (who: string | null, day: string) => (who ? `${cap(who)} counted this on ${day}.` : `This was counted on ${day}.`),
  /** Who lives and works where, before anybody has told you more. */
  places: { khan: 'Your tent', felt: 'The widows\' tents', families: 'The old families', smiths: 'The smiths\' row', bows: 'The bow makers', stores: 'Your stores', newcomers: 'The newcomers', horses: 'The horse herders', traders: 'The traders' },
} as const;
/** *Your people*: what stands on the map beside it, and how wide the words may run. Nobody rules the last kind. */
export const AROUND: readonly (readonly [at: readonly [number, number], name: string, what: string, wide: number, quiet?: true])[] = [
  [[110.0, 47.97], 'YOU', '', 135],
  [[105.79, 47.27], 'Togrul', '8,000 riders. He protects you like a son, and you come when he calls', 198],
  [[113.02, 48.86], 'Jamuka', '3,000 riders. Your rival', 95],
  [[115.48, 46.52], 'The Tatars', '6,500 riders. They killed your father', 191],
  [[107.01, 51.41], 'The Merkits', '3,500 riders. They once attacked your family', 169],
  [[107.01, 44.28], 'The desert', 'Nobody lives here', 146, true],
  [[116.86, 43.3], 'The Jin empire', 'pays one people to fight the next', 144],
  [[113.65, 51.47], 'Targutai', '2,700 riders. Khan of your cousins', 135],
  [[118.82, 50.0], 'Your mother\'s people', '', 101],
];
export const PEOPLE = { field: 'What should they call you?', plain: 'Khan', begin: 'Begin the first night', back: 'Back to the map', foot: 'Your people' } as const;
/** What the country looks like in each month, from March on. */
const GRASS = [
  'The snow is melting. The animals are thin.', 'The first grass is out. The horses are thin.', 'The grass is green. The mares give milk.', 'It is warm, and there is milk for everybody.',
  'The herds stand in the rivers at noon.', 'The grass is high, and the horses grow fat.', 'The horses are strong. People go to war now.', 'The nights are freezing. The herds are thinned.',
  'The rivers freeze. Riders can cross anywhere.', 'The animals dig for grass under the snow.', 'It is the coldest month. Nobody travels now.', 'The stores are nearly empty.',
] as const;
export const HOME = {
  title: (v: View): string => `${cap(isNight(v.now) ? hour(v.now - (v.now % 30)) : PART[partOfDay(v.now)])}, ${theDay(v.now)} ${yearOn(v.now)}`, grass: (at: Minute): string => GRASS[monthOf(at) - 1]!,
  need: (n: number) => (n === 1 ? 'One thing needs you' : `${cap(count(n))} things need you`), nothing: 'Nothing needs you now', settled: 'You have sent somebody there.', quiet: 'Let time pass, or press a land to see what you can do there.',
  more: (n: number) => (n === 1 ? 'And one more thing' : `And ${count(n)} more things`), until: (day: string) => (day === 'yesterday' ? 'It should have been settled yesterday.' : `Until ${day}.`), else: 'If you say nothing,', nearest: (who: string) => `If you say nothing, ${who} decides.`,
  counts: 'What you can count on', pass: 'Let time pass', called: 'You are called as soon as somebody needs you', day: 'Only until a day that you choose', without: 'What happens without you', anyway: 'Let it happen, and let time pass', stay: 'Back', whole: 'Show the whole country', camp: 'Go through your camp', near: 'Back to your own land',
  back: (n: number) => (n === 0 ? 'Back' : n === 1 ? 'Back to the one thing that needs you' : `Back to the ${count(n)} things that need you`), do: 'What do you want to do?', none: 'Nothing that you could do here now.',
};
/** *Your town*, and what stands beside the things on its picture. */
export const TOWN = {
  begin: 'Begin the first night',
  labels: [
    [568, 92, 'Oxwait', 'the big town upriver', 105], [60, 300, 'Brenska', 'the poor town in the hills', 150], [724, 452, 'Tave', 'the riders\' camp', 125], [446, 976, 'Larkacre', 'the farm town downriver', 150], [752, 1002, 'Ashmouth', 'the harbour', 130],
    [292, 482, 'Your hall', '', 130], [40, 512, 'The gate', '', 110], [505, 588, 'The crossing', '', 150], [280, 690, 'Your store', '', 130],
    [162, 796, 'Ulpet\'s family', 'owns the fields and keeps the grain store', 165], [466, 796, 'Harket\'s family', 'owns the river bank', 165],
  ] as readonly (readonly [number, number, string, string, number])[],
};
export const FOOT = {
  town: 'Your people',
  places: 'Places', people: 'Who is who', book: 'The book', said: 'What was said', begun: 'Your plans', notebook: 'Your notes', settings: 'Settings', keys: 'Keys', report: 'Report a problem',
};
export const STOCK: Record<Stock, { name: string; of: (n: number) => string }> = {
  grain: { name: 'Grain', of: (n) => `${n} ${n === 1 ? 'sack' : 'sacks'}` },
  silver: { name: 'Silver', of: (n) => `${n} by weight` },
  hands: { name: 'Workers', of: (n) => `${n} ${n === 1 ? 'worker' : 'workers'}` },
  sheep: { name: 'Sheep', of: (n) => `${n} ${n === 1 ? 'sheep' : 'sheep'}` },
  cattle: { name: 'Cattle', of: (n) => `${n} ${n === 1 ? 'head of cattle' : 'head of cattle'}` },
  horses: { name: 'Horses', of: (n) => `${n} ${n === 1 ? 'horse' : 'horses'}` },
  wool: { name: 'Wool', of: (n) => `${n} ${n === 1 ? 'load of wool' : 'loads of wool'}` },
  hides: { name: 'Hides', of: (n) => `${n} ${n === 1 ? 'hide' : 'hides'}` },
  sinew: { name: 'Sinew', of: (n) => `${n} ${n === 1 ? 'load of sinew' : 'loads of sinew'}` },
  horn: { name: 'Horn', of: (n) => `${n} ${n === 1 ? 'load of horn' : 'loads of horn'}` },
  wood: { name: 'Wood', of: (n) => `${n} ${n === 1 ? 'load of wood' : 'loads of wood'}` },
  charcoal: { name: 'Charcoal', of: (n) => `${n} ${n === 1 ? 'sack of charcoal' : 'sacks of charcoal'}` },
  iron: { name: 'Iron', of: (n) => `${n} ${n === 1 ? 'load of iron' : 'loads of iron'}` },
  salt: { name: 'Salt', of: (n) => `${n} ${n === 1 ? 'sack of salt' : 'sacks of salt'}` },
  furs: { name: 'Furs', of: (n) => `${n} ${n === 1 ? 'fur' : 'furs'}` },
  cloth: { name: 'Cloth', of: (n) => `${n} ${n === 1 ? 'length of cloth' : 'lengths of cloth'}` },
  felt: { name: 'Felt', of: (n) => `${n} ${n === 1 ? 'sheet of felt' : 'sheets of felt'}` },
  tents: { name: 'Tents', of: (n) => `${n} ${n === 1 ? 'tent' : 'tents'}` },
  bows: { name: 'Bows', of: (n) => `${n} ${n === 1 ? 'bow' : 'bows'}` },
  arrows: { name: 'Arrows', of: (n) => `${n} ${n === 1 ? 'arrow' : 'arrows'}` },
  lances: { name: 'Lances', of: (n) => `${n} ${n === 1 ? 'lance' : 'lances'}` },
  armour: { name: 'Armour', of: (n) => `${n} ${n === 1 ? 'coat of armour' : 'coats of armour'}` },
  carts: { name: 'Carts', of: (n) => `${n} ${n === 1 ? 'cart' : 'carts'}` },
  gear: { name: 'Iron tools', of: (n) => `${n} ${n === 1 ? 'set of iron tools' : 'sets of iron tools'}` },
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
  waits: (who: string, since: string) => `${who} is waiting to see you, since ${since}`,
  stranger: 'Somebody you have not met',
  empty: 'Nobody is waiting to see you.',
  away: (who: string, far: string) => `${who} guards it, ${far} from here.`,
  riders: (free: number, back: string[]) => {
    const out = back.length;
    if (out === 0) return free === 1 ? 'One rider is free.' : `${cap(count(free))} riders are free.`;
    return `${cap(count(out))} ${out === 1 ? 'rider is' : 'riders are'} away. ${out === 1 ? 'Back' : 'One is back'} on ${back[0]}.`;
  },
  more: (n: number) => `And ${count(n)} more.`,
};
export const MAP = {
  place: (name: string) => name,
  whose: (who: string) => `${cap(who)} rules it.`, nobody: 'Nobody rules it.', itself: 'It rules itself.', yours: 'You rule it.', is: { yours: 'your town', free: 'rules itself', of: (who: string) => `ruled by ${who}` },
  nearer: 'Zoom in', farther: 'Zoom out',
  more: (n: number) => (n === 1 ? 'One more thing needs you.' : `${cap(count(n))} more things need you.`),
  you: 'You are here',
  days: (n: number) => `${some(n, 'day')} on foot`,
  old: (days: number) => (days < 60 ? `${days} days ago` : days < 360 ? `${count(Math.floor(days / 30))} months ago` : days < 720 ? 'a year ago' : `${count(Math.floor(days / 360))} years ago`),
  shut: 'shut in winter', closed: 'shut until the thaw',
  soldiers: 'Soldiers stand there.', noSoldiers: 'No soldiers stand there.',
  wall: ['No wall.', 'An earth bank and a palisade.', 'A stone wall.'],
  houses: (n: number) => `${n} households.`, tents: (n: number, riders: number | null) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'tent' : 'tents'}${riders === null ? '' : ` and ${riders.toLocaleString('en-GB')} riders`}.`,
  holder: 'In charge', voice: 'People there listen to', works: 'Being built', roads: 'Roads from here', bands: 'Armed men seen there', men: (n: number) => `${n} men`,
  waits: 'What needs you here',
};
export const MATTER = {
  nothing: 'There is nothing that you can do about it now.',
  settled: 'You have already sent somebody there. At two you hear what became of it.',
  until: (until: string) => `It can wait ${until}.`, noDate: 'Nobody has said how long it can wait.',
  nearest: (who: string) => `${cap(who)} is nearest to it.`,
  goes: 'you go there yourself', send: 'Send somebody', sendWho: (who: string) => `Send ${who}`, sends: (they: 'he' | 'she') => `you tell ${they === 'he' ? 'him' : 'her'} next what to do there, and you stay here`, leave: 'Do nothing',
  leaves: (who: string) => `${who} deals with it, without an order from you`,
  left: (who: string) => `You have given no order. ${cap(who)} is nearest and deals with it.`, leftNobody: 'You have given no order.',
  then: 'If you do nothing:', what: 'What do you do?', meet: (who: string, takes: string) => (takes ? `there you meet ${who}, and it ${takes}` : `there you meet ${who}`), stay: 'you stay here', takeUp: 'Do something after all', noneToSend: 'Nobody is here whom you could send.', whom: 'Whom do you send?',
};
export const TALK = {
  askThis: 'Ask about it',
  you: 'You',
  aside: (who: string) => `Talk to ${who} alone`, unheard: 'the others do not hear it',
  door: (who: string) => `${who} wants to leave.`,
  enough: (night: boolean) => `That is all for ${night ? 'tonight' : 'now'}`, leave: 'End the talk', leaveTable: 'Leave the table', nobodyBehind: 'You have nobody with you.',
  stage: 'Who is here', men: (n: number) => some(n, 'person', 'people'), with: (who: string, men: string) => `${who} with ${men}`,
  alsoHere: 'Also here', words: 'What was said', verbs: 'What you can do',
  stand: (whose: string | null, names: string, n: number) => (whose ? `${whose} has ${names} here.` : `${cap(names)} ${n === 1 ? 'stands' : 'stand'} with you.`), back: 'Back',
  say: 'What do you say?', do: 'What do you do?', ask: 'Or ask first', withYou: 'With you', hears: 'Also here', first: (whom: string) => `Ask ${whom} something first`, answers: 'Back to the answers',
};
/** What you say to somebody who has asked you something. */
export const REPLY = { yes: (who: string) => `Yes, ${cap(who)}. I promise.`, saysYes: 'Say yes', saysNo: 'Say no', free: (who: string | null) => (who ? `${cap(who)} goes free` : 'You go free'), heading: 'What you answer', why: 'Say why.', whyNot: 'No, and say why', word: (gets: string) => `${gets}, and has my word for it.` };
/** An order that comes back. `kept` is what they have said nothing about, and it is there to make you ask. */
export const HANDS = {
  heading: (they: 'he' | 'she') => `What you said, and what ${they} did with it`, said: (day: string) => `Said ${day}`, theirs: (they: 'he' | 'she') => `${they === 'he' ? 'His' : 'Her'} part:`,
  silent: (what: string, they: 'he' | 'she') => `${what}, ${they} has not told you.`, ask: (what: string) => `Ask ${what.charAt(0).toLowerCase()}${what.slice(1)}`, nothing: 'Nothing of this has been done.', early: (day: string) => `already ${day}`, more: (what: string) => `and ${what}`, unsaid: (they: 'he' | 'she') => `About this ${they} has not said a word.`,
  kept: { aim: 'How it ended', about: 'What it was about', at: 'Where that was', by: 'When it was done', means: 'What it cost', doNot: 'What was done all the same', ifThen: 'What happened then', tellMe: 'What else there was to see', give: 'What was promised in your name', want: 'What came back for it', why: 'What for' } as Partial<Record<PhrasePart, string>>,
};
/** When it is, behind the place where you are. */
export const DAYTIME = { morning: 'in the morning', midday: 'around noon', afternoon: 'in the afternoon', evening: 'in the evening', night: 'at night', late: 'late at night' } as const;
export const LETTER = { heading: (who: string) => `Word from ${who}`, from: (who: string) => `From ${who}`, written: (day: string) => `Sent ${day}.`, came: (day: string) => `It came ${day}.`, answer: 'Answer', down: 'Put it down' };
export const STRIP = {
  run: 'Let time pass', what: 'Until when?', nobody: 'Until somebody needs me', keepOpen: 'Keep the morning free for visitors',
  some: (n: number) => cap(some(n, 'thing')),
  things: (n: number, day: string) => `${cap(some(n, 'thing'))} ${/^(the \d|\d)/.test(day) ? 'on ' : /^(the|noon|dusk|first|nightfall|mid)/.test(day) ? 'by ' : ''}${day}`, from: (n: number, day: string) => `${cap(some(n, 'thing'))} from ${day} on`, one: (what: string, day: string) => `${cap(day)}: ${what}`,
  untilDawn: 'From now until first light', ahead: (n: number) => `${n} days ahead`, away: 'On the way to',
  resume: 'Go on with it',
};
export const RUN = { heading: 'Time passes', stop: 'Stop here', until: 'Otherwise the days go on until somebody needs you.', came: 'What has happened', next: 'What is still to come' };
export const DARK = { open: 'Open the door', ask: 'Ask who it is', outside: 'Somebody is at your door.' };
/** The one line the game says about itself. PLAN.md, 2.12. */
export const FIRST_LINE = 'The world moves when you do.';
export const NAMING = { label: 'What they call you', plain: 'the Warden', say: 'Tell her', saysTo: (who: string) => `Tell ${who}` };
export const WOKEN = { goOn: 'Go on', sleep: 'Let me sleep', up: 'Get up', came: (day: string) => `This came ${day}.` };
export const MIDWINTER = {
  heading: 'Midwinter', counted: 'What you own', promises: 'Promises you still have to keep', noPromises: 'You have kept every promise.', people: 'The people at your table', goOn: 'Go on', lamp: 'Go to sleep',
};
/** The book that keeps every decision. */
export const BOOK = {
  title: 'The book', sub: 'What you decided, and what came of it', back: 'Close the book', older: 'Show what was before',
  all: 'Everything', sort: { war: 'War', camp: 'Camp', promise: 'Promises', judgement: 'Judgements', left: 'You said nothing' }, person: 'By person', land: 'By land', whom: 'Whose part in it do you want to read?', where: 'Which land do you want to read about?',
  empty: 'Nothing stands here yet. Whatever you decide is written down, and later what came of it.',
  sunrise: 'at sunrise', asked: 'What you were asked', knew: 'What you knew', said: 'What you said', did: 'What you decided', by: 'How it was done', came: 'What came of it', nothing: 'You said nothing.', yet: 'Nothing that you have heard of yet.',
  some: (n: number) => (n === 1 ? 'One thing came of it.' : `${cap(count(n))} things came of it.`), silent: 'You had said nothing.',
  vow: { open: 'Still open.', kept: 'You kept your word.', broken: 'You broke your word.', released: 'You were let off it.' }, due: (day: string) => `You gave your word until ${day}.`,
  heard: (who: string | null, day: string) => (who ? `${who} told you ${day}.` : `You heard of it ${day}.`), never: 'You never heard of it while you ruled.',
  /** How long after the first day it was. */
  since: (days: number) => (days < 1 ? 'when you had just become khan' : days < 60 ? `${some(days, 'day')} after you became khan` : days < 360 ? `${count(Math.round(days / 30))} months after you became khan` : `in your ${ordinal(Math.floor(days / 360) + 1)} year as khan`),
  later(from: Minute, at: Minute): string {
    const days = dayOf(at) - dayOf(from), years = Math.round(days / 360);
    if (days <= 0) return 'The same day';
    if (days === 1) return 'The next day';
    if (days < 30) return `${cap(count(days))} days later`;
    return days < 330 ? `In ${monthName(at)}${yearOn(at) === yearOn(from) ? '' : ` ${yearOn(at)}`}` : `${cap(some(years, 'year'))} later`;
  },
  from: (a: Minute, b: Minute) => `From ${monthName(a)} ${yearOn(a)} to ${monthName(b)} ${yearOn(b)}`,
};
/** What is counted in the camp. Arrows and food are counted for each rider and in days. */
export const COUNTED: Record<string, string> = { tents: 'tents in your camp', people: 'people', riders: 'riders, if everybody comes', food: 'of food', sheep: 'sheep of your own', cattle: 'cattle of your own', horses: 'horses of your own', felt: 'pieces of felt', bows: 'good bows', arrows: 'arrows', lances: 'lances', armour: 'coats of armour', carts: 'carts', iron: 'loads of iron', charcoal: 'loads of charcoal', wool: 'loads of wool', hides: 'hides' };
export const JOBS = { pro: 'For', con: 'Against', old: (n: number) => `${n} years old`, else: 'Somebody else', map: 'Back to the map', open: (n: number) => (n === 1 ? 'One job is still to give' : `${cap(count(n))} jobs are still to give`), now: 'Whoever gets a job decides things there without asking you.' };
export const FIGHT = { field: 'The field', band: (name: string, men: number) => `${name}, ${men.toLocaleString('en-GB')}`, else: 'Something else', men: 'Your men' };
export const MUSTER = { heading: 'Your men before the battle', came: 'Who came', missing: 'Who did not come', nobodyMissing: 'Everybody you called is here.', men: (n: number) => `${n} men`, gap: (who: string) => `The men of ${who} have not come.`, noMen: 'Nobody has counted them.' };
export const PARTS_OF_FIELD = { left: 'the left', middle: 'the middle', right: 'the right', reserve: 'the reserve' } as const;
export const FIELD = {
  eve: 'The eve', heading: 'The field', after: 'After', ours: 'Ours', theirs: 'Theirs', here: 'You stand here.', riding: 'You are riding.',
  unseen: (part: string) => `${cap(part)} cannot be seen from here.`, before: (stance: string) => `A moment ago: ${stance}.`, earlier: (stance: string) => `When you last heard: ${stance}.`, never: 'Nothing has been heard from there.',
  told: 'What they were told', nothingTold: 'Nobody was told anything.', captain: (who: string) => `Under ${who}`, noCaptain: 'Nobody leads it.', plan: 'What each was told', leftOpen: (what: string) => `Left open: ${what}.`,
  riders: (n: number) => (n === 0 ? 'No rider is left with you.' : `${cap(some(n, 'rider'))} ${n === 1 ? 'is' : 'are'} with you.`), theirPart: (part: string) => `Their ${part.replace('the ', '')}`, ourPart: (part: string) => `Our ${part.replace('the ', '')}`,
  waits: 'Where you could be', nobodySays: 'No rider has come.',
};
export const STANCE = { straight: 'standing straight', leaning: 'leaning', bunching: 'bunching round the standard', leaking: 'leaking from the back', running: 'running', gone: 'gone' } as const;
export const TENT = { heading: (who: string) => `You are ${who}'s prisoner`, map: 'Your land, as it was that day', since: (day: string) => `Since ${day}.` };
export const END = {
  words: 'The last words', what: 'What is sewn at the end', did0: 'Who has been', nobodyYet: 'Nobody has been here yet.', sew: 'Sew this', leave: 'Leave it to her', left: (n: number) => `${n} letters left`, letters: 'Only capitals can be sewn, with . , \' - ? & and figures.',
  tooLong: 'It must fit on three lines of eighteen letters.', come: 'They come', next: 'Let the next one in', did: { sewed: 'sewed a stitch', mended: 'mended a hole', cut: 'cut a town out of the cloth', unpicked: 'unpicked a caption', stood: 'stood there for a while' }, where: (place: string) => `at ${place}`, cutOut: (place: string) => `cut ${place} out of the cloth`,
  years: 'The years after', goOn: 'Go on', back: 'The back of the cloth', codes: 'Who they were', nearest: 'You came nearest to', yourCode: 'You', again: 'New reign', put: 'Turn it over',
  didNot: 'has not touched the cloth yet', write: 'What shall be sewn?', fits: (lines: number) => (lines === 0 ? 'Three lines of eighteen letters.' : lines === 1 ? 'It fits on one line.' : `It fits on ${count(lines)} lines.`), asSewn: 'As it will be sewn', stop: 'Stop',
};
export const PERSON = {
  last: (where: string) => `At ${where}.`, unknown: 'Nobody knows where they are.', others: 'What others say about them', saidLately: 'What they said', nothing: 'They have said nothing to you yet.',
  promises: 'Promises between you', noPromises: 'There is no promise between you.', notes: 'Your notes', verbs: 'What you can do', none: 'There is nothing you can do with them from here.',
  door: 'What the doorkeeper does when they come', noDoor: 'You have given no order about them.', has: (things: string, whom: string) => `Has ${things} with ${whom}.`, age: (n: number) => `About ${n}`,
};
export const NOTE: Record<NoteLine, string> = { wakes: 'What gets them going', feeds: 'What they need from you', wears: 'What tires them', told: 'What they hate to hear' };
export const NOTES = {
  empty: (they: 'he' | 'she') => `You have written nothing about ${they === 'he' ? 'him' : 'her'}.`, add: (line: string) => `Write under "${line}"`, keep: 'Keep this', keepAs: 'Where does it belong?',
  strike: (text: string) => `Strike out "${text}"`, write: 'Write it', nobody: 'You have written nothing about anybody.', full: 'Three to a line. Strike one out first.',
};
export const GUESS = { ask: 'How will they take it?', open: 'Guess how they will take it', seal: 'Keep this guess', sealed: 'Your guess is kept. You see it again when they answer.', yours: 'What you guessed', theirs: 'What they said', why: 'Why', shut: 'Do not guess' };
export const SAID: Record<SaidFilter, string> = {
  all: 'Everything', promised: 'Promised', threatened: 'Threatened', dated: 'With a date', meanwhile: 'News', 'left-alone': 'Where you did nothing',
};
/** Said once under a list when it is so of everything in it. */
export const EACH = (what: string) => (what.startsWith('Then ') ? `After any of these, ${what.slice(5)}` : what.startsWith('Takes ') ? `Each of these takes ${what.slice(6)}` : what);
export const LEDGER = { find: 'Find', which: 'Which of it', none: 'Nobody said that.', nothingYet: 'Nothing has been said yet.', noPromise: 'Nothing has been promised yet.', due: (day: string) => `Due ${day}.`, open: 'Still open', kept: 'Kept', broken: 'Broken', released: 'No longer binding' };
export const BEGUN = {
  none: 'You have no plans yet.', begin: 'Start a plan', beginHere: 'Start a plan here', before: (who: string) => `You said this in front of ${who}.`, charge: (who: string) => `In charge: ${who}.`, nobody: 'Nobody is in charge, so nothing happens.',
  needs: 'Still missing', last: 'The latest news', give: 'Give up this plan', what: 'What do you want?', cannot: 'There is nobody here whom you could put in charge.',
};
export const LISTS = { noPlaces: 'You know of no place yet.', noPeople: 'You have met nobody yet.', nearest: 'Nearest first', lastSeen: 'Last seen first' };
export const CORNER = {
  wordsGone: 'The words are gone.',
  heading: 'What you did', sewnBy: (who: string) => `Sewn by ${who}.`, lift: 'Show the reasons behind it', turnBack: 'Turn it back', notYet: 'The reasons behind it are not known yet. They come out after midwinter.', behind: 'The reasons behind it', end: 'This is all that is known so far.',
  earlier: 'Earlier', later: 'Later', seam: (day: string) => `You went back to an older copy of the game here, ${day}`, hearsay: 'Sewn by somebody who only heard of it.', asSeen: 'Sewn by somebody who was there.', none: 'Nothing has been sewn yet.',
};
/** What the foot says at its right end. */
export const HAND = { build: `Build ${import.meta.env.VITE_BUILD ?? '0.0.0'}` };
export const MEAN = { earlier: 'Earlier lines', none: 'There is no news.' };
export const WHY = 'Why?';
/** Whoever could know has a name, and it says who that is: you may not have met them yet. */
export const WHY_NAMES = (who: readonly string[], teller: string | null) => `${teller ? `${teller} does not know.` : 'Nobody here knows.'} ${cap(and(who, 'or'))} might.`;
export const SETTINGS = {
  text: 'Size of the words', texts: ['As it is', 'Larger', 'Largest'], motion: 'Movement', motions: { system: 'As your computer is set', less: 'Hold still', full: 'Let it move' },
  music: 'Music', sounds: 'Sounds', loud: ['Off', 'Low', 'Middle', 'Full'], plain: 'Words only, without pictures', copy: 'Save a copy', open: 'Open a saved copy',
  set: (what: string, to: string) => `${what}: ${to}`,
};
export const COPY = {
  heading: 'Open a saved copy', file: 'The file you saved', text: 'Or its text', open: 'Open it', here: 'This is your game as text. Keep it somewhere safe.', words: 'The game as text', save: 'Save it',
  older: 'The game goes back to this day.', sure: 'Open it', bad: 'This is not a saved game. Choose the file you saved, or put in all of its text.',
  other: 'You have another game that is not finished. Opening this copy ends it.', wrote: 'It has been saved.',
};
export const REPORT = {
  heading: 'Report', ask: 'What happened? What did you expect?', make: 'Make the report', text: 'The report as text', save: 'Save the report', nothingSent: 'Nothing is sent anywhere. Give the file, or the words below, to whoever asked for them.',
};
export const TITLE = {
  name: 'What Holds', goOn: 'Continue', start: 'New game', kept: 'The game saves itself in this browser.', open: 'Open a saved copy', copyIs: 'A game that somebody sent you, or one of your own that you saved as a file.', settings: 'Settings', build: (b: string) => `Build ${b}`, over: 'You have a game that is not finished. A new one ends it.', startOver: 'End it and start a new one',
  advised: 'How clever are the other rulers?', advice: ['As in your first game', 'Cleverer', 'Very clever'], begin: 'Begin', noStore: 'This browser cannot save your game. Save a copy of it yourself.', where: (place: string, day: string, name: string) => `${place}, ${day}. ${name}.`,
  elsewhere: 'This game is open in another window.', bring: 'Play it here instead',
  rehearsal: 'This is an early version. You can play the first night and the two weeks after it.',
};
export const BROKEN = {
  rules: 'Something broke in the game itself.', back: 'Undo the last thing', midwinter: 'Go back to midwinter', picture: 'The picture could not be drawn. The words are all here.',
  long: 'This is taking too long.', wait: 'Keep waiting', page: 'This part of the game could not be drawn.', again: 'Draw it again', report: 'Report what happened',
};
export const KEYS = {
  heading: 'Keys', list: [
    ['1 to 7', 'whoever sits there', ''], ['M', 'places', 'map'], ['D', 'the door', 'door'], ['T', 'let time pass', 'map'], ['N', 'your notes', 'notebook'], ['L', 'what was said', 'said'], ['B', 'your plans', 'begun'], ['F6', 'the next part of the page', ''], ['Esc', 'close what is open', ''],
  ] as const, note: 'No key decides anything by accident. You always press the words themselves.',
};
export const CLOSE = 'Close';
export const PLAN = { heading: 'They have seen it', none: 'Nobody shows anything.' };
/** Two things on one page never carry the same name. This is put behind the second. */
export const APART = { letter: 'by letter', hall: 'in front of the others', table: 'alone', road: 'on the road', at: (where: string) => `at ${where}`, again: (n: number) => `(${n})` };
