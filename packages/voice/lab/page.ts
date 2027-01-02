/**
 * The page of dialogue for the comparison sheet: `node packages/voice/lab/page.ts <folder>` writes dialogue.txt there, or prints it. What is said is
 * chosen by the real engine, from packages/voice/test/page.ts. A family without a line of its own shows as a gap.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { content } from '@holds/contracts/content';
import type { Code, Fact, FactId, Sentence, State, Venue, View } from '@holds/contracts';
import { make, speaker } from '../src/index.ts';
import { DAY, act, ctx, fact, heard, kit, people, world } from '../test/cast.ts';
import { BENT, EIGHT, LETTER, OFFERS, PAST, REQUEST, SACKS, SIGNS, TALKS } from '../test/page.ts';
import type { Moment } from '../test/page.ts';
import { because } from './hear.ts';

const GAP = '(nothing written yet)', ME = 'p:harl', out: string[] = [];
const head = (text: string): void => { out.push('', text, ''); };
/** One after the other in one reign, so that nothing is said twice on the page. */
const s: State = world(...PAST, SACKS), k = kit([...content.lines]), voice = make(k);
Object.assign(s.slices.land.places, { 'l:sarn-ford': { name: 'Sarn Ford' } });
let n = 0;
function says(code: string, f: Fact, venue: Venue = 'hall', brings = false): string {
  const id = `f:page${n++}` as const, me = s.slices.court.people[ME]!;
  me.code = code as Code; me.name = 'Tibbroc';
  s.facts[id] = { ...f, id, ...(f.act && { act: { ...f.act, venue } }) } as Fact;
  // Each of them stands before the leader alone: it is another talk.
  for (const x of s.slices.voice.said) x.at -= DAY;
  if (brings) s.slices.court.heard[ME] = [heard(id, null, f.data)];
  voice.system.news!('p:you', heard(id, brings ? ME : null), ctx(k, s));
  const line = voice.system.see!('p:you', ctx(k, s)).meanwhile!.filter((x) => x.fact === id).at(-1);
  return !line || /^\([a-z]/.test(line.text) ? GAP : line.because ? `${line.text}\n    (Why?) ${line.because.text}` : line.text;
}
const ordered = (say: Sentence): FactId[] => {
  const id = `f:order${n}` as const;
  s.facts[id] = fact(id, 'order.given', 'p:you', { act: act('p:you', 'order', { to: [ME], say }) });
  return [id];
};
const plays = (m: Moment, venue = m.venue): string => says(m.code, {
  ...SACKS, kind: m.kind, by: ME, who: [ME], data: m.data as never, cause: m.told ? ordered(m.told) : [], act: { by: m.told ? ME : 'p:you', verb: 'order', to: [ME], at: 'l:eel-weir', venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...m.asked },
  because: m.why ? [because(m.why[0], m.code.slice(0, 3), m.why[1])] : [],
} as Fact, venue);

head('You swore Cold Kitchen forty sacks. Twenty-eight arrived. Eight people tell you.');
for (const code of EIGHT) out.push(`- ${says(code, SACKS, 'hall', true)}`);
head('"Hold the ford until the 12th." Four say no, two say yes.');
for (const m of REQUEST) out.push(`- ${plays(m)}`);
head('Four come back. They did it otherwise.');
for (const m of BENT) out.push(`- ${plays(m)}`);
for (const [venue, talk] of TALKS) { head(venue === 'hall' ? 'Somebody, before everybody.' : 'The same person, alone with you.'); for (const m of talk) out.push(`- ${plays(m)}`); }
head('What you say yourself.');
const names = Object.fromEntries([...people, 'p:you' as const].map((p) => [p, s.slices.court.people[p]!.name])), speech = speaker(content.lines);
const seen = { now: s.slices.time.now, at: 'l:eel-weir', me: { id: 'p:you' }, names: { ...names, 'l:eel-weir': 'Eel Weir', 'l:cold-kitchen': 'Cold Kitchen' }, people: people.map((p) => ({ who: { id: p, name: names[p], they: s.slices.court.people[p]!.sex === 'f' ? 'she' : 'he' } })), places: [], powers: [] } as unknown as View;
for (const a of OFFERS) out.push(`- ${speech(seen, a).map((x) => x.text).join('')}`);
head('Three things somebody could have noticed.');
for (const key of SIGNS) out.push(`- ${voice.api.text({ at: s.slices.time.now, who: null, key, slots: { who: ME }, fact: null, because: null }, s).replace(/^\(.*\)$/, GAP)}`);
head('A letter.');
out.push(`- ${plays(LETTER, 'letter')}`);
head('Six captions.');
const captions = content.lines.filter((l) => l.key.startsWith('caption.') && l.slots.length === 0).slice(0, 6);
out.push(...(captions.length > 0 ? captions.map((l) => `- ${l.text}`) : [`- ${GAP}`]));

const page = `${out.join('\n').trim()}\n`, folder = process.argv[2];
if (folder) writeFileSync(path.join(folder, 'dialogue.txt'), page); else console.log(page);
