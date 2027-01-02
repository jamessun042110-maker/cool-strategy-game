/** What Mind answers, in English. The Lab may say what the game never says: the letter, the function, its place, the weight. */
import type { Bearing, Charge, Code, Decision, Fn, Gap, Int, Letter, Manner, PersonId, Reading, Reads, Reason, ReasonKind, Ref, Sentence, Venue } from '@holds/contracts';
import { DAY, NOBODY, NOWHERE, YOU, layers } from './stage.ts';
import type { Between, InPost, JOBS } from './life.ts';
import type { Met } from './scenes.ts';

const FN: Record<Fn, string> = {
  F: 'force', S: 'comfort', E: 'open feeling', R: 'bonds', I: 'openings', T: 'timing', P: 'work and gain', L: 'rule',
};
/** What a function does for somebody, by its place from 1 to 8. */
const PLACE: Record<string, string> = {
  1: 'what they lead with', 2: 'the tool in their hand', 3: 'the part they play', 4: 'what sets them off',
  5: 'where nobody may correct them', 6: 'what they hunger for', 7: 'what makes them stop', 8: 'what they quietly watch',
};
const LETTER: Record<Letter, string> = { D: 'dominant', C: 'creative', N: 'normalising', H: 'harmonising' };
export const WHERE: Record<Venue, string> = { hall: 'Before everybody', table: 'At the table', letter: 'By letter', road: 'On the road' };

/** "force (F)", or "force (F), what they lead with" if the line of a reason says where it stands: `because.want.F1`. */
const fnOf = (r: Reason): string => {
  const place = r.line.match(/\.([FSERITPL])([1-8])(?:\.|$)/);
  const fn = (place?.[1] ?? r.fn) as Fn | null;
  return fn ? `${FN[fn]} (${fn})${place ? `, ${PLACE[place[2]!]}` : ''}` : '';
};

// ------------------------------------------------------------------ What can be seen and heard

const POSE: Record<Bearing['pose'], string> = {
  still: 'Quite still', 'leaning-in': 'Leans in', 'eyes-shut': 'Listens with eyes shut', 'looking-at': 'Looks at somebody', amused: 'Has nearly smiled',
  'jaw-set': 'Jaw and shoulders set', 'nodding-fast': 'Nods too fast', 'looking-down': 'Looks at the floor', 'looking-at-door': 'Looks at the door',
  slumped: 'Slumped', laughing: 'Laughs out loud', 'face-in-hands': 'Face in hands', 'turned-away': 'Has turned away',
  'moved-closer': 'Has moved closer', 'hands-busy': 'Keeps both hands busy',
};
const HABIT: Record<NonNullable<Bearing['habit']>, string> = {
  square: 'square to you', sideways: 'half turned away', upright: 'very straight', 'set-back': 'a step back',
  'good-seat': 'has found the good seat', 'feet-up': 'has put both feet up', 'sleeves-up': 'has pushed both sleeves up', 'cup-in-hands': 'holds a cup in both hands',
};
/** By contract a habit shows only when nothing stronger does (people.md 17). */
const CALM: readonly Bearing['pose'][] = ['still', 'hands-busy'];
const WHOM: Partial<Record<PersonId, string>> = { [YOU]: 'you', 'p:brother': 'their brother', 'p:friend': 'the quartermaster', 'p:rival': 'the captain of the watch', 'p:clerk': 'the clerk' };
/** Null in a letter: nobody stands before you. */
export function posture({ bearing: b, scene }: Pick<Met, 'bearing' | 'scene'>): string | null {
  if (scene.where === 'letter') return null;
  const pose = b.pose === 'looking-at' && b.at ? `Looks at ${WHOM[b.at] ?? 'somebody'}` : POSE[b.pose];
  const tired = ['', ', a little tired', ', worn out', ', at the end of their strength'][b.tired];
  return `${pose}${b.habit && CALM.includes(b.pose) ? `, ${HABIT[b.habit]}` : ''}${tired}.`;
}
/** How they speak, as somebody would hear it. */
export function speech(m: Manner, where: Venue): string {
  if (m.state === 'broken') return 'Says nothing at all.';
  const [low, high] = m.speaks.words;
  const point = ['round the point', 'hints at the point', 'to the point', 'straight at the point'][m.speaks.directness] ?? 'plainly';
  const long = high <= 8 ? 'in as few words as they can' : low <= 4 ? 'now three words, now a long breath' : high <= 16 ? 'briefly' : high <= 22 ? 'in whole sentences' : 'at length';
  const asks = m.speaks.asks >= 5 ? ', asking more than they tell' : m.speaks.asks >= 3 ? ', with a question now and then' : '';
  return `How they ${where === 'letter' ? 'write' : 'talk here'}: ${point}, ${long}${asks}.`;
}

