/** What a script can find in a line before somebody reads it. RULES.md says why. `fail` must go, `look` is for the writer to decide. */
import { readFileSync } from 'node:fs';
import type { Letter, VoiceLine } from '@holds/contracts';

export interface Finding { line: VoiceLine | null; result: 'fail' | 'look'; says: string }

const FACT = ['who', 'he', 'him', 'his', 'kin', 'deed', 'word', 'place', 'at', 'when', 'n', 'amount', 'short', 'due', 'power', 'from', 'households', 'sent', 'work', 'to', 'by', 'doer', 'other', 'got', 'whom'];
const ASKED = ['do', 'thing', 'give', 'want', 'claim'], ALWAYS = ['you'];
const REASONS = [
  'want', 'fear', 'owed', 'injury', 'kept-word', 'broken-word', 'trusted-agrees', 'hurts-loved', 'others-will', 'others-punished', 'sentence-good', 'sentence-bad', 'line',
  'cannot', 'manner', 'habit', 'load', 'tie', 'burden', 'others-gone', 'presence', 'door', 'order', 'season', 'theirs', 'asked', 'out-of-reach',
];
const OWN: Record<string, string[]> = { want: ['hope'], 'out-of-reach': ['hope'], fear: ['fear'], line: ['line'] };
/** Reasons that rest on no single fact. */
const NO_FACT = ['want', 'fear', 'line', 'cannot', 'manner', 'habit', 'load', 'presence', 'door', 'season', 'theirs', 'asked', 'out-of-reach'];
const reasonSlots = (kind: string | undefined): string[] => (kind ? [...(OWN[kind] ?? []), ...(NO_FACT.includes(kind) ? [] : FACT)] : []);

/** The families, and the slots that can ever be filled in them. Null: no such family. */
export function slotsOf(key: string, when: VoiceLine['when'] = {}): string[] | null {
  const [family = '', second = ''] = key.split('.');
  if (/^(?:phrase|deed|thing|kin|work|post|people|month)$/.test(family)) return ['*'];
  if (/^because\.(?:nerve\.[a-z-]+|they-held|too-few|no-bread|terms|yielded|freedom|siege|store-empty|not-short|no-way|tenth-full|tenth-short|paid-already|owes-nothing|chest-empty|nothing-to-build|already-there)$/.test(key)) return key.includes('.nerve.') ? [] : [...ALWAYS, ...FACT];
  if (key === 'because.kept-word.own') return [...ALWAYS, ...FACT];
  if (family === 'because' && REASONS.includes(second) && /^because\.[a-z-]+(?:\.[FSERITPL][1-8]?)?$/.test(key)) return [...ALWAYS, ...ASKED, ...reasonSlots(second)];
  if (family === 'answer' && /^answer\.(?:as-you-would|own-way|usual|asks-for|stalls|refuses|leaves)(?:\.[a-z-]+)?$/.test(key))
    return [...ALWAYS, ...ASKED, ...reasonSlots(when.reason), ...(key.endsWith('.ask') ? FACT : []), ...(second === 'asks-for' || second === 'refuses' ? ['ask'] : [])];
  if (/^why\.bent(?:\.(?:order|habit|manner|want|load)(?:\.[FSERITPL][1-8]?)?)?$/.test(key)) return [...ALWAYS, ...ASKED, ...reasonSlots(key.split('.')[2])];
  if (/^end\.(?:visit\.(?:cut|unpicked|mended|sewed|stood)|became\.[a-z]+|again\.(?:yes|no|unsure))$/.test(key) || key === 'again') return [...ALWAYS, ...FACT];
  if (/^ask\.(?:quiet|in-your-name|woken|bargain)(?:\.(?:yes|no))?$/.test(key) || /^unknown\.ask(?:\.who)?$/.test(key)) return [...ALWAYS, ...FACT, ...ASKED, 'ask', 'post'];
  if (family === 'quiet' && /^quiet\.(?:fear|kindness|protecting|self|purpose|ordered)(?:\.[FSERITPL])?$/.test(key)) return [...ALWAYS, ...FACT];
  if (/^sentence\.(?:[FSERITPL][1-8]?\.)?(?:good|bad)$/.test(key)) return [...ALWAYS, ...FACT];
  if (/^bent\.part\.(?:aim|who|where|what|means|day|do-not)$/.test(key)) return [...ALWAYS, ...ASKED, 'is', ...(key.endsWith('do-not') ? [] : ['was'])];
  if (/^done\.gap\.(?:aim|who|where|what|means|do-not)$/.test(key)) return [...ALWAYS, ...ASKED, 'is'];
  if (/^(?:done|bent|tell|say|stance)\.[a-z.-]+$/.test(key)) return [...ALWAYS, ...FACT, ...ASKED, ...(key === 'say.tell.ban' ? ['ban'] : key === 'say.tell.done' ? ['did'] : [])];
  if (/^tail\.[FSERITPL]$/.test(key) || /^room\.(?:heat|closure|hearing)\.(?:high|low)$/.test(key)) return ALWAYS;
  if (/^(?:sign|door|night|blocked|demand|omen|also|strip|standing|vow|margin|left|untold|post|field|stays|begun)\./.test(key)) return ['*'];
  if (/^can\.[a-z]+\.(?:low|fair|high)$/.test(key)) return [];
  if (/^(?:can-of|can-seen)\.[a-z]+\.(?:low|fair|high)$/.test(key) || /^knew\.(?:nobody|(?:hall|table|road)\.[DCNH]|letter\.[FSERITPL])$/.test(key)) return ['who', 'he', 'him', 'his'];
  if (/^custom\.follows-[a-z]+\.(?:plain|told)$/.test(key)) return [];
  return null;
}

