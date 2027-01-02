/** What a script can find in a line before somebody reads it. RULES.md says why. `fail` must go, `look` is for the writer to decide. */
import { readFileSync } from 'node:fs';
import type { VoiceLine } from '@holds/contracts';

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
  if (family === 'because' && REASONS.includes(second) && /^because\.[a-z-]+(?:\.[FSERITPL][1-8]?)?$/.test(key)) return [...ALWAYS, ...ASKED, ...reasonSlots(second)];
  if (family === 'answer' && /^answer\.(?:as-you-would|own-way|usual|asks-for|stalls|refuses|leaves)(?:\.[a-z-]+)?$/.test(key))
    return [...ALWAYS, ...ASKED, ...reasonSlots(when.reason), ...(key.endsWith('.ask') ? FACT : []), ...(second === 'asks-for' || second === 'refuses' ? ['ask'] : [])];
  if (/^why\.bent(?:\.(?:order|habit|manner|want|load)(?:\.[FSERITPL][1-8]?)?)?$/.test(key)) return [...ALWAYS, ...ASKED, ...reasonSlots(key.split('.')[2])];
  if (/^end\.(?:visit\.(?:cut|unpicked|mended|sewed|stood)|became\.[a-z]+|again\.(?:yes|no|unsure))$/.test(key) || key === 'again') return [...ALWAYS, ...FACT];
  if (/^ask\.(?:quiet|in-your-name|woken|bargain)(?:\.(?:yes|no))?$/.test(key) || /^unknown\.ask(?:\.who)?$/.test(key)) return [...ALWAYS, ...FACT, ...ASKED, 'ask', 'post'];
  if (family === 'quiet' && /^quiet(?:\.(?:fear|kindness|protecting|self|purpose|ordered)(?:\.[FSERITPL])?)?$/.test(key)) return [...ALWAYS, ...FACT];
  if (/^sentence\.(?:[FSERITPL][1-8]?\.)?(?:good|bad)$/.test(key)) return [...ALWAYS, ...FACT];
  if (/^bent\.part\.(?:aim|who|where|what|means|day|do-not)$/.test(key)) return [...ALWAYS, ...ASKED, 'is', ...(key.endsWith('do-not') ? [] : ['was'])];
  if (/^done\.gap\.(?:aim|who|where|what|means|do-not)$/.test(key)) return [...ALWAYS, ...ASKED, 'is'];
  if (/^(?:done|bent|tell|say|stance)\.[a-z.-]+$/.test(key)) return [...ALWAYS, ...FACT, ...ASKED];
  if (/^tail\.[FSERITPL]$/.test(key) || /^room\.(?:heat|closure|hearing)\.(?:high|low)$/.test(key)) return ALWAYS;
  if (/^(?:sign|door|night|map|office|aside|blocked|demand|omen|also|strip|standing|vow|margin)\./.test(key)) return ['*'];
  if (/^custom\.follows-[a-z]+\.(?:plain|told)$/.test(key)) return [];
  return null;
}

const LATE = /\b(?:three|four|five|six|seven|eight|nine|ten|twelve|dozen|twenty|thirty|forty|hundred|thousand)\b/i;
const KIN = /\b(?:my|our) (?:late |old |eldest |youngest |little )?(?:son|daughter|wife|husband|mother|father|brother|sister|child|children|boy|girl|uncle|aunt|cousin|nephew|niece|grandmother|grandfather)s?\b/i;
const DECIDES = /\bso no\b|\bI (?:won't|will not|refuse)\b|\bI'll do it\b|\bthe answer is\b/i;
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
  if (allowed?.includes('*') && !/^(?:sign|door|blocked)$/.test(family)) return found;
  const n = words(text), longest = Math.max(...text.split(/[.?!]\s+/).map(words));
  if (n > 50) fail(`${n} words`);
  if (longest > 20) look(`a sentence of ${longest} words`);
  if (/\d/.test(text)) fail('a figure');
  if (/[\u2014\u2013;]|\.\.\./.test(text)) fail('a dash, a semicolon or three dots');
  if (!/^(?:\{\w+\}|["'\p{Lu}])/u.test(text)) fail('a line begins with a capital');
  if (!/[.?!]$/.test(text)) fail('nobody breaks off: a line is a whole sentence');
  const name = text.replace(/\{\w+\}/g, 'x').match(/(?<=[\p{L},] )(?!I\b)\p{Lu}\p{L}+/u);
  if (name) fail(`"${name[0]}" is a name that no slot brought`);
  if (KIN.test(text)) fail('a relation that no slot brought');
  if (LATE.test(text)) look('a number that no slot brought. Only for things nobody else could count');
  if (family === 'because' && DECIDES.test(text)) fail('a reason that gives the answer');
  if (family === 'sentence' && /\byou(?:r|rs|rself)?\b/i.test(text.replace(/\{you\}/g, 'x'))) fail('they speak about you and not to you');
  if (family === 'sign' && /\b(?:I|my|me)\b/.test(text)) fail('nobody says a sign');
  if (when.reason !== 'season' && !/^because\.season/.test(key) && /\b(?:winter|spring|summer|autumn|harvest)\b/i.test(text)) look('a season');
  for (const w of banned) { const m = text.match(w.any); if (m) found.push({ line, result: w.result, says: `"${m[0]}" (${w.id})` }); }
  return found;
}

/** What only shows when many lines stand side by side. */
export function together(lines: VoiceLine[]): Finding[] {
  const found: Finding[] = [], keys = new Set(lines.map((l) => l.key)), texts = new Set<string>();
  // A question that nobody can answer with a button is worse than none.
  for (const l of lines) for (const end of ['yes', 'no']) {
    if (/^ask\.[a-z-]+$/.test(l.key) && !keys.has(`${l.key}.${end}`)) { found.push({ line: l, result: 'fail', says: `a question to the leader needs ${l.key}.${end}` }); keys.add(`${l.key}.${end}`); }
  }
  for (const l of lines) {
    if (texts.has(`${l.key}|${l.text}`)) found.push({ line: l, result: 'fail', says: 'the same words stand twice' });
    texts.add(`${l.key}|${l.text}`);
  }
  return found;
}