// ------------------------------------------------------------------ How they take it, and what they do

const READS: Record<Reads, string> = {
  kindness: 'Takes it as a kindness.', price: 'Takes it as something that has its price.',
  debt: 'Takes it as a debt nobody asked them about, and will want to be rid of it.', weakness: 'Takes it as weakness. Next time they will ask for more.',
  nothing: 'Owes you nothing for it, and holds nothing against you.', insult: 'Takes it as an insult.', wrong: 'Takes it as a wrong done to them.',
  warning: 'Takes it as a warning: this could be done to them too.', ownership: 'Feels owned by you, and looks for a door.', trap: 'Takes it for a trap.',
  permission: 'Takes it as leave to go on.', 'sign-of-you': 'Takes it as a sign of what you are like.',
};
/** Null where they answer and make nothing more of it: then the answer says it all. */
export function taken({ reading: { as }, decision }: Pick<Met, 'reading' | 'decision'>): string | null {
  if (as === 'nothing' && decision) return null;
  if (as !== 'price') return READS[as];
  return decision?.about.verb === 'offer' ? 'Takes it as a bargain.' : decision ? READS.price : 'Takes it as the first half of a bargain, and waits for what you want.';
}
const SELF: PersonId = 'p:who';
/** What they do about it once it has turned their life, as somebody would see it who is there. */
export function afterwards(met: Met): string | null {
  const a = met.after, death = met.scene.id === 'mourning', whom = a?.to.map((p) => WHOM[p] ?? 'somebody').join(' and ') ?? '';
  if (!a) return null;
  const loud = a.before.length > 0 || a.venue === 'hall' ? ' before everybody' : '', want = a.want[0];
  const said = ((): string => {
    if (a.verb === 'go') {
      const where = a.say?.about?.startsWith('l:town/') ? 'their own house' : thing(a.say?.about ?? a.at);
      return a.say?.aim === 'build' ? `goes to work at ${where} and does not stop` : a.say?.aim === 'come-back' ? 'goes home' : `goes and ${({ guard: 'stands guard over', count: 'counts what there is at' } as Partial<Record<string, string>>)[a.say?.aim ?? ''] ?? aim(a.say?.aim ?? 'hold')} ${where}`;
    }
    if (a.verb === 'see') return a.about === 's:grain' ? `cooks, and sees that ${whom} ${whom === 'you' ? 'eat' : 'eats'}` : `goes to ${whom} and stays there`;
    if (a.verb === 'show') return `stands before ${whom} with ${thing(a.about)}, armed, and says nothing`;
    if (a.verb === 'offer') return 'writes to the hills and offers to come over to them';
    if (a.verb === 'tell') return whom === 'you' && death ? `tells you${loud} what will come next, and who` : `says it out loud${loud}, and everybody has to hear it`;
    if (a.say?.aim === 'count') return `asks you${loud} who sees to the burial, and what is still owed`;
    if (want?.that === 'is-away') return `asks you${loud} to let them be gone for a while`;
    if (want?.that === 'learns') return `asks you${loud} by what rule you decided it`;
    if (want?.that === 'breaks') return `asks you${loud} for your word that you will not go back on them`;
    if (want?.that === 'holds') return `asks you${loud} when, if not now, they get ${thing(want.what)}`;
    const n = want?.n, what = want?.what ?? a.about;
    return `asks you${loud} for ${n && what === 's:silver' ? `${n} weights of silver` : n && what === 's:hands' ? `${n} more people` : n && what === 's:grain' ? `${n} sacks` : thing(what)} instead`;
  })();
  return `${a.cause?.includes(met.fact) && a.verb === 'ask' && !death ? 'On the spot' : 'Within a day'} ${a.by === SELF ? '' : 'somebody '}${said}.`;
}
/** What will still stand tomorrow. */
export function stays(met: Met): string[] {
  const { stance } = met.reading, more = met.load.after - met.load.before;
  const open = stance.injuries.filter((i) => i.repairedBy === null).length;
  const owes = Math.max(0, ...stance.owes.map((o) => o.size));
  return [
    ...(met.crosses === null ? [] : [met.crosses ? 'Once you are out of sight, crosses the water and goes for the camp.' : 'Once you are out of sight, holds the ford and lets the camp be.']),
    ...(open > 0 ? ['Will not forget it until you mend it.'] : []),
    ...(owes > 0 ? [['', '', 'Owes you something.', 'Owes you much.'][owes] ?? ''] : []),
    ...(more > 0 ? [['', 'It weighs on them a little.', 'It weighs on them.'][more] ?? 'It weighs on them heavily.'] : more < 0 ? ['It eases them.'] : []),
  ].filter(Boolean);
}