export const BOUNDS: Record<Letter, [number, number]> = { D: [5, 16], C: [8, 28], N: [3, 18], H: [8, 22] };
const LATE = /\b(?:three|four|five|six|seven|eight|nine|ten|twelve|dozen|twenty|thirty|forty|hundred|thousand)\b/i;
const KIN = /\b(?:my|our) (?:late |old |eldest |youngest |little )?(?:son|daughter|wife|husband|mother|father|brother|sister|child|children|boy|girl|uncle|aunt|cousin|nephew|niece|grandmother|grandfather)s?\b/i;
const FEELING = /\bI(?:'m| am| feel| felt|'ve been)(?: so| very| quite| too)? (?:angry|sad|happy|afraid|proud|ashamed|hurt|worried|lonely|jealous|loyal|honest|careful|frightened|furious|disappointed)\b/i;
const DECIDES = /\bso no\b|\bI (?:won't|will not|refuse)\b|\bI'll do it\b|\bthe answer is\b/i;
const LEAD = /^(?:(?:ah|oh|well|look|listen|honestly|frankly),|you see\b|(?:the )?truth is\b)/i;
const CAPPER = /[.?!]["'’”]?\s+(?:[^\s.?!]+\s+){0,7}[^\s.?!]+[.?!]["'’”]?$/;
const banned = (JSON.parse(readFileSync(new URL('../../../docs/taste/banned.json', import.meta.url), 'utf8')) as { words: { id: string; in: string[]; result: 'fail' | 'look'; list: string[] }[] }).words
  .filter((w) => w.in.some((glob) => glob.startsWith('content/**') || glob.startsWith('content/lines')))
  .map((w) => ({ ...w, any: new RegExp(`(?<![\\p{L}\\p{N}])(?:${w.list.join('|')})s?(?![\\p{L}\\p{N}])`, 'iu') }));

export const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** One line by itself. */
export function check(line: VoiceLine): Finding[] {
  const { key, text, when } = line, found: Finding[] = [], allowed = slotsOf(key, when), family = key.split('.')[0]!;
  const fail = (says: string): void => void found.push({ line, result: 'fail', says }), look = (says: string): void => void found.push({ line, result: 'look', says });
  if (!allowed) fail('there is no such family');
  else if (!allowed.includes('*')) for (const slot of line.slots) if (!allowed.includes(slot)) fail(`{${slot}} is never filled here`);
  if (allowed?.includes('*') && !/^(?:sign|door|night|blocked)$/.test(family)) return found;
  const n = words(text), [low, high] = when.state === 'bare' ? [1, 8] : family === 'tail' ? [1, 10] : when.letter ? BOUNDS[when.letter] : [1, 30];
  if (n > 30) fail(`${n} words`);
  else if (n < low || n > high) look(`${n} words, and ${when.letter ?? family} has ${low} to ${high}`);
  if (/\d/.test(text)) fail('a figure');
  if (/[\u2014\u2013;:]|\.\.\./.test(text)) fail('a dash, a colon, a semicolon or three dots: nobody speaks one');
  if (!/^(?:\{\w+\}|["'\p{Lu}])/u.test(text)) fail('a line begins with a capital');
  if (/[,\s]$/.test(text)) fail('somebody who breaks off has no stop at all after the last word');
  if (/^(?:answer|because|quiet)$/.test(family) && !when.type && !when.fn && !when.letter && key.split('.').length < 3 && n > 7) look('anybody may say this one, so it should be plain and have seven words at most');
  const name = text.replace(/\{\w+\}/g, 'x').match(/(?<=[\p{L},] )(?!I\b)\p{Lu}\p{L}+/u);
  if (name) fail(`"${name[0]}" is a name that no slot brought`);
  if (KIN.test(text)) fail('a relation that no slot brought');
  if (FEELING.test(text)) fail('somebody says what they feel or are');
  if (LATE.test(text)) look('a number that no slot brought. Only for things nobody else could count');
  if (family === 'because' && DECIDES.test(text)) fail('a reason that gives the answer');
  if (family === 'sentence' && /\byou(?:r|rs|rself)?\b/i.test(text.replace(/\{you\}/g, 'x'))) fail('they speak about you and not to you');
  if (family === 'sign' && /\b(?:I|my|me)\b/.test(text)) fail('nobody says a sign');
  if (LEAD.test(text)) look('a word that only clears the throat');
  if (when.reason !== 'season' && !/^because\.season/.test(key) && /\b(?:winter|spring|summer|autumn|harvest)\b/i.test(text)) look('a season');
  for (const w of banned) { const m = text.match(w.any); if (m) found.push({ line, result: w.result, says: `"${m[0]}" (${w.id})` }); }
  return found;
}

const HEDGE = /\b(?:I think|I suppose|I (?:don't|do not) know|I'd say|maybe|perhaps|probably|about|or so|some|somehow|sort of|as far as|I may be|might|a bit|seems?|as a rule)\b/i;
const FORM = /^[^,.?!]+, (?:and|so|but)\b[^.?!]*[.?!]$/i, SMALL = /^(?:no|and|oh|so|now|well|but|yes|mm|ah)\b/i;
const REPAIR = /\b(\w+)[,.] \1\b|\bno, (?:wait|not)\b|\bor (?:no|rather)\b|, no,|\bI mean\b|[^.?!"'’]$/i;
const MIDDLE: Record<Letter, number> = { D: 9, C: 22, N: 5, H: 14 };
const middle = (all: number[]): number => all.sort((a, b) => a - b)[all.length >> 1] ?? 0;

/** What only shows when many lines stand side by side. The numbers are Taste's: RULES.md, section 2. */
export function together(lines: VoiceLine[]): Finding[] {
  const spoken = lines.filter((l) => slotsOf(l.key, l.when)?.includes('*') === false), found: Finding[] = [];
  const look = (says: string): void => void found.push({ line: null, result: 'look', says });
  const share = (says: string, hit: (text: string) => boolean, most: number, least = 0): void => {
    const hits = spoken.filter((l) => hit(l.text)).length, of = spoken.length;
    if (hits > most * of || hits < least * of) look(`${says}: ${hits} of ${of}. ${least > 0 ? `From ${Math.round(least * 100)} ` : 'Up '}to ${Math.round(most * 100)} in a hundred is good`);
  };
  share('they end on a short sentence that turns the one before', (t) => CAPPER.test(t), 0.2);
  share('a statement, a comma, "and", "so" or "but", a statement', (t) => FORM.test(t), 0.3);
  share('they compare', (t) => /\b(?:like|as if|as though)\b/i.test(t), 0.1);
  share('they have 13 to 18 words', (t) => words(t) > 12 && words(t) < 19, 0.34);
  share('they break off', (t) => !/[.?!]["'’”]?$/.test(t), 0.06);
  share('"not this, but that"', (t) => /\bnot [^.]{1,40}, but\b/i.test(t), 0.01);
  share('lists of three', (t) => /\b\w+, \w+,? and \w+\b/i.test(t), 0.03);
  if (spoken.length >= 60) {
    share('they open with a small word', (t) => SMALL.test(t), 0.42, 0.1);
    share('they correct themselves, repeat a word or break off', (t) => REPAIR.test(t), 0.17, 0.05);
    share('they have fewer than seven words', (t) => words(t) < 7, 1, 0.16);
  }
  for (const letter of ['D', 'C', 'N', 'H'] as const) {
    const all = spoken.filter((l) => l.when.letter === letter).map((l) => words(l.text)), m = middle(all);
    if (all.length >= 8 && Math.abs(m - MIDDLE[letter]) > MIDDLE[letter] / 4) look(`half of the lines with ${letter} have fewer than ${m} words. It should be ${MIDDLE[letter]}`);
  }
  // A question that nobody can answer with a button is worse than none.
  const keys = new Set(lines.map((l) => l.key));
  for (const l of lines) for (const end of ['yes', 'no']) {
    if (/^ask\.[a-z-]+$/.test(l.key) && !keys.has(`${l.key}.${end}`)) { found.push({ line: l, result: 'fail', says: `a question to the leader needs ${l.key}.${end}` }); keys.add(`${l.key}.${end}`); }
  }
  const opens = new Map<string, VoiceLine[]>(), texts = new Set<string>();
  for (const l of spoken) {
    const two = l.text.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
    opens.set(two, [...(opens.get(two) ?? []), l]);
    if (texts.has(l.text)) found.push({ line: l, result: 'fail', says: 'the same words stand twice' });
    texts.add(l.text);
  }
  for (const [two, all] of opens) if (all.length > Math.max(1, spoken.length / 80)) look(`${all.length} lines begin with "${two}"`);
  return found;
}

/** How the people differ, which matters more than how good a line is. One row for each kind, or for each letter. */
export function spread(lines: VoiceLine[], by: 'type' | 'letter'): string[] {
  const groups = new Map<string, string[]>();
  for (const l of lines) { const g = l.when[by]; if (g) groups.set(g, [...(groups.get(g) ?? []), l.text]); }
  const cell = (x: string | number): string => String(x).padStart(8), part = (all: string[], hit: (t: string) => boolean): number => Math.round((100 * all.filter(hit).length) / all.length);
  return [['', 'lines', 'words', 'opens', 'hedges', 'repairs', 'asks', 'short', 'long'].map(cell).join(''), ...[...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([g, all]) =>
    [g, all.length, middle(all.map(words)), part(all, (t) => SMALL.test(t)), part(all, (t) => HEDGE.test(t)), part(all, (t) => REPAIR.test(t)), part(all, (t) => t.includes('?')), part(all, (t) => words(t) < 7), part(all, (t) => words(t) > 20)].map(cell).join(''))];
}