const DOES: Record<Decision['does'], string> = {
  'as-you-would': 'Does it the way you would have done it.', 'own-way': 'Does it, their own way.', usual: 'Does it as it is always done.',
  'asks-for': 'Wants something first', stalls: 'Puts you off. It is neither yes nor no.', refuses: 'Refuses, to your face',
  'says-yes-does-little': 'Says yes, and will do as little as can be shown.', leaves: 'Leaves you.',
};
const ANSWERS: Record<Decision['does'], string> = {
  'as-you-would': 'Tells you openly.', 'own-way': 'Tells you, their own way.', usual: 'Answers what anybody would answer.', 'asks-for': 'Wants something first',
  stalls: 'Puts you off.', refuses: 'Will not say, and tells you so', 'says-yes-does-little': 'Says something pleasant that tells you nothing.', leaves: 'Gets up and goes.',
};
const COMES: Record<Decision['does'], string> = {
  ...DOES, 'as-you-would': 'Will come, and gladly.', 'own-way': 'Will come, on their own terms.', usual: 'Will come if everybody comes.',
};
/** Whoever has broken down says nothing, so nothing here may say that they do. */
const BROKEN: Partial<Record<Decision['does'], string>> = {
  stalls: 'You get no answer.', 'says-yes-does-little': 'Nods, and will do as little as they can get away with.', refuses: 'Shakes their head, and stays where they are.', leaves: 'Gets up and goes.',
};
export function answer(d: Decision, m: Manner): string {
  if (m.state === 'broken' && BROKEN[d.does]) return BROKEN[d.does]!;
  const words = d.about.verb === 'ask' ? ANSWERS : d.about.verb === 'offer' ? COMES : DOES;
  const text = words[d.does];
  if (text.endsWith('.')) return text;
  return d.asksFor ? `${text}: ${thing(d.asksFor.what)}${d.asksFor.n ? `, ${d.asksFor.n}` : ''}.` : `${text}.`;
}

const THINGS: Partial<Record<Ref, string>> = {
  'l:ferry': 'Low Ferry', 'l:ford': 'the ford', 'l:town': 'the town', 'b:riders': 'their thirty riders', 'p:brother': 'their brother', 'p:who': 'themselves', [YOU]: 'you',
  's:grain': 'grain', 's:silver': 'silver', 's:hands': 'hands', 't:rest': 'rest', 't:health': 'health', 't:freedom': 'nobody over them', 't:seat': 'a seat at your table',
  'w:hills': 'the hills', 'w:you': 'your side', [NOBODY]: 'nobody', [NOWHERE]: 'nowhere',
};
const thing = (ref: Ref | null): string => (ref === null ? 'something' : THINGS[ref] ?? ref);

const BY: Record<Exclude<Gap, 'about' | 'why'>, string> = { at: 'Where', by: 'When', means: 'With what', doNot: 'Their own limit', ifThen: 'If it goes otherwise', tellMe: 'Word to you' };
const AIM: Partial<Record<Sentence['aim'], string>> = {
  hold: 'hold', take: 'take what lies open', open: 'open', bring: 'bring it', 'find-out': 'find out more', 'win-over': 'talk to them', guard: 'stand guard', feed: 'feed people',
  chase: 'go after them', settle: 'settle it by talking', raid: 'raid', burn: 'burn', cross: 'cross the water', leave: 'pull back', spend: 'spend anything', promise: 'promise anything',
  'come-back': 'come home', 'send-word': 'send word and wait', 'decide-yourself': 'decide on the spot', collect: 'take what is owed', count: 'count',
};
const aim = (a: Sentence['aim']): string => AIM[a] ?? a;
/** The gaps you left, and what they put in. */
export function filled(met: Met): { gap: string; with: string }[] {
  const told = met.told, deed = met.does.find((a) => a.verb === 'go' && a.say);
  if (!told || !deed?.say) return [];
  const said = deed.say, out: { gap: string; with: string }[] = [];
  const add = (gap: keyof typeof BY, text: string | null): void => { if (told.left.includes(gap) && text) out.push({ gap: BY[gap], with: text }); };
  add('at', said.at && thing(said.at));
  add('by', said.by === null ? null : days(said.by - met.now));
  const { stock, bands, people } = said.means;
  const sum = [...people.map(thing), ...bands.map(thing), ...Object.entries(stock).map(([k, n]) => `${n} ${k === 'grain' ? 'sacks' : k === 'silver' ? 'weights of silver' : 'hands'}`)];
  add('means', sum.length > 0 ? sum.join(', ') : 'whatever is there');
  add('doNot', said.doNot ? `will not ${aim(said.doNot.aim)}` : 'none');
  add('ifThen', said.ifThen ? aim(said.ifThen.then) : null);
  add('tellMe', said.tellMe && { 'when-done': 'when it is done', 'when-changed': 'when something changes', 'on-the-day': 'on the day it happens' }[said.tellMe]);
  return out;
}
function days(minutes: Int): string {
  const n = Math.round(minutes / DAY);
  return n <= 0 ? 'at once' : n === 1 ? 'by tomorrow' : `in ${n} days`;
}
/** What else they do about it, besides the deed. */
export const besides = (met: Met): string[] => met.does.filter((a) => !(a.verb === 'go' && a.say)).map((a) => {
  const what = a.say ? aim(a.say.aim) : thing(a.about);
  if (a.verb === 'ask') return `Asks ${a.to.map((p) => WHOM[p] ?? 'the owner').join(' and ') || 'around'} for ${what}.`;
  if (a.verb === 'promise') return `Promises ${what} in your name.`;
  if (a.verb === 'tell' || a.verb === 'send-rider') return 'Sends you word.';
  return `Also: ${a.verb}, ${what}.`;
});

// ------------------------------------------------------------------ Why

const REASON: Record<ReasonKind, string> = {
  want: 'It brings what they want nearer', fear: 'It brings what they fear nearer', owed: 'They owe you', injury: 'You have hurt them', 'kept-word': 'You kept your word when it hurt',
  'broken-word': 'You broke your word', 'trusted-agrees': 'Somebody they trust agrees', 'hurts-loved': 'It touches somebody they love', 'others-will': 'Others will do it too',
  'others-punished': 'They saw somebody punished for it', 'sentence-good': 'What they think of you is good', 'sentence-bad': 'What they think of you is bad', line: 'It crosses their line',
  cannot: 'They cannot', manner: 'How it was asked', habit: 'How they are', load: 'What they carry already', tie: 'What binds them elsewhere', burden: 'What weighs on them',
  'others-gone': 'Others have gone', presence: 'Who stands in the room', door: 'There is a way out', order: 'It is their post', season: 'The time of year',
};
export const reason = (r: Reason): string => {
  const at = fnOf(r);
  return `${REASON[r.kind]}${at ? `: ${at}` : ''}${r.weight === 0 ? '' : `, ${r.weight > 0 ? '+' : '−'}${Math.abs(r.weight)}`}`;
};
/** Everything that can be seen and heard, for the page, for a judge and for the answers somebody sends back. */
export interface Shown { holds: string | null; says: string | null; does: string; gaps: { gap: string; with: string }[]; after: string; ofYou: string | null }
/** `talk`: with how they talk, which only the Lab says. In the game it has to be heard in the words. */
export const shown = (met: Met, talk: boolean = true): Shown => ({
  holds: posture(met), says: met.says && `"${met.says}"`,
  does: [taken(met), met.decision && answer(met.decision, met.manner)].filter(Boolean).join(' '), gaps: filled(met),
  after: [afterwards(met), ...besides(met), ...stays(met), talk ? speech(met.manner, met.scene.where) : ''].filter(Boolean).join(' '),
  ofYou: met.ofYou && `What they say of you from now on: "${met.ofYou}"`,
});
/** Why they took it so and why they answered so, each reason once. */
export const reasons = (met: Met): string[] => [...new Set([...met.reading.because, ...(met.decision?.because ?? [])].map(reason))];
/** What lies on them, in numbers: nobody in the game ever hears these. */
export const carries = ({ load: { before, after } }: Met): string => (before === after ? `Load: ${after} of 10.` : `Load: ${before} of 10 before, ${after} after.`);
const MODE: Record<Charge['mode'], string> = { gave: 'given', asked: 'asked', pressed: 'pressed' };
export function made(c: Charge, who: PersonId): string {
  const sign = c.sign > 0 ? '+' : c.sign < 0 ? '−' : ' ';
  const marks = [c.harm && 'to hurt', c.good && 'at your own cost', c.flat && 'by your will alone'].filter(Boolean).join(', ');
  return `${c.fn}${sign}${c.size} ${FN[c.fn]}, ${c.on.includes(who) ? MODE[c.mode] : 'shown'}${marks ? `, ${marks}` : ''}`;
}
/** Which layer speaks here, and why. */
export function layer(met: Met): string {
  const { letter, state } = met.manner, [first, second] = layers(met.code).letters;
  if (state === 'broken') return 'They have broken down. Nothing answers.';
  if (state === 'bare') return 'Too much lies on them. The letters are gone and the bare type answers.';
  if (letter === null) return 'In a letter no letter of the code speaks. The type answers alone.';
  const which = letter === first && letter !== second ? 'first' : letter === second ? 'second' : 'first';
  return `The ${which} letter speaks: ${letter}, ${LETTER[letter]}.${state === 'flaring' ? ' It is close to the surface.' : ''}`;
}
/** The code in words. */
export function parts(code: Code): { part: string; is: string; does: string }[] {
  const { type, letters: [a, b, c, d], strained } = layers(code);
  return [
    { part: 'Type', is: type, does: 'by letter, and when everything else is gone' },
    { part: 'First letter', is: `${a}, ${LETTER[a]}`, does: 'before others, and with people they do not know' },
    { part: 'Second letter', is: `${b}, ${LETTER[b]}`, does: 'at the table and on the road, with people they know' },
    { part: 'Third letter', is: `${c}, ${LETTER[c]}`, does: 'now and then, when something they want is in reach' },
    { part: 'Fourth letter', is: `${d}, ${LETTER[d]}`, does: 'what is left undone in any post' },
    { part: 'Strained function', is: strained ? `${strained}, ${FN[strained]}` : 'none', does: 'goes off when touched, anywhere' },
  ];
}

// ------------------------------------------------------------------ In a post, and between two

const JOB: Record<(typeof JOBS)[number], string> = {
  side_captain: 'Leading a side', quartermaster: 'Feeding the army', doorkeeper: 'Keeping your door', envoy: 'Speaking for you', judge: 'Judging', works: 'Building',
};
/** The fourth letter: what is missing at the end of their work. */
const GAP: Record<Letter, string> = {
  D: 'nobody is named to do the rest', C: 'at the first thing in the way they turn back', N: 'nothing is written down', H: 'you do not hear who was hurt by it',
};
export function post(p: InPost): { job: string; text: string } {
  const cost = p.cost < 0 ? 'Does them good' : p.cost === 0 ? 'Costs them nothing' : p.cost < 3 ? `Wears on them, ${p.cost} a season` : `Breaks them in time, ${p.cost} a season`;
  const says = p.says > 0 ? ' They say they are better at it than they are.' : p.says < 0 ? ' They say they are worse at it than they are.' : '';
  return { job: JOB[p.job as (typeof JOBS)[number]] ?? p.job, text: `${cost}. Leaves ${FN[p.neglects]} undone${p.gap ? `: ${GAP[p.gap]}` : ', and somehow it gets done'}. Frets about ${FN[p.frets]}.${says}` };
}
const WHEN: Record<Between['when'], string> = {
  met: 'In the first weeks', months: 'After a year', hardship: 'After a hardship they shared', turned: 'In the year when it turns',
};
const likes = (n: Int): string =>
  n <= -5 ? 'cannot bear them' : n <= -2 ? 'is rubbed the wrong way' : n < 2 ? 'hardly notices them' : n < 5 ? 'likes to have them near' : 'does not want to be without them';
const signed = (n: Int): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
export function two(b: Between): { when: string; there: string; back: string; pace: string } {
  const pace = b.pace === 100 ? 'as fast as with anybody' : b.pace < 100 ? `${100 - b.pace} per cent faster` : `${b.pace - 100} per cent slower`;
  return { when: WHEN[b.when], there: `${likes(b.there)} (${signed(b.there)})`, back: `${likes(b.back)} (${signed(b.back)})`, pace };
}
/** Straight quotation marks are for typing. */
export const curly = (text: string): string => text.replace(/"([^"]*)"/g, '\u201c$1\u201d').replace(/'/g, '\u2019');
